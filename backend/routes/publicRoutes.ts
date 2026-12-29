import { Router } from 'express';
import { getConfigurationDiagnostics } from '../config/env';
import { callGasAction, isGasBackendConfigured } from '../services/gasClient';

export const publicRouter = Router();

publicRouter.get('/public/dashboard', async (_req, res, next) => {
  try {
    const diag = getConfigurationDiagnostics();
    if (!diag.configured) {
      res.json({
        ok: true,
        data: {
          configured: false,
          connected: false,
          message: 'Google Spreadsheet belum dikonfigurasi.',
          tasks: [],
          statuses: [],
          needsBootstrap: false,
        },
      });
      return;
    }

    const gasData = await callGasAction<{
      connected: boolean;
      tasks: unknown[];
      statuses: unknown[];
      needsBootstrap: boolean;
    }>('getPublicDashboard');

    res.json({
      ok: true,
      data: {
        configured: true,
        connected: Boolean(gasData.connected),
        message: gasData.connected
          ? 'Terhubung ke Google Spreadsheet.'
          : 'Google Spreadsheet belum diinisialisasi.',
        tasks: Array.isArray(gasData.tasks) ? gasData.tasks : [],
        statuses: Array.isArray(gasData.statuses) ? gasData.statuses : [],
        needsBootstrap: Boolean(gasData.needsBootstrap),
      },
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/public/tasks/:taskId', async (req, res, next) => {
  try {
    if (!isGasBackendConfigured()) {
      res.status(503).json({
        ok: false,
        error: 'Google Spreadsheet belum dikonfigurasi.',
      });
      return;
    }

    const taskId = String(req.params.taskId || '').trim();
    if (!taskId) {
      res.status(400).json({ ok: false, error: 'ID tugas tidak valid.' });
      return;
    }

    const detail = await callGasAction<{ task: unknown; statuses: unknown[] }>('getTaskDetail', {
      taskId,
    });

    res.json({ ok: true, data: detail });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/public/teachers', async (_req, res, next) => {
  try {
    const teachers = await callGasAction('getTeachers');
    res.json({ ok: true, data: teachers });
  } catch (err) { next(err); }
});

publicRouter.get('/public/subjects', async (_req, res, next) => {
  try {
    const subjects = await callGasAction('getSubjects');
    res.json({ ok: true, data: subjects });
  } catch (err) { next(err); }
});

publicRouter.get('/public/academic-periods', async (_req, res, next) => {
  try {
    const periods = await callGasAction('getAcademicPeriods');
    res.json({ ok: true, data: periods });
  } catch (err) { next(err); }
});

publicRouter.get('/public/timetable', async (_req, res, next) => {
  try {
    const timetable = await callGasAction<Record<string, unknown> | null>('getTimetable');
    res.json({
      ok: true,
      data: timetable ? { ...timetable, imageUrl: `/api/public/timetable/image/${encodeURIComponent(String(timetable.timetableId))}` } : null,
    });
  } catch (err) { next(err); }
});

publicRouter.get('/public/timetable/image/:timetableId', async (req, res, next) => {
  try {
    const image = await callGasAction<{ mimeType: string; base64Data: string }>(
      'getTimetableImage', { timetableId: String(req.params.timetableId || '') }
    );
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(image.mimeType)) {
      res.status(502).json({ ok: false, error: 'Format gambar jadwal tidak didukung.' });
      return;
    }
    const buffer = Buffer.from(image.base64Data, 'base64');
    res.setHeader('Content-Type', image.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  } catch (err) { next(err); }
});

publicRouter.get('/public/timetable-entries', async (_req, res, next) => {
  try {
    const entries = await callGasAction('getTimetableEntries');
    res.json({ ok: true, data: entries });
  } catch (err) { next(err); }
});
