import { Router } from 'express';
import {
  MASTER_DATA,
  getActiveStudents,
} from '../../src/config/masterData';
import {
  requireAuth,
  requirePasswordUpdated,
  requireSuperAdmin,
  type AuthedRequest,
  type AuthenticatedAdmin,
} from '../middleware/authMiddleware';
import { hashPassword } from '../services/authService';
import { callGasAction } from '../services/gasClient';

export const adminRouter = Router();

adminRouter.use('/admin', requireAuth, requirePasswordUpdated);

adminRouter.get('/admin/teachers', async (_req, res, next) => {
  try { res.json({ ok: true, data: await callGasAction('getTeachers', { includeInactive: true }) }); }
  catch (err) { next(err); }
});

adminRouter.post('/admin/teachers', async (req: AuthedRequest, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const whatsapp = String(req.body?.whatsapp || '').replace(/[\s()-]/g, '');
    if (name.length < 2) { res.status(400).json({ ok: false, error: 'Nama guru minimal 2 karakter.' }); return; }
    if (whatsapp && !/^\+[1-9]\d{7,14}$/.test(whatsapp)) { res.status(400).json({ ok: false, error: 'Nomor WhatsApp harus berformat internasional, contoh +628123456789.' }); return; }
    const teacher = await callGasAction('createTeacher', { name, whatsapp, isPersonal: req.body?.isPersonal !== false }, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.status(201).json({ ok: true, data: teacher });
  } catch (err) { next(err); }
});

adminRouter.patch('/admin/teachers/:teacherId', async (req: AuthedRequest, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const whatsapp = String(req.body?.whatsapp || '').replace(/[\s()-]/g, '');
    if (name.length < 2) { res.status(400).json({ ok: false, error: 'Nama guru minimal 2 karakter.' }); return; }
    if (whatsapp && !/^\+[1-9]\d{7,14}$/.test(whatsapp)) { res.status(400).json({ ok: false, error: 'Nomor WhatsApp harus berformat internasional.' }); return; }
    const teacher = await callGasAction('updateTeacher', { teacherId: req.params.teacherId, patch: { name, whatsapp } }, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.json({ ok: true, data: teacher });
  } catch (err) { next(err); }
});

