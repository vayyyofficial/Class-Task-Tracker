import { Router } from 'express';
import { getConfigurationDiagnostics } from '../config/env';
import { extractBearerToken, type AuthenticatedAdmin } from '../middleware/authMiddleware';
import { verifySessionToken } from '../services/authService';
import { callGasAction, isGasBackendConfigured } from '../services/gasClient';
import { MASTER_DATA } from '../../src/config/masterData';

export const setupRouter = Router();

function initialMasterDataSeed() {
  return {
    teachers: [...MASTER_DATA.teachers, ...MASTER_DATA.teachingRoles].map((teacher) => ({
      teacherId: teacher.id, name: teacher.name, isPersonal: teacher.isPersonal,
    })),
    subjects: MASTER_DATA.subjects.map((subject) => ({
      subjectId: subject.id, code: subject.code, name: subject.name,
    })),
    teacherSubjects: MASTER_DATA.subjects.flatMap((subject) =>
      subject.instructorIds.map((teacherId) => ({ subjectId: subject.id, teacherId }))
    ),
  };
}

function buildUnconfiguredStatus() {
  const diag = getConfigurationDiagnostics();
  return {
    configured: false,
    connected: false,
    statusLabel: 'Not Configured',
    message: 'Google Spreadsheet belum dikonfigurasi.',
    env: {
      hasGasUrl: diag.hasGasUrl,
      hasGasSecret: diag.hasGasSecret,
      hasSessionSecret: diag.hasSessionSecret,
      gasUrlValid: diag.gasUrlValid,
      gasUrlMessage: diag.gasUrlMessage,
    },
    spreadsheetId: null,
    spreadsheetName: null,
    spreadsheetUrl: null,
    driveFolderId: null,
    driveFolderUrl: null,
    sheets: {
      Tasks: false,
      TaskStatus: false,
      ActivityLogs: false,
      Admins: false,
      Settings: false,
      Teachers: false,
      Subjects: false,
      TeacherSubjects: false,
      Timetable: false,
      AcademicPeriods: false,
    },
    allSheetsReady: false,
    stats: {
      tasksCount: 0,
      taskStatusCount: 0,
      activityLogsCount: 0,
      adminsCount: 0,
      settingsCount: 0,
      teachersCount: 0,
      subjectsCount: 0,
      teacherSubjectsCount: 0,
      timetableCount: 0,
      academicPeriodsCount: 0,
    },
    checkedAt: new Date().toISOString(),
  };
}

async function authorizeSetupAction(req: import('express').Request): Promise<{
  allowed: boolean;
  reason?: string;
  actor: { adminId: string; fullName: string };
}> {
  const token = extractBearerToken(req);
  if (token) {
    const claims = verifySessionToken(token);
    if (claims) {
      const admin = await callGasAction<AuthenticatedAdmin | null>('getAdminById', {
        adminId: claims.adminId,
      }).catch(() => null);
      if (admin && admin.isActive && admin.role === 'SUPER_ADMIN') {
        return {
          allowed: true,
          actor: { adminId: admin.adminId, fullName: admin.fullName },
        };
      }
      if (admin && admin.role !== 'SUPER_ADMIN') {
        return {
          allowed: false,
          reason: 'Hanya Super Admin yang dapat menginisialisasi atau menguji koneksi workspace.',
          actor: { adminId: 'SYSTEM', fullName: 'System' },
        };
      }
    }
  }

  // Izinkan inisialisasi pertama hanya jika belum ada akun admin atau spreadsheet belum siap
  const diag = await callGasAction<{ stats?: { adminsCount?: number }; connected?: boolean }>(
    'getStatus'
  ).catch(() => null);

  if (!diag || !diag.connected || (diag.stats?.adminsCount ?? 0) === 0) {
    return {
      allowed: true,
      actor: { adminId: 'SETUP_WIZARD', fullName: 'Initial Setup' },
    };
  }

  return {
    allowed: false,
    reason: 'Silakan login sebagai Super Admin untuk menjalankan ulang inisialisasi database.',
    actor: { adminId: 'SYSTEM', fullName: 'System' },
  };
}

