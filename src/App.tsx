import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckSquare,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { TaskFormModal } from './components/TaskFormModal';
import { ToastContainer, type ToastItem } from './components/ToastContainer';
import { WhatsAppModal } from './components/WhatsAppModal';
import { MASTER_DATA, getActiveStudents, getAllInstructors } from './config/masterData';
import { api, setInMemoryToken } from './lib/api';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import { AdminAccountsPage } from './pages/AdminAccountsPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { GoogleConnectionPage } from './pages/GoogleConnectionPage';
import { ReportsPage } from './pages/ReportsPage';
import { StudentRecapPage } from './pages/StudentRecapPage';
import { TaskDetailPage } from './pages/TaskDetailPage';
import { TasksPage } from './pages/TasksPage';
import type {
  AdminUserPublic,
  GoogleConnectionStatus,
  TaskRecord,
  TaskStatusRecord,
  TaskWithMetrics,
} from './types';

type ActiveView =
  | 'dashboard'
  | 'tasks'
  | 'task-detail'
  | 'student-recap'
  | 'admin-login'
  | 'admin-tasks'
  | 'reports'
  | 'activity-logs'
  | 'admin-accounts'
  | 'google-setup';

interface PendingConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'danger' | 'primary';
  action: () => Promise<void>;
}

