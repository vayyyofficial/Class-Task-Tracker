import { getConfigurationDiagnostics, getEnvConfig, validateGasWebAppUrl } from '../config/env';

export class GasNotConfiguredError extends Error {
  statusCode = 503;
  constructor(message = 'Google Spreadsheet belum dikonfigurasi.') {
    super(message);
    this.name = 'GasNotConfiguredError';
  }
}

export class GasRequestError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'GasRequestError';
    this.statusCode = statusCode;
  }
}

export interface GasActorContext {
  adminId: string;
  fullName: string;
}

interface GasEnvelope<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  timestamp?: string;
}

export function isGasBackendConfigured(): boolean {
  return getConfigurationDiagnostics().configured;
}

export async function callGasAction<T>(
  action: string,
  payload: Record<string, unknown> = {},
  actor?: GasActorContext
): Promise<T> {
  const env = getEnvConfig();
  const urlCheck = validateGasWebAppUrl(env.gasWebAppUrl);

  if (!urlCheck.valid || !env.gasApiSecret) {
    throw new GasNotConfiguredError('Google Spreadsheet belum dikonfigurasi.');
  }

  let response: Response;
  try {
    response = await fetch(urlCheck.normalizedUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        secret: env.gasApiSecret,
        action,
        payload,
        actor: actor || { adminId: 'SYSTEM', fullName: 'System' },
      }),
      redirect: 'follow',
      signal: AbortSignal.timeout(25000),
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Koneksi ke Google Apps Script gagal.';
    throw new GasRequestError(`Gagal menghubungi Google Apps Script: ${reason}`, 502);
  }

  const rawText = await response.text();
  let parsed: GasEnvelope<T>;
  try {
    parsed = JSON.parse(rawText) as GasEnvelope<T>;
  } catch {
    throw new GasRequestError(
      'Respons dari Google Apps Script bukan JSON valid. Pastikan Web App di-deploy dengan akses Anyone.',
      502
    );
  }

  if (!parsed.ok) {
    throw new GasRequestError(
      parsed.error || 'Permintaan ke Google Apps Script gagal.',
      parsed.status >= 400 && parsed.status < 600 ? parsed.status : 400
    );
  }

  return parsed.data as T;
}
