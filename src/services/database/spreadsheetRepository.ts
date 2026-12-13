import { MASTER_DATA, getActiveStudents } from '../../config/masterData';
import type {
  ActivityLogRecord,
  AdminRole,
  AdminUserPublic,
  AuthSessionState,
  GoogleWorkspaceConnectionStatus,
  PdfExportResult,
  ReportExportRecord,
  StorageUploadResult,
  StudentCompletionStatus,
  TaskRecord,
  TaskStatusRecord,
  TaskWithMetrics,
} from '../../types';
import {
  sanitizeStorageFileName,
  validateAttachmentFile,
  validateTaskInput,
} from '../../utils/validation';
import { apiRequest, blobToBase64, setSessionToken } from '../api/httpClient';
import type {
  DashboardFetchResult,
  StudentSummaryItem,
  TaskTrackerRepository,
  TaskUpsertInput,
} from './database.types';

export const spreadsheetRepository: TaskTrackerRepository = {
  async getConnectionStatus(): Promise<GoogleWorkspaceConnectionStatus> {
    return apiRequest<GoogleWorkspaceConnectionStatus>('/api/setup/status');
  },

  async testWorkspaceConnection(): Promise<GoogleWorkspaceConnectionStatus> {
    return apiRequest<GoogleWorkspaceConnectionStatus>('/api/setup/test', {
      method: 'POST',
      body: {},
    });
  },

  async initializeWorkspaceDatabase() {
    return apiRequest<{
      initialization: Record<string, unknown>;
      status: GoogleWorkspaceConnectionStatus;
    }>('/api/setup/initialize', {
      method: 'POST',
      body: {},
    });
  },

  async getPublicDashboard(): Promise<DashboardFetchResult> {
    return apiRequest<DashboardFetchResult>('/api/public/dashboard');
  },

  async getTasks(): Promise<{ tasks: TaskRecord[]; statuses: TaskStatusRecord[] }> {
    const dash = await apiRequest<DashboardFetchResult>('/api/public/dashboard');
    return { tasks: dash.tasks, statuses: dash.statuses };
  },

  async getTaskDetail(taskId: string) {
    return apiRequest<{ task: TaskRecord; statuses: TaskStatusRecord[] }>(
      `/api/public/tasks/${encodeURIComponent(taskId)}`
    );
  },

  async createTask(input: TaskUpsertInput): Promise<TaskRecord> {
    validateTaskInput(input);
    return apiRequest<TaskRecord>('/api/admin/tasks', {
      method: 'POST',
      body: input,
    });
  },

  async updateTask(taskId: string, input: TaskUpsertInput): Promise<TaskRecord> {
    validateTaskInput(input);
    return apiRequest<TaskRecord>(`/api/admin/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PUT',
      body: input,
    });
  },

  async archiveTask(taskId: string): Promise<TaskRecord> {
    return apiRequest<TaskRecord>(`/api/admin/tasks/${encodeURIComponent(taskId)}/archive`, {
      method: 'POST',
      body: {},
    });
  },

  async restoreTask(taskId: string): Promise<TaskRecord> {
    return apiRequest<TaskRecord>(`/api/admin/tasks/${encodeURIComponent(taskId)}/restore`, {
      method: 'POST',
      body: {},
    });
  },

  async deleteTask(taskId: string) {
    return apiRequest<{ deleted: boolean; taskId: string }>(
      `/api/admin/tasks/${encodeURIComponent(taskId)}`,
      { method: 'DELETE' }
    );
  },

  getStudents() {
    return getActiveStudents(MASTER_DATA);
  },

  getTaskStatus(taskId: string, allStatuses: TaskStatusRecord[]) {
    return allStatuses.filter((s) => s.taskId === taskId);
  },

  async updateStudentStatus(
    taskId: string,
    studentId: string,
    completionStatus: StudentCompletionStatus,
    notes = ''
  ): Promise<TaskStatusRecord> {
    return apiRequest<TaskStatusRecord>(
      `/api/admin/tasks/${encodeURIComponent(taskId)}/status`,
      {
        method: 'POST',
        body: { studentId, completionStatus, notes },
      }
    );
  },

  async bulkUpdateTaskStatus(
    taskId: string,
    completionStatus: StudentCompletionStatus
  ): Promise<TaskStatusRecord[]> {
    return apiRequest<TaskStatusRecord[]>(
      `/api/admin/tasks/${encodeURIComponent(taskId)}/status/bulk`,
      {
        method: 'POST',
        body: { completionStatus },
      }
    );
  },

  getStudentSummary(
    tasks: TaskWithMetrics[],
    statuses: TaskStatusRecord[]
  ): StudentSummaryItem[] {
    const activeStudents = getActiveStudents(MASTER_DATA);
    const visibleTasks = tasks.filter((t) => t.status !== 'Archived');
    const totalTasks = visibleTasks.length;

    return activeStudents.map((student) => {
      let completedTasks = 0;
      for (const task of visibleTasks) {
        const done = statuses.some(
          (s) =>
            s.taskId === task.taskId &&
            s.studentId === student.studentId &&
            s.completionStatus === 'Completed'
        );
        if (done) completedTasks += 1;
      }
      const pendingTasks = Math.max(0, totalTasks - completedTasks);
      const completionRate =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      return {
        student,
        totalTasks,
        completedTasks,
        pendingTasks,
        completionRate,
      };
    });
  },

  async uploadAttachment(file: File): Promise<StorageUploadResult> {
    validateAttachmentFile(file);
    const base64Data = await blobToBase64(file);
    return apiRequest<StorageUploadResult>('/api/admin/drive/upload', {
      method: 'POST',
      body: {
        fileName: sanitizeStorageFileName(file.name),
        mimeType: file.type || 'application/octet-stream',
        base64Data,
      },
    });
  },

  async deleteAttachment(fileId: string): Promise<void> {
    if (!fileId) return;
    await apiRequest('/api/admin/drive/delete', {
      method: 'POST',
      body: { fileId },
    });
  },

  async generateReport(params) {
    const base64Data = await blobToBase64(params.blob);
    return apiRequest<PdfExportResult>('/api/admin/reports', {
      method: 'POST',
      body: {
        exportType: params.exportType,
        taskId: params.taskId || '',
        fileName: params.fileName,
        mimeType: 'application/pdf',
        base64Data,
      },
    });
  },

  async getReportExports(limit = 25): Promise<ReportExportRecord[]> {
    return apiRequest<ReportExportRecord[]>(`/api/admin/reports?limit=${limit}`);
  },

  async deleteReportExport(fileId: string): Promise<void> {
    await apiRequest(`/api/admin/reports/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
    });
  },

  async createDatabaseBackup(): Promise<PdfExportResult> {
    return apiRequest<PdfExportResult>('/api/admin/backup', {
      method: 'POST',
      body: {},
    });
  },

  async getActivityLogs(limit = 250): Promise<ActivityLogRecord[]> {
    return apiRequest<ActivityLogRecord[]>(`/api/admin/logs?limit=${limit}`);
  },

  async getAuthSessionState(): Promise<AuthSessionState> {
    return apiRequest<AuthSessionState>('/api/auth/session');
  },

  async loginAdmin(input: { identifier: string; password: string }): Promise<AdminUserPublic> {
    const res = await apiRequest<{ token: string; admin: AdminUserPublic }>('/api/auth/login', {
      method: 'POST',
      body: input,
    });
    setSessionToken(res.token);
    return res.admin;
  },

  async bootstrapFirstSuperAdmin(input): Promise<AdminUserPublic> {
    const res = await apiRequest<{ token: string; admin: AdminUserPublic }>('/api/auth/bootstrap', {
      method: 'POST',
      body: input,
    });
    setSessionToken(res.token);
    return res.admin;
  },

  async logoutAdmin(): Promise<void> {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', body: {} });
    } finally {
      setSessionToken(null);
    }
  },

  async changeOwnPassword(input: { currentPassword?: string; newPassword: string }): Promise<void> {
    await apiRequest('/api/auth/change-password', {
      method: 'POST',
      body: input,
    });
  },

  async fetchAdminUsers(): Promise<AdminUserPublic[]> {
    return apiRequest<AdminUserPublic[]>('/api/admin/users');
  },

  async createAdminUserAccount(input: {
    email: string;
    username: string;
    fullName: string;
    role: AdminRole;
    password: string;
  }): Promise<{ user: AdminUserPublic; note: string }> {
    return apiRequest<{ user: AdminUserPublic; note: string }>('/api/admin/users', {
      method: 'POST',
      body: input,
    });
  },

  async updateAdminProfile(adminId, patch): Promise<AdminUserPublic> {
    return apiRequest<AdminUserPublic>(`/api/admin/users/${encodeURIComponent(adminId)}`, {
      method: 'PATCH',
      body: patch,
    });
  },
};
