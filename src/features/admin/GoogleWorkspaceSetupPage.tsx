import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  ExternalLink,
  FolderOpen,
  Play,
  RefreshCw,
  ShieldCheck,
  Table2,
  Wrench,
} from 'lucide-react';
import { REQUIRED_SHEET_NAMES } from '../../../database/schema';
import { databaseRepository } from '../../services/database';
import type { GoogleWorkspaceConnectionStatus } from '../../types';
import { safeHttpUrl } from '../../utils/format';

interface GoogleWorkspaceSetupPageProps {
  status: GoogleWorkspaceConnectionStatus | null;
  onStatusUpdated: (nextStatus: GoogleWorkspaceConnectionStatus) => void;
  onRefreshStatus: () => Promise<void>;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  canManage: boolean;
}

export function GoogleWorkspaceSetupPage({
  status,
  onStatusUpdated,
  onRefreshStatus,
  onSuccess,
  onError,
  canManage,
}: GoogleWorkspaceSetupPageProps) {
  const [testing, setTesting] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [migrating, setMigrating] = useState(false);

  const stageLabel = status?.statusLabel || 'Not Configured';
  const configured = Boolean(status?.configured);
  const connected = Boolean(status?.connected);

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const next = await databaseRepository.testWorkspaceConnection();
      onStatusUpdated(next);
      onSuccess(next.message || 'Tes koneksi Google Workspace selesai.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Tes koneksi gagal.');
    } finally {
      setTesting(false);
    }
  };

  const handleInitializeDatabase = async () => {
    setInitializing(true);
    try {
      const res = await databaseRepository.initializeWorkspaceDatabase();
      onStatusUpdated(res.status);
      await onRefreshStatus();
      onSuccess('Inisialisasi Google Spreadsheet & folder Google Drive berhasil.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menjalankan inisialisasi database.');
    } finally {
      setInitializing(false);
    }
  };

  const handleMigrateDatabase = async () => {
    if (!window.confirm('Periksa Spreadsheet lama dan tambahkan sheet/kolom yang diperlukan. Baris lama tidak dihapus. Lanjutkan?')) return;
    setMigrating(true);
    try {
      const result = await databaseRepository.migrateWorkspaceDatabase();
      onStatusUpdated(result.status);
      await onRefreshStatus();
      onSuccess('Pemeriksaan dan migrasi schema selesai tanpa menghapus data lama.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Migrasi schema gagal.');
    } finally { setMigrating(false); }
  };

  const safeSheetUrl = safeHttpUrl(status?.spreadsheetUrl);
  const safeDriveUrl = safeHttpUrl(status?.driveFolderUrl);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
            Google Workspace Setup
          </h1>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
            Panel persiapan integrasi Google Spreadsheet, Google Apps Script Web App, dan Google Drive untuk melanjutkan deployment melalui Antigravity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <button type="button" disabled={migrating || !configured} onClick={handleMigrateDatabase}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#222222] dark:text-white">
              <Wrench className="h-3.5 w-3.5" />{migrating ? 'Memeriksa...' : 'Migrasi Schema Aman'}
            </button>
          )}
          <button
            type="button"
            disabled={testing || !configured}
            onClick={handleTestConnection}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
            {testing ? 'Menguji...' : 'Test Connection'}
          </button>

          <button
            type="button"
            disabled={initializing || !configured}
            onClick={handleInitializeDatabase}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D71920] px-4 py-2 text-xs font-medium text-white hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            {initializing ? 'Menginisialisasi...' : 'Initialize Database'}
          </button>
        </div>
      </div>

      {/* Status Card Utama */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                connected
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
              }`}
            >
              {connected ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
                  Status Integrasi: {stageLabel}
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
                {status?.message || 'Google Spreadsheet belum dikonfigurasi.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {safeSheetUrl && (
              <a
                href={safeSheetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
              >
                Buka Spreadsheet <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {safeDriveUrl && (
              <a
                href={safeDriveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
              >
                Buka Folder Drive <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Checklist Komponen Server & Google Workspace */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] p-4 dark:border-[#333333] dark:bg-[#1B1B1B]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171717] dark:text-white">
              <ShieldCheck className="h-4 w-4 text-[#D71920] dark:text-[#EF4444]" />
              Environment Variables Server
            </div>
            <ul className="mt-3 space-y-2 text-xs">
              <li className="flex items-center justify-between">
                <span className="font-mono text-[#737373] dark:text-[#A3A3A3]">GAS_WEB_APP_URL</span>
                <span className={status?.env.hasGasUrl && status?.env.gasUrlValid ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-amber-600 dark:text-amber-400'}>
                  {status?.env.hasGasUrl ? (status.env.gasUrlValid ? 'Valid' : 'Invalid URL') : 'Belum Diatur'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span className="font-mono text-[#737373] dark:text-[#A3A3A3]">GAS_API_SECRET</span>
                <span className={status?.env.hasGasSecret ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-amber-600 dark:text-amber-400'}>
                  {status?.env.hasGasSecret ? 'Terpasang' : 'Belum Diatur'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span className="font-mono text-[#737373] dark:text-[#A3A3A3]">SESSION_SECRET</span>
                <span className={status?.env.hasSessionSecret ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-[#737373] dark:text-[#A3A3A3]'}>
                  {status?.env.hasSessionSecret ? 'Terpasang' : 'Belum Diatur'}
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] p-4 dark:border-[#333333] dark:bg-[#1B1B1B]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171717] dark:text-white">
              <Table2 className="h-4 w-4 text-[#D71920] dark:text-[#EF4444]" />
              Struktur 5 Sheet Spreadsheet
            </div>
            <ul className="mt-3 space-y-2 text-xs">
              {REQUIRED_SHEET_NAMES.map((sheetName) => {
                const ready = Boolean(status?.sheets?.[sheetName]);
                return (
                  <li key={sheetName} className="flex items-center justify-between">
                    <span className="font-mono text-[#737373] dark:text-[#A3A3A3]">{sheetName}</span>
                    <span className={ready ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'text-[#737373] dark:text-[#A3A3A3]'}>
                      {ready ? 'Siap' : 'Belum Dibuat'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] p-4 dark:border-[#333333] dark:bg-[#1B1B1B]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171717] dark:text-white">
              <FolderOpen className="h-4 w-4 text-[#D71920] dark:text-[#EF4444]" />
              Google Drive & Statistik
            </div>
            <ul className="mt-3 space-y-2 text-xs">
              <li className="flex items-center justify-between">
                <span className="text-[#737373] dark:text-[#A3A3A3]">Spreadsheet ID</span>
                <span className="font-mono text-[#171717] dark:text-white">
                  {status?.spreadsheetId ? `${status.spreadsheetId.slice(0, 10)}...` : 'Belum ada'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-[#737373] dark:text-[#A3A3A3]">Folder Root Drive</span>
                <span className="font-mono text-[#171717] dark:text-white">
                  {status?.driveFolderId ? `${status.driveFolderId.slice(0, 10)}...` : 'Belum ada'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-[#737373] dark:text-[#A3A3A3]">Total Tugas / Log</span>
                <span className="font-mono text-[#171717] dark:text-white">
                  {status?.stats?.tasksCount ?? 0} tugas · {status?.stats?.activityLogsCount ?? 0} log
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-[#737373] dark:text-[#A3A3A3]">Akun Pengelola</span>
                <span className="font-mono text-[#171717] dark:text-white">
                  {status?.stats?.adminsCount ?? 0} akun
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Panduan Setup Google Apps Script & Antigravity */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
        <div className="flex items-center gap-2">
          <Wrench className="h-4 w-4 text-[#D71920] dark:text-[#EF4444]" />
          <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
            Langkah Menghubungkan Google Spreadsheet (Untuk Pemilik / Antigravity)
          </h2>
        </div>

        <ol className="mt-4 space-y-3 text-xs leading-relaxed text-[#737373] dark:text-[#A3A3A3]">
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D71920]/10 font-mono text-[11px] font-bold text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
              1
            </span>
            <span>
              Buka <strong className="text-[#171717] dark:text-white">script.google.com</strong>, buat project Apps Script baru, lalu salin seluruh file dari folder <code className="font-mono text-[#171717] dark:text-white">google-apps-script/</code> (<code className="font-mono">Config.gs</code>, <code className="font-mono">Setup.gs</code>, <code className="font-mono">SpreadsheetService.gs</code>, <code className="font-mono">DriveService.gs</code>, <code className="font-mono">ActivityLogService.gs</code>, <code className="font-mono">AuthService.gs</code>, <code className="font-mono">TaskService.gs</code>, <code className="font-mono">Api.gs</code>, dan <code className="font-mono">appsscript.json</code>).
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D71920]/10 font-mono text-[11px] font-bold text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
              2
            </span>
            <span>
              Pada <strong className="text-[#171717] dark:text-white">Project Settings → Script Properties</strong>, tambahkan <code className="font-mono text-[#171717] dark:text-white">API_SECRET</code> dengan string acak yang kuat (opsional: tambahkan <code className="font-mono">SPREADSHEET_ID</code> jika ingin memakai spreadsheet yang sudah ada, atau biarkan kosong agar dibuatkan otomatis).
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D71920]/10 font-mono text-[11px] font-bold text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
              3
            </span>
            <span>
              Jalankan fungsi <code className="font-mono text-[#171717] dark:text-white">initializeDatabase()</code> di editor Apps Script atau melalui tombol <strong className="text-[#171717] dark:text-white">Initialize Database</strong> di atas setelah Web App dideploy.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D71920]/10 font-mono text-[11px] font-bold text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
              4
            </span>
            <span>
              Deploy Apps Script sebagai <strong className="text-[#171717] dark:text-white">Web App</strong> (Execute as: <em>Me</em>, Who has access: <em>Anyone</em>), lalu isi <code className="font-mono text-[#171717] dark:text-white">GAS_WEB_APP_URL</code>, <code className="font-mono text-[#171717] dark:text-white">GAS_API_SECRET</code>, dan <code className="font-mono text-[#171717] dark:text-white">SESSION_SECRET</code> di <code className="font-mono">.env</code> lokal maupun Environment Variables Netlify.
            </span>
          </li>
        </ol>

        <div className="mt-5 flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] p-3 text-xs text-[#737373] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3]">
          <Database className="h-4 w-4 shrink-0 text-[#D71920] dark:text-[#EF4444]" />
          <span>
            Dokumentasi lengkap tersedia pada folder <code className="font-mono text-[#171717] dark:text-white">docs/GOOGLE_SETUP.md</code> dan <code className="font-mono text-[#171717] dark:text-white">docs/ANTIGRAVITY_HANDOFF.md</code>.
          </span>
        </div>
      </div>
    </div>
  );
}
