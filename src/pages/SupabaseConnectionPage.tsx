import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Database,
  ExternalLink,
  FileText,
  HardDrive,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { checkSupabaseConnection } from '../services/connectionService';
import type { SupabaseConnectionMatrix, SupabaseConnectionStatus } from '../types';
import { formatShortDateTime } from '../utils/format';

interface SupabaseConnectionPageProps {
  status: SupabaseConnectionStatus | null;
  onStatusUpdated: (nextStatus: SupabaseConnectionStatus) => void;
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

export function SupabaseConnectionPage({
  status,
  onStatusUpdated,
  onRefreshStatus,
  onSuccess,
  onError,
}: SupabaseConnectionPageProps) {
  const [testing, setTesting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const matrix: SupabaseConnectionMatrix = status?.matrix || {
    clientConfig: 'Error',
    postgresDatabase: 'Error',
    supabaseAuth: 'Error',
    supabaseStorage: 'Error',
    pdfAndRealtime: 'Not Ready',
  };

  const allReady =
    matrix.clientConfig === 'Connected' &&
    matrix.postgresDatabase === 'Connected' &&
    matrix.supabaseAuth === 'Connected' &&
    matrix.supabaseStorage === 'Connected' &&
    matrix.pdfAndRealtime === 'Ready';

  const handleTestAllConnections = async () => {
    setTesting(true);
    try {
      const result = await checkSupabaseConnection(true);
      onStatusUpdated(result);
      const passed =
        result.matrix.clientConfig === 'Connected' &&
        result.matrix.postgresDatabase === 'Connected' &&
        result.matrix.supabaseAuth === 'Connected' &&
        result.matrix.supabaseStorage === 'Connected' &&
        result.matrix.pdfAndRealtime === 'Ready';

      if (passed) {
        onSuccess(
          'Seluruh koneksi Supabase (PostgreSQL, Auth, Storage Buckets, Realtime, dan PDF Export) siap digunakan.'
        );
      } else {
        onError(result.error || 'Sebagian pemeriksaan koneksi Supabase belum berhasil.');
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menjalankan pengujian koneksi Supabase.');
    } finally {
      setTesting(false);
    }
  };

  const handleRefreshStatus = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
      onSuccess('Status koneksi Supabase diperbarui.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat ulang status.');
    } finally {
      setRefreshing(false);
    }
  };

  const unfinishedSteps = useMemo<UnfinishedStep[]>(() => {
    const steps: UnfinishedStep[] = [];

    if (!status?.configured) {
      steps.push({
        title: 'Tambahkan Environment Variables Supabase',
        instructions: [
          {
            text: 'Buka Project Settings -> API di dashboard Supabase Anda untuk menyalin Project URL dan anon/publishable key.',
            linkLabel: 'Buka Supabase Dashboard',
            linkHref: 'https://supabase.com/dashboard',
          },
          {
            text: 'Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY pada file .env (lokal), Secrets (AI Studio), atau Environment Variables (Netlify).',
          },
          {
            text: 'Jika baru diisi di Netlify, lakukan Trigger deploy -> Clear cache and deploy site agar Vite membundel variabel baru.',
          },
        ],
      });
    } else if (
      matrix.postgresDatabase === 'Error' ||
      matrix.supabaseAuth === 'Error' ||
      matrix.supabaseStorage === 'Error'
    ) {
      steps.push({
        title: 'Jalankan SQL Migration & Storage Policy di Supabase SQL Editor',
        instructions: [
          {
            text: 'Buka SQL Editor di dashboard Supabase Anda.',
            linkLabel: 'Buka Supabase Dashboard',
            linkHref: 'https://supabase.com/dashboard',
          },
          {
            text: 'Jalankan isi file supabase/migrations/202612110001_schema_and_master_data.sql terlebih dahulu untuk membuat tabel, indeks, relasi, dan 26 siswa + 18 mapel resmi.',
          },
          {
            text: 'Kemudian jalankan supabase/migrations/202612110002_rls_functions_and_storage.sql untuk mengaktifkan RLS, RPC auth, dan 3 bucket Storage (task-attachments, profile-avatars, task-reports).',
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
    icon: typeof Database;
  }> = [
    {
      key: 'clientConfig',
      label: 'Konfigurasi SDK Supabase (URL & Anon Key)',
      value: matrix.clientConfig,
      icon: KeyRound,
    },
    {
      key: 'postgresDatabase',
      label: 'PostgreSQL Database & Master Data',
      value: matrix.postgresDatabase,
      icon: Database,
    },
    {
      key: 'supabaseAuth',
      label: 'Supabase Authentication & RLS RPC',
      value: matrix.supabaseAuth,
      icon: Lock,
    },
    {
      key: 'supabaseStorage',
      label: 'Supabase Storage (3 Buckets & Access Policies)',
      value: matrix.supabaseStorage,
      icon: HardDrive,
    },
    {
      key: 'pdfAndRealtime',
      label: 'PDF Export (jsPDF) & Supabase Realtime',
      value: matrix.pdfAndRealtime,
      icon: FileText,
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
          Supabase Connection
        </h1>
        <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
          Status koneksi langsung ke PostgreSQL Database, Supabase Auth, Supabase Storage, Realtime, dan generator PDF A4.
        </p>
      </div>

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
          {status?.dbStats && (
            <span className="font-mono">
              {status.dbStats.studentsCount} Siswa · {status.dbStats.subjectsCount} Mapel · {status.dbStats.tasksCount} Tugas
            </span>
          )}
        </div>
      </div>

      {/* Dynamic Setup Guide Modal */}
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
                  Supabase Setup Guide
                </h2>
                <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
                  {unfinishedSteps.length === 0
                    ? 'Seluruh konfigurasi Supabase telah aktif dan terverifikasi.'
                    : `Menampilkan ${unfinishedSteps.length} langkah yang perlu diselesaikan.`}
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
                  Semua layanan PostgreSQL Database, Supabase Authentication, Storage Buckets, Realtime, dan PDF Export sudah aktif.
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
                    <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#737373] dark:text-[#A3A3A3]">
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
