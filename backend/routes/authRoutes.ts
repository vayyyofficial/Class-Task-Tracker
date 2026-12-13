import { Router } from 'express';
import {
  extractBearerToken,
  requireAuth,
  type AuthedRequest,
  type AuthenticatedAdmin,
} from '../middleware/authMiddleware';
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  hashPassword,
  recordFailedLoginAttempt,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from '../services/authService';
import { callGasAction, isGasBackendConfigured } from '../services/gasClient';

interface AdminAuthRow extends AuthenticatedAdmin {
  passwordHash: string;
}

export const authRouter = Router();

function toPublicAdmin(admin: AdminAuthRow | AuthenticatedAdmin): AuthenticatedAdmin {
  return {
    adminId: admin.adminId,
    username: admin.username,
    email: admin.email,
    fullName: admin.fullName,
    role: admin.role,
    avatarUrl: admin.avatarUrl || '',
    isActive: Boolean(admin.isActive),
    createdAt: admin.createdAt || '',
    lastLoginAt: admin.lastLoginAt || '',
    createdBy: admin.createdBy || '',
  };
}

authRouter.get('/auth/session', async (req, res, next) => {
  try {
    if (!isGasBackendConfigured()) {
      res.json({
        ok: true,
        data: {
          authenticated: false,
          needsBootstrap: false,
          admin: null,
          configured: false,
        },
      });
      return;
    }

    const bootstrapRes = await callGasAction<{ needsBootstrap: boolean }>('getAuthBootstrapStatus').catch(
      () => ({ needsBootstrap: false })
    );

    const token = extractBearerToken(req);
    if (!token) {
      res.json({
        ok: true,
        data: {
          authenticated: false,
          needsBootstrap: Boolean(bootstrapRes.needsBootstrap),
          admin: null,
          configured: true,
        },
      });
      return;
    }

    const claims = verifySessionToken(token);
    if (!claims) {
      res.json({
        ok: true,
        data: {
          authenticated: false,
          needsBootstrap: Boolean(bootstrapRes.needsBootstrap),
          admin: null,
          configured: true,
        },
      });
      return;
    }

    const admin = await callGasAction<AuthenticatedAdmin | null>('getAdminById', {
      adminId: claims.adminId,
    });

    if (!admin || !admin.isActive) {
      res.json({
        ok: true,
        data: {
          authenticated: false,
          needsBootstrap: Boolean(bootstrapRes.needsBootstrap),
          admin: null,
          configured: true,
        },
      });
      return;
    }

    res.json({
      ok: true,
      data: {
        authenticated: true,
        needsBootstrap: Boolean(bootstrapRes.needsBootstrap),
        admin: toPublicAdmin(admin),
        configured: true,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/auth/bootstrap', async (req, res, next) => {
  try {
    if (!isGasBackendConfigured()) {
      res.status(503).json({ ok: false, error: 'Google Spreadsheet belum dikonfigurasi.' });
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const fullName = String(req.body?.fullName || '').trim();
    const password = String(req.body?.password || '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Format email tidak valid.' });
      return;
    }
    if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
      res.status(400).json({
        ok: false,
        error: 'Username harus 3–32 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
      });
      return;
    }
    if (fullName.length < 2) {
      res.status(400).json({ ok: false, error: 'Nama lengkap minimal 2 karakter.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ ok: false, error: 'Password minimal 8 karakter.' });
      return;
    }

    const status = await callGasAction<{ needsBootstrap: boolean }>('getAuthBootstrapStatus');
    if (!status.needsBootstrap) {
      res.status(409).json({
        ok: false,
        error: 'Super Admin pertama sudah terdaftar. Silakan login menggunakan akun yang tersedia.',
      });
      return;
    }

    const passwordHash = hashPassword(password);
    const nowIso = new Date().toISOString();

    const created = await callGasAction<AuthenticatedAdmin>('createAdmin', {
      email,
      username,
      fullName,
      role: 'SUPER_ADMIN',
      passwordHash,
      isActive: true,
      lastLoginAt: nowIso,
      createdBy: 'BOOTSTRAP',
      isBootstrap: true,
    });

    const token = signSessionToken({
      adminId: created.adminId,
      username: created.username,
      role: created.role,
      fullName: created.fullName,
    });

    res.status(201).json({
      ok: true,
      data: {
        token,
        admin: toPublicAdmin(created),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/auth/login', async (req, res, next) => {
  try {
    if (!isGasBackendConfigured()) {
      res.status(503).json({ ok: false, error: 'Google Spreadsheet belum dikonfigurasi.' });
      return;
    }

    const identifier = String(req.body?.identifier || req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      res.status(400).json({ ok: false, error: 'Email/username dan password wajib diisi.' });
      return;
    }

    const rateKey = `${req.ip || 'unknown'}:${identifier}`;
    try {
      checkLoginRateLimit(rateKey);
    } catch (rateErr) {
      res.status(429).json({
        ok: false,
        error: rateErr instanceof Error ? rateErr.message : 'Terlalu banyak percobaan login.',
      });
      return;
    }

    const lookup = await callGasAction<{ admin: AdminAuthRow | null; needsBootstrap: boolean }>(
      'getAdminForAuth',
      { identifier }
    );

    if (!lookup.admin || !verifyPassword(password, lookup.admin.passwordHash)) {
      recordFailedLoginAttempt(rateKey);
      res.status(401).json({ ok: false, error: 'Email/username atau password salah.' });
      return;
    }

    if (!lookup.admin.isActive) {
      res.status(403).json({
        ok: false,
        error: 'Akun ini sedang dinonaktifkan oleh Super Admin.',
      });
      return;
    }

    clearLoginRateLimit(rateKey);
    const nowIso = new Date().toISOString();
    await callGasAction('updateAdmin', {
      adminId: lookup.admin.adminId,
      patch: { lastLoginAt: nowIso },
    }).catch(() => undefined);

    const token = signSessionToken({
      adminId: lookup.admin.adminId,
      username: lookup.admin.username,
      role: lookup.admin.role,
      fullName: lookup.admin.fullName,
    });

    res.json({
      ok: true,
      data: {
        token,
        admin: toPublicAdmin({ ...lookup.admin, lastLoginAt: nowIso }),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/auth/logout', (_req, res) => {
  res.json({ ok: true, data: { loggedOut: true } });
});

authRouter.post('/auth/change-password', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (newPassword.length < 8) {
      res.status(400).json({ ok: false, error: 'Password baru minimal 8 karakter.' });
      return;
    }

    if (currentPassword) {
      const lookup = await callGasAction<{ admin: AdminAuthRow | null }>('getAdminForAuth', {
        identifier: actor.email,
      });
      if (!lookup.admin || !verifyPassword(currentPassword, lookup.admin.passwordHash)) {
        res.status(400).json({ ok: false, error: 'Password saat ini tidak sesuai.' });
        return;
      }
    }

    const passwordHash = hashPassword(newPassword);
    await callGasAction(
      'updateAdmin',
      {
        adminId: actor.adminId,
        patch: { passwordHash },
      },
      { adminId: actor.adminId, fullName: actor.fullName }
    );

    res.json({ ok: true, data: { updated: true } });
  } catch (err) {
    next(err);
  }
});
