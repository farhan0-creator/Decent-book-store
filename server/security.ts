import type { NextFunction, Request, Response } from 'express';

export interface RateLimiterOptions {
  windowMs: number;
  maxAttempts: number;
  message: string;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const buckets = new Map<string, BucketEntry>();
  let ops = 0;

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
    const now = Date.now();
    ops += 1;
    if (ops % 200 === 0) {
      for (const [k, v] of buckets.entries()) {
        if (now > v.resetAt) buckets.delete(k);
      }
    }

    const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    const key = `${clientIp}:${req.baseUrl}${req.path}`;
    const existing = buckets.get(key);

    if (!existing || now > existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      return next();
    }

    existing.count += 1;
    if (existing.count > options.maxAttempts) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: options.message,
        retryAfterSeconds,
      });
    }

    return next();
  };
}

/**
 * Allows only relative same-site routes like "/account" or "/books/foo?x=1".
 * Blocks protocol-relative "//evil.com", full URLs, backslashes, and control characters.
 */
export function sanitizeRedirectPath(rawPath: string | undefined | null, fallback = '/account'): string {
  const candidate = String(rawPath || '').trim();
  if (!candidate) return fallback;
  if (!candidate.startsWith('/')) return fallback;
  if (candidate.startsWith('//') || candidate.startsWith('/\\')) return fallback;
  if (/[\r\n\t\0\\]/.test(candidate)) return fallback;
  try {
    const parsed = new URL(candidate, 'https://decentbookstore.local');
    if (parsed.origin !== 'https://decentbookstore.local') return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Validates image/link URLs saved into catalog records:
 * Permits relative "/..." paths and explicit http:/https: URLs, rejecting javascript:/vbscript:/data: scripts.
 */
export function isSafeAssetUrl(value: string | undefined | null, allowEmpty = true): boolean {
  const trimmed = String(value || '').trim();
  if (!trimmed) return allowEmpty;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !/[\r\n\t\0\\]/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidPasswordInput(password: string): { valid: boolean; message?: string } {
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 128) {
    return { valid: false, message: 'Password cannot exceed 128 characters.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must include at least one letter and one number.' };
  }
  return { valid: true };
}

export function isValidIndianPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return /^[6-9]\d{9}$/.test(digits);
  if (digits.length === 12 && digits.startsWith('91')) return /^[6-9]\d{9}$/.test(digits.slice(2));
  return digits.length >= 10 && digits.length <= 13;
}

export function isValidIndianPincode(pincode: string): boolean {
  return /^[1-9]\d{5}$/.test(pincode.trim());
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  // Never emit X-Frame-Options because AI Studio runs inside an embedded preview iframe
  res.setHeader(
    'Content-Security-Policy',
    "base-uri 'self'; object-src 'none'; form-action 'self' https://accounts.google.com https://appleid.apple.com"
  );
  next();
}

/**
 * Protects cookie-authenticated state-changing endpoints against cross-site request forgery
 * by ensuring browser Origin/Referer headers match the current host when present.
 */
export function verifyOriginForCookieMutations(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next();
  }

  const cookieHeader = String(req.headers.cookie || '');
  const hasSessionCookie = cookieHeader.includes('dbs_session=');
  const hasBearerAuth = String(req.headers.authorization || '').startsWith('Bearer ');
  if (!hasSessionCookie || hasBearerAuth) {
    return next();
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const sourceHeader = typeof origin === 'string' && origin ? origin : typeof referer === 'string' ? referer : '';
  if (!sourceHeader) {
    return next();
  }

  try {
    const sourceHost = new URL(sourceHeader).host.toLowerCase();
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    if (rawHost && sourceHost !== rawHost) {
      return res.status(403).json({ error: 'Cross-origin request blocked.' });
    }
  } catch {
    return res.status(403).json({ error: 'Invalid request origin.' });
  }

  return next();
}
