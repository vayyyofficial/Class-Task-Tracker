import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import {
  MASTER_DATA,
  getActiveStudents,
  getAllInstructors,
  getInstructorsForSubject,
  getMasterDataStatus,
} from '../src/config/masterData.ts';
import type {
  ActivityLogRecord,
  AdminRole,
  AdminUserPublic,
  BackupResult,
  PdfExportResult,
  TaskRecord,
  TaskStatusRecord,
} from '../src/types/index.ts';
import {
  checkLoginRateLimit,
  clearFailedLogins,
  clearSessionCookie,
  extractSessionFromRequest,
  hashPassword,
  recordFailedLogin,
  requireAuth,
  requireSuperAdmin,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from './auth.ts';
import type { AuthenticatedRequest } from './auth.ts';
import {
  callGas,
  checkGoogleConnection,
  getGasConfig,
  getPublicDataCached,
  invalidatePublicCache,
  testAllConnections,
} from './gasClient.ts';

interface AdminRecordWithHash extends AdminUserPublic {
  passwordHash: string;
}

function isValidHttpUrl(url: string): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getClientRateKey(req: Request, username: string): string {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return `${ip}:${username.toLowerCase()}`;
}

export function createApiRouter() {
  const router = express.Router();

  /* ------------------------------------------------------------------------
   * PUBLIC CONNECTION & DASHBOARD ENDPOINTS (READ-ONLY)
   * ------------------------------------------------------------------------ */

  router.get('/health', (_req: Request, res: Response) => {
    const gas = getGasConfig();
    res.json({
      ok: true,
      gasConfigured: gas.configured,
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/connection/status', async (req: Request, res: Response) => {
    const session = extractSessionFromRequest(req);
    const gas = getGasConfig();
    const status = await checkGoogleConnection();

    const canViewDetails = session?.role === 'SUPER_ADMIN' || !gas.configured || !status.connected;
    if (!canViewDetails) {
      res.json({
        configured: status.configured,
        connected: status.connected,
        testedLive: status.testedLive,
        needsCodeUpdate: false,
        spreadsheetId: null,
        spreadsheetName: null,
        spreadsheetUrl: null,
        driveFolderId: null,
        driveFolderName: null,
        driveFolderUrl: null,
        error: null,
        actionRequired: null,
        checkedAt: status.checkedAt,
        matrix: status.matrix,
      });
      return;
    }

    res.json(status);
  });

  router.post('/connection/test-all', async (req: Request, res: Response) => {
    const session = extractSessionFromRequest(req);
    const gas = getGasConfig();
    const isSuperAdmin = session?.role === 'SUPER_ADMIN';

    if (!isSuperAdmin && gas.configured) {
      let allowInitialCheck = false;
      try {
        const authState = await callGas<{ adminCount: number; needsBootstrap: boolean }>('getAuthState');
        allowInitialCheck = Boolean(authState.needsBootstrap);
      } catch {
        allowInitialCheck = true;
      }

      if (!allowInitialCheck) {
        res.status(403).json({
          error: 'Akses ditolak. Hanya Super Admin yang dapat menjalankan pengujian koneksi penuh.',
        });
        return;
      }
    }

    const result = await testAllConnections();
    res.json(result);
  });

  router.get('/connection/gas-script', async (req: Request, res: Response) => {
    const session = extractSessionFromRequest(req);
    const gas = getGasConfig();
    const allowInitialSetup = !gas.configured;
    const isSuperAdmin = session?.role === 'SUPER_ADMIN';

    if (!isSuperAdmin && !allowInitialSetup) {
      const status = await checkGoogleConnection();
      if (status.connected) {
        res.status(403).json({ error: 'Akses ditolak. Kode Apps Script hanya tersedia untuk Super Admin.' });
        return;
      }
    }

    try {
      const candidatePaths = [path.resolve(process.cwd(), 'gas', 'Code.gs')];
      if (typeof import.meta !== 'undefined' && import.meta.url) {
        const currentDir = path.dirname(fileURLToPath(import.meta.url));
        candidatePaths.push(
          path.resolve(currentDir, '..', 'gas', 'Code.gs'),
          path.resolve(currentDir, '..', '..', 'gas', 'Code.gs')
        );
      }
      const scriptPath = candidatePaths.find((p) => fs.existsSync(p));
      if (!scriptPath) {
        res.status(404).json({ error: 'File script tidak ditemukan.' });
        return;
      }
      const content = fs.readFileSync(scriptPath, 'utf8');
      res.json({ code: content });
    } catch {
      res.status(404).json({ error: 'File script tidak ditemukan.' });
    }
  });

  router.get('/public/dashboard', async (_req: Request, res: Response) => {
    const masterDataStatus = getMasterDataStatus(MASTER_DATA);
    const gasConfig = getGasConfig();

    if (!gasConfig.configured) {
      res.json({
        connected: false,
        configured: false,
        connectionError: 'Data tugas kelas belum dapat dimuat saat ini.',
        masterDataStatus,
        tasks: [],
        statuses: [],
      });
      return;
    }

    try {
      const raw = await getPublicDataCached();
      const tasks = Array.isArray(raw.tasks) ? (raw.tasks as TaskRecord[]) : [];
      const statuses = Array.isArray(raw.statuses) ? (raw.statuses as TaskStatusRecord[]) : [];
      res.json({
        connected: true,
        configured: true,
        connectionError: null,
        masterDataStatus,
        tasks,
        statuses,
      });
    } catch {
      res.status(502).json({
        connected: false,
        configured: true,
        connectionError: 'Data tugas kelas belum dapat dimuat saat ini. Silakan coba lagi.',
        masterDataStatus,
        tasks: [],
        statuses: [],
      });
    }
  });

  /* ------------------------------------------------------------------------
   * ADMIN AUTHENTICATION (NO PUBLIC REGISTRATION)
   * ------------------------------------------------------------------------ */

  router.get('/auth/session', async (req: Request, res: Response) => {
    const session = extractSessionFromRequest(req);
    const gasConfig = getGasConfig();

    let needsBootstrap = false;
    if (gasConfig.configured) {
      try {
        const authState = await callGas<{ adminCount: number; needsBootstrap: boolean }>('getAuthState');
        needsBootstrap = Boolean(authState.needsBootstrap);
      } catch {
        needsBootstrap = false;
      }
    }

    if (!session) {
      res.json({ authenticated: false, needsBootstrap, admin: null });
      return;
    }

    // Verifikasi status aktif admin terbaru jika terhubung ke Sheets
    if (gasConfig.configured) {
      try {
        const latest = await callGas<AdminRecordWithHash | null>('findAdminByUsername', {
          username: session.username,
        });
        if (!latest || !latest.isActive) {
          clearSessionCookie(req, res);
          res.json({ authenticated: false, needsBootstrap, admin: null });
          return;
        }
        res.json({
          authenticated: true,
          needsBootstrap: false,
          admin: {
            adminId: latest.adminId,
            username: latest.username,
            fullName: latest.fullName,
            role: latest.role,
            isActive: latest.isActive,
            createdAt: latest.createdAt,
            lastLoginAt: latest.lastLoginAt,
            createdBy: latest.createdBy,
          },
        });
        return;
      } catch {
        // Jika Apps Script sementara tidak terjangkau, tetap kembalikan sesi terverifikasi HMAC
      }
    }

    res.json({
      authenticated: true,
      needsBootstrap: false,
      admin: {
        adminId: session.adminId,
        username: session.username,
        fullName: session.fullName,
        role: session.role,
        isActive: true,
        createdAt: '',
        lastLoginAt: '',
        createdBy: '',
      },
    });
  });

  router.post('/auth/bootstrap', async (req: Request, res: Response) => {
    const gasConfig = getGasConfig();
    if (!gasConfig.configured) {
      res.status(400).json({
        error: 'Hubungkan Google Apps Script terlebih dahulu sebelum mengaktivasi akun Super Admin.',
      });
      return;
    }

    const username = String(req.body?.username || '').trim();
    const fullName = String(req.body?.fullName || '').trim();
    const password = String(req.body?.password || '');

    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
      res.status(400).json({
        error: 'Username harus 3–32 karakter (hanya huruf, angka, titik, garis bawah, atau tanda hubung).',
      });
      return;
    }
    if (fullName.length < 2) {
      res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password minimal 8 karakter.' });
      return;
    }

    try {
      const passwordHash = hashPassword(password);
      const created = await callGas<AdminUserPublic>('createFirstSuperAdmin', {
        username,
        fullName,
        passwordHash,
      });

      const token = signSessionToken(created);
      setSessionCookie(req, res, token);
      res.status(201).json({ admin: created, token });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengaktivasi akun Super Admin pertama.',
      });
    }
  });

  router.post('/auth/login', async (req: Request, res: Response) => {
    const gasConfig = getGasConfig();
    if (!gasConfig.configured) {
      res.status(503).json({
        error: 'Google Apps Script belum terhubung. Selesaikan koneksi Google terlebih dahulu.',
      });
      return;
    }

    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    const rateKey = getClientRateKey(req, username);
    const rate = checkLoginRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(rate.retryAfterSeconds / 60)} menit.`,
      });
      return;
    }

    try {
      const record = await callGas<AdminRecordWithHash | null>('findAdminByUsername', { username });
      if (!record || !verifyPassword(password, record.passwordHash)) {
        recordFailedLogin(rateKey);
        res.status(401).json({ error: 'Username atau password salah.' });
        return;
      }

      if (!record.isActive) {
        res.status(403).json({ error: 'Akun admin ini telah dinonaktifkan oleh Super Admin.' });
        return;
      }

      clearFailedLogins(rateKey);
      await callGas('updateAdminLastLogin', { adminId: record.adminId }).catch(() => undefined);

      const adminPublic: AdminUserPublic = {
        adminId: record.adminId,
        username: record.username,
        fullName: record.fullName,
        role: record.role,
        isActive: record.isActive,
        createdAt: record.createdAt,
        lastLoginAt: new Date().toISOString(),
        createdBy: record.createdBy,
      };

      const token = signSessionToken(adminPublic);
      setSessionCookie(req, res, token);
      res.json({ admin: adminPublic, token });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memverifikasi login dengan Google Sheets.',
      });
    }
  });

  router.post('/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  /* ------------------------------------------------------------------------
   * PROTECTED ADMIN & SECRETARY ROUTES (TASKS, CHECKLIST, REPORTS)
   * ------------------------------------------------------------------------ */

  router.post('/tasks', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const title = String(req.body?.title || '').trim();
    const subjectId = String(req.body?.subjectId || '').trim();
    const teacherId = String(req.body?.teacherId || '').trim();
    const description = String(req.body?.description || '').trim();
    const sourceUrl = String(req.body?.sourceUrl || '').trim();
    const attachmentUrl = String(req.body?.attachmentUrl || '').trim();
    const createdAt = String(req.body?.createdAt || '').trim();
    const deadline = String(req.body?.deadline || '').trim();
    const status = String(req.body?.status || 'Active').trim();

    if (!title || title.length < 3) {
      res.status(400).json({ error: 'Nama tugas wajib diisi (minimal 3 karakter).' });
      return;
    }
    if (!MASTER_DATA.subjects.some((s) => s.id === subjectId)) {
      res.status(400).json({ error: 'Mata pelajaran tidak valid atau master data belum diisi.' });
      return;
    }
    const validSubjectInstructors = getInstructorsForSubject(subjectId, MASTER_DATA);
    if (!validSubjectInstructors.some((t) => t.id === teacherId)) {
      res.status(400).json({ error: 'Guru/pengajar tidak sesuai dengan mata pelajaran yang dipilih.' });
      return;
    }
    if (!deadline) {
      res.status(400).json({ error: 'Deadline tugas wajib diisi.' });
      return;
    }
    if (!isValidHttpUrl(sourceUrl) || !isValidHttpUrl(attachmentUrl)) {
      res.status(400).json({ error: 'Link sumber atau lampiran harus berupa URL http/https yang valid.' });
      return;
    }
    if (!['Active', 'Completed', 'Archived'].includes(status)) {
      res.status(400).json({ error: 'Status tugas tidak valid.' });
      return;
    }

    try {
      const created = await callGas<TaskRecord>('createTask', {
        title,
        subjectId,
        teacherId,
        description,
        sourceUrl,
        attachmentUrl,
        createdAt,
        deadline,
        status,
        studentIds: getActiveStudents(MASTER_DATA).map((s) => s.studentId),
        actorAdminId: req.admin!.adminId,
        actorName: req.admin!.fullName,
      });
      invalidatePublicCache();
      res.status(201).json({ task: created });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menyimpan tugas ke Google Sheets.',
      });
    }
  });

  router.put('/tasks/:taskId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const taskId = String(req.params.taskId || '').trim();
    const title = String(req.body?.title || '').trim();
    const subjectId = String(req.body?.subjectId || '').trim();
    const teacherId = String(req.body?.teacherId || '').trim();
    const description = String(req.body?.description || '').trim();
    const sourceUrl = String(req.body?.sourceUrl || '').trim();
    const attachmentUrl = String(req.body?.attachmentUrl || '').trim();
    const createdAt = req.body?.createdAt ? String(req.body.createdAt).trim() : undefined;
    const deadline = String(req.body?.deadline || '').trim();
    const status = String(req.body?.status || 'Active').trim();
    const expectedUpdatedAt = req.body?.expectedUpdatedAt ? String(req.body.expectedUpdatedAt) : undefined;

    if (!taskId) {
      res.status(400).json({ error: 'ID tugas tidak valid.' });
      return;
    }
    if (!title || title.length < 3) {
      res.status(400).json({ error: 'Nama tugas wajib diisi (minimal 3 karakter).' });
      return;
    }
    if (!MASTER_DATA.subjects.some((s) => s.id === subjectId)) {
      res.status(400).json({ error: 'Mata pelajaran tidak valid.' });
      return;
    }
    if (!getInstructorsForSubject(subjectId, MASTER_DATA).some((t) => t.id === teacherId)) {
      res.status(400).json({ error: 'Guru/pengajar tidak sesuai dengan mata pelajaran yang dipilih.' });
      return;
    }
    if (!deadline) {
      res.status(400).json({ error: 'Deadline tugas wajib diisi.' });
      return;
    }
    if (!isValidHttpUrl(sourceUrl) || !isValidHttpUrl(attachmentUrl)) {
      res.status(400).json({ error: 'URL sumber atau lampiran harus diawali http:// atau https://.' });
      return;
    }
    if (!['Active', 'Completed', 'Archived'].includes(status)) {
      res.status(400).json({ error: 'Status tugas tidak valid.' });
      return;
    }

    try {
      const updated = await callGas<TaskRecord>('updateTask', {
        taskId,
        title,
        subjectId,
        teacherId,
        description,
        sourceUrl,
        attachmentUrl,
        createdAt,
        deadline,
        status,
        expectedUpdatedAt,
        actorAdminId: req.admin!.adminId,
        actorName: req.admin!.fullName,
      });
      invalidatePublicCache();
      res.json({ task: updated });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memperbarui tugas di Google Sheets.',
      });
    }
  });

  router.post('/tasks/:taskId/archive', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const taskId = String(req.params.taskId || '').trim();
    if (!taskId) {
      res.status(400).json({ error: 'ID tugas tidak valid.' });
      return;
    }
    try {
      const result = await callGas('archiveTask', {
        taskId,
        actorAdminId: req.admin!.adminId,
      });
      invalidatePublicCache();
      res.json(result);
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Gagal mengarsipkan tugas.' });
    }
  });

  router.post('/tasks/:taskId/restore', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const taskId = String(req.params.taskId || '').trim();
    if (!taskId) {
      res.status(400).json({ error: 'ID tugas tidak valid.' });
      return;
    }
    try {
      const result = await callGas('restoreTask', {
        taskId,
        actorAdminId: req.admin!.adminId,
      });
      invalidatePublicCache();
      res.json(result);
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Gagal memulihkan tugas.' });
    }
  });

  router.delete('/tasks/:taskId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const taskId = String(req.params.taskId || '').trim();
    if (!taskId) {
      res.status(400).json({ error: 'ID tugas tidak valid.' });
      return;
    }
    try {
      const result = await callGas('deleteTask', {
        taskId,
        actorAdminId: req.admin!.adminId,
      });
      invalidatePublicCache();
      res.json(result);
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Gagal menghapus tugas.' });
    }
  });

  router.post(
    '/tasks/:taskId/students/:studentId/status',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const taskId = String(req.params.taskId || '').trim();
      const studentId = String(req.params.studentId || '').trim();
      const completionStatus = req.body?.completionStatus === 'Completed' ? 'Completed' : 'Pending';
      const notes = String(req.body?.notes || '').trim();

      const activeStudents = getActiveStudents(MASTER_DATA);
      const student = activeStudents.find((s) => s.studentId === studentId);
      if (!student) {
        res.status(400).json({ error: 'Siswa tidak ditemukan di master data.' });
        return;
      }

      try {
        const result = await callGas<TaskStatusRecord>('toggleStudentStatus', {
          taskId,
          studentId,
          studentName: student.fullName,
          completionStatus,
          notes,
          actorAdminId: req.admin!.adminId,
          actorName: req.admin!.fullName,
        });
        invalidatePublicCache();
        res.json({ statusRecord: result });
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Gagal menyimpan status siswa ke Google Sheets.',
        });
      }
    }
  );

  router.post('/tasks/:taskId/bulk-status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const taskId = String(req.params.taskId || '').trim();
    const completionStatus = req.body?.completionStatus === 'Completed' ? 'Completed' : 'Pending';
    const activeStudents = getActiveStudents(MASTER_DATA);

    if (activeStudents.length === 0) {
      res.status(400).json({ error: 'Daftar siswa pada src/config/masterData.ts masih kosong.' });
      return;
    }

    try {
      const result = await callGas('bulkUpdateTaskStatus', {
        taskId,
        studentIds: activeStudents.map((s) => s.studentId),
        completionStatus,
        actorAdminId: req.admin!.adminId,
        actorName: req.admin!.fullName,
      });
      invalidatePublicCache();
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memperbarui status massal di Google Sheets.',
      });
    }
  });

  router.post('/attachments/upload', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const fileName = String(req.body?.fileName || '').trim();
    const mimeType = String(req.body?.mimeType || '').trim();
    const base64Data = String(req.body?.base64Data || '').trim();
    const taskId = String(req.body?.taskId || '').trim();

    if (!fileName || !base64Data) {
      res.status(400).json({ error: 'File lampiran tidak boleh kosong.' });
      return;
    }
    if (base64Data.length > 7_000_000) {
      res.status(400).json({ error: 'Ukuran file maksimal 5 MB.' });
      return;
    }

    const allowedMimes = [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
      'text/plain',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    if (mimeType && !allowedMimes.includes(mimeType)) {
      res.status(400).json({ error: 'Tipe file tidak diizinkan. Gunakan PDF, gambar, atau dokumen Office.' });
      return;
    }

    try {
      const uploaded = await callGas<{ fileId: string; fileName: string; driveUrl: string }>('uploadAttachment', {
        fileName,
        mimeType,
        base64Data,
        taskId,
        actorAdminId: req.admin!.adminId,
      });
      res.status(201).json(uploaded);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal mengunggah lampiran ke Google Drive.',
      });
    }
  });

  /* ------------------------------------------------------------------------
   * PDF EXPORT VIA GOOGLE APPS SCRIPT + GOOGLE DRIVE
   * ------------------------------------------------------------------------ */

  function buildLookupMaps() {
    const subjectMap: Record<string, { code: string; name: string }> = {};
    for (const sub of MASTER_DATA.subjects) {
      subjectMap[sub.id] = { code: sub.code, name: sub.name };
    }
    const teacherMap: Record<string, string> = {};
    for (const t of getAllInstructors(MASTER_DATA)) {
      teacherMap[t.id] = t.name;
    }
    return { subjectMap, teacherMap };
  }

  router.post('/reports/task/:taskId/pdf', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const taskId = String(req.params.taskId || '').trim();
    if (!taskId) {
      res.status(400).json({ error: 'ID tugas tidak valid.' });
      return;
    }
    const { subjectMap, teacherMap } = buildLookupMaps();

    try {
      const result = await callGas<PdfExportResult>('exportTaskPdf', {
        taskId,
        className: MASTER_DATA.className,
        subjectMap,
        teacherMap,
        students: getActiveStudents(MASTER_DATA),
        actorAdminId: req.admin!.adminId,
      });
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal membuat laporan PDF tugas di Google Drive.',
      });
    }
  });

  router.post('/reports/all/pdf', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const { subjectMap, teacherMap } = buildLookupMaps();

    try {
      const result = await callGas<PdfExportResult>('exportAllTasksPdf', {
        className: MASTER_DATA.className,
        subjectMap,
        teacherMap,
        students: getActiveStudents(MASTER_DATA),
        actorAdminId: req.admin!.adminId,
      });
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal membuat laporan PDF seluruh tugas di Google Drive.',
      });
    }
  });

  /* ------------------------------------------------------------------------
   * SUPER ADMIN ONLY ROUTES (ACTIVITY LOG, ADMIN ACCOUNTS, BACKUP, INIT DB)
   * ------------------------------------------------------------------------ */

  router.get(
    '/admin/logs',
    requireAuth,
    requireSuperAdmin,
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        const [logs, admins] = await Promise.all([
          callGas<ActivityLogRecord[]>('getActivityLogs', { limit: 250 }),
          callGas<AdminUserPublic[]>('getAdmins'),
        ]);
        const adminById = new Map(admins.map((a) => [a.adminId, a.fullName || a.username]));
        const enriched = logs.map((log) => ({
          ...log,
          adminName: adminById.get(log.adminId) || log.adminId,
        }));
        res.json({ logs: enriched });
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Gagal mengambil Activity Log dari Google Sheets.',
        });
      }
    }
  );

  router.get(
    '/admin/users',
    requireAuth,
    requireSuperAdmin,
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        const admins = await callGas<AdminUserPublic[]>('getAdmins');
        res.json({ users: admins });
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Gagal mengambil daftar akun admin.',
        });
      }
    }
  );

  router.post(
    '/admin/users',
    requireAuth,
    requireSuperAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const username = String(req.body?.username || '').trim();
      const fullName = String(req.body?.fullName || '').trim();
      const role = String(req.body?.role || 'SECRETARY') as AdminRole;
      const password = String(req.body?.password || '');

      if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
        res.status(400).json({ error: 'Username harus 3–32 karakter (huruf, angka, ., _, -).' });
        return;
      }
      if (fullName.length < 2) {
        res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
        return;
      }
      if (role !== 'SUPER_ADMIN' && role !== 'SECRETARY') {
        res.status(400).json({ error: 'Role tidak valid.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password minimal 8 karakter.' });
        return;
      }

      try {
        const created = await callGas<AdminUserPublic>('createAdmin', {
          username,
          fullName,
          role,
          passwordHash: hashPassword(password),
          actorAdminId: req.admin!.adminId,
        });
        res.status(201).json({ user: created });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Gagal menambahkan akun admin baru.',
        });
      }
    }
  );

  router.patch(
    '/admin/users/:adminId',
    requireAuth,
    requireSuperAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const adminId = String(req.params.adminId || '').trim();
      const fullName = req.body?.fullName !== undefined ? String(req.body.fullName).trim() : undefined;
      const role = req.body?.role !== undefined ? (String(req.body.role) as AdminRole) : undefined;
      const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : undefined;
      const newPassword = req.body?.password ? String(req.body.password) : undefined;

      if (adminId === req.admin!.adminId && isActive === false) {
        res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
        return;
      }
      if (role !== undefined && role !== 'SUPER_ADMIN' && role !== 'SECRETARY') {
        res.status(400).json({ error: 'Role tidak valid.' });
        return;
      }
      if (newPassword !== undefined && newPassword.length < 8) {
        res.status(400).json({ error: 'Password baru minimal 8 karakter.' });
        return;
      }

      try {
        const updated = await callGas<AdminUserPublic>('updateAdmin', {
          adminId,
          fullName,
          role,
          isActive,
          passwordHash: newPassword ? hashPassword(newPassword) : undefined,
          actorAdminId: req.admin!.adminId,
        });
        res.json({ user: updated });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Gagal memperbarui akun admin.',
        });
      }
    }
  );

  router.post(
    '/admin/backup',
    requireAuth,
    requireSuperAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const backup = await callGas<BackupResult>('createBackup', {
          actorAdminId: req.admin!.adminId,
        });
        res.json({ backup });
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Gagal membuat backup Google Sheets ke Google Drive.',
        });
      }
    }
  );

  router.post(
    '/admin/init-db',
    requireAuth,
    requireSuperAdmin,
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        const status = await callGas('initDatabase');
        res.json({ status });
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Gagal menginisialisasi struktur Google Sheets.',
        });
      }
    }
  );

  return router;
}
