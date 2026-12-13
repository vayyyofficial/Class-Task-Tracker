import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ToastContainer } from '../components/common/ToastContainer';
import { AppLayout, type ActiveView } from '../components/layout/AppLayout';
import { getActiveStudents, MASTER_DATA } from '../config/masterData';
import { ActivityLogsPage } from '../features/admin/ActivityLogsPage';
import { AdminAccountsPage } from '../features/admin/AdminAccountsPage';
import { GoogleWorkspaceSetupPage } from '../features/admin/GoogleWorkspaceSetupPage';
import { WhatsAppModal } from '../features/announcements/WhatsAppModal';
import { AdminLoginPage } from '../features/authentication/AdminLoginPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { StudentRecapPage } from '../features/students/StudentRecapPage';
import { TaskDetailPage } from '../features/tasks/TaskDetailPage';
import { TaskFormModal } from '../features/tasks/TaskFormModal';
import { TasksPage } from '../features/tasks/TasksPage';
import { useTaskTrackerData } from '../hooks/useTaskTrackerData';
import { useTheme } from '../hooks/useTheme';
import { useToasts } from '../hooks/useToasts';
import { databaseRepository } from '../services/database';
import type { TaskRecord, TaskWithMetrics } from '../types';
import { downloadBlob } from '../utils/format';
import { generateSingleTaskPdfBlob } from '../utils/pdfGenerator';
import { buildPathForView, PAGE_TITLE_MAP, parseRouteFromLocation } from './routes';

interface PendingConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'danger' | 'primary';
  action: () => Promise<void>;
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
  const statusMutationSeqRef = useRef<Map<string, number>>(new Map());
  const statusesRef = useRef(statuses);
  statusesRef.current = statuses;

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

  const handleOpenTask = (taskId: string) => {
    navigateTo('task-detail', taskId);
  };

  const handleLogout = async () => {
    try {
      await databaseRepository.logoutAdmin();
    } finally {
      setAdmin(null);
      if (
        view === 'admin-tasks' ||
        view === 'reports' ||
        view === 'activity-logs' ||
        view === 'admin-accounts' ||
        view === 'workspace-setup'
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
      description: `Tugas "${task.title}" akan dipindahkan ke arsip dan disembunyikan dari halaman utama, namun riwayatnya tetap tersimpan di Google Spreadsheet.`,
      confirmLabel: 'Arsipkan Tugas',
      variant: 'primary',
      action: async () => {
        await databaseRepository.archiveTask(task.taskId);
        await loadAllData();
        pushToast('success', `Tugas "${task.title}" berhasil diarsipkan.`);
      },
    });
  };

  const handleRestoreTask = async (task: TaskWithMetrics) => {
    if (!admin) return;
    try {
      await databaseRepository.restoreTask(task.taskId);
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
      description: `Tugas "${task.title}" dan seluruh status siswa terkait akan dihapus permanen dari Google Spreadsheet. Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Permanen',
      variant: 'danger',
      action: async () => {
        await databaseRepository.deleteTask(task.taskId);
        if (selectedTaskId === task.taskId) {
          setSelectedTaskId(null);
          navigateTo(admin ? 'admin-tasks' : 'tasks', null, true);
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
    const taskId = selectedTask.taskId;
    const key = `${taskId}:${studentId}`;
    const seq = (statusMutationSeqRef.current.get(key) || 0) + 1;
    statusMutationSeqRef.current.set(key, seq);

    const previousRecord =
      statusesRef.current.find((s) => s.taskId === taskId && s.studentId === studentId) || null;

    const optimisticRecord = {
      taskId,
      studentId,
      completionStatus: nextStatus,
      completedAt: nextStatus === 'Completed' ? new Date().toISOString() : '',
      markedBy: nextStatus === 'Completed' ? admin.fullName : '',
      notes: previousRecord?.notes || '',
    };

    const applyRecord = (record: typeof optimisticRecord) => {
      setStatuses((prev) => {
        const idx = prev.findIndex((s) => s.taskId === taskId && s.studentId === studentId);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = record;
          return updated;
        }
        return [...prev, record];
      });
    };

    applyRecord(optimisticRecord);

    try {
      const updatedRecord = await databaseRepository.updateStudentStatus(
        taskId,
        studentId,
        nextStatus
      );
      if (statusMutationSeqRef.current.get(key) === seq) {
        applyRecord(updatedRecord);
      }
    } catch (err) {
      if (statusMutationSeqRef.current.get(key) === seq) {
        setStatuses((prev) => {
          if (previousRecord) {
            const idx = prev.findIndex((s) => s.taskId === taskId && s.studentId === studentId);
            if (idx >= 0) {
              const reverted = [...prev];
              reverted[idx] = previousRecord;
              return reverted;
            }
            return [...prev, previousRecord];
          }
          return prev.filter((s) => !(s.taskId === taskId && s.studentId === studentId));
        });
      }
      pushToast('error', err instanceof Error ? err.message : 'Gagal memperbarui status siswa.');
      throw err;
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
        await databaseRepository.bulkUpdateTaskStatus(selectedTask.taskId, 'Completed');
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
        await databaseRepository.bulkUpdateTaskStatus(selectedTask.taskId, 'Pending');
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

      const saved = await databaseRepository.generateReport({
        exportType: 'TASK_PDF',
        taskId: task.taskId,
        blob,
        fileName,
      });

      pushToast('success', `PDF "${saved.fileName}" diunduh dan diarsipkan di Google Drive.`);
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
  const isConfigured = Boolean(connection?.configured);
  const isConnected = Boolean(connection?.connected);
  const canAccessWorkspaceSetup = isSuperAdmin || !isConnected;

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
    if (view === 'workspace-setup' && !canAccessWorkspaceSetup) {
      return isAdmin ? 'dashboard' : 'admin-login';
    }
    return view;
  }, [view, isAdmin, isSuperAdmin, canAccessWorkspaceSetup]);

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
        workspaceConfigured={isConfigured}
        onToggleDarkMode={toggleDarkMode}
        onToggleSidebarCollapsed={() => setSidebarCollapsed((prev) => !prev)}
        onSetMobileDrawerOpen={setMobileDrawerOpen}
        onGlobalSearchChange={setGlobalSearch}
        onNavigate={(nextView) => navigateTo(nextView)}
        onRefreshData={loadAllData}
        onLogout={handleLogout}
      >
        {dataError && isConnected && (
          <div className="mb-6 rounded-xl border border-[#D71920]/40 bg-[#D71920]/5 p-4 text-xs text-[#B5121B] dark:border-[#EF4444]/40 dark:bg-[#EF4444]/10 dark:text-[#EF4444]">
            {dataError}
          </div>
        )}

        {loadingData && tasks.length === 0 && !connection ? (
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
                  configured={isConfigured}
                  isAdmin={isAdmin}
                  globalSearch={globalSearch}
                  onRetryConnection={loadAllData}
                  onOpenSetup={() => navigateTo('workspace-setup')}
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
                  onOpenConnectionGuide={() => navigateTo('workspace-setup')}
                  onSuccess={(msg) => pushToast('success', msg)}
                  onError={(msg) => pushToast('error', msg)}
                />
              )}

              {effectiveView === 'workspace-setup' && canAccessWorkspaceSetup && (
                <GoogleWorkspaceSetupPage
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
                  connected={isConnected}
                  configured={isConfigured}
                  onOpenInitialSetup={() => navigateTo('workspace-setup')}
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
