import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { db, PRIMARY_ADMIN_EMAIL, safeJsonParse } from './db.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

export function getFirebaseServerConfig(): { apiKey?: string; projectId?: string } | null {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      return JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

export function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) {
    if (process.env.NODE_ENV === 'production' && configured.length < 32) {
      console.warn('SECURITY WARNING: SESSION_SECRET should be at least 32 characters in production.');
    }
    return configured;
  }
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_EPHEMERAL_SESSION !== '1') {
    throw new Error('SESSION_SECRET environment variable must be configured in production.');
  }
  return EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, hex] = storedHash.split(':');
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export interface TokenPayload {
  uid: number;
  email: string;
  role: 'user' | 'admin';
  sv?: number;
  exp: number;
}

export function signAuthToken(
  payload: Omit<TokenPayload, 'exp'>,
  ttlMs = 1000 * 60 * 60 * 24 * 7
): string {
  const safeRole: 'user' | 'admin' =
    payload.role === 'admin' && isEmailAllowlistedAdmin(payload.email) ? 'admin' : 'user';
  const fullPayload: TokenPayload = {
    uid: payload.uid,
    email: payload.email,
    role: safeRole,
    sv: typeof payload.sv === 'number' ? payload.sv : 1,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.uid || !payload.exp || Date.now() > payload.exp) return null;
    return {
      ...payload,
      role: payload.role === 'admin' && isEmailAllowlistedAdmin(payload.email) ? 'admin' : 'user',
    };
  } catch {
    return null;
  }
}

export function invalidateUserSessions(userId: number): number {
  db.prepare(`UPDATE users SET session_version = COALESCE(session_version, 1) + 1 WHERE id = ?`).run(userId);
  const row = db.prepare(`SELECT session_version FROM users WHERE id = ?`).get(userId) as
    | { session_version: number }
    | undefined;
  return Number(row?.session_version ?? 1);
}

// Short-lived single-use SSE stream tickets (avoids exposing long-lived session JWTs in URL query params)
const sseTickets = new Map<string, { uid: number; exp: number }>();

export function issueAdminSseTicket(userId: number): string {
  const now = Date.now();
  for (const [k, v] of sseTickets.entries()) {
    if (now > v.exp) sseTickets.delete(k);
  }
  const ticket = crypto.randomBytes(24).toString('hex');
  sseTickets.set(ticket, { uid: userId, exp: now + 30_000 });
  return ticket;
}

export function consumeAdminSseTicket(ticket: string): number | null {
  const entry = sseTickets.get(ticket);
  if (!entry) return null;
  sseTickets.delete(ticket);
  if (Date.now() > entry.exp) return null;
  return entry.uid;
}

export function isEmailAllowlistedAdmin(email: string): boolean {
  return email.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
}

export function isPrimaryAdminClaimAvailable(): boolean {
  return false;
}

export function getOAuthProviderStatus() {
  const fbCfg = getFirebaseServerConfig();
  const hasFirebaseGoogle = Boolean(fbCfg?.apiKey && fbCfg?.projectId);
  const googleMissing: string[] = [];
  if (!hasFirebaseGoogle && !process.env.GOOGLE_CLIENT_ID?.trim()) googleMissing.push('GOOGLE_CLIENT_ID');
  if (!hasFirebaseGoogle && !process.env.GOOGLE_CLIENT_SECRET?.trim()) googleMissing.push('GOOGLE_CLIENT_SECRET');

  const appleMissing: string[] = [];
  if (!process.env.APPLE_CLIENT_ID?.trim()) appleMissing.push('APPLE_CLIENT_ID');
  if (!process.env.APPLE_TEAM_ID?.trim()) appleMissing.push('APPLE_TEAM_ID');
  if (!process.env.APPLE_KEY_ID?.trim()) appleMissing.push('APPLE_KEY_ID');
  if (!process.env.APPLE_PRIVATE_KEY?.trim()) appleMissing.push('APPLE_PRIVATE_KEY');

  return {
    email: true,
    google: {
      configured: hasFirebaseGoogle || googleMissing.length === 0,
      missingEnv: googleMissing,
    },
    apple: {
      configured: appleMissing.length === 0,
      missingEnv: appleMissing,
    },
    adminClaimAvailable: isPrimaryAdminClaimAvailable(),
    primaryAdminEmail: PRIMARY_ADMIN_EMAIL,
  };
}

export function logAuthEvent(
  email: string,
  provider: string,
  eventType: string,
  status: 'success' | 'failure',
  userId: number | null = null,
  details = ''
) {
  db.prepare(
    `INSERT INTO auth_events (user_id, email, provider, event_type, status, details) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(userId, email, provider, eventType, status, details);
}

export interface DbUserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash: string | null;
  role: 'user' | 'admin';
  provider: 'email' | 'google' | 'apple';
  status: 'active' | 'suspended';
  avatar_url: string;
  preferences_json: string;
  email_verified: number;
  session_version?: number;
  created_at: string;
  last_login_at: string | null;
}

export function sanitizeUser(row: DbUserRow) {
  const effectiveRole: 'user' | 'admin' =
    row.role === 'admin' && isEmailAllowlistedAdmin(row.email) ? 'admin' : 'user';
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: effectiveRole,
    provider: row.provider,
    status: row.status,
    avatarUrl: row.avatar_url,
    emailVerified: Boolean(row.email_verified),
    preferences: safeJsonParse(row.preferences_json, {}),
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}

export interface AuthenticatedRequest extends Request {
  authUser?: ReturnType<typeof sanitizeUser>;
}

export function extractAuthToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const parts = cookieHeader.split(';').map((p) => p.trim());
    for (const part of parts) {
      if (part.startsWith('dbs_session=')) {
        return decodeURIComponent(part.slice('dbs_session='.length));
      }
    }
  }
  return null;
}

function isTokenVersionCurrent(payload: TokenPayload, user: DbUserRow): boolean {
  const dbSv = Number(user.session_version ?? 1);
  const tokenSv = typeof payload.sv === 'number' ? payload.sv : 1;
  return tokenSv === dbSv;
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const token = extractAuthToken(req);
  if (token) {
    const payload = verifyAuthToken(token);
    if (payload) {
      const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(payload.uid) as DbUserRow | undefined;
      if (user && user.status === 'active' && isTokenVersionCurrent(payload, user)) {
        req.authUser = sanitizeUser(user);
      }
    }
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractAuthToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const payload = verifyAuthToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(payload.uid) as DbUserRow | undefined;
  if (!user) {
    return res.status(401).json({ error: 'Account not found' });
  }
  if (!isTokenVersionCurrent(payload, user)) {
    return res.status(401).json({ error: 'Session has been invalidated. Please sign in again.' });
  }
  if (user.status === 'suspended') {
    return res.status(403).json({ error: 'This account has been suspended' });
  }
  req.authUser = sanitizeUser(user);
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    const user = req.authUser;
    if (!user || user.role !== 'admin' || !isEmailAllowlistedAdmin(user.email)) {
      return res.status(403).json({ error: 'Administrator privileges required' });
    }
    next();
  });
}

export function setSessionCookie(req: Request, res: Response, token: string) {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `dbs_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 7}`,
  ];
  if (isSecure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response) {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = ['dbs_session=', 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isSecure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}
