import { useCallback, useEffect, useMemo, useState } from 'react';
import { MASTER_DATA, getActiveStudents, getAllInstructors } from '../config/masterData';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { getAuthSessionState } from '../services/authService';
import { checkSupabaseConnection } from '../services/connectionService';
import { fetchPublicDashboardData, subscribeToTaskChanges } from '../services/taskService';
import type {
  AdminUserPublic,
  SupabaseConnectionStatus,
  TaskRecord,
  TaskStatusRecord,
  TaskWithMetrics,
} from '../types';

export function useTaskTrackerData() {
  const [connection, setConnection] = useState<SupabaseConnectionStatus | null>(null);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [statuses, setStatuses] = useState<TaskStatusRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [admin, setAdmin] = useState<AdminUserPublic | null>(null);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [pendingProfileActivation, setPendingProfileActivation] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  const loadAllData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [connRes, dashRes, sessionRes] = await Promise.all([
        checkSupabaseConnection(false),
        fetchPublicDashboardData().catch((err) => {
          setDataError(err instanceof Error ? err.message : 'Gagal memuat data tugas.');
          return null;
        }),
        getAuthSessionState().catch(() => ({
          authenticated: false,
          needsBootstrap: false,
          admin: null,
          pendingProfileActivation: false,
          pendingEmail: null,
        })),
      ]);

      setConnection(connRes);
      if (dashRes) {
        setTasks(dashRes.tasks);
        setStatuses(dashRes.statuses);
      }
      setAdmin(sessionRes.authenticated ? sessionRes.admin : null);
      setNeedsBootstrap(Boolean(sessionRes.needsBootstrap));
      setPendingProfileActivation(Boolean(sessionRes.pendingProfileActivation));
      setPendingEmail(sessionRes.pendingEmail || null);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal terhubung ke Supabase.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Subscribe ke perubahan Realtime pada tabel tasks & task_statuses
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const unsubscribeRealtime = subscribeToTaskChanges(() => {
      fetchPublicDashboardData()
        .then((res) => {
          setTasks(res.tasks);
          setStatuses(res.statuses);
        })
        .catch(() => undefined);
    });

    const supabase = getSupabaseClient();
    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setAdmin(null);
        setPasswordRecovery(false);
      } else if (
        event === 'PASSWORD_RECOVERY' ||
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        if (event === 'PASSWORD_RECOVERY') {
          setPasswordRecovery(true);
        }
        getAuthSessionState()
          .then((s) => {
            setAdmin(s.authenticated ? s.admin : null);
            setNeedsBootstrap(Boolean(s.needsBootstrap));
            setPendingProfileActivation(Boolean(s.pendingProfileActivation));
            setPendingEmail(s.pendingEmail || null);
          })
          .catch(() => undefined);
      }
    });

    return () => {
      unsubscribeRealtime();
      authSub.unsubscribe();
    };
  }, []);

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

  return {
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
  };
}
