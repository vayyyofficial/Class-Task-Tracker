import type { NextFunction, Request, Response } from 'express';
import { verifySessionToken, type AdminRole } from '../services/authService';
import { callGasAction, isGasBackendConfigured } from '../services/gasClient';

export interface AuthenticatedAdmin {
  adminId: string;
  username: string;
  email: string;
  fullName: string;
  role: AdminRole;
  avatarUrl: string;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string;
  createdBy: string;
  mustChangePassword: boolean;
}

export interface AuthedRequest extends Request {
  admin?: AuthenticatedAdmin;
}

export function requireAjaxHeader(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const header = req.header('x-requested-with');
  if (header !== 'XMLHttpRequest') {
    res.status(403).json({
      ok: false,
      error: 'Permintaan tidak valid (header keamanan tidak ditemukan).',
    });
    return;
  }

  next();
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.header('authorization') || '';
  if (!auth.toLowerCase().startsWith('bearer ')) return null;
  const token = auth.slice(7).trim();
  return token || null;
}

export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ ok: false, error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' });
      return;
    }

    const claims = verifySessionToken(token);
    if (!claims) {
      res.status(401).json({ ok: false, error: 'Sesi login telah berakhir atau tidak valid.' });
      return;
    }

    if (!isGasBackendConfigured()) {
      res.status(503).json({ ok: false, error: 'Google Spreadsheet belum dikonfigurasi.' });
      return;
    }

    const admin = await callGasAction<AuthenticatedAdmin | null>('getAdminById', {
      adminId: claims.adminId,
    });

    if (!admin || !admin.isActive) {
      res.status(403).json({ ok: false, error: 'Akun pengelola tidak aktif atau tidak ditemukan.' });
      return;
    }

    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}

export function requirePasswordUpdated(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  if (req.admin?.mustChangePassword) {
    res.status(403).json({ ok: false, code: 'PASSWORD_CHANGE_REQUIRED', error: 'Ganti password awal sebelum menggunakan fitur pengelola.' });
    return;
  }
  next();
}

export function requireSuperAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.admin) {
    res.status(401).json({ ok: false, error: 'Autentikasi diperlukan.' });
    return;
  }
  if (req.admin.role !== 'SUPER_ADMIN') {
    res.status(403).json({ ok: false, error: 'Akses ditolak. Fitur ini khusus Super Admin.' });
    return;
  }
  next();
}