adminRouter.post('/admin/teachers/:teacherId/archive', async (req: AuthedRequest, res, next) => {
  try {
    const teacher = await callGasAction('archiveTeacher', { teacherId: req.params.teacherId }, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.json({ ok: true, data: teacher });
  } catch (err) { next(err); }
});

adminRouter.get('/admin/subjects', async (_req, res, next) => {
  try { res.json({ ok: true, data: await callGasAction('getSubjects', { includeInactive: true }) }); }
  catch (err) { next(err); }
});

adminRouter.post('/admin/subjects', async (req: AuthedRequest, res, next) => {
  try {
    const code = String(req.body?.code || '').trim();
    const name = String(req.body?.name || '').trim();
    const teacherIds = Array.isArray(req.body?.teacherIds) ? req.body.teacherIds.map(String) : [];
    if (code.length < 2 || name.length < 2) { res.status(400).json({ ok: false, error: 'Kode dan nama mapel wajib diisi.' }); return; }
    const subject = await callGasAction('createSubject', { code, name, teacherIds }, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.status(201).json({ ok: true, data: subject });
  } catch (err) { next(err); }
});

adminRouter.patch('/admin/subjects/:subjectId', async (req: AuthedRequest, res, next) => {
  try {
    const subject = req.body?.subject || {};
    if (String(subject.code || '').trim().length < 2 || String(subject.name || '').trim().length < 2) { res.status(400).json({ ok: false, error: 'Kode dan nama mapel wajib diisi.' }); return; }
    const result = await callGasAction('updateSubject', { subjectId: req.params.subjectId, subject }, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.json({ ok: true, data: result });
  } catch (err) { next(err); }
});

adminRouter.post('/admin/subjects/:subjectId/archive', async (req: AuthedRequest, res, next) => {
  try {
    const result = await callGasAction('archiveSubject', { subjectId: req.params.subjectId }, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.json({ ok: true, data: result });
  } catch (err) { next(err); }
});

adminRouter.get('/admin/academic-periods', async (_req, res, next) => {
  try { res.json({ ok: true, data: await callGasAction('getAcademicPeriods') }); }
  catch (err) { next(err); }
});

adminRouter.post('/admin/academic-periods', async (req: AuthedRequest, res, next) => {
  try {
    const period = req.body || {};
    if (!/^\d{4}\/\d{4}$/.test(String(period.academicYear || ''))) { res.status(400).json({ ok: false, error: 'Tahun ajaran harus berformat YYYY/YYYY.' }); return; }
    if (!['Gasal', 'Genap'].includes(String(period.semester || ''))) { res.status(400).json({ ok: false, error: 'Semester tidak valid.' }); return; }
    if (String(period.name || '').trim().length < 3) { res.status(400).json({ ok: false, error: 'Nama periode minimal 3 karakter.' }); return; }
    const saved = await callGasAction('saveAcademicPeriod', { period }, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.status(201).json({ ok: true, data: saved });
  } catch (err) { next(err); }
});

adminRouter.patch('/admin/academic-periods/:periodId', async (req: AuthedRequest, res, next) => {
  try {
    const period = req.body || {};
    if (!/^\d{4}\/\d{4}$/.test(String(period.academicYear || '')) || !['Gasal', 'Genap'].includes(String(period.semester || '')) || String(period.name || '').trim().length < 3) {
      res.status(400).json({ ok: false, error: 'Tahun ajaran, semester, atau nama periode tidak valid.' }); return;
    }
    const saved = await callGasAction('saveAcademicPeriod', { periodId: req.params.periodId, period }, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.json({ ok: true, data: saved });
  } catch (err) { next(err); }
});

adminRouter.post('/admin/academic-periods/:periodId/activate', async (req: AuthedRequest, res, next) => {
  try {
    const saved = await callGasAction('activateAcademicPeriod', { periodId: req.params.periodId }, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.json({ ok: true, data: saved });
  } catch (err) { next(err); }
});

adminRouter.post('/admin/timetable', async (req: AuthedRequest, res, next) => {
  try {
    const fileName = String(req.body?.fileName || '').trim().replace(/[\\/:*?"<>|]/g, '-').slice(0, 120);
    const mimeType = String(req.body?.mimeType || '');
    const base64Data = String(req.body?.base64Data || '');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) { res.status(400).json({ ok: false, error: 'Format jadwal harus PNG, JPG, JPEG, atau WebP.' }); return; }
    if (!base64Data || base64Data.length > 7_000_000) { res.status(400).json({ ok: false, error: 'File jadwal kosong atau melebihi batas 5 MB.' }); return; }
    const timetable = await callGasAction('saveTimetable', { fileName, mimeType, base64Data }, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.status(201).json({ ok: true, data: timetable });
  } catch (err) { next(err); }
});

adminRouter.delete('/admin/timetable', async (req: AuthedRequest, res, next) => {
  try {
    const result = await callGasAction('deleteTimetable', {}, { adminId: req.admin!.adminId, fullName: req.admin!.fullName });
    res.json({ ok: true, data: result });
  } catch (err) { next(err); }
});

const VALID_TIMETABLE_DAYS = new Set(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']);

function validateTimetableEntryBody(body: Record<string, unknown>) {
  const day = String(body.day || '').trim();
  const startTime = String(body.startTime || '').trim();
  const endTime = String(body.endTime || '').trim();
  const subjectId = String(body.subjectId || '').trim();
  const teacherId = String(body.teacherId || '').trim();

  if (!VALID_TIMETABLE_DAYS.has(day)) throw new Error('Hari jadwal tidak valid.');
  if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
    throw new Error('Jam mulai dan jam selesai wajib berformat HH:mm.');
  }
  if (startTime >= endTime) throw new Error('Jam mulai harus lebih awal daripada jam selesai.');
  if (!subjectId) throw new Error('Mata pelajaran wajib dipilih.');
  if (!teacherId) throw new Error('Guru pengajar wajib dipilih.');

  return { day, startTime, endTime, subjectId, teacherId };
}

adminRouter.post('/admin/timetable-entries', async (req: AuthedRequest, res, next) => {
  try {
    const payload = validateTimetableEntryBody((req.body || {}) as Record<string, unknown>);
    const saved = await callGasAction('saveTimetableEntry', payload, {
      adminId: req.admin!.adminId,
      fullName: req.admin!.fullName,
    });
    res.status(201).json({ ok: true, data: saved });
  } catch (err) { next(err); }
});

adminRouter.patch('/admin/timetable-entries/:entryId', async (req: AuthedRequest, res, next) => {
  try {
    const entryId = String(req.params.entryId || '').trim();
    if (!entryId) { res.status(400).json({ ok: false, error: 'ID jadwal wajib diisi.' }); return; }
    const payload = validateTimetableEntryBody((req.body || {}) as Record<string, unknown>);
    const saved = await callGasAction(
      'saveTimetableEntry',
      { entryId, ...payload },
      { adminId: req.admin!.adminId, fullName: req.admin!.fullName }
    );
    res.json({ ok: true, data: saved });
  } catch (err) { next(err); }
});

adminRouter.delete('/admin/timetable-entries/:entryId', async (req: AuthedRequest, res, next) => {
  try {
    const entryId = String(req.params.entryId || '').trim();
    if (!entryId) { res.status(400).json({ ok: false, error: 'ID jadwal wajib diisi.' }); return; }
    const result = await callGasAction(
      'deleteTimetableEntry',
      { entryId },
      { adminId: req.admin!.adminId, fullName: req.admin!.fullName }
    );
    res.json({ ok: true, data: result });
  } catch (err) { next(err); }
});

adminRouter.post('/admin/migrate-primary-super-admin', requireSuperAdmin, async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const result = await callGasAction<{ migrated: boolean; admin: AuthenticatedAdmin }>(
      'migratePrimarySuperAdmin',
      { adminId: actor.adminId },
      { adminId: actor.adminId, fullName: actor.fullName }
    );
    if (
      result.admin.adminId !== actor.adminId ||
      result.admin.username !== 'kajenter.35' ||
      result.admin.fullName !== 'Kajenter' ||
      Boolean(result.admin.email)
    ) {
      res.status(502).json({ ok: false, error: 'Hasil migrasi tidak cocok dengan identitas yang diharapkan.' });
      return;
    }
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
});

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
    periodId: '',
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

async function validateDynamicTaskReferences(subjectId: string, teacherId: string): Promise<void> {
  const [subjects, teachers] = await Promise.all([
    callGasAction<Array<{ subjectId: string; isActive: boolean; teacherIds: string[] }>>('getSubjects'),
    callGasAction<Array<{ teacherId: string; isActive: boolean }>>('getTeachers'),
  ]);
  const subject = subjects.find((item) => item.subjectId === subjectId && item.isActive);
  if (!subject) throw new Error('Mata pelajaran tidak aktif atau tidak ditemukan.');
  const teacher = teachers.find((item) => item.teacherId === teacherId && item.isActive);
  if (!teacher || !subject.teacherIds.includes(teacherId)) {
    throw new Error('Guru/pengajar tidak aktif atau tidak terdaftar pada mata pelajaran ini.');
  }
}

// CRUD Tugas
adminRouter.post('/admin/tasks', async (req: AuthedRequest, res, next) => {
  try {
    const actor = req.admin!;
    const validated = validateTaskPayload(req.body || {});
    await validateDynamicTaskReferences(validated.subjectId, validated.teacherId);
    const period = await callGasAction<{ periodId: string }>('getActiveAcademicPeriod');
    validated.periodId = period.periodId;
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
    await validateDynamicTaskReferences(validated.subjectId, validated.teacherId);
    const existing = await callGasAction<{ task: { periodId?: string } }>('getTaskDetail', { taskId });
    validated.periodId = existing.task.periodId || '';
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
    // The first account is the only Super Admin; all accounts created here are secretaries.
    const role = 'SECRETARY';
    const password = String(req.body?.password || '');

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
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
      mustChangePassword: true,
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
    const currentTarget = await callGasAction<AuthenticatedAdmin | null>('getAdminById', {
      adminId: targetAdminId,
    });
    if (!currentTarget) {
      res.status(404).json({ ok: false, error: 'Akun pengelola tidak ditemukan.' });
      return;
    }
    if (currentTarget.role === 'SUPER_ADMIN' && (req.body?.isActive === false || req.body?.role !== undefined)) {
      res.status(400).json({ ok: false, error: 'Identitas dan hak akses Super Admin utama tidak dapat diubah dari panel ini.' });
      return;
    }
    if (req.body?.fullName !== undefined) {
      patch.fullName = String(req.body.fullName).trim();
    }
    if (req.body?.avatarUrl !== undefined) {
      patch.avatarUrl = String(req.body.avatarUrl).trim();
    }
    if (actor.role === 'SUPER_ADMIN' && !isSelf) {
      if (req.body?.role !== undefined && currentTarget.role !== 'SUPER_ADMIN') {
        patch.role = 'SECRETARY';
      }
      if (req.body?.isActive !== undefined && currentTarget.role !== 'SUPER_ADMIN') {
        patch.isActive = Boolean(req.body.isActive);
      }
      if (req.body?.newPassword) {
        patch.passwordHash = hashPassword(String(req.body.newPassword));
        patch.mustChangePassword = true;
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

adminRouter.delete('/admin/users/:adminId', requireSuperAdmin, async (req: AuthedRequest, res, next) => {
  try {
    const result = await callGasAction<{ deleted: boolean; adminId: string }>(
      'deleteSecretary',
      { adminId: String(req.params.adminId || '') },
      { adminId: req.admin!.adminId, fullName: req.admin!.fullName }
    );
    res.json({ ok: true, data: result });
  } catch (err) { next(err); }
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
