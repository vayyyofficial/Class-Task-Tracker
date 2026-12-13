import { Router } from 'express';
import { getConfigurationDiagnostics } from '../config/env';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  const diag = getConfigurationDiagnostics();
  res.json({
    ok: true,
    service: 'Class Task Tracker API',
    backend: 'google-spreadsheet-apps-script',
    configured: diag.configured,
    timestamp: new Date().toISOString(),
  });
});
