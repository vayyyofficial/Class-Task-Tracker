import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowUpDown,
  CheckCheck,
  Download,
  Edit2,
  ExternalLink,
  FileText,
  MessageSquare,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import {
  Skeleton,
  SkeletonImage,
  SkeletonSection,
  SkeletonTable,
  SkeletonText,
  SkeletonTitle,
} from '../../components/ui/Skeleton';
import { MASTER_DATA, getActiveStudents } from '../../config/masterData';
import type { PdfExportResult, TaskRecord, TaskStatusRecord, TaskWithMetrics } from '../../types';
import {
  formatDateId,
  formatShortDateTime,
  isImageUrl,
  safeHttpUrl,
} from '../../utils/format';

interface TaskDetailPageProps {
  task: TaskWithMetrics | null;
  statuses: TaskStatusRecord[];
  isAdmin: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onBack: () => void;
  onToggleStudent: (studentId: string, nextStatus: 'Completed' | 'Pending') => Promise<void>;
  onBulkComplete: () => void;
  onBulkReset: () => void;
  onEditTask: (task: TaskRecord) => void;
  onArchiveTask: (task: TaskWithMetrics) => void;
  onDeleteTask: (task: TaskWithMetrics) => void;
  onExportPdf: (task: TaskWithMetrics) => Promise<PdfExportResult | null>;
  onOpenWhatsApp: (task: TaskWithMetrics) => void;
}

