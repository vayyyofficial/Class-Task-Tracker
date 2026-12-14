import type { ActiveView } from '../components/layout/AppLayout';

export const PAGE_TITLE_MAP: Record<ActiveView, string> = {
  dashboard: 'Dashboard',
  tasks: 'Semua Tugas',
  'task-detail': 'Detail Tugas',
  'student-recap': 'Rekap Siswa',
  'admin-login': 'Masuk Pengelola',
  'admin-tasks': 'Manajemen Tugas',
  reports: 'Laporan',
  'activity-logs': 'Activity Log',
  'admin-accounts': 'Pengaturan Akun',
  'workspace-setup': 'Pengaturan Sistem',
  teachers: 'List Guru',
  subjects: 'Mata Pelajaran',
  timetable: 'Jadwal Pelajaran',
  'academic-periods': 'Pengaturan Akademik',
};

export function parseRouteFromLocation(): { view: ActiveView; taskId: string | null } {
  if (typeof window === 'undefined') return { view: 'dashboard', taskId: null };
  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';

  if (rawPath === '/' || rawPath === '/dashboard') return { view: 'dashboard', taskId: null };
  if (rawPath === '/tasks') return { view: 'tasks', taskId: null };
  if (rawPath === '/teachers') return { view: 'teachers', taskId: null };
  if (rawPath === '/subjects') return { view: 'subjects', taskId: null };
  if (rawPath === '/timetable') return { view: 'timetable', taskId: null };
  if (rawPath === '/academic-periods') return { view: 'academic-periods', taskId: null };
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
  if (rawPath === '/workspace-setup' || rawPath === '/setup') {
    return { view: 'workspace-setup', taskId: null };
  }
  return { view: 'dashboard', taskId: null };
}

export function buildPathForView(view: ActiveView, taskId: string | null = null): string {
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
    case 'workspace-setup':
      return '/workspace-setup';
    case 'teachers': return '/teachers';
    case 'subjects': return '/subjects';
    case 'timetable': return '/timetable';
    case 'academic-periods': return '/academic-periods';
  }
}
