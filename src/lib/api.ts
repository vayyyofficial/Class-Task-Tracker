import type {
  ActivityLogRecord,
  AdminRole,
  AdminUserPublic,
  AuthSessionState,
  BackupResult,
  GoogleConnectionStatus,
  PdfExportResult,
  TaskRecord,
  TaskStatusRecord,
} from '../types';

// Simpan token autentikasi hanya di memori JS (bukan localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function setInMemoryToken(token: string | null) {
  inMemoryToken = token;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'fetch');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Respons server tidak valid (HTTP ${res.status}).`);
    }
  }

  if (!res.ok) {
    const errObj = data as { error?: string };
    throw new Error(errObj?.error || `Terjadi kesalahan server (HTTP ${res.status}).`);
  }

  return data as T;
}

export interface DashboardPayload {
  connected: boolean;
  configured: boolean;
  connectionError: string | null;
  masterDataStatus: {
    isComplete: boolean;
    hasStudents: boolean;
    hasTeachers: boolean;
    hasSubjects: boolean;
    studentCount: number;
    teacherCount: number;
    subjectCount: number;
    configPath: string;
  };
  tasks: TaskRecord[];
  statuses: TaskStatusRecord[];
}

export const api = {
  getConnectionStatus: () => apiRequest<GoogleConnectionStatus>('/api/connection/status'),
  testAllConnections: () =>
    apiRequest<GoogleConnectionStatus>('/api/connection/test-all', { method: 'POST' }),
  getGasScript: () => apiRequest<{ code: string }>('/api/connection/gas-script'),
  getDashboard: () => apiRequest<DashboardPayload>('/api/public/dashboard'),

  getSession: () => apiRequest<AuthSessionState>('/api/auth/session'),
  bootstrapSuperAdmin: (payload: { username: string; fullName: string; password: string }) =>
    apiRequest<{ admin: AdminUserPublic; token: string }>('/api/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { username: string; password: string }) =>
    apiRequest<{ admin: AdminUserPublic; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  createTask: (payload: {
    title: string;
    subjectId: string;
    teacherId: string;
    description: string;
    sourceUrl: string;
    attachmentUrl: string;
    createdAt: string;
    deadline: string;
    status: string;
  }) =>
    apiRequest<{ task: TaskRecord }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTask: (
    taskId: string,
    payload: {
      title: string;
      subjectId: string;
      teacherId: string;
      description: string;
      sourceUrl: string;
      attachmentUrl: string;
      createdAt?: string;
      deadline: string;
      status: string;
      expectedUpdatedAt?: string;
    }
  ) =>
    apiRequest<{ task: TaskRecord }>(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  archiveTask: (taskId: string) =>
    apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/archive`, { method: 'POST' }),

  restoreTask: (taskId: string) =>
    apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/restore`, { method: 'POST' }),

  deleteTask: (taskId: string) =>
    apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' }),

  toggleStudentStatus: (
    taskId: string,
    studentId: string,
    completionStatus: 'Completed' | 'Pending',
    notes = ''
  ) =>
    apiRequest<{ statusRecord: TaskStatusRecord }>(
      `/api/tasks/${encodeURIComponent(taskId)}/students/${encodeURIComponent(studentId)}/status`,
      {
        method: 'POST',
        body: JSON.stringify({ completionStatus, notes }),
      }
    ),

  bulkUpdateStatus: (taskId: string, completionStatus: 'Completed' | 'Pending') =>
    apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/bulk-status`, {
      method: 'POST',
      body: JSON.stringify({ completionStatus }),
    }),

  uploadAttachment: (payload: {
    fileName: string;
    mimeType: string;
    base64Data: string;
    taskId?: string;
  }) =>
    apiRequest<{ fileId: string; fileName: string; driveUrl: string }>('/api/attachments/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  exportTaskPdf: (taskId: string) =>
    apiRequest<PdfExportResult>(`/api/reports/task/${encodeURIComponent(taskId)}/pdf`, {
      method: 'POST',
    }),

  exportAllTasksPdf: () =>
    apiRequest<PdfExportResult>('/api/reports/all/pdf', {
      method: 'POST',
    }),

  getActivityLogs: () => apiRequest<{ logs: ActivityLogRecord[] }>('/api/admin/logs'),

  getAdminUsers: () => apiRequest<{ users: AdminUserPublic[] }>('/api/admin/users'),

  createAdminUser: (payload: {
    username: string;
    fullName: string;
    role: AdminRole;
    password: string;
  }) =>
    apiRequest<{ user: AdminUserPublic }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminUser: (
    adminId: string,
    payload: { fullName?: string; role?: AdminRole; isActive?: boolean; password?: string }
  ) =>
    apiRequest<{ user: AdminUserPublic }>(`/api/admin/users/${encodeURIComponent(adminId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createBackup: () => apiRequest<{ backup: BackupResult }>('/api/admin/backup', { method: 'POST' }),
  initDatabase: () => apiRequest('/api/admin/init-db', { method: 'POST' }),
};
