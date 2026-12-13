import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Database,
  Filter,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { MASTER_DATA, getActiveStudents, getAllInstructors } from '../../config/masterData';
import type { TaskWithMetrics } from '../../types';
import { formatDateId, getDeadlineInfo } from '../../utils/format';

interface DashboardPageProps {
  tasks: TaskWithMetrics[];
  connected: boolean;
  configured: boolean;
  isAdmin: boolean;
  globalSearch: string;
  onRetryConnection: () => void;
  onOpenSetup: () => void;
  onOpenTask: (taskId: string) => void;
  onOpenAllTasks: () => void;
  onOpenCreateTask: () => void;
}

export function DashboardPage({
  tasks,
  connected,
  configured,
  isAdmin,
  globalSearch,
  onRetryConnection,
  onOpenSetup,
  onOpenTask,
  onOpenAllTasks,
  onOpenCreateTask,
}: DashboardPageProps) {
  const prefersReducedMotion = useReducedMotion();
  const stripRef = useRef<HTMLDivElement>(null);

  const { scrollY } = useScroll();
  const parallaxY = useTransform(scrollY, [0, 320], [0, prefersReducedMotion ? 0 : 28]);

  const stripScrollRaw = useMotionValue(0);
  const stripProgress = useSpring(stripScrollRaw, { stiffness: 280, damping: 32 });

  const [localSearch, setLocalSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [teacherFilter, setTeacherFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deadlineFilter, setDeadlineFilter] = useState('ALL');

  const activeStudentsCount = getActiveStudents(MASTER_DATA).length;
  const allInstructors = useMemo(() => getAllInstructors(MASTER_DATA), []);

  const effectiveSearch = (globalSearch || localSearch).trim().toLowerCase();

  const visibleTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'Archived'),
    [tasks]
  );

  const stats = useMemo(() => {
    const total = visibleTasks.length;
    const active = visibleTasks.filter((t) => t.status === 'Active').length;
    const fullyCompleted = visibleTasks.filter(
      (t) => t.totalStudents > 0 && t.completedCount === t.totalStudents
    ).length;
    const hasPending = visibleTasks.filter(
      (t) => t.totalStudents > 0 && t.pendingCount > 0
    ).length;

    const totalPossible = visibleTasks.reduce((acc, t) => acc + t.totalStudents, 0);
    const totalDone = visibleTasks.reduce((acc, t) => acc + t.completedCount, 0);
    const overallPct = totalPossible > 0 ? Math.round((totalDone / totalPossible) * 100) : 0;

    return { total, active, fullyCompleted, hasPending, overallPct, totalDone, totalPossible };
  }, [visibleTasks]);

  const priorityTasks = useMemo(() => {
    return [...visibleTasks]
      .filter((t) => t.status === 'Active')
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
      .slice(0, 8);
  }, [visibleTasks]);

  const attentionTasks = useMemo(() => {
    return [...visibleTasks]
      .filter((t) => t.status === 'Active' && t.pendingCount > 0)
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
      .slice(0, 5);
  }, [visibleTasks]);

  const subjectBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; code: string; done: number; total: number }>();
    for (const task of visibleTasks) {
      const current = map.get(task.subjectId) || {
        name: task.subjectName,
        code: task.subjectCode,
        done: 0,
        total: 0,
      };
      current.done += task.completedCount;
      current.total += task.totalStudents;
      map.set(task.subjectId, current);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        pct: item.total > 0 ? Math.round((item.done / item.total) * 100) : 0,
      }))
      .slice(0, 5);
  }, [visibleTasks]);

  const filteredTasks = useMemo(() => {
    return visibleTasks
      .filter((task) => {
        if (
          effectiveSearch &&
          !task.title.toLowerCase().includes(effectiveSearch) &&
          !task.subjectName.toLowerCase().includes(effectiveSearch) &&
          !task.teacherName.toLowerCase().includes(effectiveSearch)
        ) {
          return false;
        }
        if (subjectFilter !== 'ALL' && task.subjectId !== subjectFilter) return false;
        if (teacherFilter !== 'ALL' && task.teacherId !== teacherFilter) return false;
        if (statusFilter === 'COMPLETE_ALL' && !(task.totalStudents > 0 && task.pendingCount === 0)) {
          return false;
        }
        if (statusFilter === 'HAS_PENDING' && !(task.pendingCount > 0)) {
          return false;
        }
        if (statusFilter === 'ACTIVE' && task.status !== 'Active') return false;

        if (deadlineFilter !== 'ALL') {
          const info = getDeadlineInfo(task.deadline);
          if (deadlineFilter === 'OVERDUE' && info.urgency !== 'overdue') return false;
          if (deadlineFilter === 'SOON' && info.urgency !== 'today' && info.urgency !== 'soon') {
            return false;
          }
          if (deadlineFilter === 'NORMAL' && info.urgency !== 'normal') return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [visibleTasks, effectiveSearch, subjectFilter, teacherFilter, statusFilter, deadlineFilter]);

  const scrollStrip = (direction: 'left' | 'right') => {
    if (!stripRef.current) return;
    const offset = direction === 'left' ? -320 : 320;
    stripRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  const handleStripScroll = () => {
    const el = stripRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    stripScrollRaw.set(maxScroll > 0 ? el.scrollLeft / maxScroll : 0);
  };

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (stats.overallPct / 100) * ringCircumference;

  return (
    <div className="space-y-8">
      {/* A. HERO SECTION DENGAN PARALLAX BACKGROUND HALUS */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white px-6 py-7 sm:px-8 sm:py-9 dark:border-[#333333] dark:bg-[#222222]">
        <motion.div
          style={{ y: parallaxY }}
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 right-0 -bottom-12 left-0 opacity-[0.38] dark:opacity-[0.18]"
        >
          <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="ctt-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.75"
                  className="text-[#E5E5E5] dark:text-[#333333]"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#ctt-grid)" />
          </svg>
        </motion.div>

        <div className="relative z-10 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#D71920] dark:text-[#EF4444]">
              {MASTER_DATA.schoolName} · {MASTER_DATA.className} · Semester {MASTER_DATA.semester} {MASTER_DATA.academicYear}
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl dark:text-white">
              Monitoring Tugas & Ketuntasan Siswa
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#737373] dark:text-[#A3A3A3]">
              Pantau progres pengerjaan tugas {activeStudentsCount} siswa di {MASTER_DATA.subjects.length} mata pelajaran, tenggat pengumpulan terdekat, dan rekap ketuntasan kelas berbasis Google Spreadsheet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isAdmin && connected && (
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={onOpenCreateTask}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D71920] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#B5121B] dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Buat Tugas Baru
              </motion.button>
            )}
            <button
              type="button"
              onClick={onOpenAllTasks}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2.5 text-sm font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
            >
              Semua Tugas
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* STATUS JUJUR JIKA GOOGLE SPREADSHEET BELUM DIKONFIGURASI */}
      {!connected && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E5E5] bg-white p-5 dark:border-[#333333] dark:bg-[#222222]">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="text-sm font-semibold text-[#171717] dark:text-white">
                {configured
                  ? 'Google Spreadsheet belum diinisialisasi'
                  : 'Google Spreadsheet belum dikonfigurasi.'}
              </p>
              <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
                {configured
                  ? 'Endpoint Google Apps Script sudah terdeteksi. Jalankan Initialize Database pada halaman Google Workspace Setup.'
                  : 'Aplikasi sedang berjalan dalam mode persiapan struktur. Hubungkan URL Web App Google Apps Script dan API Secret untuk memuat data tugas nyata.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenSetup}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D71920] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#B5121B] dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
            >
              <Database className="h-3.5 w-3.5" />
              Google Workspace Setup
            </button>
            <button
              type="button"
              onClick={onRetryConnection}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Cek Ulang
            </button>
          </div>
        </div>
      )}

      {/* B. 4 KARTU RINGKASAN STATISTIK UTAMA */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 dark:border-[#333333] dark:bg-[#222222]">
          <p className="text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">Total Tugas</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#171717] dark:text-white">
            {connected ? stats.total : '—'}
          </p>
          <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
            Tercatat dalam periode aktif
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 dark:border-[#333333] dark:bg-[#222222]">
          <p className="text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">Tugas Aktif</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#D71920] dark:text-[#EF4444]">
            {connected ? stats.active : '—'}
          </p>
          <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
            Sedang dalam masa pengerjaan
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 dark:border-[#333333] dark:bg-[#222222]">
          <p className="text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">
            Tuntas Seluruh Siswa
          </p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {connected ? stats.fullyCompleted : '—'}
          </p>
          <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
            100% siswa selesai
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 dark:border-[#333333] dark:bg-[#222222]">
          <p className="text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">
            Perlu Perhatian
          </p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {connected ? stats.hasPending : '—'}
          </p>
          <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
            Masih ada siswa belum selesai
          </p>
        </div>
      </section>

      {/* C. HORIZONTAL SCROLL SECTION — SOROTAN TUGAS PRIORITAS */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
              Sorotan Tugas Aktif
            </h2>
            <p className="text-xs text-[#737373] dark:text-[#A3A3A3]">
              Diurutkan berdasarkan tenggat pengumpulan terdekat
            </p>
          </div>

          {priorityTasks.length > 0 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollStrip('left')}
                aria-label="Geser ke kiri"
                className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollStrip('right')}
                aria-label="Geser ke kanan"
                className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {priorityTasks.length === 0 ? (
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-8 text-center text-sm text-[#737373] dark:border-[#333333] dark:bg-[#222222] dark:text-[#A3A3A3]">
            {connected
              ? 'Belum ada tugas aktif saat ini.'
              : 'Google Spreadsheet belum dikonfigurasi. Daftar tugas akan muncul setelah database terhubung.'}
          </div>
        ) : (
          <div className="space-y-2">
            <div
              ref={stripRef}
              onScroll={handleStripScroll}
              className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {priorityTasks.map((task) => {
                const dl = getDeadlineInfo(task.deadline);
                return (
                  <motion.button
                    key={task.taskId}
                    type="button"
                    whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                    transition={{ duration: 0.16 }}
                    onClick={() => onOpenTask(task.taskId)}
                    className="w-72 shrink-0 snap-start rounded-xl border border-[#E5E5E5] bg-white p-5 text-left transition-colors hover:border-[#D71920] dark:border-[#333333] dark:bg-[#222222] dark:hover:border-[#EF4444] sm:w-80"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#D71920] dark:text-[#EF4444] truncate">
                        {task.subjectCode || task.subjectName}
                      </span>
                      <span
                        className={`font-medium tabular-nums shrink-0 ${
                          dl.urgency === 'overdue'
                            ? 'text-[#D71920] dark:text-[#EF4444]'
                            : dl.urgency === 'today' || dl.urgency === 'soon'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#737373] dark:text-[#A3A3A3]'
                        }`}
                      >
                        {dl.label}
                      </span>
                    </div>

                    <h3 className="mt-2 line-clamp-1 font-display text-sm font-semibold text-[#171717] dark:text-white">
                      {task.title}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-[#737373] dark:text-[#A3A3A3]">
                      {task.teacherName} · {formatDateId(task.deadline)}
                    </p>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#737373] dark:text-[#A3A3A3]">Ketuntasan</span>
                        <span className="font-mono font-semibold tabular-nums text-[#171717] dark:text-white">
                          {task.completedCount}/{task.totalStudents} ({task.completionRate}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F7F7F8] dark:bg-[#1B1B1B]">
                        <div
                          className={`h-full rounded-full ${
                            task.completionRate === 100
                              ? 'bg-emerald-600'
                              : 'bg-[#D71920] dark:bg-[#EF4444]'
                          }`}
                          style={{ width: `${task.completionRate}%` }}
                        />
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {priorityTasks.length > 3 && (
              <div className="h-0.5 w-full overflow-hidden rounded-full bg-[#E5E5E5] dark:bg-[#333333]">
                <motion.div
                  style={{ scaleX: stripProgress, transformOrigin: '0% 50%' }}
                  className="h-full bg-[#D71920] dark:bg-[#EF4444]"
                />
              </div>
            )}
          </div>
        )}
      </section>

      {/* D. PINNED / STICKY SCROLL SECTION — PROGRES KELAS & DAFTAR TUGAS */}
      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
            <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
              Progres Ketuntasan Kelas
            </h2>
            <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
              Akumulasi ketuntasan seluruh tugas aktif dan selesai
            </p>

            <div className="mt-6 flex items-center gap-5">
              <div className="relative h-28 w-28 shrink-0">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 112 112">
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    className="text-[#F7F7F8] dark:text-[#1B1B1B]"
                  />
                  <motion.circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    initial={{ strokeDashoffset: ringCircumference }}
                    animate={{ strokeDashoffset: connected ? ringOffset : ringCircumference }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                    className={
                      stats.overallPct === 100
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-[#D71920] dark:text-[#EF4444]'
                    }
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-xl font-bold tabular-nums text-[#171717] dark:text-white">
                    {connected ? `${stats.overallPct}%` : '—'}
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-[#737373] dark:text-[#A3A3A3]">Status Tuntas</span>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#171717] dark:text-white">
                    {connected ? `${stats.totalDone} / ${stats.totalPossible}` : '—'}
                  </div>
                </div>
                <div>
                  <span className="text-[#737373] dark:text-[#A3A3A3]">Jumlah Siswa</span>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#171717] dark:text-white">
                    {activeStudentsCount} siswa
                  </div>
                </div>
              </div>
            </div>

            {subjectBreakdown.length > 0 && (
              <div className="mt-6 space-y-3 border-t border-[#E5E5E5] pt-5 dark:border-[#333333]">
                <p className="text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">
                  Ketuntasan Per Mata Pelajaran
                </p>
                {subjectBreakdown.map((sub) => (
                  <div key={sub.code + sub.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-[#171717] dark:text-white">
                        {sub.name}
                      </span>
                      <span className="font-mono tabular-nums text-[#737373] dark:text-[#A3A3A3]">
                        {sub.pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F7F7F8] dark:bg-[#1B1B1B]">
                      <div
                        className={`h-full rounded-full ${
                          sub.pct === 100
                            ? 'bg-emerald-600'
                            : 'bg-[#D71920] dark:bg-[#EF4444]'
                        }`}
                        style={{ width: `${sub.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tugas Membutuhkan Perhatian */}
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#171717] dark:text-white">
                Deadline Terdekat & Belum Tuntas
              </h2>
              <Calendar className="h-4 w-4 text-[#737373] dark:text-[#A3A3A3]" />
            </div>

            {attentionTasks.length === 0 ? (
              <p className="mt-4 text-xs text-[#737373] dark:text-[#A3A3A3]">
                {connected
                  ? 'Tidak ada tugas yang membutuhkan tindak lanjut segera.'
                  : 'Informasi deadline belum tersedia.'}
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#E5E5E5]/70 dark:divide-[#333333]">
                {attentionTasks.map((task) => {
                  const dl = getDeadlineInfo(task.deadline);
                  return (
                    <button
                      key={task.taskId}
                      type="button"
                      onClick={() => onOpenTask(task.taskId)}
                      className="block w-full py-2.5 text-left transition-colors hover:bg-[#F7F7F8] dark:hover:bg-[#1B1B1B]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-[#171717] dark:text-white">
                          {task.title}
                        </span>
                        <span
                          className={`text-xs font-medium tabular-nums shrink-0 ${
                            dl.urgency === 'overdue'
                              ? 'text-[#D71920] dark:text-[#EF4444]'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {dl.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
                        {task.pendingCount} siswa belum selesai
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Kolom Kanan — Tugas Terbaru + Pencarian & Filter */}
        <div className="rounded-xl border border-[#E5E5E5] bg-white lg:col-span-8 dark:border-[#333333] dark:bg-[#222222]">
          <div className="border-b border-[#E5E5E5] p-5 dark:border-[#333333]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
                  Tugas Terbaru
                </h2>
                <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A3A3A3]">
                  Pilih tugas untuk melihat rincian materi dan ketuntasan siswa
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#A3A3A3]" />
                <input
                  type="search"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Cari tugas, mapel, guru..."
                  className="w-full rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] py-1.5 pr-3 pl-9 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:bg-white dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">
                <Filter className="h-3.5 w-3.5" />
                Filter:
              </div>

              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              >
                <option value="ALL">Semua Mapel ({MASTER_DATA.subjects.length})</option>
                {MASTER_DATA.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code} — {sub.name}
                  </option>
                ))}
              </select>

              <select
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              >
                <option value="ALL">Semua Guru / Pengajar</option>
                {allInstructors.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              >
                <option value="ALL">Semua Status</option>
                <option value="ACTIVE">Aktif</option>
                <option value="HAS_PENDING">Belum Tuntas</option>
                <option value="COMPLETE_ALL">Tuntas 100%</option>
              </select>

              <select
                value={deadlineFilter}
                onChange={(e) => setDeadlineFilter(e.target.value)}
                className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              >
                <option value="ALL">Semua Deadline</option>
                <option value="OVERDUE">Terlewat</option>
                <option value="SOON">Mendekati</option>
                <option value="NORMAL">Masih Lama</option>
              </select>
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-[#171717] dark:text-white">
                {!connected
                  ? 'Google Spreadsheet belum dikonfigurasi.'
                  : visibleTasks.length === 0
                    ? 'Belum ada tugas yang tersedia.'
                    : 'Tidak ada tugas yang sesuai dengan pencarian.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E5E5]/70 dark:divide-[#333333]">
              {filteredTasks.map((task) => {
                const dl = getDeadlineInfo(task.deadline);
                return (
                  <button
                    key={task.taskId}
                    type="button"
                    onClick={() => onOpenTask(task.taskId)}
                    className="flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F7F7F8] sm:flex-row sm:items-center sm:justify-between dark:hover:bg-[#1B1B1B]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#737373] dark:text-[#A3A3A3]">
                        <span className="font-semibold text-[#D71920] dark:text-[#EF4444]">
                          {task.subjectName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{task.teacherName}</span>
                      </div>
                      <h3 className="mt-1 truncate font-display text-sm font-semibold text-[#171717] dark:text-white">
                        {task.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
                        Deadline: <strong className="font-mono font-bold tabular-nums text-[#171717] dark:text-white">{formatDateId(task.deadline)}</strong>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span
                          className={
                            dl.urgency === 'overdue'
                              ? 'text-[#D71920] dark:text-[#EF4444]'
                              : dl.urgency === 'today' || dl.urgency === 'soon'
                                ? 'text-amber-600 dark:text-amber-400'
                                : ''
                          }
                        >
                          {dl.label}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-4 sm:shrink-0">
                      <div className="text-right">
                        <div className="font-mono text-xs font-semibold tabular-nums text-[#171717] dark:text-white">
                          {task.completedCount}/{task.totalStudents} ({task.completionRate}%)
                        </div>
                        <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-[#E5E5E5] dark:bg-[#333333]">
                          <div
                            className={`h-full rounded-full ${
                              task.completionRate === 100
                                ? 'bg-emerald-600'
                                : 'bg-[#D71920] dark:bg-[#EF4444]'
                            }`}
                            style={{ width: `${task.completionRate}%` }}
                          />
                        </div>
                      </div>
                      <ArrowRight className="hidden h-4 w-4 text-[#737373] sm:block dark:text-[#A3A3A3]" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
