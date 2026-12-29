import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ToastContainer } from '../components/common/ToastContainer';
import { AppLayout, type ActiveView } from '../components/layout/AppLayout';
import {
  Skeleton,
  SkeletonList,
  SkeletonSection,
  SkeletonText,
  SkeletonTitle,
} from '../components/ui/Skeleton';
import { getActiveStudents, MASTER_DATA } from '../config/masterData';
import { ActivityLogsPage } from '../features/admin/ActivityLogsPage';
import { AdminAccountsPage } from '../features/admin/AdminAccountsPage';
import { GoogleWorkspaceSetupPage } from '../features/admin/GoogleWorkspaceSetupPage';
import { WhatsAppModal } from '../features/announcements/WhatsAppModal';
import { AdminLoginPage } from '../features/authentication/AdminLoginPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { StudentRecapPage } from '../features/students/StudentRecapPage';
import { TeachersPage } from '../features/teachers/TeachersPage';
import { AcademicPeriodsPage, SubjectsPage, TimetablePage } from '../features/workspace/WorkspacePages';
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

function FirstLoginPasswordChange({ onChanged }: { onChanged: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await databaseRepository.changeOwnPassword({ currentPassword, newPassword });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password belum dapat diperbarui.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 p-5 dark:bg-neutral-950">
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl dark:border-neutral-800 dark:bg-neutral-900">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-red-600">Kajenter Task</p>
          <h1 className="mt-2 text-xl font-semibold text-neutral-900 dark:text-white">Perbarui password awal</h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">Untuk keamanan akun, buat password baru sebelum melanjutkan.</p>
        </div>
        <label className="block text-sm font-medium text-neutral-800 dark:text-neutral-100">Password saat ini
          <input autoComplete="current-password" type="password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700" />
        </label>
        <label className="block text-sm font-medium text-neutral-800 dark:text-neutral-100">Password baru (minimal 8 karakter)
          <input autoComplete="new-password" type="password" required minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700" />
        </label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button disabled={saving} className="w-full rounded-lg bg-red-600 px-4 py-2.5 font-medium text-white disabled:opacity-60">{saving ? 'Menyimpan…' : 'Ganti password dan lanjutkan'}</button>
      </form>
    </main>
  );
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
    academicPeriods,
  } = useTaskTrackerData();

  const initialRoute = useMemo(() => parseRouteFromLocation(), []);
  const [view, setView] = useState<ActiveView>(initialRoute.view);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(initialRoute.taskId);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedPeriodId, setSelectedPeriodId] = useState('');

  useEffect(() => {
    if (!selectedPeriodId && academicPeriods.length) {
      setSelectedPeriodId(academicPeriods.find((period) => period.status === 'Active')?.periodId || 'ALL');
    }
  }, [academicPeriods, selectedPeriodId]);

  const filteredTasks = useMemo(() => selectedPeriodId === 'ALL'
    ? tasksWithMetrics
    : tasksWithMetrics.filter((task) => task.periodId === selectedPeriodId), [tasksWithMetrics, selectedPeriodId]);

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
        || view === 'subjects'
        || view === 'academic-periods'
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
        view === 'admin-accounts' ||
        view === 'subjects' ||
        view === 'academic-periods')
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

  if (admin?.mustChangePassword) {
    return <FirstLoginPasswordChange onChanged={() => {
      setAdmin({ ...admin, mustChangePassword: false });
      void loadAllData();
    }} />;
  }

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
        {['dashboard', 'tasks', 'admin-tasks', 'student-recap', 'reports'].includes(effectiveView) && academicPeriods.length > 0 && (
          <label className="mb-5 flex max-w-md items-center gap-3 text-sm font-medium">
            Periode
            <select className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900" value={selectedPeriodId} onChange={(event) => setSelectedPeriodId(event.target.value)}>
              <option value="ALL">Semua periode</option>
              {academicPeriods.map((period) => <option key={period.periodId} value={period.periodId}>{period.name}{period.status === 'Active' ? ' (Aktif)' : ''}</option>)}
            </select>
          </label>
        )}
        {dataError && isConnected && (
          <div className="mb-6 rounded-xl border border-[#D71920]/40 bg-[#D71920]/5 p-4 text-xs text-[#B5121B] dark:border-[#EF4444]/40 dark:bg-[#EF4444]/10 dark:text-[#EF4444]">
            {dataError}
          </div>
        )}

        {loadingData && tasks.length === 0 && !connection ? (
          <SkeletonSection label="Memuat data Class Task Tracker..." className="space-y-6">
            <div className="rounded-2xl border border-[#E5E5E5] bg-white p-6 sm:p-8 dark:border-[#333333] dark:bg-[#222222]">
              <Skeleton className="h-3.5 w-48" />
              <SkeletonTitle className="mt-3 h-7 w-72 max-w-full" />
              <SkeletonText lines={2} className="mt-3 max-w-xl" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="rounded-xl border border-[#E5E5E5] bg-white p-5 dark:border-[#333333] dark:bg-[#222222]"
                >
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="mt-3 h-7 w-16" />
                  <Skeleton className="mt-2 h-3 w-32" />
                </div>
              ))}
            </div>
            <SkeletonList rows={4} />
          </SkeletonSection>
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
                  tasks={filteredTasks}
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
                  tasks={filteredTasks}
                  adminMode={false}
                  connected={isConnected}
                  loading={loadingData && tasks.length === 0}
                  error={dataError}
                  onRetry={loadAllData}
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
                  tasks={filteredTasks}
                  adminMode={true}
                  connected={isConnected}
                  loading={loadingData && tasks.length === 0}
                  error={dataError}
                  onRetry={loadAllData}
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
                  loading={loadingData && tasks.length === 0}
                  error={dataError}
                  onRetry={loadAllData}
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
                  tasks={filteredTasks}
                  statuses={statuses}
                  loading={loadingData && tasks.length === 0}
                  error={dataError}
                  onRetry={loadAllData}
                  onOpenTask={handleOpenTask}
                />
              )}

              {effectiveView === 'teachers' && (
                <TeachersPage isAdmin={isAdmin} onSuccess={(msg) => pushToast('success', msg)} onError={(msg) => pushToast('error', msg)} />
              )}
              {effectiveView === 'subjects' && isAdmin && (
                <SubjectsPage isAdmin={isAdmin} onSuccess={(msg) => pushToast('success', msg)} onError={(msg) => pushToast('error', msg)} />
              )}
              {effectiveView === 'timetable' && (
                <TimetablePage isAdmin={isAdmin} onSuccess={(msg) => pushToast('success', msg)} onError={(msg) => pushToast('error', msg)} />
              )}
              {effectiveView === 'academic-periods' && isAdmin && (
                <AcademicPeriodsPage isAdmin={isAdmin} onSuccess={(msg) => pushToast('success', msg)} onError={(msg) => pushToast('error', msg)} />
              )}

              {effectiveView === 'reports' && isAdmin && admin && (
                <ReportsPage
                  tasks={filteredTasks}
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
                  canManage={isSuperAdmin}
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
