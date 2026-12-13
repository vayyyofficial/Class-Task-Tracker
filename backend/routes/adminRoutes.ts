import { Router } from 'express';
import {
  MASTER_DATA,
  getActiveStudents,
  getInstructorsForSubject,
} from '../../src/config/masterData';
import {
  requireAuth,
  requireSuperAdmin,
  type AuthedRequest,
  type AuthenticatedAdmin,
} from '../middleware/authMiddleware';
import { hashPassword } from '../services/authService';
import { callGasAction } from '../services/gasClient';

export const adminRouter = Router();

adminRouter.use('/admin', requireAuth);

function validateTaskPayload(body: Record<string, unknown>) {
  const title = String(body.title || '').trim();
  const subjectId = String(body.subjectId || '').trim();
  const teacherId = String(body.teacherId || '').trim();
  const description = String(body.description || '').trim();
  const sourceUrl = String(body.sourceUrl || '').trim();
  const attachmentUrl = String(body.attachmentUrl || '').trim();
  const attachmentPath = String(body.attachmentPath || '').trim();
  const attachmentName = String(body.attachmentName || '').trim();
  const createdAt = String(body.createdAt || new Date().toISOString());
  const deadline = String(body.deadline || '').trim();
  const status = String(body.status || 'Active');

  if (title.length < 3) throw new Error('Nama tugas wajib diisi minimal 3 karakter.');
  if (!MASTER_DATA.subjects.some((s) => s.id === subjectId)) {
    throw new Error('Mata pelajaran tidak valid pada master data.');
  }
  const allowedInstructors = getInstructorsForSubject(subjectId, MASTER_DATA);
  if (!allowedInstructors.some((t) => t.id === teacherId)) {
    throw new Error('Guru/pengajar tidak sesuai dengan mata pelajaran yang dipilih.');
  }
  if (!deadline) throw new Error('Deadline tugas wajib diisi.');
  if (!['Active', 'Completed', 'Archived'].includes(status)) {
    throw new Error('Status tugas tidak valid.');
  }
  for (const [label, url] of [
    ['Link sumber', sourceUrl],
    ['URL lampiran', attachmentUrl],
  ] as const) {
    if (url) {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error(`${label} harus menggunakan http:// atau https://.`);
      }
    }
  }

  return {
    title,
    subjectId,
    teacherId,
    description,
    sourceUrl,
    attachmentUrl,
    attachmentPath,
    attachmentName,
    createdAt,
    deadline,
    status,
    expectedUpdatedAt: body.expectedUpdatedAt ? String(body.expectedUpdatedAt) : undefined,
  };
}

