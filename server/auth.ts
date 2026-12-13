import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { AdminUser, StaffPermission } from '../src/shared/types';
import { hasPermission } from '../src/shared/validators';

export interface AuthenticatedRequest extends Request {
  authUser?: AdminUser;
  sessionToken?: string;
}

const SESSION_COOKIE_NAME = 'artisan_admin_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
let ephemeralSigningKey: string | null = null;

function getSigningSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (!ephemeralSigningKey) ephemeralSigningKey = crypto.randomBytes(32).toString('hex');
  return ephemeralSigningKey;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function generateSessionToken(): { rawToken: string; tokenHash: string; expiresAt: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  return { rawToken, tokenHash, expiresAt };
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHmac('sha256', getSigningSecret()).update(rawToken).digest('hex');
}

export function setSessionCookie(res: Response, rawToken: string): void {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

export function extractTokenFromRequest(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return { token: null, viaCookie: false };

  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key === SESSION_COOKIE_NAME && val) {
      return { token: decodeURIComponent(val), viaCookie: true };
    }
  }
  return { token: null, viaCookie: false };
}

export function verifyCsrfIfCookieAuth(req: Request, viaCookie: boolean): boolean {
  if (!viaCookie) return true;
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

export function requireAuth(
  resolveSession: (tokenHash: string) => Promise<AdminUser | null>,
) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const { token, viaCookie } = extractTokenFromRequest(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!verifyCsrfIfCookieAuth(req, viaCookie)) {
      res.status(403).json({ error: 'Cross-site request validation failed.' });
      return;
    }
    const user = await resolveSession(hashSessionToken(token));
    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    req.authUser = user;
    req.sessionToken = token;
    next();
  };
}

export function requireRoleAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator permission required.' });
    return;
  }
  next();
}

export function requireStaffPermission(permission: StaffPermission) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser || !hasPermission(req.authUser, permission)) {
      res.status(403).json({ error: `Missing permission for ${permission}.` });
      return;
    }
    next();
  };
}
