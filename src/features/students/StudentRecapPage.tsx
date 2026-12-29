import { useMemo, useState } from 'react';
import { BookOpen, Search, UserCheck } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonList, SkeletonSection } from '../../components/ui/Skeleton';
import { MASTER_DATA, getActiveStudents } from '../../config/masterData';
import type { TaskStatusRecord, TaskWithMetrics } from '../../types';
import { formatDateId, getDeadlineInfo } from '../../utils/format';

interface StudentRecapPageProps {
  tasks: TaskWithMetrics[];
  statuses: TaskStatusRecord[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenTask: (taskId: string) => void;
}

export function StudentRecapPage({
  tasks,
  statuses,
  loading = false,
  error = null,
  onRetry,
  onOpenTask,
}: StudentRecapPageProps) {
  const activeStudents = useMemo(() => getActiveStudents(MASTER_DATA), []);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    activeStudents[0]?.studentId || ''
  );
  const [taskFilter, setTaskFilter] = useState<'ALL' | 'COMPLETED' | 'PENDING'>('ALL');

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return activeStudents.filter(
      (s) => !q || s.fullName.toLowerCase().includes(q) || String(s.studentNumber).includes(q)
    );
  }, [activeStudents, studentSearch]);

  const activeStudent = useMemo(
    () =>
      activeStudents.find((s) => s.studentId === selectedStudentId) ||
      filteredStudents[0] ||
      null,
    [activeStudents, selectedStudentId, filteredStudents]
  );

  const visibleTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'Archived'),
    [tasks]
  );

  const studentRecap = useMemo(() => {
    if (!activeStudent) {
      return { total: 0, completed: 0, pending: 0, pct: 0, rows: [] };
    }

    const statusByTask = new Map(
      statuses
        .filter((s) => s.studentId === activeStudent.studentId)
        .map((s) => [s.taskId, s])
    );

    const rows = visibleTasks.map((task) => {
      const rec = statusByTask.get(task.taskId);
      const isDone = rec?.completionStatus === 'Completed';
      return {
        task,
        isDone,
        completedAt: rec?.completedAt || '',
      };
    });

    const total = rows.length;
    const completed = rows.filter((r) => r.isDone).length;
    const pending = total - completed;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    const filteredRows = rows.filter((r) => {
      if (taskFilter === 'COMPLETED') return r.isDone;
      if (taskFilter === 'PENDING') return !r.isDone;
      return true;
    });

    return { total, completed, pending, pct, rows: filteredRows };
  }, [activeStudent, visibleTasks, statuses, taskFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
          Rekap Ketuntasan Per Siswa
        </h1>
        <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
          Pilih atau cari dari {activeStudents.length} siswa resmi {MASTER_DATA.className} untuk melihat seluruh tugas yang sudah maupun belum diselesaikan.
        </p>
      </div>

      {activeStudents.length === 0 ? (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-10 text-center dark:border-[#333333] dark:bg-[#222222]">
          <UserCheck className="mx-auto h-8 w-8 text-[#737373] dark:text-[#A3A3A3]" />
          <p className="mt-3 text-sm font-medium text-[#171717] dark:text-white">
            Rekap akan tersedia setelah daftar siswa dan tugas ditambahkan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Panel Pilih Siswa */}
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 lg:col-span-4 dark:border-[#333333] dark:bg-[#222222]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#A3A3A3]" />
              <input
                type="search"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Cari nama / no. absen..."
                className="w-full rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] py-2 pr-3 pl-9 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:bg-white dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </div>

            <div className="mt-3 max-h-[500px] space-y-1 overflow-y-auto pr-1">
              {filteredStudents.map((student) => {
                const isSelected = activeStudent?.studentId === student.studentId;
                return (
                  <button
                    key={student.studentId}
                    type="button"
                    onClick={() => setSelectedStudentId(student.studentId)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                      isSelected
                        ? 'bg-[#D71920] text-white dark:bg-[#EF4444]'
                        : 'text-[#171717] hover:bg-[#F7F7F8] dark:text-white dark:hover:bg-[#1B1B1B]'
                    }`}
                  >
                    <span className="truncate font-medium">
                      {student.studentNumber}. {student.fullName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Panel Ringkasan & Daftar Tugas Siswa */}
          <div className="space-y-4 lg:col-span-8">
            {activeStudent && (
              <>
                <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">
                        Absen #{activeStudent.studentNumber} · {MASTER_DATA.className}
                      </p>
                      <h2 className="mt-1 font-display text-xl font-bold text-[#171717] dark:text-white">
                        {activeStudent.fullName}
                      </h2>
                    </div>

                    <div className="text-right">
                      <span className="font-mono text-2xl font-bold tabular-nums text-[#D71920] dark:text-[#EF4444]">
                        {studentRecap.pct}%
                      </span>
                      <p className="text-xs text-[#737373] dark:text-[#A3A3A3]">
                        {studentRecap.completed} dari {studentRecap.total} tugas selesai
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#F7F7F8] dark:bg-[#1B1B1B]">
                    <div
                      className={`h-full rounded-full ${
                        studentRecap.pct === 100
                          ? 'bg-emerald-600'
                          : 'bg-[#D71920] dark:bg-[#EF4444]'
                      }`}
                      style={{ width: `${studentRecap.pct}%` }}
                    />
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#222222]">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] px-5 py-4 dark:border-[#333333]">
                    <h3 className="font-display text-sm font-semibold text-[#171717] dark:text-white">
                      Daftar Tugas Siswa
                    </h3>
                    <div className="flex items-center gap-1 rounded-lg bg-[#F7F7F8] p-1 dark:bg-[#1B1B1B]">
                      {(
                        [
                          { id: 'ALL', label: `Semua (${studentRecap.total})` },
                          { id: 'COMPLETED', label: `Selesai (${studentRecap.completed})` },
                          { id: 'PENDING', label: `Belum (${studentRecap.pending})` },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTaskFilter(tab.id)}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            taskFilter === tab.id
                              ? 'bg-white text-[#171717] shadow-xs dark:bg-[#222222] dark:text-white'
                              : 'text-[#737373] dark:text-[#A3A3A3]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {loading ? (
                    <SkeletonSection label="Memuat rekap tugas siswa..." className="p-2">
                      <SkeletonList rows={4} className="border-0" />
                    </SkeletonSection>
                  ) : error && tasks.length === 0 ? (
                    <div className="p-4">
                      <ErrorState message={error} onRetry={onRetry} />
                    </div>
                  ) : studentRecap.rows.length === 0 ? (
                    <EmptyState
                      icon={<BookOpen className="h-5 w-5" />}
                      title={
                        visibleTasks.length === 0
                          ? 'Belum ada tugas yang tersedia'
                          : 'Tidak ada tugas pada kategori ini'
                      }
                      description={
                        visibleTasks.length === 0
                          ? 'Rekap siswa akan tampil setelah tugas kelas ditambahkan.'
                          : 'Pilih filter lain untuk melihat daftar tugas siswa.'
                      }
                    />
                  ) : (
                    <div className="divide-y divide-[#E5E5E5]/70 dark:divide-[#333333]">
                      {studentRecap.rows.map(({ task, isDone }) => {
                        const dl = getDeadlineInfo(task.deadline);
                        return (
                          <button
                            key={task.taskId}
                            type="button"
                            onClick={() => onOpenTask(task.taskId)}
                            className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[#F7F7F8] dark:hover:bg-[#1B1B1B]"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#D71920] dark:text-[#EF4444]">
                                {task.subjectName}
                              </p>
                              <p className="mt-0.5 truncate text-sm font-medium text-[#171717] dark:text-white">
                                {task.title}
                              </p>
                              <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
                                Deadline: {formatDateId(task.deadline)} ({dl.label})
                              </p>
                            </div>
                            <span
                              className={`text-xs font-semibold shrink-0 ${
                                isDone
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {isDone ? 'Selesai' : 'Belum Selesai'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
