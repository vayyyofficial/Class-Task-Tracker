import express, { type NextFunction, type Request, type Response } from 'express';
import { requireAjaxHeader } from './middleware/authMiddleware';
import { adminRouter } from './routes/adminRoutes';
import { authRouter } from './routes/authRoutes';
import { healthRouter } from './routes/healthRoutes';
import { publicRouter } from './routes/publicRoutes';
import { setupRouter } from './routes/setupRoutes';
import { GasNotConfiguredError, GasRequestError } from './services/gasClient';

export function createApiApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '12mb' }));

  // Terapkan pengecekan header AJAX pada seluruh route /api state-changing
  app.use('/api', requireAjaxHeader);

  app.use('/api', healthRouter);
  app.use('/api', publicRouter);
  app.use('/api', authRouter);
  app.use('/api', setupRouter);
  app.use('/api', adminRouter);

  // Error handler terpusat untuk API
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof GasNotConfiguredError) {
      res.status(503).json({ ok: false, error: err.message });
      return;
    }
    if (err instanceof GasRequestError) {
      res.status(err.statusCode).json({ ok: false, error: err.message });
      return;
    }
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal server.';
    const status = message.toLowerCase().includes('wajib') || message.toLowerCase().includes('tidak valid')
      ? 400
      : 500;
    res.status(status).json({ ok: false, error: message });
  });

  return app;
}