setupRouter.get('/setup/status', async (req, res) => {
  const envDiag = getConfigurationDiagnostics();
  if (!envDiag.configured) {
    res.json({ ok: true, data: buildUnconfiguredStatus() });
    return;
  }

  try {
    let isSuperAdmin = false;
    const token = extractBearerToken(req);
    if (token) {
      const claims = verifySessionToken(token);
      if (claims && claims.role === 'SUPER_ADMIN') {
        const admin = await callGasAction<AuthenticatedAdmin | null>('getAdminById', {
          adminId: claims.adminId,
        }).catch(() => null);
        isSuperAdmin = Boolean(admin && admin.isActive && admin.role === 'SUPER_ADMIN');
      }
    }

    const gasStatus = await callGasAction<Record<string, unknown>>('getStatus');
    const connected = Boolean(gasStatus.connected);
    const sanitizedStatus = isSuperAdmin
      ? gasStatus
      : {
          ...gasStatus,
          spreadsheetId: null,
          spreadsheetName: null,
          spreadsheetUrl: null,
          driveFolderId: null,
          driveFolderUrl: null,
        };

    res.json({
      ok: true,
      data: {
        ...sanitizedStatus,
        configured: true,
        connected,
        statusLabel: connected ? 'Connected' : 'Needs Initialization',
        message: connected
          ? 'Terhubung ke Google Spreadsheet & Google Drive.'
          : 'Google Apps Script terjangkau, namun Google Spreadsheet perlu diinisialisasi.',
        env: {
          hasGasUrl: envDiag.hasGasUrl,
          hasGasSecret: envDiag.hasGasSecret,
          hasSessionSecret: envDiag.hasSessionSecret,
          gasUrlValid: envDiag.gasUrlValid,
          gasUrlMessage: envDiag.gasUrlMessage,
        },
      },
    });
  } catch (err) {
    res.json({
      ok: true,
      data: {
        ...buildUnconfiguredStatus(),
        configured: true,
        connected: false,
        statusLabel: 'Connection Error',
        message: 'Data sistem belum dapat dimuat. Silakan coba kembali.',
      },
    });
  }
});

setupRouter.post('/setup/test', async (req, res) => {
  if (!isGasBackendConfigured()) {
    res.status(503).json({
      ok: false,
      error: 'Google Spreadsheet belum dikonfigurasi.',
    });
    return;
  }

  try {
    const authCheck = await authorizeSetupAction(req);
    if (!authCheck.allowed) {
      res.status(403).json({ ok: false, error: authCheck.reason });
      return;
    }

    const gasStatus = await callGasAction<Record<string, unknown>>('getStatus', {}, authCheck.actor);
    const envDiag = getConfigurationDiagnostics();
    res.json({
      ok: true,
      data: {
        ...gasStatus,
        configured: true,
        statusLabel: gasStatus.connected ? 'Connected' : 'Needs Initialization',
        message: gasStatus.connected
          ? 'Tes koneksi Google Spreadsheet berhasil.'
          : 'Endpoint GAS aktif, jalankan Initialize Database untuk membuat sheet.',
        env: {
          hasGasUrl: envDiag.hasGasUrl,
          hasGasSecret: envDiag.hasGasSecret,
          hasSessionSecret: envDiag.hasSessionSecret,
          gasUrlValid: envDiag.gasUrlValid,
          gasUrlMessage: envDiag.gasUrlMessage,
        },
      },
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Tes koneksi Google Apps Script gagal.',
    });
  }
});

setupRouter.post('/setup/initialize', async (req, res) => {
  if (!isGasBackendConfigured()) {
    res.status(503).json({
      ok: false,
      error: 'Google Spreadsheet belum dikonfigurasi.',
    });
    return;
  }

  try {
    const authCheck = await authorizeSetupAction(req);
    if (!authCheck.allowed) {
      res.status(403).json({ ok: false, error: authCheck.reason });
      return;
    }

    const initResult = await callGasAction<Record<string, unknown>>(
      'initializeDatabase',
      {
        masterData: initialMasterDataSeed(),
      },
      authCheck.actor
    );
    const freshStatus = await callGasAction<Record<string, unknown>>(
      'getStatus',
      {},
      authCheck.actor
    );
    const envDiag = getConfigurationDiagnostics();

    res.json({
      ok: true,
      data: {
        initialization: initResult,
        status: {
          ...freshStatus,
          configured: true,
          statusLabel: freshStatus.connected ? 'Connected' : 'Needs Initialization',
          message: 'Database Google Spreadsheet & folder Google Drive siap digunakan.',
          env: {
            hasGasUrl: envDiag.hasGasUrl,
            hasGasSecret: envDiag.hasGasSecret,
            hasSessionSecret: envDiag.hasSessionSecret,
            gasUrlValid: envDiag.gasUrlValid,
            gasUrlMessage: envDiag.gasUrlMessage,
          },
        },
      },
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menjalankan inisialisasi Google Spreadsheet.',
    });
  }
});

setupRouter.post('/setup/migrate', async (req, res) => {
  if (!isGasBackendConfigured()) {
    res.status(503).json({ ok: false, error: 'Google Spreadsheet belum dikonfigurasi.' });
    return;
  }
  try {
    const authCheck = await authorizeSetupAction(req);
    if (!authCheck.allowed) {
      res.status(403).json({ ok: false, error: authCheck.reason });
      return;
    }
    const migration = await callGasAction<Record<string, unknown>>(
      'migrateExistingDatabase', { masterData: initialMasterDataSeed() }, authCheck.actor
    );
    const status = await callGasAction<Record<string, unknown>>('getStatus', {}, authCheck.actor);
    res.json({ ok: true, data: { migration, status } });
  } catch (err) {
    res.status(502).json({ ok: false, error: err instanceof Error ? err.message : 'Migrasi schema Spreadsheet gagal.' });
  }
});
