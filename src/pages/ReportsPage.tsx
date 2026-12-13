import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { MASTER_DATA, getActiveStudents } from '../config/masterData';
import {
  deleteReportExport,
  fetchReportExports,
  savePdfReportToStorage,
} from '../services/storageService';
import type {
  AdminUserPublic,
  ReportExportRecord,
  TaskStatusRecord,
  TaskWithMetrics,
} from '../types';
import {
  buildWhatsAppAnnouncement,
  downloadBlob,
  formatDateId,
  formatFileSize,
  formatShortDateTime,
  safeHttpUrl,
} from '../utils/format';
import { generateAllTasksPdfBlob, generateSingleTaskPdfBlob } from '../utils/pdfGenerator';

interface ReportsPageProps {
  tasks: TaskWithMetrics[];
  statuses: TaskStatusRecord[];
  connected: boolean;
  actor: AdminUserPublic;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function ReportsPage({
  tasks,
  statuses,
  connected,
  actor,
  onSuccess,
  onError,
}: ReportsPageProps) {
  const activeStudents = useMemo(() => getActiveStudents(MASTER_DATA), []);
  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'Archived'),
    [tasks]
  );

  const [exportingAll, setExportingAll] = useState(false);
  const [exportingTaskId, setExportingTaskId] = useState<string | null>(null);
  const [pdfHistory, setPdfHistory] = useState<ReportExportRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [selectedWaTaskId, setSelectedWaTaskId] = useState<string>(
    activeTasks[0]?.taskId || ''
  );
  const [copiedWa, setCopiedWa] = useState(false);

  const loadHistory = async () => {
    if (!connected) {
      setLoadingHistory(false);
      return;
    }
    setLoadingHistory(true);
    try {
      const list = await fetchReportExports(25);
      setPdfHistory(list.filter((item) => item.exportType !== 'DATABASE_BACKUP'));
    } catch {
      // Abaikan jika bucket/tabel belum siap
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [connected]);

  const selectedWaTask = useMemo(
    () => activeTasks.find((t) => t.taskId === selectedWaTaskId) || activeTasks[0] || null,
    [activeTasks, selectedWaTaskId]
  );

  const waAnnouncement = useMemo(() => {
    if (!selectedWaTask) return '';
    const map = new Map(
      statuses
        .filter((s) => s.taskId === selectedWaTask.taskId)
        .map((s) => [s.studentId, s.completionStatus])
    );
    const pendingStudents = activeStudents.filter(
      (s) => map.get(s.studentId) !== 'Completed'
    );
    return buildWhatsAppAnnouncement(selectedWaTask, pendingStudents, MASTER_DATA.className);
  }, [selectedWaTask, statuses, activeStudents]);

  const handleExportAll = async () => {
    setExportingAll(true);
    try {
      const { blob, fileName } = generateAllTasksPdfBlob(tasks, statuses);
      downloadBlob(blob, fileName);

      const saved = await savePdfReportToStorage({
        exportType: 'ALL_TASKS_PDF',
        blob,
        fileName,
        actor,
      });

      setPdfHistory((prev) => [
        {
          exportId: saved.exportId,
          exportType: 'ALL_TASKS_PDF',
          taskId: null,
          fileName: saved.fileName,
          storageBucket: 'task-reports',
          storagePath: saved.storagePath,
          fileSizeBytes: blob.size,
          createdBy: actor.adminId,
          createdByName: actor.fullName,
          createdAt: saved.createdAt,
          signedUrl: saved.signedUrl,
        },
        ...prev,
      ]);

      onSuccess(`PDF "${fileName}" diunduh dan diarsipkan di bucket privat Supabase Storage.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membuat laporan PDF seluruh tugas.');
    } finally {
      setExportingAll(false);
    }
  };

  const handleExportSingle = async (task: TaskWithMetrics) => {
    setExportingTaskId(task.taskId);
    try {
      const { blob, fileName } = generateSingleTaskPdfBlob(task, statuses);
      downloadBlob(blob, fileName);

      const saved = await savePdfReportToStorage({
        exportType: 'TASK_PDF',
        taskId: task.taskId,
        blob,
        fileName,
        actor,
      });

      setPdfHistory((prev) => [
        {
          exportId: saved.exportId,
          exportType: 'TASK_PDF',
          taskId: task.taskId,
          fileName: saved.fileName,
          storageBucket: 'task-reports',
          storagePath: saved.storagePath,
          fileSizeBytes: blob.size,
          createdBy: actor.adminId,
          createdByName: actor.fullName,
          createdAt: saved.createdAt,
          signedUrl: saved.signedUrl,
        },
        ...prev,
      ]);

      onSuccess(`PDF "${fileName}" diunduh dan diarsipkan di Supabase Storage.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membuat laporan PDF tugas.');
    } finally {
      setExportingTaskId(null);
    }
  };

  const handleDeleteExport = async (item: ReportExportRecord) => {
    setDeletingId(item.exportId);
    try {
      await deleteReportExport(item, actor);
      setPdfHistory((prev) => prev.filter((x) => x.exportId !== item.exportId));
      onSuccess(`Arsip PDF "${item.fileName}" dihapus dari Supabase Storage.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus arsip laporan.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyWa = async () => {
    if (!waAnnouncement) return;
    await navigator.clipboard.writeText(waAnnouncement);
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
            Laporan PDF & Pengumuman WhatsApp
          </h1>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
            Hasilkan laporan PDF ukuran A4 ({activeStudents.length} siswa {MASTER_DATA.className}) dan arsipkan secara aman ke bucket privat Supabase Storage.
          </p>
        </div>

        <button
          type="button"
          disabled={!connected || exportingAll}
          onClick={handleExportAll}
          className="inline-flex items-center gap-2 rounded-lg bg-[#D71920] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
        >
          <FileSpreadsheet className="h-4 w-4" />
          {exportingAll ? 'Membuat PDF...' : 'Export All Tasks (PDF)'}
        </button>
      </div>

      {/* Arsip PDF Privat di Supabase Storage */}
      {!loadingHistory && pdfHistory.length > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
          <h2 className="font-display text-sm font-semibold text-[#171717] dark:text-white">
            Arsip Laporan PDF (Supabase Storage · Private Bucket Signed URL)
          </h2>
          <div className="mt-3 space-y-2.5">
            {pdfHistory.map((item) => (
              <div
                key={item.exportId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-white px-4 py-3 dark:border-emerald-900/50 dark:bg-[#222222]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <FileText className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0">
                    <div className="truncate font-mono text-xs font-medium text-[#171717] dark:text-white">
                      {item.fileName}
                    </div>
                    <div className="text-xs text-[#737373] dark:text-[#A3A3A3]">
                      {formatFileSize(item.fileSizeBytes)} · oleh {item.createdByName} · {formatShortDateTime(item.createdAt)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {safeHttpUrl(item.signedUrl) && (
                    <a
                      href={safeHttpUrl(item.signedUrl)!}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
                    >
                      Unduh (Signed URL)
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={deletingId === item.exportId}
                    onClick={() => handleDeleteExport(item)}
                    aria-label={`Hapus ${item.fileName}`}
                    className="rounded-lg border border-[#D71920]/40 bg-white p-1.5 text-[#D71920] hover:bg-[#D71920]/10 disabled:opacity-50 dark:border-[#EF4444]/40 dark:bg-[#1B1B1B] dark:text-[#EF4444]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Export Per Tugas */}
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
          <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
            Export PDF Per Tugas
          </h2>
          <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
            Menghasilkan daftar lengkap {activeStudents.length} siswa yang sudah selesai dan belum selesai untuk satu tugas.
          </p>

          {activeTasks.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-[#E5E5E5] p-8 text-center text-xs text-[#737373] dark:border-[#333333] dark:text-[#A3A3A3]">
              Belum ada tugas aktif yang dapat diekspor.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[#E5E5E5] dark:divide-[#333333]">
              {activeTasks.map((task) => (
                <div key={task.taskId} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#171717] dark:text-white">
                      {task.title}
                    </p>
                    <p className="text-xs text-[#737373] dark:text-[#A3A3A3] tabular-nums">
                      {task.subjectCode || task.subjectName} · {task.completedCount}/{task.totalStudents} selesai · Deadline {formatDateId(task.deadline)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!connected || exportingTaskId === task.taskId}
                    onClick={() => handleExportSingle(task)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {exportingTaskId === task.taskId ? 'Membuat...' : 'PDF'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Generator Pengumuman WhatsApp */}
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
              Generate Announcement (WhatsApp)
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
            Pilih tugas untuk membuat teks pengumuman otomatis berdasarkan siswa yang masih berstatus Pending.
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Pilih Tugas
              </label>
              <select
                value={selectedWaTask?.taskId || ''}
                onChange={(e) => setSelectedWaTaskId(e.target.value)}
                disabled={activeTasks.length === 0}
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              >
                {activeTasks.length === 0 ? (
                  <option value="">Belum ada tugas</option>
                ) : (
                  activeTasks.map((t) => (
                    <option key={t.taskId} value={t.taskId}>
                      {t.subjectCode || t.subjectName} — {t.title} ({t.pendingCount} belum selesai)
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Preview Teks Pengumuman
              </label>
              <textarea
                readOnly
                rows={10}
                value={waAnnouncement || 'Pilih tugas terlebih dahulu untuk melihat preview pengumuman.'}
                className="w-full rounded-xl border border-[#E5E5E5] bg-[#F7F7F8] p-3.5 text-sm leading-relaxed text-[#171717] outline-none dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={!waAnnouncement}
                onClick={handleCopyWa}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
              >
                {copiedWa ? <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedWa ? 'Tersalin' : 'Copy to Clipboard'}
              </button>

              <a
                href={waAnnouncement ? `https://wa.me/?text=${encodeURIComponent(waAnnouncement)}` : '#'}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  if (!waAnnouncement) e.preventDefault();
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0 ${
                  !waAnnouncement ? 'pointer-events-none opacity-50' : ''
                }`}
              >
                Buka WhatsApp
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