// CRUD Tugas
adminRouter.post('/admin/tasks', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const validated = validateTaskPayload(req.body || {});
    const studentIds = getActiveStudents(MASTER_DATA).map((s) => s.studentId);

    const created = await callGasAction(
      'createTask',
      { task: validated, studentIds },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/admin/tasks/:taskId', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const taskId = String(req.params.taskId || '').trim();
    const validated = validateTaskPayload(req.body || {});
    const updated = await callGasAction(
      'updateTask',
      { taskId, task: validated },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/admin/tasks/:taskId/archive', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const taskId = String(req.params.taskId || '').trim();
    const updated = await callGasAction(
      'archiveTask',
      { taskId },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/admin/tasks/:taskId/restore', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const taskId = String(req.params.taskId || '').trim();
    const updated = await callGasAction(
      'restoreTask',
      { taskId },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/admin/tasks/:taskId', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const taskId = String(req.params.taskId || '').trim();
    const result = await callGasAction(
      'deleteTask',
      { taskId },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
});

// Checklist Status Siswa
adminRouter.post('/admin/tasks/:taskId/status', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const taskId = String(req.params.taskId || '').trim();
    const studentId = String(req.body?.studentId || '').trim();
    const completionStatus = req.body?.completionStatus === 'Completed' ? 'Completed' : 'Pending';
    const notes = String(req.body?.notes || '').trim();

    if (!getActiveStudents(MASTER_DATA).some((s) => s.studentId === studentId)) {
      res.status(400).json({ ok: false, error: 'Siswa tidak terdaftar pada master data resmi.' });
      return;
    }

    const updated = await callGasAction(
      'toggleStudentStatus',
      { taskId, studentId, completionStatus, notes },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/admin/tasks/:taskId/status/bulk', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const taskId = String(req.params.taskId || '').trim();
    const completionStatus = req.body?.completionStatus === 'Completed' ? 'Completed' : 'Pending';
    const studentIds = getActiveStudents(MASTER_DATA).map((s) => s.studentId);

    const updated = await callGasAction(
      'bulkUpdateTaskStatus',
      { taskId, studentIds, completionStatus },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

// Google Drive Attachment Upload & Delete
adminRouter.post('/admin/drive/upload', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const fileName = String(req.body?.fileName || '').trim();
    const mimeType = String(req.body?.mimeType || 'application/octet-stream').trim();
    const base64Data = String(req.body?.base64Data || '').trim();

    if (!fileName || !base64Data) {
      res.status(400).json({ ok: false, error: 'Nama file dan isi file wajib dikirim.' });
      return;
    }

    const estimatedBytes = Math.ceil((base64Data.length * 3) / 4);
    if (estimatedBytes > 5.5 * 1024 * 1024) {
      res.status(400).json({ ok: false, error: 'Ukuran file maksimal 5 MB.' });
      return;
    }

    const uploaded = await callGasAction(
      'uploadAttachment',
      { fileName, mimeType, base64Data },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.status(201).json({ ok: true, data: uploaded });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/admin/drive/delete', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const fileId = String(req.body?.fileId || req.body?.path || '').trim();
    const result = await callGasAction(
      'deleteAttachment',
      { fileId },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
});

// Arsip Laporan PDF & Backup Google Drive
adminRouter.get('/admin/reports', async (req: AuthedRequest, res, next) => {
  try {
    const limit = Number(req.query.limit) || 25;
    const files = await callGasAction('getReportExports', { limit });
    res.json({ ok: true, data: files });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/admin/reports', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const fileName = String(req.body?.fileName || '').trim();
    const mimeType = String(req.body?.mimeType || 'application/pdf').trim();
    const base64Data = String(req.body?.base64Data || '').trim();
    const exportType = String(req.body?.exportType || 'TASK_PDF');
    const taskId = String(req.body?.taskId || '');

    if (!fileName || !base64Data) {
      res.status(400).json({ ok: false, error: 'File laporan PDF tidak boleh kosong.' });
      return;
    }

    const saved = await callGasAction(
      'saveReportExport',
      { fileName, mimeType, base64Data, exportType, taskId },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.status(201).json({ ok: true, data: saved });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/admin/reports/:fileId', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const fileId = String(req.params.fileId || '').trim();
    const result = await callGasAction(
      'deleteReportExport',
      { fileId },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
});

// Activity Logs (Khusus Super Admin)
adminRouter.get('/admin/logs', requireSuperAdmin, async (req: AuthedRequest, res, next) => {
  try {
    const limit = Number(req.query.limit) || 250;
    const logs = await callGasAction('getActivityLogs', { limit });
    res.json({ ok: true, data: logs });
  } catch (err) {
    next(err);
  }
});

// Manajemen Akun Admin (Khusus Super Admin)
adminRouter.get('/admin/users', requireSuperAdmin, async (_req, res, next) => {
  try {
    const users = await callGasAction<AuthenticatedAdmin[]>('getAdmins');
    res.json({ ok: true, data: users });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/admin/users', requireSuperAdmin, async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const email = String(req.body?.email || '').trim().toLowerCase();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const fullName = String(req.body?.fullName || '').trim();
    const role = req.body?.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY';
    const password = String(req.body?.password || '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Format email tidak valid.' });
      return;
    }
    if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
      res.status(400).json({ ok: false, error: 'Format username tidak valid.' });
      return;
    }
    if (fullName.length < 2) {
      res.status(400).json({ ok: false, error: 'Nama lengkap minimal 2 karakter.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ ok: false, error: 'Password awal minimal 8 karakter.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const created = await callGasAction<AuthenticatedAdmin>('createAdmin', {
      email,
      username,
      fullName,
      role,
      passwordHash,
      isActive: true,
      createdBy: actor.adminId,
      actorId: actor.adminId,
      actorName: actor.fullName,
      isBootstrap: false,
    });

    res.status(201).json({
      ok: true,
      data: {
        user: created,
        note: `Akun @${created.username} (${created.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Sekretaris'}) berhasil ditambahkan ke sheet Admins.`,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/admin/users/:adminId', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const targetAdminId = String(req.params.adminId || '').trim();
    const isSelf = actor.adminId === targetAdminId;

    if (!isSelf && actor.role !== 'SUPER_ADMIN') {
      res.status(403).json({ ok: false, error: 'Hanya Super Admin yang dapat mengubah akun lain.' });
      return;
    }

    const patch: Record<string, unknown> = {};
    if (req.body?.fullName !== undefined) {
      patch.fullName = String(req.body.fullName).trim();
    }
    if (req.body?.avatarUrl !== undefined) {
      patch.avatarUrl = String(req.body.avatarUrl).trim();
    }
    if (actor.role === 'SUPER_ADMIN' && !isSelf) {
      if (req.body?.role !== undefined) {
        patch.role = req.body.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY';
      }
      if (req.body?.isActive !== undefined) {
        patch.isActive = Boolean(req.body.isActive);
      }
      if (req.body?.newPassword) {
        patch.passwordHash = hashPassword(String(req.body.newPassword));
      }
    }

    const updated = await callGasAction<AuthenticatedAdmin>(
      'updateAdmin',
      { adminId: targetAdminId, patch },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

// Backup JSON ke Google Drive (Khusus Super Admin)
adminRouter.post('/admin/backup', requireSuperAdmin, async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const dashboardData = await callGasAction<{ tasks: unknown[]; statuses: unknown[] }>('getTasks');
    const logs = await callGasAction<unknown[]>('getActivityLogs', { limit: 1000 });
    const users = await callGasAction<AuthenticatedAdmin[]>('getAdmins');

    const backupPayload = {
      exportedAt: new Date().toISOString(),
      exportedBy: actor.fullName,
      schoolName: MASTER_DATA.schoolName,
      className: MASTER_DATA.className,
      masterDataSummary: {
        students: MASTER_DATA.students.length,
        teachers: MASTER_DATA.teachers.length,
        subjects: MASTER_DATA.subjects.length,
      },
      sheets: {
        Tasks: dashboardData.tasks,
        TaskStatus: dashboardData.statuses,
        ActivityLogs: logs,
        Admins: users,
      },
    };

    const jsonString = JSON.stringify(backupPayload, null, 2);
    const base64Data = Buffer.from(jsonString, 'utf8').toString('base64');
    const fileName = `Backup-ClassTaskTracker-${new Date().toISOString().slice(0, 10)}.json`;

    const saved = await callGasAction(
      'saveReportExport',
      {
        fileName,
        mimeType: 'application/json',
        base64Data,
        exportType: 'DATABASE_BACKUP',
      },
      { adminId: actor.adminId, fullName: actor.fullName }
    );

    res.status(201).json({ ok: true, data: saved });
  } catch (err) {
    next(err);
  }
});