export function TaskDetailPage({
  task,
  statuses,
  isAdmin,
  loading = false,
  error = null,
  onRetry,
  onBack,
  onToggleStudent,
  onBulkComplete,
  onBulkReset,
  onEditTask,
  onArchiveTask,
  onDeleteTask,
  onExportPdf,
  onOpenWhatsApp,
}: TaskDetailPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'COMPLETED' | 'PENDING'>('ALL');
  const [sortBy, setSortBy] = useState<'ABSEN' | 'NAME_ASC' | 'NAME_DESC'>('ABSEN');
  const [savingMap, setSavingMap] = useState<Record<string, 'saving' | 'saved'>>({});
  const savedTimersRef = useRef<Map<string, number>>(new Map());
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    const timers = savedTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);
  const [lastPdfResult, setLastPdfResult] = useState<PdfExportResult | null>(null);
  const [attachmentLoaded, setAttachmentLoaded] = useState(false);

  useEffect(() => {
    setAttachmentLoaded(false);
  }, [task?.taskId, task?.attachmentUrl]);

  const activeStudents = useMemo(() => getActiveStudents(MASTER_DATA), []);

  const studentRows = useMemo(() => {
    if (!task) return [];
    const statusMap = new Map(
      statuses.filter((s) => s.taskId === task.taskId).map((s) => [s.studentId, s])
    );

    const joined = activeStudents.map((student) => {
      const st = statusMap.get(student.studentId);
      return {
        student,
        completionStatus: st?.completionStatus === 'Completed' ? 'Completed' : 'Pending',
        completedAt: st?.completedAt || '',
        markedBy: st?.markedBy || '',
      };
    });

    const q = search.trim().toLowerCase();
    const filtered = joined.filter((row) => {
      if (q && !row.student.fullName.toLowerCase().includes(q) && !(row.student.nis || '').includes(q)) {
        return false;
      }
      if (statusFilter === 'COMPLETED' && row.completionStatus !== 'Completed') return false;
      if (statusFilter === 'PENDING' && row.completionStatus !== 'Pending') return false;
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'NAME_ASC') return a.student.fullName.localeCompare(b.student.fullName, 'id');
      if (sortBy === 'NAME_DESC') return b.student.fullName.localeCompare(a.student.fullName, 'id');
      return a.student.studentNumber - b.student.studentNumber;
    });

    return filtered;
  }, [task, activeStudents, statuses, search, statusFilter, sortBy]);

  if (!task) {
    if (loading) {
      return (
        <SkeletonSection label="Memuat detail tugas..." className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 lg:col-span-2 dark:border-[#333333] dark:bg-[#222222]">
              <Skeleton className="h-3.5 w-44" />
              <SkeletonTitle className="mt-3 h-7 w-72 max-w-full" />
              <SkeletonText lines={3} className="mt-4" />
            </div>
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="mt-4 h-2.5 w-full rounded-full" />
              <Skeleton className="mt-5 h-12 w-full" />
            </div>
          </div>
          <SkeletonTable rows={6} cols={5} />
        </SkeletonSection>
      );
    }

    if (error) {
      return <ErrorState message={error} onRetry={onRetry} />;
    }

    return (
      <EmptyState
        icon={<FileText className="h-5 w-5" />}
        title="Tugas tidak ditemukan"
        description="Tugas mungkin telah dihapus atau tautan tidak valid."
        action={
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] px-4 py-2 text-sm font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:text-white dark:hover:bg-[#1B1B1B]"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </button>
        }
      />
    );
  }

  const handleCheckboxChange = async (studentId: string, currentlyCompleted: boolean) => {
    if (!isAdmin || savingMap[studentId] === 'saving') return;
    const prevTimer = savedTimersRef.current.get(studentId);
    if (prevTimer) window.clearTimeout(prevTimer);

    setSavingMap((prev) => ({ ...prev, [studentId]: 'saving' }));
    try {
      await onToggleStudent(studentId, currentlyCompleted ? 'Pending' : 'Completed');
      setSavingMap((prev) => ({ ...prev, [studentId]: 'saved' }));
      const timerId = window.setTimeout(() => {
        setSavingMap((prev) => {
          if (prev[studentId] !== 'saved') return prev;
          const next = { ...prev };
          delete next[studentId];
          return next;
        });
        savedTimersRef.current.delete(studentId);
      }, 2000);
      savedTimersRef.current.set(studentId, timerId);
    } catch {
      setSavingMap((prev) => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
    }
  };

  const handlePdfClick = async () => {
    setExportingPdf(true);
    try {
      const res = await onExportPdf(task);
      if (res) {
        setLastPdfResult(res);
      }
    } finally {
      setExportingPdf(false);
    }
  };

  const safeAttachment = safeHttpUrl(task.attachmentUrl);
  const safeSource = safeHttpUrl(task.sourceUrl);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Daftar Tugas
        </button>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenWhatsApp(task)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/60 whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Pengumuman WA
            </button>

            <button
              type="button"
              disabled={exportingPdf}
              onClick={handlePdfClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D71920] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              {exportingPdf ? 'Membuat PDF...' : 'Download PDF'}
            </button>

            <button
              type="button"
              onClick={() => onEditTask(task)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit
            </button>

            <button
              type="button"
              onClick={() => onArchiveTask(task)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
            >
              <Archive className="h-3.5 w-3.5" />
              Arsipkan
            </button>

            <button
              type="button"
              onClick={() => onDeleteTask(task)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D71920]/40 bg-white px-3 py-2 text-xs font-medium text-[#D71920] hover:bg-[#D71920]/10 dark:border-[#EF4444]/40 dark:bg-[#222222] dark:text-[#EF4444] dark:hover:bg-[#EF4444]/15 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </button>
          </div>
        )}
      </div>

      {/* Hasil Export PDF Terbaru */}
      {lastPdfResult && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            <div>
              <p className="text-sm font-medium text-[#171717] dark:text-white">
                Laporan PDF berhasil diunduh dan diarsipkan di Google Drive
              </p>
              <p className="font-mono text-xs text-[#737373] dark:text-[#A3A3A3]">
                {lastPdfResult.fileName}
              </p>
            </div>
          </div>
          {safeHttpUrl(lastPdfResult.driveUrl) && (
            <a
              href={safeHttpUrl(lastPdfResult.driveUrl)!}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#222222] dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              Buka di Google Drive
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Detail Informasi Tugas + Statistik */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 lg:col-span-2 dark:border-[#333333] dark:bg-[#222222]">
          <p className="text-xs font-semibold text-[#D71920] dark:text-[#EF4444]">
            {task.subjectName} · {task.teacherName}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#171717] dark:text-white">
            {task.title}
          </h1>

          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#737373] dark:text-[#A3A3A3]">
            {task.description || 'Tidak ada catatan tambahan untuk tugas ini.'}
          </p>

          {safeAttachment && isImageUrl(safeAttachment) && (
            <div className="mt-4 overflow-hidden rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] p-2 dark:border-[#333333] dark:bg-[#1B1B1B]">
              {!attachmentLoaded && <SkeletonImage aspectClass="h-48" />}
              <img
                src={safeAttachment}
                alt={task.attachmentName || task.title}
                onLoad={() => setAttachmentLoaded(true)}
                onError={() => setAttachmentLoaded(true)}
                className={`max-h-64 w-full rounded object-contain transition-opacity duration-200 ${
                  attachmentLoaded ? 'opacity-100' : 'hidden opacity-0'
                }`}
              />
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#E5E5E5] pt-4 text-xs text-[#737373] dark:border-[#333333] dark:text-[#A3A3A3]">
            <span>
              Diberikan: <strong className="text-[#171717] dark:text-white">{formatDateId(task.createdAt)}</strong>
            </span>
            <span>
              Deadline: <strong className="text-[#171717] dark:text-white">{formatDateId(task.deadline, true)} WIB</strong>
            </span>
            {safeSource && (
              <a
                href={safeSource}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#D71920] hover:underline dark:text-[#EF4444]"
              >
                Link Sumber <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {safeAttachment && (
              <a
                href={safeAttachment}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#D71920] hover:underline dark:text-[#EF4444]"
              >
                {task.attachmentName ? `Lampiran: ${task.attachmentName}` : 'Buka Lampiran'} <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">
              Persentase Ketuntasan
            </span>
            <span className="font-mono text-2xl font-bold tabular-nums text-[#171717] dark:text-white">
              {task.completionRate}%
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#F7F7F8] dark:bg-[#1B1B1B]">
            <div
              className={`h-full rounded-full ${
                task.completionRate === 100
                  ? 'bg-emerald-600'
                  : 'bg-[#D71920] dark:bg-[#EF4444]'
              }`}
              style={{ width: `${task.completionRate}%` }}
            />
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#E5E5E5] pt-4 text-center dark:border-[#333333]">
            <div>
              <div className="font-mono text-lg font-bold tabular-nums text-[#171717] dark:text-white">
                {task.totalStudents}
              </div>
              <div className="text-xs text-[#737373] dark:text-[#A3A3A3]">Total</div>
            </div>
            <div>
              <div className="font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {task.completedCount}
              </div>
              <div className="text-xs text-[#737373] dark:text-[#A3A3A3]">Selesai</div>
            </div>
            <div>
              <div className="font-mono text-lg font-bold tabular-nums text-[#D71920] dark:text-[#EF4444]">
                {task.pendingCount}
              </div>
              <div className="text-xs text-[#737373] dark:text-[#A3A3A3]">Belum</div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabel Checklist Siswa */}
      <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#222222]">
        <div className="border-b border-[#E5E5E5] p-5 dark:border-[#333333]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
                Daftar Ketuntasan Siswa
              </h2>
              <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
                {isAdmin
                  ? 'Centang kotak aksi untuk memperbarui status ketuntasan siswa secara langsung.'
                  : 'Mode tampilan publik (hanya baca). Login sebagai Sekretaris atau Admin untuk memperbarui status.'}
              </p>
            </div>

            {isAdmin && activeStudents.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onBulkComplete}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 whitespace-nowrap shrink-0"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Tandai Semua Selesai
                </button>
                <button
                  type="button"
                  onClick={onBulkReset}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Status
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-[#F7F7F8] p-1 dark:bg-[#1B1B1B]">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === 'ALL'
                      ? 'bg-white text-[#171717] shadow-xs dark:bg-[#222222] dark:text-white'
                      : 'text-[#737373] dark:text-[#A3A3A3]'
                  }`}
                >
                  Semua ({activeStudents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('COMPLETED')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === 'COMPLETED'
                      ? 'bg-white text-[#171717] shadow-xs dark:bg-[#222222] dark:text-white'
                      : 'text-[#737373] dark:text-[#A3A3A3]'
                  }`}
                >
                  Selesai ({task.completedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('PENDING')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === 'PENDING'
                      ? 'bg-white text-[#171717] shadow-xs dark:bg-[#222222] dark:text-white'
                      : 'text-[#737373] dark:text-[#A3A3A3]'
                  }`}
                >
                  Belum ({task.pendingCount})
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSortBy((prev) =>
                    prev === 'ABSEN' ? 'NAME_ASC' : prev === 'NAME_ASC' ? 'NAME_DESC' : 'ABSEN'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                Urutkan: {sortBy === 'ABSEN' ? 'No. Absen' : sortBy === 'NAME_ASC' ? 'Nama A-Z' : 'Nama Z-A'}
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#A3A3A3]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama siswa..."
                className="w-full rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] py-1.5 pr-3 pl-9 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:bg-white dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </div>
          </div>
        </div>

        {activeStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#737373] dark:text-[#A3A3A3]">
            Daftar siswa belum tersedia.
          </div>
        ) : studentRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#737373] dark:text-[#A3A3A3]">
            Tidak ada siswa yang sesuai filter pencarian.
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-[#E5E5E5]/70 sm:hidden dark:divide-[#333333]">
              {studentRows.map(({ student, completionStatus, completedAt, markedBy }) => {
                const isDone = completionStatus === 'Completed';
                const saveState = savingMap[student.studentId];
                const isUpdating = saveState === 'saving';
                return (
                  <div key={student.studentId} className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#171717] dark:text-white">
                        <span className="font-mono text-xs text-[#737373] dark:text-[#A3A3A3] mr-1.5">
                          {student.studentNumber}.
                        </span>
                        {student.fullName}
                      </p>
                      <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
                        <span
                          className={`font-medium ${
                            isDone
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {isDone ? 'Selesai' : 'Belum Selesai'}
                        </span>
                        {saveState === 'saving' && (
                          <span className="ml-2 text-[11px] text-[#737373] dark:text-[#A3A3A3]">· Menyimpan...</span>
                        )}
                        {saveState === 'saved' && (
                          <span className="ml-2 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">· Tersimpan</span>
                        )}
                        {isDone && completedAt ? ` · ${formatShortDateTime(completedAt)}` : ''}
                        {isDone && markedBy ? ` (${markedBy})` : ''}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={isDone}
                      disabled={!isAdmin || isUpdating}
                      onChange={() => handleCheckboxChange(student.studentId, isDone)}
                      aria-label={`Status ${student.fullName}`}
                      className={`h-6 w-6 shrink-0 rounded border-[#E5E5E5] accent-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:accent-[#EF4444] ${
                        isAdmin ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                      }`}
                    />
                  </div>
                );
              })}
            </div>

            {/* Desktop/Tablet Table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5E5E5] bg-[#F7F7F8] text-xs font-medium text-[#737373] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3]">
                  <tr>
                    <th className="w-16 px-5 py-3">No</th>
                    <th className="px-4 py-3">Nama Siswa</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Waktu Konfirmasi</th>
                    <th className="w-28 px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]/70 dark:divide-[#333333]">
                  {studentRows.map(({ student, completionStatus, completedAt, markedBy }) => {
                    const isDone = completionStatus === 'Completed';
                    const saveState = savingMap[student.studentId];
                    const isUpdating = saveState === 'saving';
                    return (
                      <tr
                        key={student.studentId}
                        className="transition-colors hover:bg-[#F7F7F8] dark:hover:bg-[#1B1B1B]"
                      >
                        <td className="px-5 py-3 font-mono text-xs tabular-nums text-[#737373] dark:text-[#A3A3A3]">
                          {student.studentNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#171717] dark:text-white">
                            {student.fullName}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-medium ${
                                isDone
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {isDone ? 'Selesai' : 'Belum Selesai'}
                            </span>
                            {saveState === 'saving' && (
                              <span className="text-[11px] text-[#737373] dark:text-[#A3A3A3]">Menyimpan...</span>
                            )}
                            {saveState === 'saved' && (
                              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">Tersimpan</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs tabular-nums text-[#737373] dark:text-[#A3A3A3]">
                            {isDone && completedAt ? formatShortDateTime(completedAt) : '-'}
                          </div>
                          {isDone && markedBy && (
                            <div className="text-xs text-[#737373] dark:text-[#A3A3A3]">
                              oleh {markedBy}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <input
                            type="checkbox"
                            checked={isDone}
                            disabled={!isAdmin || isUpdating}
                            onChange={() => handleCheckboxChange(student.studentId, isDone)}
                            aria-label={`Status ${student.fullName}`}
                            className={`h-5 w-5 rounded border-[#E5E5E5] accent-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:accent-[#EF4444] ${
                              isAdmin ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                            }`}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
