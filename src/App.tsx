import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { TaskFormModal } from './components/TaskFormModal';
import { ToastContainer } from './components/ToastContainer';
import { WhatsAppModal } from './components/WhatsAppModal';
import { getActiveStudents, MASTER_DATA } from './config/masterData';
import { useTaskTrackerData } from './hooks/useTaskTrackerData';
import { useTheme } from './hooks/useTheme';
import { useToasts } from './hooks/useToasts';
import { AppLayout, type ActiveView } from './layouts/AppLayout';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import { AdminAccountsPage } from './pages/AdminAccountsPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ReportsPage } from './pages/ReportsPage';
import { StudentRecapPage } from './pages/StudentRecapPage';
import { SupabaseConnectionPage } from './pages/SupabaseConnectionPage';
import { TaskDetailPage } from './pages/TaskDetailPage';
import { TasksPage } from './pages/TasksPage';
import { logoutAdmin } from './services/authService';
import { savePdfReportToStorage } from './services/storageService';
import {
  archiveTask,
  bulkUpdateTaskStatus,
  deleteTask,
  restoreTask,
  toggleStudentStatus,
} from './services/taskService';
import type { TaskRecord, TaskWithMetrics } from './types';
import { downloadBlob } from './utils/format';
import { generateSingleTaskPdfBlob } from './utils/pdfGenerator';

interface PendingConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'danger' | 'primary';
  action: () => Promise<void>;
}

const PAGE_TITLE_MAP: Record<ActiveView, string> = {
  dashboard: 'Dashboard',
  tasks: 'Semua Tugas',
  'task-detail': 'Detail Tugas',
  'student-recap': 'Rekap Siswa',
  'admin-login': 'Masuk Pengelola',
  'admin-tasks': 'Manajemen Tugas',
  reports: 'Laporan',
  'activity-logs': 'Activity Log',
  'admin-accounts': 'Pengaturan Akun',
  'supabase-setup': 'Supabase Connection',
};

function parseRouteFromLocation(): { view: ActiveView; taskId: string | null } {
  if (typeof window === 'undefined') return { view: 'dashboard', taskId: null };
  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';

  if (rawPath === '/' || rawPath === '/dashboard') return { view: 'dashboard', taskId: null };
  if (rawPath === '/tasks') return { view: 'tasks', taskId: null };
  if (rawPath.startsWith('/tasks/')) {
    const id = decodeURIComponent(rawPath.slice('/tasks/'.length)).trim();
    return id ? { view: 'task-detail', taskId: id } : { view: 'tasks', taskId: null };
  }
  if (rawPath === '/recap' || rawPath === '/student-recap') {
    return { view: 'student-recap', taskId: null };
  }
  if (rawPath === '/admin/login' || rawPath === '/login') {
    return { view: 'admin-login', taskId: null };
  }
  if (rawPath === '/admin/tasks') return { view: 'admin-tasks', taskId: null };
  if (rawPath === '/admin/reports') return { view: 'reports', taskId: null };
  if (rawPath === '/admin/logs') return { view: 'activity-logs', taskId: null };
  if (rawPath === '/admin/accounts') return { view: 'admin-accounts', taskId: null };
  if (rawPath === '/supabase-setup') return { view: 'supabase-setup', taskId: null };
  return { view: 'dashboard', taskId: null };
}

