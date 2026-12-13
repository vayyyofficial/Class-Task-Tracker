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
