import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  FileCode2,
  FileText,
  HardDrive,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatShortDateTime, safeHttpUrl } from '../lib/format';
import type { GoogleConnectionMatrix, GoogleConnectionStatus } from '../types';

interface GoogleConnectionPageProps {
  status: GoogleConnectionStatus | null;
  onStatusUpdated: (nextStatus: GoogleConnectionStatus) => void;
  onRefreshStatus: () => Promise<void>;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

interface UnfinishedStep {
  title: string;
  instructions: Array<{
    text: string;
    linkLabel?: string;
    linkHref?: string;
  }>;
  showCopyScript?: boolean;
}

function StatusLabel({ value }: { value: 'Connected' | 'Error' | 'Ready' | 'Not Ready' }) {
  const isOk = value === 'Connected' || value === 'Ready';
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
        isOk
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-red-600 dark:text-red-400'
      }`}
    >
      {isOk ? (
        <CheckCircle2 className="h-4 w-4 shrink-0" />
      ) : (
        <AlertCircle className="h-4 w-4 shrink-0" />
      )}
      {value}
    </span>
  );
}

export function GoogleConnectionPage({
  status,
  onStatusUpdated,
  onRefreshStatus,
  onSuccess,
  onError,
}: GoogleConnectionPageProps) {
  const [testing, setTesting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [copyingCode, setCopyingCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const matrix: GoogleConnectionMatrix = status?.matrix || {
    appsScript: 'Error',
    googleSheets: 'Error',
    googleDrive: 'Error',
    databaseReadWrite: 'Error',
    pdfExport: 'Not Ready',
  };

  const allReady =
    matrix.appsScript === 'Connected' &&
    matrix.googleSheets === 'Connected' &&
    matrix.googleDrive === 'Connected' &&
    matrix.databaseReadWrite === 'Connected' &&
    matrix.pdfExport === 'Ready';

  const handleTestAllConnections = async () => {
    setTesting(true);
    try {
      const result = await api.testAllConnections();
      onStatusUpdated(result);
      const passed =
        result.matrix.appsScript === 'Connected' &&
        result.matrix.googleSheets === 'Connected' &&
        result.matrix.googleDrive === 'Connected' &&
        result.matrix.databaseReadWrite === 'Connected' &&
        result.matrix.pdfExport === 'Ready';

      if (passed) {
        onSuccess('Seluruh koneksi Google Apps Script, Sheets, Drive, Read/Write, dan PDF Export berhasil diverifikasi.');
      } else {
        onError(result.error || 'Sebagian pemeriksaan koneksi belum berhasil.');
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menjalankan pengujian koneksi.');
    } finally {
      setTesting(false);
    }
  };

  const handleRefreshStatus = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
      onSuccess('Status koneksi diperbarui.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat ulang status.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopyCode = async () => {
    setCopyingCode(true);
    try {
      const res = await api.getGasScript();
      await navigator.clipboard.writeText(res.code);
      setCopiedCode(true);
      onSuccess('Kode Google Apps Script terbaru berhasil disalin.');
      setTimeout(() => setCopiedCode(false), 2500);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengambil kode Apps Script.');
    } finally {
      setCopyingCode(false);
    }
  };

  const unfinishedSteps = useMemo<UnfinishedStep[]>(() => {
    const steps: UnfinishedStep[] = [];

    if (!status?.configured) {
      steps.push({
        title: 'Tambahkan Environment Variables Server / Netlify',
        instructions: [
          {
            text: 'Jika di-deploy di Netlify: buka Site configuration -> Environment variables -> Add a variable (Scopes: All scopes / Functions). Untuk lokal, isi file .env.',
          },
          {
            text: 'Tambahkan variabel GAS_WEB_APP_URL berisi URL Web App Deployment Google Apps Script Anda (https://script.google.com/macros/s/.../exec).',
            linkLabel: 'Buka Google Apps Script',
            linkHref: 'https://script.google.com',
          },
          {
            text: 'Tambahkan variabel GAS_SHARED_SECRET dengan nilai yang sama persis dengan Script Property SHARED_SECRET di Apps Script.',
          },
          {
            text: 'Setelah variabel disimpan di Netlify, buka tab Deploys -> Trigger deploy -> Clear cache and deploy site agar Netlify Functions membaca konfigurasi baru.',
          },
        ],
      });
    } else if (!status.connected || matrix.appsScript === 'Error') {
      steps.push({
        title: 'Perbaiki Koneksi & Izin Deployment Web App',
        instructions: [
          {
            text: 'Buka project Class Task Tracker Anda di Google Apps Script.',
            linkLabel: 'Buka Google Apps Script',
            linkHref: 'https://script.google.com',
          },
          {
            text: 'Pastikan Project Settings -> Script Properties memiliki key SHARED_SECRET yang sama dengan GAS_SHARED_SECRET di server.',
          },
          {
            text: 'Klik Deploy -> Manage deployments -> Edit -> pastikan "Execute as: Me" dan "Who has access: Anyone", lalu klik Deploy.',
          },
        ],
      });
    }

    if (status?.configured && status.connected && status.needsCodeUpdate) {
      steps.push({
        title: 'Perbarui Script Uji Koneksi di Google Apps Script',
        showCopyScript: true,
        instructions: [
          {
            text: 'Salin kode Code.gs terbaru menggunakan tombol di bawah, lalu buka editor Google Apps Script Anda.',
            linkLabel: 'Buka Google Apps Script',
            linkHref: 'https://script.google.com',
          },
          {
            text: 'Tempel ke file Code.gs, simpan (Ctrl+S), lalu jalankan fungsi setupInitialDatabase bila diminta izin baru.',
          },
          {
            text: 'Klik Deploy -> Manage deployments -> Edit -> pilih New version -> klik Deploy.',
          },
        ],
      });
    } else if (
      status?.configured &&
      status.connected &&
      (!status.testedLive || matrix.databaseReadWrite === 'Error' || matrix.pdfExport === 'Not Ready')
    ) {
      steps.push({
        title: 'Verifikasi Uji Baca/Tulis & Ekspor PDF Langsung',
        instructions: [
          {
            text: 'Pastikan fungsi setupInitialDatabase sudah pernah dijalankan di editor Apps Script agar izin Sheets, Drive, dan Docs aktif.',
            linkLabel: 'Buka Google Apps Script',
            linkHref: 'https://script.google.com',
          },
          {
            text: 'Jalankan uji tulis aman dan uji pembuatan PDF dengan menekan tombol Verify Connection di bawah ini.',
          },
        ],
      });
    }

    return steps;
  }, [status, matrix]);

  const rows: Array<{
    key: string;
    label: string;
    value: 'Connected' | 'Error' | 'Ready' | 'Not Ready';
    icon: typeof FileCode2;
  }> = [
    {
      key: 'appsScript',
      label: 'Google Apps Script',
      value: matrix.appsScript,
      icon: FileCode2,
    },
    {
      key: 'googleSheets',
      label: 'Google Sheets',
      value: matrix.googleSheets,
      icon: Database,
    },
    {
      key: 'googleDrive',
      label: 'Google Drive',
      value: matrix.googleDrive,
      icon: HardDrive,
    },
    {
      key: 'databaseReadWrite',
      label: 'Database Read & Write',
      value: matrix.databaseReadWrite,
      icon: RefreshCw,
    },
    {
      key: 'pdfExport',
      label: 'PDF Export',
      value: matrix.pdfExport,
      icon: FileText,
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
            Google Connection
          </h1>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
            Status koneksi aktual antara aplikasi, Google Apps Script, Google Sheets, Google Drive, dan layanan PDF.
          </p>
        </div>
      </div>

      {/* 3 Primary Action Buttons Only */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleTestAllConnections}
          disabled={testing || refreshing}
          className="inline-flex items-center gap-2 rounded-lg bg-[#D71920] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
          {testing ? 'Testing...' : 'Test All Connections'}
        </button>

        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#1B1B1B] whitespace-nowrap shrink-0"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Open Setup Guide
        </button>

        <button
          type="button"
          onClick={handleRefreshStatus}
          disabled={refreshing || testing}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#1B1B1B] whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing...' : 'Refresh Status'}
        </button>
      </div>

      {/* Clear Error & Actionable Cause Banner */}
      {!allReady && (status?.error || status?.actionRequired) && (
        <div className="rounded-xl border border-red-200 bg-red-50/80 p-4 dark:border-red-900/60 dark:bg-red-950/30">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D71920] dark:text-[#EF4444]" />
            <div className="space-y-1 text-xs">
              {status.error && (
                <p className="font-medium text-red-900 dark:text-red-200">{status.error}</p>
              )}
              {status.actionRequired && (
                <p className="text-[#D71920] dark:text-[#EF4444]">
                  Tindakan: {status.actionRequired}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Minimalist 5-Status Table */}
      <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#222222]">
        <div className="divide-y divide-[#E5E5E5] dark:divide-[#333333]">
          {rows.map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.key}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F7F7F8] text-[#171717] dark:bg-[#1B1B1B] dark:text-white">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium text-[#171717] dark:text-white">
                    {row.label}
                  </span>
                </div>
                <StatusLabel value={row.value} />
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E5E5] bg-[#F7F7F8] px-5 py-3 text-xs text-[#737373] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3]">
          <span className="tabular-nums">
            Pemeriksaan terakhir: {status?.checkedAt ? formatShortDateTime(status.checkedAt) : '-'}
          </span>
          {allReady && (safeHttpUrl(status?.spreadsheetUrl) || safeHttpUrl(status?.driveFolderUrl)) && (
            <div className="flex items-center gap-4">
              {safeHttpUrl(status?.spreadsheetUrl) && (
                <a
                  href={safeHttpUrl(status?.spreadsheetUrl)!}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#D71920] hover:underline dark:text-[#EF4444]"
                >
                  Google Sheets <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {safeHttpUrl(status?.driveFolderUrl) && (
                <a
                  href={safeHttpUrl(status?.driveFolderUrl)!}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#D71920] hover:underline dark:text-[#EF4444]"
                >
                  Google Drive <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Setup Guide Modal (Shows ONLY Unfinished Steps) */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="setup-guide-title"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl dark:border-[#333333] dark:bg-[#222222]">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E5] pb-4 dark:border-[#333333]">
              <div>
                <h2
                  id="setup-guide-title"
                  className="font-display text-lg font-bold text-[#171717] dark:text-white"
                >
                  Setup Guide
                </h2>
                <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
                  {unfinishedSteps.length === 0
                    ? 'Seluruh langkah koneksi telah selesai dan terverifikasi.'
                    : `Menampilkan ${unfinishedSteps.length} langkah yang belum selesai.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="rounded-lg p-1.5 text-[#737373] hover:bg-[#F7F7F8] dark:text-[#A3A3A3] dark:hover:bg-[#1B1B1B]"
                aria-label="Tutup panduan"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {unfinishedSteps.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                  Semua layanan Google Apps Script, Google Sheets, Google Drive, Database Read & Write, dan PDF Export sudah aktif dan siap digunakan.
                </div>
              ) : (
                unfinishedSteps.map((step, index) => (
                  <div
                    key={step.title}
                    className="rounded-xl border border-[#E5E5E5] bg-[#F7F7F8] p-4 dark:border-[#333333] dark:bg-[#1B1B1B]"
                  >
                    <h3 className="font-display text-sm font-bold text-[#171717] dark:text-white">
                      LANGKAH {index + 1} — {step.title}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                      Status: Belum selesai.
                    </p>
                    <p className="mt-3 text-xs font-semibold text-[#171717] dark:text-white">
                      Yang perlu saya lakukan:
                    </p>
                    <ol className="mt-1.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#737373] dark:text-[#A3A3A3]">
                      {step.instructions.map((item, idx) => (
                        <li key={idx}>
                          <span>{item.text}</span>
                          {item.linkHref && item.linkLabel && (
                            <>
                              {' '}
                              <a
                                href={item.linkHref}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-[#D71920] hover:underline dark:text-[#EF4444]"
                              >
                                {item.linkLabel}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </>
                          )}
                        </li>
                      ))}
                    </ol>

                    {step.showCopyScript && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          disabled={copyingCode}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333]"
                        >
                          {copiedCode ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {copiedCode
                            ? 'Kode Disalin'
                            : copyingCode
                              ? 'Mengambil Kode...'
                              : 'Salin Kode Code.gs Terbaru'}
                        </button>
                      </div>
                    )}

                    <p className="mt-3 text-xs text-[#737373] dark:text-[#A3A3A3]">
                      Setelah selesai: Klik tombol <span className="font-semibold text-[#171717] dark:text-white">Verify Connection</span> pada website.
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5E5E5] pt-4 dark:border-[#333333]">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="rounded-lg border border-[#E5E5E5] px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:text-white dark:hover:bg-[#1B1B1B]"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handleTestAllConnections}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D71920] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
                {testing ? 'Memverifikasi...' : 'Verify Connection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