function buildPathForView(view: ActiveView, taskId: string | null = null): string {
  switch (view) {
    case 'dashboard':
      return '/';
    case 'tasks':
      return '/tasks';
    case 'task-detail':
      return taskId ? `/tasks/${encodeURIComponent(taskId)}` : '/tasks';
    case 'student-recap':
      return '/recap';
    case 'admin-login':
      return '/admin/login';
    case 'admin-tasks':
      return '/admin/tasks';
    case 'reports':
      return '/admin/reports';
    case 'activity-logs':
      return '/admin/logs';
    case 'admin-accounts':
      return '/admin/accounts';
    case 'supabase-setup':
      return '/supabase-setup';
  }
}

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const { darkMode, toggleDarkMode } = useTheme();
  const { toasts, pushToast, dismissToast } = useToasts();
  const {
    connection,
    setConnection,
    tasks,
    statuses,
    setStatuses,
    tasksWithMetrics,
    loadingData,
    dataError,
    admin,
    setAdmin,
    needsBootstrap,
    setNeedsBootstrap,
    pendingProfileActivation,
    pendingEmail,
    passwordRecovery,
    setPasswordRecovery,
    loadAllData,
  } = useTaskTrackerData();

  const initialRoute = useMemo(() => parseRouteFromLocation(), []);
  const [view, setView] = useState<ActiveView>(initialRoute.view);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(initialRoute.taskId);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);
  const [waTask, setWaTask] = useState<TaskWithMetrics | null>(null);
  const [confirmState, setConfirmState] = useState<PendingConfirmState | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const selectedTask = useMemo(
    () => tasksWithMetrics.find((t) => t.taskId === selectedTaskId) || null,
    [tasksWithMetrics, selectedTaskId]
  );

  const navigateTo = useCallback(
    (nextView: ActiveView, taskId: string | null = null, replace = false) => {
      setView(nextView);
      if (taskId !== null) setSelectedTaskId(taskId);
      setMobileDrawerOpen(false);
      const nextPath = buildPathForView(nextView, taskId ?? selectedTaskId);
      if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
        if (replace) {
          window.history.replaceState(null, '', nextPath);
        } else {
          window.history.pushState(null, '', nextPath);
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [selectedTaskId]
  );

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromLocation();
      setView(parsed.view);
      setSelectedTaskId(parsed.taskId);
      setMobileDrawerOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (passwordRecovery && admin) {
      setPasswordRecovery(false);
      navigateTo('admin-accounts', null, true);
      pushToast('info', 'Tautan pemulihan terverifikasi. Silakan atur password baru Anda.');
    }
  }, [passwordRecovery, admin, navigateTo, pushToast, setPasswordRecovery]);

  const handleOpenTask = (taskId: string) => {
    navigateTo('task-detail', taskId);
  };

  const handleLogout = async () => {
    try {
      await logoutAdmin();
    } finally {
      setAdmin(null);
      if (
        view === 'admin-tasks' ||
        view === 'reports' ||
        view === 'activity-logs' ||
        view === 'admin-accounts' ||
        view === 'supabase-setup'
      ) {
        navigateTo('dashboard', null, true);
      }
      pushToast('info', 'Anda telah keluar dari sesi pengelola.');
    }
  };

  const handleArchiveTask = (task: TaskWithMetrics) => {
    if (!admin) return;
    setConfirmState({
      title: 'Arsipkan Tugas?',
      description: `Tugas "${task.title}" akan dipindahkan ke arsip dan disembunyikan dari halaman utama, namun riwayatnya tetap tersimpan.`,
      confirmLabel: 'Arsipkan Tugas',
      variant: 'primary',
      action: async () => {
        await archiveTask(task, admin);
        await loadAllData();
        pushToast('success', `Tugas "${task.title}" berhasil diarsipkan.`);
      },
    });
  };

  const handleRestoreTask = async (task: TaskWithMetrics) => {
    if (!admin) return;
    try {
      await restoreTask(task, admin);
      await loadAllData();
      pushToast('success', `Tugas "${task.title}" dipulihkan ke daftar aktif.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Gagal memulihkan tugas.');
    }
  };

  const handleDeleteTask = (task: TaskWithMetrics) => {
    if (!admin) return;
    setConfirmState({
      title: 'Hapus Tugas Secara Permanen?',
      description: `Tugas "${task.title}" dan seluruh status siswa terkait akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Permanen',
      variant: 'danger',
      action: async () => {
        await deleteTask(task, admin);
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
    if (!selectedTask || !admin) return;
    try {
      const updatedRecord = await toggleStudentStatus(
        selectedTask.taskId,
        studentId,
        nextStatus,
        admin
      );
      setStatuses((prev) => {
        const idx = prev.findIndex(
          (s) => s.taskId === selectedTask.taskId && s.studentId === studentId
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = updatedRecord;
          return updated;
        }
        return [...prev, updatedRecord];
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
    if (!selectedTask || !admin) return;
    setConfirmState({
      title: 'Tandai Semua Siswa Selesai?',
      description: `Seluruh ${getActiveStudents(MASTER_DATA).length} siswa pada tugas "${selectedTask.title}" akan ditandai sebagai Selesai.`,
      confirmLabel: 'Tandai Semua Selesai',
      variant: 'primary',
      action: async () => {
        await bulkUpdateTaskStatus(selectedTask.taskId, 'Completed', admin);
        await loadAllData();
        pushToast('success', 'Seluruh siswa berhasil ditandai selesai.');
      },
    });
  };

  const handleBulkReset = () => {
    if (!selectedTask || !admin) return;
    setConfirmState({
      title: 'Reset Status Seluruh Siswa?',
      description: `Seluruh siswa pada tugas "${selectedTask.title}" akan dikembalikan menjadi Belum Selesai.`,
      confirmLabel: 'Reset Status',
      variant: 'danger',
      action: async () => {
        await bulkUpdateTaskStatus(selectedTask.taskId, 'Pending', admin);
        await loadAllData();
        pushToast('info', 'Status seluruh siswa telah direset.');
      },
    });
  };

  const handleExportTaskPdf = async (task: TaskWithMetrics) => {
    if (!admin) return null;
    try {
      const { blob, fileName } = generateSingleTaskPdfBlob(task, statuses);
      downloadBlob(blob, fileName);

      const saved = await savePdfReportToStorage({
        exportType: 'TASK_PDF',
        taskId: task.taskId,
        blob,
        fileName,
        actor: admin,
      });

      pushToast('success', `PDF "${saved.fileName}" diunduh dan tersimpan di Supabase Storage.`);
      return saved;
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

  const isAdmin = Boolean(admin);
  const isSuperAdmin = admin?.role === 'SUPER_ADMIN';
  const isConnected = Boolean(connection?.connected);
  const canAccessSupabaseSetup =
    isSuperAdmin || (!isConnected && view === 'supabase-setup');

  const effectiveView: ActiveView = useMemo(() => {
    if (
      !isAdmin &&
      (view === 'admin-tasks' ||
        view === 'reports' ||
        view === 'activity-logs' ||
        view === 'admin-accounts')
    ) {
      return 'admin-login';
    }
    if (view === 'activity-logs' && !isSuperAdmin) {
      return 'dashboard';
    }
    if (view === 'supabase-setup' && !canAccessSupabaseSetup) {
      return isAdmin ? 'dashboard' : 'admin-login';
    }
    return view;
  }, [view, isAdmin, isSuperAdmin, canAccessSupabaseSetup]);

  return (
    <>
      <AppLayout
        view={effectiveView}
        pageTitle={PAGE_TITLE_MAP[effectiveView]}
        admin={admin}
        darkMode={darkMode}
        sidebarCollapsed={sidebarCollapsed}
        mobileDrawerOpen={mobileDrawerOpen}
        globalSearch={globalSearch}
        loadingData={loadingData}
        onToggleDarkMode={toggleDarkMode}
        onToggleSidebarCollapsed={() => setSidebarCollapsed((prev) => !prev)}
        onSetMobileDrawerOpen={setMobileDrawerOpen}
        onGlobalSearchChange={setGlobalSearch}
        onNavigate={(nextView) => navigateTo(nextView)}
        onRefreshData={loadAllData}
        onLogout={handleLogout}
      >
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
              key={effectiveView + (selectedTaskId || '')}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {effectiveView === 'dashboard' && (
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

              {effectiveView === 'tasks' && (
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

              {effectiveView === 'admin-tasks' && isAdmin && (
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

              {effectiveView === 'task-detail' && (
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

              {effectiveView === 'student-recap' && (
                <StudentRecapPage
                  tasks={tasksWithMetrics}
                  statuses={statuses}
                  onOpenTask={handleOpenTask}
                />
              )}

              {effectiveView === 'reports' && isAdmin && admin && (
                <ReportsPage
                  tasks={tasksWithMetrics}
                  statuses={statuses}
                  connected={isConnected}
                  actor={admin}
                  onSuccess={(msg) => pushToast('success', msg)}
                  onError={(msg) => pushToast('error', msg)}
                />
              )}

              {effectiveView === 'activity-logs' && isSuperAdmin && (
                <ActivityLogsPage onError={(msg) => pushToast('error', msg)} />
              )}

              {effectiveView === 'admin-accounts' && isAdmin && admin && (
                <AdminAccountsPage
                  currentAdmin={admin}
                  connection={connection}
                  onCurrentAdminUpdated={(updated) => setAdmin(updated)}
                  onOpenConnectionGuide={() => navigateTo('supabase-setup')}
                  onSuccess={(msg) => pushToast('success', msg)}
                  onError={(msg) => pushToast('error', msg)}
                />
              )}

              {effectiveView === 'supabase-setup' && canAccessSupabaseSetup && (
                <SupabaseConnectionPage
                  status={connection}
                  onStatusUpdated={(nextStatus) => setConnection(nextStatus)}
                  onRefreshStatus={loadAllData}
                  onSuccess={(msg) => pushToast('success', msg)}
                  onError={(msg) => pushToast('error', msg)}
                />
              )}

              {effectiveView === 'admin-login' && (
                <AdminLoginPage
                  needsBootstrap={needsBootstrap}
                  pendingProfileActivation={pendingProfileActivation}
                  pendingEmail={pendingEmail}
                  connected={isConnected}
                  onOpenInitialSetup={() => navigateTo('supabase-setup')}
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
      </AppLayout>

      <TaskFormModal
        open={taskModalOpen}
        editingTask={editingTask}
        actor={admin}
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
    </>
  );
}
