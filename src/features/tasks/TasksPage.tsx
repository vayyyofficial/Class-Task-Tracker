import { useMemo, useState } from 'react';
import { Archive, BookOpen, Edit2, Eye, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonList, SkeletonSection } from '../../components/ui/Skeleton';
import { MASTER_DATA, getAllInstructors } from '../../config/masterData';
import type { TaskRecord, TaskWithMetrics } from '../../types';
import { formatDateId, getDeadlineInfo } from '../../utils/format';

interface TasksPageProps {
  tasks: TaskWithMetrics[];
  adminMode: boolean;
  connected: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenTask: (taskId: string) => void;
  onCreateTask: () => void;
  onEditTask: (task: TaskRecord) => void;
  onArchiveTask: (task: TaskWithMetrics) => void;
  onRestoreTask: (task: TaskWithMetrics) => void;
  onDeleteTask: (task: TaskWithMetrics) => void;
}

export function TasksPage({
  tasks,
  adminMode,
  connected,
  loading = false,
  error = null,
  onRetry,
  onOpenTask,
  onCreateTask,
  onEditTask,
  onArchiveTask,
  onRestoreTask,
  onDeleteTask,
}: TasksPageProps) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [teacherFilter, setTeacherFilter] = useState('ALL');
  const [lifecycleTab, setLifecycleTab] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE');

  const allInstructors = useMemo(() => getAllInstructors(MASTER_DATA), []);

  const filtered = useMemo(() => {
    return tasks
      .filter((t) => {
        if (lifecycleTab === 'ACTIVE' && t.status === 'Archived') return false;
        if (lifecycleTab === 'ARCHIVED' && t.status !== 'Archived') return false;
        if (!adminMode && t.status === 'Archived') return false;

        const q = search.trim().toLowerCase();
        if (
          q &&
          !t.title.toLowerCase().includes(q) &&
          !t.subjectName.toLowerCase().includes(q) &&
          !t.teacherName.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (subjectFilter !== 'ALL' && t.subjectId !== subjectFilter) return false;
        if (teacherFilter !== 'ALL' && t.teacherId !== teacherFilter) return false;
        return true;
      })
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
  }, [tasks, lifecycleTab, adminMode, search, subjectFilter, teacherFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
            {adminMode ? 'Manajemen Tugas Kelas' : 'Semua Tugas Kelas'}
          </h1>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
            {adminMode
              ? 'Buat, perbarui, arsipkan, atau kelola tugas dan checklist 26 siswa pada Google Spreadsheet.'
              : 'Daftar seluruh tugas kelas beserta status ketuntasan dan batas pengumpulan.'}
          </p>
        </div>

        {adminMode && (
          <button
            type="button"
            disabled={!connected}
            onClick={onCreateTask}
            className="inline-flex items-center gap-2 rounded-lg bg-[#D71920] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Create New Task
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-white p-4 dark:border-[#333333] dark:bg-[#222222]">
        <div className="flex flex-wrap items-center gap-3">
          {adminMode && (
            <div className="flex items-center gap-1 rounded-lg bg-[#F7F7F8] p-1 dark:bg-[#1B1B1B]">
              <button
                type="button"
                onClick={() => setLifecycleTab('ACTIVE')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  lifecycleTab === 'ACTIVE'
                    ? 'bg-white text-[#171717] shadow-xs dark:bg-[#222222] dark:text-white'
                    : 'text-[#737373] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:text-white'
                }`}
              >
                Aktif & Selesai
              </button>
              <button
                type="button"
                onClick={() => setLifecycleTab('ARCHIVED')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  lifecycleTab === 'ARCHIVED'
                    ? 'bg-white text-[#171717] shadow-xs dark:bg-[#222222] dark:text-white'
                    : 'text-[#737373] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:text-white'
                }`}
              >
                Arsip
              </button>
            </div>
          )}

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
          >
            <option value="ALL">Semua Mata Pelajaran ({MASTER_DATA.subjects.length})</option>
            {MASTER_DATA.subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.code} — {sub.name}
              </option>
            ))}
          </select>

          <select
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
            className="rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
          >
            <option value="ALL">Semua Guru / Pengajar</option>
            {allInstructors.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#A3A3A3]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari tugas..."
            className="w-full rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] py-2 pr-3 pl-9 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:bg-white dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
          />
        </div>
      </div>

      {/* Daftar Tugas */}
      <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#222222]">
        {loading ? (
          <SkeletonSection label="Memuat daftar tugas..." className="p-2">
            <SkeletonList rows={5} className="border-0" />
          </SkeletonSection>
        ) : error && tasks.length === 0 ? (
          <div className="p-4">
            <ErrorState message={error} onRetry={onRetry} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title={
              !connected
                ? 'Data tugas belum tersedia'
                : lifecycleTab === 'ARCHIVED'
                  ? 'Belum ada tugas yang diarsipkan'
                  : 'Belum ada tugas yang ditemukan'
            }
            description={
              !connected
                ? 'Koneksi data kelas belum aktif saat ini.'
                : lifecycleTab === 'ARCHIVED'
                  ? 'Tugas yang diarsipkan akan tampil di sini.'
                  : 'Coba ubah filter pencarian atau tambahkan tugas baru.'
            }
            action={
              adminMode && lifecycleTab === 'ACTIVE' && connected ? (
                <button
                  type="button"
                  onClick={onCreateTask}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D71920] px-4 py-2 text-sm font-medium text-white hover:bg-[#B5121B] dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
                >
                  <Plus className="h-4 w-4" />
                  Buat Tugas Pertama
                </button>
              ) : undefined
            }
          />
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-[#E5E5E5]/70 sm:hidden dark:divide-[#333333]">
              {filtered.map((task) => {
                const dl = getDeadlineInfo(task.deadline);
                return (
                  <div key={task.taskId} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenTask(task.taskId)}
                        className="text-left"
                      >
                        <p className="text-xs font-semibold text-[#D71920] dark:text-[#EF4444]">
                          {task.subjectName}
                        </p>
                        <h3 className="mt-0.5 font-display text-sm font-semibold text-[#171717] dark:text-white">
                          {task.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
                          {task.teacherName}
                        </p>
                      </button>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#171717] dark:text-white shrink-0">
                        {task.completedCount}/{task.totalStudents} ({task.completionRate}%)
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={
                          dl.urgency === 'overdue'
                            ? 'text-[#D71920] dark:text-[#EF4444]'
                            : dl.urgency === 'today' || dl.urgency === 'soon'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#737373] dark:text-[#A3A3A3]'
                        }
                      >
                        {formatDateId(task.deadline)} · {dl.label}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenTask(task.taskId)}
                          className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-medium text-[#171717] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white"
                        >
                          Detail
                        </button>
                        {adminMode && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditTask(task)}
                              aria-label="Edit Tugas"
                              className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-[#737373] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3]"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            {task.status === 'Archived' ? (
                              <button
                                type="button"
                                onClick={() => onRestoreTask(task)}
                                aria-label="Pulihkan Tugas"
                                className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-emerald-600 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-emerald-400"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onArchiveTask(task)}
                                aria-label="Arsipkan Tugas"
                                className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-amber-600 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-amber-400"
                              >
                                <Archive className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteTask(task)}
                              aria-label="Hapus Tugas"
                              className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#EF4444]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5E5E5] bg-[#F7F7F8] text-xs font-medium text-[#737373] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3]">
                  <tr>
                    <th className="px-5 py-3">Judul Tugas</th>
                    <th className="px-4 py-3">Mata Pelajaran & Guru</th>
                    <th className="px-4 py-3">Deadline</th>
                    <th className="px-4 py-3 text-right">Ketuntasan</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]/70 dark:divide-[#333333]">
                  {filtered.map((task) => {
                    const dl = getDeadlineInfo(task.deadline);
                    return (
                      <tr
                        key={task.taskId}
                        className="transition-colors hover:bg-[#F7F7F8] dark:hover:bg-[#1B1B1B]"
                      >
                        <td className="px-5 py-4">
                          <button
                            type="button"
                            onClick={() => onOpenTask(task.taskId)}
                            className="text-left font-medium text-[#171717] hover:text-[#D71920] dark:text-white dark:hover:text-[#EF4444]"
                          >
                            {task.title}
                          </button>
                          <div className="mt-0.5 font-mono text-xs text-[#737373] dark:text-[#A3A3A3]">
                            {task.taskId} · {task.status === 'Archived' ? 'Diarsipkan' : task.status === 'Completed' ? 'Tuntas' : 'Aktif'}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-sm text-[#171717] dark:text-white">
                            {task.subjectName}
                          </div>
                          <div className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
                            {task.teacherName}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-mono text-xs tabular-nums text-[#171717] dark:text-white">
                            {formatDateId(task.deadline)}
                          </div>
                          <div
                            className={`mt-0.5 text-xs ${
                              dl.urgency === 'overdue'
                                ? 'text-[#D71920] dark:text-[#EF4444]'
                                : dl.urgency === 'today' || dl.urgency === 'soon'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-[#737373] dark:text-[#A3A3A3]'
                            }`}
                          >
                            {dl.label}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-xs tabular-nums">
                          <span className="font-semibold text-[#171717] dark:text-white">
                            {task.completedCount}/{task.totalStudents}
                          </span>{' '}
                          <span className="text-[#737373] dark:text-[#A3A3A3]">
                            ({task.completionRate}%)
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenTask(task.taskId)}
                              title="Lihat Detail & Checklist"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Detail
                            </button>

                            {adminMode && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onEditTask(task)}
                                  title="Edit Tugas"
                                  className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-[#737373] hover:bg-[#F7F7F8] hover:text-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3] dark:hover:bg-[#333333] dark:hover:text-[#EF4444]"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>

                                {task.status === 'Archived' ? (
                                  <button
                                    type="button"
                                    onClick={() => onRestoreTask(task)}
                                    title="Pulihkan Tugas"
                                    className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-[#737373] hover:bg-[#F7F7F8] hover:text-emerald-600 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3] dark:hover:bg-[#333333]"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onArchiveTask(task)}
                                    title="Arsipkan Tugas"
                                    className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-[#737373] hover:bg-[#F7F7F8] hover:text-amber-600 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3] dark:hover:bg-[#333333]"
                                  >
                                    <Archive className="h-3.5 w-3.5" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(task)}
                                  title="Hapus Permanen"
                                  className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-[#737373] hover:bg-[#D71920]/10 hover:text-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3] dark:hover:bg-[#EF4444]/15 dark:hover:text-[#EF4444]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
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
