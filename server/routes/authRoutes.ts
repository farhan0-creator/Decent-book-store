import crypto from 'node:crypto';
import { Router } from 'express';
import { db, PRIMARY_ADMIN_EMAIL, runInTransaction } from '../db.ts';
import {
  clearSessionCookie,
  type DbUserRow,
  getFirebaseServerConfig,
  getOAuthProviderStatus,
  hashPassword,
  invalidateUserSessions,
  isEmailAllowlistedAdmin,
  logAuthEvent,
  optionalAuth,
  type AuthenticatedRequest,
  sanitizeUser,
  setSessionCookie,
  signAuthToken,
  verifyPassword,
} from '../auth.ts';
import { isServerMailerConfigured, sendPasswordResetEmail, sendWelcomeEmail } from '../mailer.ts';
import { createAdminNotification, emitLiveActivity } from '../realtime.ts';
import { createRateLimiter, isValidPasswordInput, sanitizeRedirectPath } from '../security.ts';

export const authRouter = Router();

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

const authAttemptLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 20,
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});

const resetRequestLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 8,
  message: 'Too many password reset requests. Please try again later.',
});

// Store ephemeral OAuth CSRF states in memory with short TTL and bounded pruning
const oauthStates = new Map<string, { provider: string; redirectTo: string; exp: number }>();

function storeOAuthState(provider: string, redirectTo: string): string {
  const now = Date.now();
  for (const [k, v] of oauthStates.entries()) {
    if (now > v.exp) oauthStates.delete(k);
  }
  const state = crypto.randomBytes(24).toString('hex');
  oauthStates.set(state, {
    provider,
    redirectTo: sanitizeRedirectPath(redirectTo, '/account'),
    exp: now + 10 * 60 * 1000,
  });
  return state;
}

function getBaseAppUrl(req: { protocol: string; get(name: string): string | undefined }): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`.replace(/\/$/, '');
}

authRouter.get('/providers', (_req, res) => {
  res.json(getOAuthProviderStatus());
});

authRouter.get('/session', optionalAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser || null });
});

authRouter.post('/register', authAttemptLimiter, (req, res) => {
  try {
    const fullName = String(req.body?.fullName || '').trim().slice(0, 120);
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const pwCheck = isValidPasswordInput(password);
    if (!pwCheck.valid) {
      return res.status(400).json({ error: pwCheck.message });
    }

    if (email === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
      logAuthEvent(email, 'email', 'register', 'failure', null, 'Blocked public registration for primary admin email');
      return res.status(403).json({
        error: 'This email is reserved for the store administrator. Please use the Administrator Sign-In portal.',
      });
    }

    const existing = db.prepare(`SELECT id FROM users WHERE lower(email) = lower(?)`).get(email);
    if (existing) {
      logAuthEvent(email, 'email', 'register', 'failure', null, 'Email already registered');
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    // Never allow self-promotion on public registration
    const role = 'user';
    const passwordHash = hashPassword(password);

    const result = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, role, provider, status, email_verified, session_version, last_login_at)
         VALUES (?, ?, ?, ?, 'email', 'active', 0, 1, datetime('now'))`
      )
      .run(fullName, email, passwordHash, role);

    const userId = Number(result.lastInsertRowid);
    const userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as unknown as DbUserRow;
    const user = sanitizeUser(userRow);
    const token = signAuthToken({
      uid: user.id,
      email: user.email,
      role: user.role,
      sv: Number(userRow.session_version ?? 1),
    });

    setSessionCookie(req, res, token);
    logAuthEvent(email, 'email', 'register', 'success', user.id, 'New reader account registered');
    createAdminNotification('registration', 'New User Registered', `${fullName} (${email}) created a reader account.`);
    emitLiveActivity({
      type: 'registration',
      title: 'New user registered',
      actor: email,
      detail: `${fullName} joined via email`,
    });

    void sendWelcomeEmail(fullName, email);

    res.status(201).json({ user, token });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to complete registration right now.' });
  }
});

