import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AdminRole, AdminUserPublic } from '../src/types/index.ts';

const SESSION_COOKIE_NAME = 'ctt_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 jam
const LOGIN_WINDOW_MS = 1000 * 60 * 15; // 15 menit
const MAX_LOGIN_ATTEMPTS = 5;

function stripSurroundingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function resolveSessionSigningKey(): string {
  const explicit = stripSurroundingQuotes(process.env.SESSION_SECRET || '');
  if (explicit) return explicit;
  const gasSecret = stripSurroundingQuotes(process.env.GAS_SHARED_SECRET || '');
  if (gasSecret) {
    return crypto
      .createHmac('sha256', gasSecret)
      .update('class-task-tracker:session-signing-key:v1')
      .digest('hex');
  }
  return crypto.randomBytes(32).toString('hex');
}

const SESSION_SIGNING_KEY = resolveSessionSigningKey();

interface SessionPayload {
  adminId: string;
  username: string;
  fullName: string;
  role: AdminRole;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  admin?: AdminUserPublic;
}

interface LoginAttemptRecord {
  count: number;
  resetAt: number;
}

const loginAttemptStore = new Map<string, LoginAttemptRecord>();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

export function signSessionToken(admin: AdminUserPublic): string {
  const payload: SessionPayload = {
    adminId: admin.adminId,
    username: admin.username,
    fullName: admin.fullName,
    role: admin.role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');

  try {
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.adminId || !payload.role || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || proto === 'https';
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function extractSessionFromRequest(req: Request): SessionPayload | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    const verified = verifySessionToken(bearer);
    if (verified) return verified;
  }

  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return verifySessionToken(cookieToken);
  }
  return null;
}

function verifyMutationCsrf(req: Request): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return true;
  }
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'XMLHttpRequest' || xrw === 'fetch') return true;

  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    try {
      const parsedOrigin = new URL(origin);
      return parsedOrigin.host === host;
    } catch {
      return false;
    }
  }
  return false;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!verifyMutationCsrf(req)) {
    res.status(403).json({ error: 'Permintaan ditolak karena validasi keamanan origin gagal.' });
    return;
  }

  const session = extractSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir. Silakan login kembali.' });
    return;
  }

  req.admin = {
    adminId: session.adminId,
    username: session.username,
    fullName: session.fullName,
    role: session.role,
    isActive: true,
    createdAt: '',
    lastLoginAt: '',
    createdBy: '',
  };
  next();
}

export function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.admin) {
    res.status(401).json({ error: 'Autentikasi diperlukan.' });
    return;
  }
  if (req.admin.role !== 'SUPER_ADMIN') {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini hanya tersedia untuk Super Admin.' });
    return;
  }
  next();
}

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const record = loginAttemptStore.get(key);
  if (!record || now > record.resetAt) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (record.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((record.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLogin(key: string): void {
  const now = Date.now();
  const existing = loginAttemptStore.get(key);
  if (!existing || now > existing.resetAt) {
    loginAttemptStore.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    existing.count += 1;
    loginAttemptStore.set(key, existing);
  }
}

export function clearFailedLogins(key: string): void {
  loginAttemptStore.delete(key);
}
