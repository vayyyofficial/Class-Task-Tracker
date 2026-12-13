import crypto from 'node:crypto';
import { getEnvConfig } from '../config/env';

export type AdminRole = 'SUPER_ADMIN' | 'SECRETARY';

export interface SessionPayload {
  adminId: string;
  username: string;
  role: AdminRole;
  fullName: string;
  iat: number;
  exp: number;
}

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 jam

function getSigningSecret(): string {
  const configured = getEnvConfig().sessionSecret;
  return configured || EPHEMERAL_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  if (password.length < 8) {
    throw new Error('Password minimal 8 karakter.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function signSessionToken(admin: {
  adminId: string;
  username: string;
  role: AdminRole;
  fullName: string;
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    adminId: admin.adminId,
    username: admin.username,
    role: admin.role,
    fullName: admin.fullName,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');

  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const raw = String(token || '').trim();
  const parts = raw.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encodedPayload)
      .digest();
    const providedSig = Buffer.from(signature, 'base64url');
    if (expectedSig.length !== providedSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, providedSig)) return null;

    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionPayload;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.adminId || !payload.exp || payload.exp < nowSec) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

// Rate limiter sederhana di memori per IP/identifier untuk login
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export function checkLoginRateLimit(key: string): void {
  const now = Date.now();
  const current = loginAttempts.get(key);
  if (!current || current.resetAt <= now) return;
  if (current.count >= 10) {
    throw new Error('Terlalu banyak percobaan login gagal. Silakan tunggu beberapa menit.');
  }
}

export function recordFailedLoginAttempt(key: string): void {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const current = loginAttempts.get(key);
  if (!current || current.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  current.count += 1;
}

export function clearLoginRateLimit(key: string): void {
  loginAttempts.delete(key);
}