function timingSafeSecretEquals(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

authRouter.post('/login', authAttemptLimiter, (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const adminPortal = Boolean(req.body?.adminPortal);

    if (!isValidEmail(email) || !password || password.length > 128) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    if (adminPortal && !isEmailAllowlistedAdmin(email)) {
      logAuthEvent(email, 'email', 'failed_auth', 'failure', null, 'Blocked non-admin email at Administrator Sign-In portal');
      createAdminNotification(
        'security',
        'Unauthorized Admin Portal Attempt',
        `Rejected non-administrator sign-in attempt by ${email}.`
      );
      return res.status(403).json({
        error: `Administrator access is restricted exclusively to ${PRIMARY_ADMIN_EMAIL}.`,
      });
    }

    const envAdminPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
    const isAllowedAdmin = isEmailAllowlistedAdmin(email);
    let userRow = db.prepare(`SELECT * FROM users WHERE lower(email) = lower(?)`).get(email) as unknown as DbUserRow | undefined;

    if (!userRow && isAllowedAdmin && envAdminPass && timingSafeSecretEquals(password, envAdminPass)) {
      const passwordHash = hashPassword(password);
      const inserted = db
        .prepare(
          `INSERT INTO users (full_name, email, password_hash, role, provider, status, email_verified, session_version, last_login_at)
           VALUES ('Mohammed Nizam', ?, ?, 'admin', 'email', 'active', 1, 1, datetime('now'))`
        )
        .run(PRIMARY_ADMIN_EMAIL, passwordHash);
      userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(Number(inserted.lastInsertRowid)) as unknown as DbUserRow;
    } else if (userRow && !userRow.password_hash && isAllowedAdmin && envAdminPass && timingSafeSecretEquals(password, envAdminPass)) {
      const passwordHash = hashPassword(password);
      db.prepare(
        `UPDATE users SET password_hash = ?, role = 'admin', email_verified = 1, status = 'active', last_login_at = datetime('now') WHERE id = ?`
      ).run(passwordHash, userRow.id);
      userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userRow.id) as unknown as DbUserRow;
    } else {
      if (!userRow || !verifyPassword(password, userRow.password_hash)) {
        logAuthEvent(email, 'email', 'failed_auth', 'failure', userRow?.id ?? null, 'Invalid email or password');
        if (isAllowedAdmin) {
          createAdminNotification(
            'security',
            'Failed Administrator Sign-In',
            `An unsuccessful sign-in attempt was recorded for ${email}.`
          );
        }
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      if (userRow.status === 'suspended') {
        logAuthEvent(email, 'email', 'failed_auth', 'failure', userRow.id, 'Attempted sign-in on suspended account');
        return res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      }
      const enforcedRole = isAllowedAdmin ? 'admin' : 'user';
      db.prepare(`UPDATE users SET role = ?, last_login_at = datetime('now') WHERE id = ?`).run(enforcedRole, userRow.id);
      userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userRow.id) as unknown as DbUserRow;
    }

    const user = sanitizeUser(userRow);
    const token = signAuthToken({
      uid: user.id,
      email: user.email,
      role: user.role,
      sv: Number(userRow.session_version ?? 1),
    });

    setSessionCookie(req, res, token);
    logAuthEvent(user.email, 'email', 'login', 'success', user.id, 'Signed in with email and password');
    emitLiveActivity({
      type: 'login',
      title: 'User signed in',
      actor: user.email,
      detail: `Signed in via email (${user.role})`,
    });

    res.json({ user, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

authRouter.post('/admin/claim', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  logAuthEvent(email || 'unknown', 'email', 'failed_auth', 'failure', null, 'Blocked unauthenticated admin claim request');
  return res.status(403).json({
    error: `Unauthenticated admin initialization is disabled. Please sign in with verified Google account ${PRIMARY_ADMIN_EMAIL}.`,
  });
});

authRouter.post('/logout', optionalAuth, (req: AuthenticatedRequest, res) => {
  if (req.authUser) {
    logAuthEvent(req.authUser.email, req.authUser.provider, 'logout', 'success', req.authUser.id, 'User signed out');
    emitLiveActivity({
      type: 'logout',
      title: 'User signed out',
      actor: req.authUser.email,
      detail: 'Session ended cleanly',
    });
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.post('/forgot-password', resetRequestLimiter, async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const mailerReady = isServerMailerConfigured();
    const user = db.prepare(`SELECT id, full_name, email, status FROM users WHERE lower(email) = lower(?)`).get(email) as
      | { id: number; full_name: string; email: string; status: string }
      | undefined;

    if (user && user.status === 'active') {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 30).toISOString();

      runInTransaction(() => {
        db.prepare(`UPDATE password_resets SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL`).run(user.id);
        db.prepare(`INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)`).run(
          user.id,
          tokenHash,
          expiresAt
        );
      });

      const resetUrl = `${getBaseAppUrl(req)}/reset-password?token=${encodeURIComponent(rawToken)}`;
      if (mailerReady) {
        await sendPasswordResetEmail(user.email, user.full_name, resetUrl);
      }

      logAuthEvent(email, 'email', 'password_reset', 'success', user.id, 'Password reset token generated');
    } else {
      logAuthEvent(email, 'email', 'password_reset', 'failure', null, 'Password reset requested for unknown or suspended email');
    }

    res.json({
      ok: true,
      emailDeliveryConfigured: mailerReady,
      message: mailerReady
        ? 'If an account matches that email, password reset instructions have been sent.'
        : 'Reset request logged securely, but outbound SMTP (GMAIL_USER / GMAIL_APP_PASSWORD or SMTP_HOST) is not configured yet to send emails.',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

authRouter.post('/reset-password', resetRequestLimiter, (req, res) => {
  try {
    const token = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!token) {
      return res.status(400).json({ error: 'A valid reset token is required.' });
    }
    const pwCheck = isValidPasswordInput(newPassword);
    if (!pwCheck.valid) {
      return res.status(400).json({ error: pwCheck.message });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const resetRow = db
      .prepare(`SELECT id, user_id, expires_at FROM password_resets WHERE token_hash = ? AND used_at IS NULL`)
      .get(tokenHash) as { id: number; user_id: number; expires_at: string } | undefined;

    if (!resetRow || new Date(resetRow.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'Reset token is invalid or has expired.' });
    }

    const passwordHash = hashPassword(newPassword);
    runInTransaction(() => {
      db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(passwordHash, resetRow.user_id);
      invalidateUserSessions(resetRow.user_id);
      db.prepare(`UPDATE password_resets SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL`).run(
        resetRow.user_id
      );
    });

    clearSessionCookie(req, res);
    const user = db.prepare(`SELECT email FROM users WHERE id = ?`).get(resetRow.user_id) as { email: string } | undefined;
    if (user) {
      logAuthEvent(user.email, 'email', 'password_reset', 'success', resetRow.user_id, 'Password updated and sessions rotated via reset token');
    }

    res.json({ ok: true, message: 'Your password has been updated. Please sign in with your new password.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

// Standalone Google OAuth initiation (only when GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET are configured)
authRouter.get('/oauth/google/start', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return res.status(503).json({
      error: 'Standalone Google OAuth is not configured on this server (use Firebase Google Sign-In or set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET).',
      missingEnv: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    });
  }

  const state = storeOAuthState('google', String(req.query.redirect || '/account'));
  const callbackUri = `${getBaseAppUrl(req)}/api/auth/oauth/google/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });

  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

authRouter.get('/oauth/google/callback', async (req, res) => {
  try {
    const code = String(req.query.code || '');
    const state = String(req.query.state || '');
    const savedState = oauthStates.get(state);
    oauthStates.delete(state);

    if (!code || !savedState || savedState.provider !== 'google' || Date.now() > savedState.exp) {
      return res.redirect('/account?authError=Invalid+OAuth+state');
    }

    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      return res.redirect('/account?authError=Google+OAuth+configuration+incomplete');
    }

    const callbackUri = `${getBaseAppUrl(req)}/api/auth/oauth/google/callback`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: callbackUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      logAuthEvent('unknown', 'google', 'failed_auth', 'failure', null, 'Google token exchange failed');
      return res.redirect('/account?authError=Google+authentication+failed');
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userInfoRes.ok) {
      return res.redirect('/account?authError=Unable+to+fetch+Google+profile');
    }

    const profile = (await userInfoRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.email || !profile.email_verified) {
      logAuthEvent(profile.email || 'unknown', 'google', 'failed_auth', 'failure', null, 'Unverified Google email');
      return res.redirect('/account?authError=Verified+Google+email+required');
    }

    const email = profile.email.toLowerCase();
    let userRow = db.prepare(`SELECT * FROM users WHERE lower(email) = lower(?)`).get(email) as unknown as DbUserRow | undefined;
    const isAdminAllowed = isEmailAllowlistedAdmin(email) && Boolean(profile.email_verified);
    const enforcedRole: 'admin' | 'user' = isAdminAllowed ? 'admin' : 'user';

    if (!userRow) {
      const inserted = db
        .prepare(
          `INSERT INTO users (full_name, email, role, provider, status, avatar_url, email_verified, session_version, last_login_at)
           VALUES (?, ?, ?, 'google', 'active', ?, 1, 1, datetime('now'))`
        )
        .run(profile.name || email.split('@')[0], email, enforcedRole, profile.picture || '');
      userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(Number(inserted.lastInsertRowid)) as unknown as DbUserRow;
    } else {
      if (userRow.status === 'suspended') {
        logAuthEvent(email, 'google', 'failed_auth', 'failure', userRow.id, 'Suspended account attempted Google sign-in');
        return res.redirect('/account?authError=Account+suspended');
      }
      db.prepare(
        `UPDATE users SET role = ?, email_verified = 1, avatar_url = COALESCE(NULLIF(avatar_url, ''), ?), last_login_at = datetime('now') WHERE id = ?`
      ).run(enforcedRole, profile.picture || '', userRow.id);
      userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userRow.id) as unknown as DbUserRow;
    }

    const user = sanitizeUser(userRow);
    const token = signAuthToken({
      uid: user.id,
      email: user.email,
      role: user.role,
      sv: Number(userRow.session_version ?? 1),
    });
    setSessionCookie(req, res, token);
    logAuthEvent(user.email, 'google', 'login', 'success', user.id, 'Signed in via Google OAuth');

    const dest =
      user.role === 'admin' && isAdminAllowed
        ? '/admin'
        : sanitizeRedirectPath(savedState.redirectTo, '/account');
    res.redirect(dest);
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    res.redirect('/account?authError=Google+OAuth+error');
  }
});

authRouter.post('/firebase', authAttemptLimiter, async (req, res) => {
  try {
    const idToken = String(req.body?.idToken || '').trim();
    const provider = req.body?.provider === 'apple' ? 'apple' : 'google';
    const adminPortal = Boolean(req.body?.adminPortal);
    if (!idToken) {
      return res.status(400).json({ error: 'Firebase ID token is required.' });
    }

    const fbCfg = getFirebaseServerConfig();
    if (!fbCfg?.apiKey) {
      return res.status(503).json({ error: 'Firebase Authentication is not configured on this server.' });
    }

    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbCfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupRes.ok) {
      logAuthEvent('unknown', provider, 'failed_auth', 'failure', null, 'Firebase ID token lookup rejected');
      return res.status(401).json({ error: 'Invalid or expired social sign-in credential.' });
    }

    const data = (await lookupRes.json()) as {
      users?: Array<{
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
        photoUrl?: string;
      }>;
    };

    const fbUser = data.users?.[0];
    const email = fbUser?.email?.trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ error: 'A verified email address is required from your sign-in provider.' });
    }
    const emailVerified = fbUser?.emailVerified === true;
    if (!emailVerified) {
      return res.status(403).json({ error: 'Please verify your email address with your sign-in provider first.' });
    }

    const isAdminAllowed = isEmailAllowlistedAdmin(email) && emailVerified;
    if (adminPortal && !isAdminAllowed) {
      logAuthEvent(email, provider, 'failed_auth', 'failure', null, `Blocked unauthorized ${provider} login on Administrator portal`);
      createAdminNotification(
        'security',
        'Unauthorized Admin Portal Attempt',
        `Rejected non-administrator ${provider} sign-in attempt by ${email}.`
      );
      return res.status(403).json({
        error: `Administrator access is strictly restricted to ${PRIMARY_ADMIN_EMAIL}. Signed-in account (${email}) is not authorized.`,
      });
    }

    const desiredRole: 'admin' | 'user' = isAdminAllowed ? 'admin' : 'user';
    let userRow = db.prepare(`SELECT * FROM users WHERE lower(email) = lower(?)`).get(email) as unknown as DbUserRow | undefined;

    if (!userRow) {
      const displayName = (fbUser?.displayName || email.split('@')[0] || 'Reader').trim();
      const inserted = db
        .prepare(
          `INSERT INTO users (full_name, email, role, provider, status, avatar_url, email_verified, session_version, last_login_at)
           VALUES (?, ?, ?, ?, 'active', ?, 1, 1, datetime('now'))`
        )
        .run(displayName, email, desiredRole, provider, fbUser?.photoUrl || '');
      userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(Number(inserted.lastInsertRowid)) as unknown as DbUserRow;
      createAdminNotification(
        'registration',
        `New ${provider === 'apple' ? 'Apple' : 'Google'} Sign-In`,
        `${displayName} (${email}) joined via ${provider}.`
      );
    } else {
      if (userRow.status === 'suspended') {
        logAuthEvent(email, provider, 'failed_auth', 'failure', userRow.id, `Suspended account attempted ${provider} sign-in`);
        return res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      }
      db.prepare(
        `UPDATE users
         SET role = ?, email_verified = 1,
             avatar_url = COALESCE(NULLIF(avatar_url, ''), ?),
             last_login_at = datetime('now')
         WHERE id = ?`
      ).run(desiredRole, fbUser?.photoUrl || '', userRow.id);
      userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userRow.id) as unknown as DbUserRow;
    }

    const user = sanitizeUser(userRow);
    const token = signAuthToken({
      uid: user.id,
      email: user.email,
      role: user.role,
      sv: Number(userRow.session_version ?? 1),
    });
    setSessionCookie(req, res, token);
    logAuthEvent(user.email, provider, 'login', 'success', user.id, `Signed in via ${provider}`);
    emitLiveActivity({
      type: 'login',
      title: `Signed in via ${provider === 'apple' ? 'Apple' : 'Google'}`,
      actor: user.email,
      detail: `${user.fullName} (${user.role})`,
    });

    res.json({ user, token });
  } catch (err) {
    console.error('Firebase auth exchange error:', err);
    res.status(500).json({ error: 'Unable to complete social sign-in right now.' });
  }
});

authRouter.get('/oauth/apple/start', (req, res) => {
  const clientId = process.env.APPLE_CLIENT_ID?.trim();
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const keyId = process.env.APPLE_KEY_ID?.trim();
  const privateKey = process.env.APPLE_PRIVATE_KEY?.trim();
  if (!clientId || !teamId || !keyId || !privateKey) {
    return res.status(503).json({
      error: 'Sign in with Apple is not configured yet.',
      missingEnv: ['APPLE_CLIENT_ID', 'APPLE_TEAM_ID', 'APPLE_KEY_ID', 'APPLE_PRIVATE_KEY'].filter(
        (key) => !process.env[key]?.trim()
      ),
    });
  }
  const state = storeOAuthState('apple', String(req.query.redirect || '/account'));
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${getBaseAppUrl(req)}/api/auth/oauth/apple/callback`,
    response_type: 'code id_token',
    response_mode: 'form_post',
    scope: 'name email',
    state,
  });
  res.redirect(`https://appleid.apple.com/auth/authorize?${params.toString()}`);
});

authRouter.post('/oauth/apple/callback', (_req, res) => {
  // Never blindly trust unverified form_post assertions unless full Apple credentials + JWKS verification are configured
  const status = getOAuthProviderStatus();
  if (!status.apple.configured) {
    return res.redirect('/account?authError=Sign+in+with+Apple+is+not+configured');
  }
  return res.redirect('/account?authError=Sign+in+with+Apple+requires+Firebase+or+verified+JWT+configuration');
});
