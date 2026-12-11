import type { GoogleConnectionMatrix, GoogleConnectionStatus } from '../src/types/index.ts';

interface GasResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

interface LiveTestSnapshot {
  configUrl: string;
  testedAt: string;
  sheetsWriteRead: boolean;
  driveWriteRead: boolean;
  pdfReady: boolean;
}

const PUBLIC_CACHE_TTL_MS = 5000;
let publicDataCache: CacheEntry<{ tasks: unknown[]; statuses: unknown[] }> | null = null;
let lastLiveTest: LiveTestSnapshot | null = null;

export function invalidatePublicCache(): void {
  publicDataCache = null;
}

function cleanEnvValue(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getGasConfig(): { url: string; secret: string; configured: boolean; validationError: string | null } {
  const url = cleanEnvValue(process.env.GAS_WEB_APP_URL);
  const secret = cleanEnvValue(process.env.GAS_SHARED_SECRET);

  if (!url || !secret) {
    return {
      url,
      secret,
      configured: false,
      validationError: !url && !secret
        ? 'GAS_WEB_APP_URL dan GAS_SHARED_SECRET belum diatur di Secrets server.'
        : !url
          ? 'GAS_WEB_APP_URL belum diatur di Secrets server.'
          : 'GAS_SHARED_SECRET belum diatur di Secrets server.',
    };
  }

  try {
    const parsed = new URL(url);
    const allowedHosts = ['script.google.com', 'script.googleusercontent.com'];
    if (parsed.protocol !== 'https:' || !allowedHosts.includes(parsed.hostname)) {
      return {
        url,
        secret,
        configured: false,
        validationError: 'GAS_WEB_APP_URL harus berupa URL HTTPS resmi dari script.google.com.',
      };
    }
  } catch {
    return {
      url,
      secret,
      configured: false,
      validationError: 'Format GAS_WEB_APP_URL tidak valid.',
    };
  }

  return { url, secret, configured: true, validationError: null };
}

export async function callGas<T = unknown>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const config = getGasConfig();
  if (!config.configured) {
    throw new Error(config.validationError || 'Koneksi Google Apps Script belum dikonfigurasi.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(config.url, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        secret: config.secret,
        action,
        payload,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Google Apps Script merespons HTTP ${response.status}. Pastikan Web App di-deploy dengan akses "Anyone".`);
    }

    const rawText = await response.text();
    let parsed: GasResponse<T>;
    try {
      parsed = JSON.parse(rawText) as GasResponse<T>;
    } catch {
      throw new Error('Respons dari Google Apps Script bukan JSON valid. Periksa izin deployment Web App.');
    }

    if (!parsed.ok) {
      throw new Error(parsed.error || 'Terjadi kesalahan pada Google Apps Script.');
    }

    return parsed.data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Permintaan ke Google Apps Script melebihi batas waktu (30 detik).');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function getPublicDataCached(): Promise<{ tasks: unknown[]; statuses: unknown[] }> {
  const now = Date.now();
  if (publicDataCache && publicDataCache.expiresAt > now) {
    return publicDataCache.value;
  }
  const data = await callGas<{ tasks: unknown[]; statuses: unknown[] }>('getPublicData');
  publicDataCache = {
    value: data,
    expiresAt: now + PUBLIC_CACHE_TTL_MS,
  };
  return data;
}

function buildUnconfiguredResult(validationError: string | null, checkedAt: string): GoogleConnectionStatus {
  return {
    configured: false,
    connected: false,
    testedLive: false,
    needsCodeUpdate: false,
    spreadsheetId: null,
    spreadsheetName: null,
    spreadsheetUrl: null,
    driveFolderId: null,
    driveFolderName: null,
    driveFolderUrl: null,
    error: validationError,
    actionRequired: 'Tambahkan GAS_WEB_APP_URL dan GAS_SHARED_SECRET pada Environment Variables server (AI Studio Secrets atau Netlify Environment Variables).',
    checkedAt,
    matrix: {
      appsScript: 'Error',
      googleSheets: 'Error',
      googleDrive: 'Error',
      databaseReadWrite: 'Error',
      pdfExport: 'Not Ready',
    },
  };
}

export async function checkGoogleConnection(): Promise<GoogleConnectionStatus> {
  const config = getGasConfig();
  const checkedAt = new Date().toISOString();

  if (!config.configured) {
    lastLiveTest = null;
    return buildUnconfiguredResult(config.validationError, checkedAt);
  }

  try {
    const status = await callGas<{
      connected: boolean;
      spreadsheetId: string;
      spreadsheetName: string;
      spreadsheetUrl: string;
      driveFolderId: string;
      driveFolderName: string;
      driveFolderUrl: string;
      checkedAt: string;
      lastLiveTest?: {
        testedAt?: string;
        sheetsWriteRead?: boolean;
        driveWriteRead?: boolean;
        pdfReady?: boolean;
      } | null;
      sheetStats?: {
        tasksCount: number;
        taskStatusCount: number;
        activityLogsCount: number;
        adminsCount: number;
      };
    }>('status');

    const hasSheets = Boolean(status.spreadsheetId);
    const hasDrive = Boolean(status.driveFolderId);
    const validMemLive = lastLiveTest && lastLiveTest.configUrl === config.url ? lastLiveTest : null;
    const validGasLive =
      status.lastLiveTest && status.lastLiveTest.testedAt
        ? {
            testedAt: status.lastLiveTest.testedAt,
            sheetsWriteRead: Boolean(status.lastLiveTest.sheetsWriteRead),
            driveWriteRead: Boolean(status.lastLiveTest.driveWriteRead),
            pdfReady: Boolean(status.lastLiveTest.pdfReady),
          }
        : null;
    const validLive = validMemLive || validGasLive;

    const matrix: GoogleConnectionMatrix = {
      appsScript: 'Connected',
      googleSheets: hasSheets ? 'Connected' : 'Error',
      googleDrive: hasDrive ? 'Connected' : 'Error',
      databaseReadWrite: validLive?.sheetsWriteRead ? 'Connected' : 'Error',
      pdfExport: validLive?.pdfReady ? 'Ready' : 'Not Ready',
    };

    return {
      configured: true,
      connected: Boolean(status.connected) && hasSheets && hasDrive,
      testedLive: Boolean(validLive?.sheetsWriteRead && validLive?.driveWriteRead && validLive?.pdfReady),
      needsCodeUpdate: false,
      spreadsheetId: status.spreadsheetId || null,
      spreadsheetName: status.spreadsheetName || null,
      spreadsheetUrl: status.spreadsheetUrl || null,
      driveFolderId: status.driveFolderId || null,
      driveFolderName: status.driveFolderName || null,
      driveFolderUrl: status.driveFolderUrl || null,
      error: validLive ? null : 'Uji tulis/baca dan PDF belum dijalankan pada sesi server ini.',
      actionRequired: validLive ? null : 'Klik tombol Test All Connections untuk memverifikasi baca/tulis dan ekspor PDF secara langsung.',
      checkedAt: validLive?.testedAt || status.checkedAt || checkedAt,
      matrix,
      sheetStats: status.sheetStats,
    };
  } catch (err) {
    lastLiveTest = null;
    const message = err instanceof Error ? err.message : 'Gagal terhubung ke Google Apps Script.';
    return {
      configured: true,
      connected: false,
      testedLive: false,
      needsCodeUpdate: false,
      spreadsheetId: null,
      spreadsheetName: null,
      spreadsheetUrl: null,
      driveFolderId: null,
      driveFolderName: null,
      driveFolderUrl: null,
      error: message,
      actionRequired: 'Periksa URL Web App, SHARED_SECRET di Script Properties, dan izin deployment "Anyone" pada Google Apps Script.',
      checkedAt,
      matrix: {
        appsScript: 'Error',
        googleSheets: 'Error',
        googleDrive: 'Error',
        databaseReadWrite: 'Error',
        pdfExport: 'Not Ready',
      },
    };
  }
}

export async function testAllConnections(): Promise<GoogleConnectionStatus> {
  const config = getGasConfig();
  const checkedAt = new Date().toISOString();

  if (!config.configured) {
    lastLiveTest = null;
    return buildUnconfiguredResult(config.validationError, checkedAt);
  }

  let statusData: {
    connected: boolean;
    spreadsheetId: string;
    spreadsheetName: string;
    spreadsheetUrl: string;
    driveFolderId: string;
    driveFolderName: string;
    driveFolderUrl: string;
    checkedAt: string;
    sheetStats?: {
      tasksCount: number;
      taskStatusCount: number;
      activityLogsCount: number;
      adminsCount: number;
    };
  };

  try {
    statusData = await callGas('status');
    await callGas('getPublicData');
  } catch (err) {
    lastLiveTest = null;
    const message = err instanceof Error ? err.message : 'Gagal menghubungi Google Apps Script.';
    return {
      configured: true,
      connected: false,
      testedLive: false,
      needsCodeUpdate: false,
      spreadsheetId: null,
      spreadsheetName: null,
      spreadsheetUrl: null,
      driveFolderId: null,
      driveFolderName: null,
      driveFolderUrl: null,
      error: message,
      actionRequired: 'Pastikan GAS_WEB_APP_URL dan GAS_SHARED_SECRET sesuai dengan deployment Google Apps Script yang aktif.',
      checkedAt,
      matrix: {
        appsScript: 'Error',
        googleSheets: 'Error',
        googleDrive: 'Error',
        databaseReadWrite: 'Error',
        pdfExport: 'Not Ready',
      },
    };
  }

  try {
    const integration = await callGas<{
      sheetsRead: boolean;
      sheetsWriteRead: boolean;
      driveWriteRead: boolean;
      pdfReady: boolean;
      testedAt: string;
    }>('runIntegrationTest');

    const sheetsWriteRead = Boolean(integration.sheetsWriteRead);
    const driveWriteRead = Boolean(integration.driveWriteRead);
    const pdfReady = Boolean(integration.pdfReady);

    lastLiveTest = {
      configUrl: config.url,
      testedAt: integration.testedAt || checkedAt,
      sheetsWriteRead,
      driveWriteRead,
      pdfReady,
    };

    const allPassed = Boolean(statusData.spreadsheetId && statusData.driveFolderId && sheetsWriteRead && driveWriteRead && pdfReady);

    return {
      configured: true,
      connected: Boolean(statusData.connected),
      testedLive: allPassed,
      needsCodeUpdate: false,
      spreadsheetId: statusData.spreadsheetId || null,
      spreadsheetName: statusData.spreadsheetName || null,
      spreadsheetUrl: statusData.spreadsheetUrl || null,
      driveFolderId: statusData.driveFolderId || null,
      driveFolderName: statusData.driveFolderName || null,
      driveFolderUrl: statusData.driveFolderUrl || null,
      error: allPassed ? null : 'Sebagian pengujian tulis atau PDF gagal diselesaikan.',
      actionRequired: allPassed ? null : 'Periksa izin Google Sheets, Google Drive, dan Google Docs di akun pemilik Apps Script.',
      checkedAt: integration.testedAt || checkedAt,
      matrix: {
        appsScript: 'Connected',
        googleSheets: statusData.spreadsheetId ? 'Connected' : 'Error',
        googleDrive: statusData.driveFolderId && driveWriteRead ? 'Connected' : 'Error',
        databaseReadWrite: sheetsWriteRead ? 'Connected' : 'Error',
        pdfExport: pdfReady ? 'Ready' : 'Not Ready',
      },
      sheetStats: statusData.sheetStats,
    };
  } catch (err) {
    lastLiveTest = null;
    const message = err instanceof Error ? err.message : 'Pengujian tulis/baca gagal.';
    const missingAction = message.includes('Aksi tidak dikenali: runIntegrationTest');

    return {
      configured: true,
      connected: Boolean(statusData.connected),
      testedLive: false,
      needsCodeUpdate: missingAction,
      spreadsheetId: statusData.spreadsheetId || null,
      spreadsheetName: statusData.spreadsheetName || null,
      spreadsheetUrl: statusData.spreadsheetUrl || null,
      driveFolderId: statusData.driveFolderId || null,
      driveFolderName: statusData.driveFolderName || null,
      driveFolderUrl: statusData.driveFolderUrl || null,
      error: missingAction
        ? 'Kode Google Apps Script yang ter-deploy belum memiliki fungsi uji tulis/PDF aman (runIntegrationTest).'
        : message,
      actionRequired: missingAction
        ? 'Salin kode Code.gs terbaru ke editor Google Apps Script lalu Deploy -> Manage deployments -> Edit -> New version.'
        : 'Jalankan fungsi setupInitialDatabase pada editor Apps Script untuk memberikan izin Google Drive & Google Docs.',
      checkedAt,
      matrix: {
        appsScript: 'Connected',
        googleSheets: statusData.spreadsheetId ? 'Connected' : 'Error',
        googleDrive: statusData.driveFolderId ? 'Connected' : 'Error',
        databaseReadWrite: 'Error',
        pdfExport: 'Not Ready',
      },
      sheetStats: statusData.sheetStats,
    };
  }
}
