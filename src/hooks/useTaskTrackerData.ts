import { useCallback, useEffect, useMemo, useState } from 'react';
import { MASTER_DATA, getActiveStudents } from '../config/masterData';
import { databaseRepository } from '../services/database';
import type {
  AdminUserPublic,
  GoogleWorkspaceConnectionStatus,
  TaskRecord,
  TaskStatusRecord,
  TaskWithMetrics,
  SubjectRecord,
  TeacherRecord,
  AcademicPeriodRecord,
} from '../types';

export function useTaskTrackerData() {
  const [connection, setConnection] = useState<GoogleWorkspaceConnectionStatus | null>(null);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [statuses, setStatuses] = useState<TaskStatusRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [admin, setAdmin] = useState<AdminUserPublic | null>(null);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [academicPeriods, setAcademicPeriods] = useState<AcademicPeriodRecord[]>([]);

  const loadAllData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [connRes, dashRes, sessionRes, subjectRes, teacherRes, periodsRes] = await Promise.all([
        databaseRepository.getConnectionStatus().catch((err) => {
          setDataError(
            err instanceof Error ? err.message : 'Google Spreadsheet belum dikonfigurasi.'
          );
          return null;
        }),
        databaseRepository.getPublicDashboard().catch((err) => {
          setDataError(err instanceof Error ? err.message : 'Gagal memuat data tugas.');
          return null;
        }),
        databaseRepository.getAuthSessionState().catch(() => ({
          authenticated: false,
          needsBootstrap: false,
          configured: false,
          admin: null,
        })),
        databaseRepository.getSubjects().catch(() => []),
        databaseRepository.getTeachers().catch(() => []),
        databaseRepository.getAcademicPeriods().catch(() => []),
      ]);

      setSubjects(subjectRes);
      setTeachers(teacherRes);
      setAcademicPeriods(periodsRes);

      if (connRes) setConnection(connRes);
      if (dashRes) {
        setTasks(dashRes.tasks);
        setStatuses(dashRes.statuses);
        if (!dashRes.configured) {
          setDataError(dashRes.message || 'Google Spreadsheet belum dikonfigurasi.');
        }
      }
      setAdmin(sessionRes.authenticated ? sessionRes.admin : null);
      setNeedsBootstrap(Boolean(sessionRes.needsBootstrap));
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal memuat data kelas.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const tasksWithMetrics = useMemo<TaskWithMetrics[]>(() => {
    const activeStudents = getActiveStudents(MASTER_DATA);
    const subjectMap = new Map(subjects.map((s) => [s.subjectId, s]));
    const teacherMap = new Map(teachers.map((t) => [t.teacherId, t]));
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
  }, [tasks, statuses, subjects, teachers]);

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
    subjects,
    teachers,
    academicPeriods,
    loadAllData,
  };
}