export default function App() {
  const prefersReducedMotion = useReducedMotion();

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('ctt_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('ctt_theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('ctt_theme', 'light');
    }
  }, [darkMode]);

  const [view, setView] = useState<ActiveView>('dashboard');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const [connection, setConnection] = useState<GoogleConnectionStatus | null>(null);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [statuses, setStatuses] = useState<TaskStatusRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [admin, setAdmin] = useState<AdminUserPublic | null>(null);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);
  const [waTask, setWaTask] = useState<TaskWithMetrics | null>(null);
  const [confirmState, setConfirmState] = useState<PendingConfirmState | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadAllData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [connRes, dashRes, sessionRes] = await Promise.all([
        api.getConnectionStatus().catch((err): GoogleConnectionStatus => {
          const message = err instanceof Error ? err.message : 'Endpoint API server tidak merespons.';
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
            error: `Gagal menghubungi server API (/api/connection/status): ${message}`,
            actionRequired:
              'Jika website baru di-deploy ke Netlify, pastikan Environment Variables (GAS_WEB_APP_URL, GAS_SHARED_SECRET, SESSION_SECRET) sudah diisi di Netlify -> Site configuration -> Environment variables lalu klik Trigger deploy -> Clear cache and deploy site.',
            checkedAt: new Date().toISOString(),
            matrix: {
              appsScript: 'Error',
              googleSheets: 'Error',
              googleDrive: 'Error',
              databaseReadWrite: 'Error',
              pdfExport: 'Not Ready',
            },
          };
        }),
        api.getDashboard().catch((err) => {
          setDataError(err instanceof Error ? err.message : 'Gagal memuat data.');
          return null;
        }),
        api.getSession().catch(() => ({ authenticated: false, needsBootstrap: false, admin: null })),
      ]);

      setConnection(connRes);
      if (dashRes) {
        setTasks(dashRes.tasks);
        setStatuses(dashRes.statuses);
        if (dashRes.connectionError && connRes.connected) {
          setDataError(dashRes.connectionError);
        }
      }
      setAdmin(sessionRes.authenticated ? sessionRes.admin : null);
      setNeedsBootstrap(Boolean(sessionRes.needsBootstrap));
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal terhubung ke server.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const tasksWithMetrics = useMemo<TaskWithMetrics[]>(() => {
    const activeStudents = getActiveStudents(MASTER_DATA);
    const subjectMap = new Map(MASTER_DATA.subjects.map((s) => [s.id, s]));
    const teacherMap = new Map(getAllInstructors(MASTER_DATA).map((t) => [t.id, t]));
    const studentIdSet = new Set(activeStudents.map((s) => s.studentId));
    const totalStudents = activeStudents.length;

    const completedCountByTask = new Map<string, number>();
    for (const st of statuses) {
      if (st.completionStatus === 'Completed' && studentIdSet.has(st.studentId)) {
        completedCountByTask.set(st.taskId, (completedCountByTask.get(st.taskId) || 0) + 1);
      }
    }

    return tasks.map((task) => {
      const sub = subjectMap.get(task.subjectId);
      const tch = teacherMap.get(task.teacherId);
      const completedCount = completedCountByTask.get(task.taskId) || 0;
      const pendingCount = Math.max(0, totalStudents - completedCount);
      const completionRate =
        totalStudents > 0 ? Math.round((completedCount / totalStudents) * 100) : 0;

      return {
        ...task,
        totalStudents,
        completedCount,
        pendingCount,
        completionRate,
        subjectName: sub ? sub.name : task.subjectId,
        subjectCode: sub ? sub.code : task.subjectId,
        teacherName: tch ? tch.name : task.teacherId,
      };
    });
  }, [tasks, statuses]);

  const selectedTask = useMemo(
    () => tasksWithMetrics.find((t) => t.taskId === selectedTaskId) || null,
    [tasksWithMetrics, selectedTaskId]
  );

  const navigateTo = (nextView: ActiveView, taskId: string | null = null) => {
    setView(nextView);
    if (taskId !== null) setSelectedTaskId(taskId);
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTask = (taskId: string) => {
    navigateTo('task-detail', taskId);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setInMemoryToken(null);
      setAdmin(null);
      if (
        view === 'admin-tasks' ||
        view === 'reports' ||
        view === 'activity-logs' ||
        view === 'admin-accounts' ||
        view === 'google-setup'
      ) {
        setView('dashboard');
      }
      pushToast('info', 'Anda telah keluar dari sesi pengelola.');
    }
  };

  const handleArchiveTask = (task: TaskWithMetrics) => {
    setConfirmState({
      title: 'Arsipkan Tugas?',
      description: `Tugas "${task.title}" akan dipindahkan ke arsip dan disembunyikan dari halaman utama, namun riwayatnya tetap tersimpan.`,
      confirmLabel: 'Arsipkan Tugas',
      variant: 'primary',
      action: async () => {
        await api.archiveTask(task.taskId);
        await loadAllData();
        pushToast('success', `Tugas "${task.title}" berhasil diarsipkan.`);
      },
    });
  };

  const handleRestoreTask = async (task: TaskWithMetrics) => {
    try {
      await api.restoreTask(task.taskId);
      await loadAllData();
      pushToast('success', `Tugas "${task.title}" dipulihkan ke daftar aktif.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Gagal memulihkan tugas.');
    }
  };

  const handleDeleteTask = (task: TaskWithMetrics) => {
    setConfirmState({
      title: 'Hapus Tugas Secara Permanen?',
      description: `Tugas "${task.title}" dan seluruh status siswa terkait akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Permanen',
      variant: 'danger',
      action: async () => {
        await api.deleteTask(task.taskId);
        if (selectedTaskId === task.taskId) {
          setSelectedTaskId(null);
          setView(admin ? 'admin-tasks' : 'tasks');
        }
        await loadAllData();
        pushToast('success', `Tugas "${task.title}" telah dihapus permanen.`);
      },
    });
  };

  const handleToggleStudentStatus = async (
    studentId: string,
    nextStatus: 'Completed' | 'Pending'
  ) => {
    if (!selectedTask) return;
    try {
      const res = await api.toggleStudentStatus(selectedTask.taskId, studentId, nextStatus);
      setStatuses((prev) => {
        const idx = prev.findIndex(
          (s) => s.taskId === selectedTask.taskId && s.studentId === studentId
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = res.statusRecord;
          return updated;
        }
        return [...prev, res.statusRecord];
      });
      pushToast(
        'success',
        `Status diperbarui menjadi ${nextStatus === 'Completed' ? 'Selesai' : 'Belum Selesai'}.`
      );
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Gagal memperbarui status siswa.');
    }
  };

  const handleBulkComplete = () => {
    if (!selectedTask) return;
    setConfirmState({
      title: 'Tandai Semua Siswa Selesai?',
      description: `Seluruh ${getActiveStudents(MASTER_DATA).length} siswa pada tugas "${selectedTask.title}" akan ditandai sebagai Selesai.`,
      confirmLabel: 'Tandai Semua Selesai',
      variant: 'primary',
      action: async () => {
        await api.bulkUpdateStatus(selectedTask.taskId, 'Completed');
        await loadAllData();
        pushToast('success', 'Seluruh siswa berhasil ditandai selesai.');
      },
    });
  };

  const handleBulkReset = () => {
    if (!selectedTask) return;
    setConfirmState({
      title: 'Reset Status Seluruh Siswa?',
      description: `Seluruh siswa pada tugas "${selectedTask.title}" akan dikembalikan menjadi Belum Selesai.`,
      confirmLabel: 'Reset Status',
      variant: 'danger',
      action: async () => {
        await api.bulkUpdateStatus(selectedTask.taskId, 'Pending');
        await loadAllData();
        pushToast('info', 'Status seluruh siswa telah direset.');
      },
    });
  };

  const handleExportTaskPdf = async (taskId: string) => {
    try {
      const result = await api.exportTaskPdf(taskId);
      pushToast('success', `PDF "${result.fileName}" tersimpan di Google Drive.`);
      return result;
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Gagal membuat PDF tugas.');
      return null;
    }
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Gagal menjalankan tindakan.');
    } finally {
      setConfirmLoading(false);
    }
  };

  const pageTitleMap: Record<ActiveView, string> = {
    dashboard: 'Dashboard',
    tasks: 'Semua Tugas',
    'task-detail': 'Detail Tugas',
    'student-recap': 'Rekap Siswa',
    'admin-login': 'Masuk Pengelola',
    'admin-tasks': 'Manajemen Tugas',
    reports: 'Laporan',
    'activity-logs': 'Activity Log',
    'admin-accounts': 'Pengaturan Akun',
    'google-setup': 'Google Connection',
  };

  const isAdmin = Boolean(admin);
  const isSuperAdmin = admin?.role === 'SUPER_ADMIN';
  const isConnected = Boolean(connection?.connected);
  // Setup page boleh diakses Super Admin yang login, atau oleh pemilik dari halaman Admin Login sebelum sistem terhubung
  const canAccessGoogleSetup = isSuperAdmin || (!isConnected && view === 'google-setup');

  const navItemClass = (active: boolean) =>
    `group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
      active
        ? 'bg-[#D71920]/10 text-[#B5121B] dark:bg-[#EF4444]/15 dark:text-[#EF4444]'
        : 'text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#222222] dark:hover:text-white'
    }`;

  const renderSidebarInner = (isMobile = false) => {
    const collapsed = !isMobile && sidebarCollapsed;

    return (
      <div className="flex h-full flex-col justify-between">
        <div>
          {/* Brand Header */}
          <div
            className={`flex items-center border-b border-[#E5E5E5] px-4 py-4 dark:border-[#333333] ${
              collapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="flex items-center gap-2.5 text-left"
              title="Class Task Tracker — X ICP TKJ SMK Telkom Malang"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D71920] text-white dark:bg-[#EF4444]">
                <CheckSquare className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <span className="block font-display text-sm font-bold tracking-tight text-[#171717] dark:text-white whitespace-nowrap">
                    Class Task Tracker
                  </span>
                  <span className="block text-[11px] font-medium text-[#737373] dark:text-[#A3A3A3] truncate">
                    {MASTER_DATA.className} · {MASTER_DATA.schoolName}
                  </span>
                </div>
              )}
            </button>

            {isMobile && (
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="rounded-lg p-1.5 text-[#737373] hover:bg-[#F7F7F8] dark:text-[#A3A3A3] dark:hover:bg-[#222222]"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Public Navigation */}
          <nav className="space-y-1 px-3 py-4">
            {!collapsed && (
              <p className="px-3 pb-1 text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">
                Utama
              </p>
            )}

            <button
              type="button"
              title="Dashboard"
              onClick={() => navigateTo('dashboard')}
              className={navItemClass(view === 'dashboard')}
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">Dashboard</span>}
            </button>

            <button
              type="button"
              title="Semua Tugas"
              onClick={() => navigateTo('tasks')}
              className={navItemClass(view === 'tasks' || (view === 'task-detail' && !isAdmin))}
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">Semua Tugas</span>}
            </button>

            <button
              type="button"
              title="Rekap Siswa"
              onClick={() => navigateTo('student-recap')}
              className={navItemClass(view === 'student-recap')}
            >
              <Users className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">Rekap Siswa</span>}
            </button>

            {/* Menu Administrasi HANYA untuk Sekretaris & Super Admin yang sudah login */}
            {isAdmin && (
              <div className="pt-4">
                {!collapsed && (
                  <p className="px-3 pb-1 text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">
                    Administrasi
                  </p>
                )}

                <button
                  type="button"
                  title="Manajemen Tugas"
                  onClick={() => navigateTo('admin-tasks')}
                  className={navItemClass(
                    view === 'admin-tasks' || (view === 'task-detail' && isAdmin)
                  )}
                >
                  <ClipboardList className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">Manajemen Tugas</span>}
                </button>

                <button
                  type="button"
                  title="Laporan"
                  onClick={() => navigateTo('reports')}
                  className={navItemClass(view === 'reports')}
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">Laporan</span>}
                </button>

                {isSuperAdmin && (
                  <>
                    <button
                      type="button"
                      title="Activity Log"
                      onClick={() => navigateTo('activity-logs')}
                      className={navItemClass(view === 'activity-logs')}
                    >
                      <Activity className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">Activity Log</span>}
                    </button>

                    <button
                      type="button"
                      title="Pengaturan Akun"
                      onClick={() => navigateTo('admin-accounts')}
                      className={navItemClass(view === 'admin-accounts')}
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">Pengaturan Akun</span>}
                    </button>

                    <button
                      type="button"
                      title="Google Connection"
                      onClick={() => navigateTo('google-setup')}
                      className={navItemClass(view === 'google-setup')}
                    >
                      <Settings className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">Google Connection</span>}
                    </button>
                  </>
                )}
              </div>
            )}
          </nav>
        </div>

        {/* Footer Sidebar */}
        <div className="space-y-2 border-t border-[#E5E5E5] p-3 dark:border-[#333333]">
          {!isMobile && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333]"
              title={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <>
                  <PanelLeftClose className="h-4 w-4" />
                  <span>Ciutkan Menu</span>
                </>
              )}
            </button>
          )}

          {admin ? (
            <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] p-2.5 dark:border-[#333333] dark:bg-[#222222]">
              {!collapsed && (
                <div className="mb-2 px-1">
                  <div className="truncate text-xs font-semibold text-[#171717] dark:text-white">
                    {admin.fullName}
                  </div>
                  <div className="text-xs text-[#737373] dark:text-[#A3A3A3]">
                    {admin.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Sekretaris'}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                title="Keluar"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                {!collapsed && <span>Keluar</span>}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigateTo('admin-login')}
              title="Masuk Pengelola"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333]"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              {!collapsed && <span>Masuk Pengelola</span>}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#F7F7F8] text-[#171717] dark:bg-[#111111] dark:text-white">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#E5E5E5] bg-white transition-all duration-200 lg:block dark:border-[#333333] dark:bg-[#1B1B1B] ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">{renderSidebarInner(false)}</div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-50 h-full w-72 border-r border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#1B1B1B]"
            >
              {renderSidebarInner(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#E5E5E5] bg-white/95 px-4 py-3 backdrop-blur-xs sm:px-6 dark:border-[#333333] dark:bg-[#1B1B1B]/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="rounded-lg border border-[#E5E5E5] p-2 text-[#171717] hover:bg-[#F7F7F8] lg:hidden dark:border-[#333333] dark:text-white dark:hover:bg-[#222222]"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-[#737373] sm:inline dark:text-[#A3A3A3]">
                {MASTER_DATA.className} · {MASTER_DATA.schoolName}
              </span>
              <span className="hidden text-[#E5E5E5] sm:inline dark:text-[#333333]">/</span>
              <span className="truncate font-display font-semibold text-[#171717] dark:text-white">
                {pageTitleMap[view]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Search Ringkas di Top Header saat di Dashboard */}
            {view === 'dashboard' && (
              <div className="relative hidden md:block md:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#737373] dark:text-[#A3A3A3]" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Cari tugas cepat..."
                  className="w-full rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] py-1.5 pr-3 pl-8 text-xs text-[#171717] outline-none focus:border-[#D71920] focus:bg-white dark:border-[#333333] dark:bg-[#111111] dark:text-white dark:focus:border-[#EF4444]"
                />
              </div>
            )}

            <button
              type="button"
              onClick={loadAllData}
              disabled={loadingData}
              title="Muat Ulang Data"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Muat Ulang</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label="Ubah tema terang atau gelap"
              className="rounded-lg border border-[#E5E5E5] bg-white p-2 text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {admin && (
              <div className="hidden items-center gap-2 border-l border-[#E5E5E5] pl-2.5 sm:flex dark:border-[#333333]">
                <span className="text-xs font-medium text-[#171717] dark:text-white">
                  {admin.fullName}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Keluar"
                  className="rounded-lg p-1.5 text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#222222] dark:hover:text-white"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Main Viewport with smooth page transition */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {dataError && connection?.connected && (
            <div className="mb-6 rounded-xl border border-[#D71920]/40 bg-[#D71920]/5 p-4 text-xs text-[#B5121B] dark:border-[#EF4444]/40 dark:bg-[#EF4444]/10 dark:text-[#EF4444]">
              {dataError}
            </div>
          )}

          {loadingData && tasks.length === 0 ? (
            <div className="space-y-4">
              <div className="h-36 animate-pulse rounded-2xl border border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#222222]" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-28 animate-pulse rounded-xl border border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#222222]"
                  />
                ))}
              </div>
              <div className="h-64 animate-pulse rounded-xl border border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#222222]" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={view + (selectedTaskId || '')}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                {view === 'dashboard' && (
                  <DashboardPage
                    tasks={tasksWithMetrics}
                    connected={isConnected}
                    isAdmin={isAdmin}
                    globalSearch={globalSearch}
                    onRetryConnection={loadAllData}
                    onOpenTask={handleOpenTask}
                    onOpenAllTasks={() => navigateTo('tasks')}
                    onOpenCreateTask={() => {
                      setEditingTask(null);
                      setTaskModalOpen(true);
                    }}
                  />
                )}

                {view === 'tasks' && (
                  <TasksPage
                    tasks={tasksWithMetrics}
                    adminMode={false}
                    connected={isConnected}
                    onOpenTask={handleOpenTask}
                    onCreateTask={() => {}}
                    onEditTask={() => {}}
                    onArchiveTask={() => {}}
                    onRestoreTask={() => {}}
                    onDeleteTask={() => {}}
                  />
                )}

                {view === 'admin-tasks' && isAdmin && (
                  <TasksPage
                    tasks={tasksWithMetrics}
                    adminMode={true}
                    connected={isConnected}
                    onOpenTask={handleOpenTask}
                    onCreateTask={() => {
                      setEditingTask(null);
                      setTaskModalOpen(true);
                    }}
                    onEditTask={(task) => {
                      setEditingTask(task);
                      setTaskModalOpen(true);
                    }}
                    onArchiveTask={handleArchiveTask}
                    onRestoreTask={handleRestoreTask}
                    onDeleteTask={handleDeleteTask}
                  />
                )}

                {view === 'task-detail' && (
                  <TaskDetailPage
                    task={selectedTask}
                    statuses={statuses}
                    isAdmin={isAdmin}
                    onBack={() => navigateTo(isAdmin ? 'admin-tasks' : 'tasks')}
                    onToggleStudent={handleToggleStudentStatus}
                    onBulkComplete={handleBulkComplete}
                    onBulkReset={handleBulkReset}
                    onEditTask={(task) => {
                      setEditingTask(task);
                      setTaskModalOpen(true);
                    }}
                    onArchiveTask={handleArchiveTask}
                    onDeleteTask={handleDeleteTask}
                    onExportPdf={handleExportTaskPdf}
                    onOpenWhatsApp={(task) => setWaTask(task)}
                  />
                )}

                {view === 'student-recap' && (
                  <StudentRecapPage
                    tasks={tasksWithMetrics}
                    statuses={statuses}
                    onOpenTask={handleOpenTask}
                  />
                )}

                {view === 'reports' && isAdmin && (
                  <ReportsPage
                    tasks={tasksWithMetrics}
                    statuses={statuses}
                    connected={isConnected}
                    onSuccess={(msg) => pushToast('success', msg)}
                    onError={(msg) => pushToast('error', msg)}
                  />
                )}

                {view === 'activity-logs' && isSuperAdmin && (
                  <ActivityLogsPage onError={(msg) => pushToast('error', msg)} />
                )}

                {view === 'admin-accounts' && isSuperAdmin && admin && (
                  <AdminAccountsPage
                    currentAdminId={admin.adminId}
                    connection={connection}
                    onRefreshConnection={loadAllData}
                    onOpenConnectionGuide={() => navigateTo('google-setup')}
                    onSuccess={(msg) => pushToast('success', msg)}
                    onError={(msg) => pushToast('error', msg)}
                  />
                )}

                {view === 'google-setup' && canAccessGoogleSetup && (
                  <GoogleConnectionPage
                    status={connection}
                    onStatusUpdated={(nextStatus) => setConnection(nextStatus)}
                    onRefreshStatus={loadAllData}
                    onSuccess={(msg) => pushToast('success', msg)}
                    onError={(msg) => pushToast('error', msg)}
                  />
                )}

                {view === 'admin-login' && (
                  <AdminLoginPage
                    needsBootstrap={needsBootstrap}
                    connected={isConnected}
                    onOpenInitialSetup={() => navigateTo('google-setup')}
                    onSuccessLogin={(loggedAdmin) => {
                      setAdmin(loggedAdmin);
                      setNeedsBootstrap(false);
                      pushToast('success', `Selamat datang, ${loggedAdmin.fullName}.`);
                      navigateTo('admin-tasks');
                    }}
                    onBackPublic={() => navigateTo('dashboard')}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Mobile"
        className="fixed right-0 bottom-0 left-0 z-30 flex h-16 items-center justify-around border-t border-[#E5E5E5] bg-white/95 px-2 backdrop-blur-xs lg:hidden dark:border-[#333333] dark:bg-[#1B1B1B]/95"
      >
        <button
          type="button"
          onClick={() => navigateTo('dashboard')}
          className={`flex min-h-[44px] flex-1 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium ${
            view === 'dashboard'
              ? 'text-[#D71920] dark:text-[#EF4444]'
              : 'text-[#737373] dark:text-[#A3A3A3]'
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>Dashboard</span>
        </button>

        <button
          type="button"
          onClick={() => navigateTo(isAdmin ? 'admin-tasks' : 'tasks')}
          className={`flex min-h-[44px] flex-1 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium ${
            view === 'tasks' || view === 'admin-tasks' || view === 'task-detail'
              ? 'text-[#D71920] dark:text-[#EF4444]'
              : 'text-[#737373] dark:text-[#A3A3A3]'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Tugas</span>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('student-recap')}
          className={`flex min-h-[44px] flex-1 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium ${
            view === 'student-recap'
              ? 'text-[#D71920] dark:text-[#EF4444]'
              : 'text-[#737373] dark:text-[#A3A3A3]'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Rekap</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex min-h-[44px] flex-1 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium text-[#737373] dark:text-[#A3A3A3]"
        >
          <Menu className="h-4 w-4" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Modals & Toasts */}
      <TaskFormModal
        open={taskModalOpen}
        editingTask={editingTask}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSaved={async (msg) => {
          await loadAllData();
          pushToast('success', msg);
        }}
        onError={(msg) => pushToast('error', msg)}
      />

      <WhatsAppModal
        open={Boolean(waTask)}
        task={waTask}
        statuses={statuses}
        onClose={() => setWaTask(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant || 'danger'}
        loading={confirmLoading}
        onConfirm={executeConfirm}
        onCancel={() => {
          if (!confirmLoading) setConfirmState(null);
        }}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
