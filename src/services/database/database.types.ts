import type { StudentMaster } from '../../config/masterData';
import type {
  ActivityLogRecord,
  AdminRole,
  AdminUserPublic,
  AuthSessionState,
  GoogleWorkspaceConnectionStatus,
  PdfExportResult,
  ReportExportRecord,
  ReportExportType,
  StorageUploadResult,
  StudentCompletionStatus,
  TaskLifecycleStatus,
  TaskRecord,
  TaskStatusRecord,
  TaskWithMetrics,
  TeacherRecord,
  SubjectRecord,
  AcademicPeriodRecord,
  TimetableDay,
  TimetableEntryRecord,
  TimetableRecord,
} from '../../types';

export interface TaskUpsertInput {
  title: string;
  subjectId: string;
  teacherId: string;
  description: string;
  sourceUrl: string;
  attachmentUrl: string;
  attachmentPath: string;
  attachmentName: string;
  createdAt: string;
  deadline: string;
  status: TaskLifecycleStatus;
  expectedUpdatedAt?: string;
}

export interface StudentSummaryItem {
  student: StudentMaster;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  completionRate: number;
}

export interface DashboardFetchResult {
  configured: boolean;
  connected: boolean;
  message: string;
  tasks: TaskRecord[];
  statuses: TaskStatusRecord[];
  needsBootstrap: boolean;
}

export interface TaskTrackerRepository {
  getConnectionStatus(): Promise<GoogleWorkspaceConnectionStatus>;
  testWorkspaceConnection(): Promise<GoogleWorkspaceConnectionStatus>;
  initializeWorkspaceDatabase(): Promise<{
    initialization: Record<string, unknown>;
    status: GoogleWorkspaceConnectionStatus;
  }>;
  migrateWorkspaceDatabase(): Promise<{ migration: Record<string, unknown>; status: GoogleWorkspaceConnectionStatus }>;
  getTeachers(includeInactive?: boolean): Promise<TeacherRecord[]>;
  saveTeacher(input: { teacherId?: string; name: string; whatsapp: string; isPersonal?: boolean }): Promise<TeacherRecord>;
  archiveTeacher(teacherId: string): Promise<void>;
  getSubjects(includeInactive?: boolean): Promise<SubjectRecord[]>;
  saveSubject(input: { subjectId?: string; code: string; name: string; teacherIds: string[] }): Promise<SubjectRecord>;
  archiveSubject(subjectId: string): Promise<void>;
  getAcademicPeriods(includeInactive?: boolean): Promise<AcademicPeriodRecord[]>;
  saveAcademicPeriod(input: Omit<AcademicPeriodRecord, 'periodId' | 'updatedAt'> & { periodId?: string }): Promise<AcademicPeriodRecord>;
  activateAcademicPeriod(periodId: string): Promise<AcademicPeriodRecord>;
  getTimetable(): Promise<TimetableRecord | null>;
  uploadTimetable(file: File): Promise<TimetableRecord>;
  deleteTimetable(): Promise<void>;
  getTimetableEntries(): Promise<TimetableEntryRecord[]>;
  saveTimetableEntry(input: {
    entryId?: string;
    day: TimetableDay;
    startTime: string;
    endTime: string;
    subjectId: string;
    teacherId: string;
  }): Promise<TimetableEntryRecord>;
  deleteTimetableEntry(entryId: string): Promise<void>;
  getPublicDashboard(): Promise<DashboardFetchResult>;
  getTasks(): Promise<{ tasks: TaskRecord[]; statuses: TaskStatusRecord[] }>;
  getTaskDetail(taskId: string): Promise<{ task: TaskRecord; statuses: TaskStatusRecord[] }>;
  createTask(input: TaskUpsertInput): Promise<TaskRecord>;
  updateTask(taskId: string, input: TaskUpsertInput): Promise<TaskRecord>;
  archiveTask(taskId: string): Promise<TaskRecord>;
  restoreTask(taskId: string): Promise<TaskRecord>;
  deleteTask(taskId: string): Promise<{ deleted: boolean; taskId: string }>;
  getStudents(): StudentMaster[];
  getTaskStatus(taskId: string, allStatuses: TaskStatusRecord[]): TaskStatusRecord[];
  updateStudentStatus(
    taskId: string,
    studentId: string,
    completionStatus: StudentCompletionStatus,
    notes?: string
  ): Promise<TaskStatusRecord>;
  bulkUpdateTaskStatus(
    taskId: string,
    completionStatus: StudentCompletionStatus
  ): Promise<TaskStatusRecord[]>;
  getStudentSummary(
    tasks: TaskWithMetrics[],
    statuses: TaskStatusRecord[]
  ): StudentSummaryItem[];
  uploadAttachment(file: File): Promise<StorageUploadResult>;
  deleteAttachment(fileId: string): Promise<void>;
  generateReport(params: {
    exportType: ReportExportType;
    taskId?: string | null;
    blob: Blob;
    fileName: string;
  }): Promise<PdfExportResult>;
  getReportExports(limit?: number): Promise<ReportExportRecord[]>;
  deleteReportExport(fileId: string): Promise<void>;
  createDatabaseBackup(): Promise<PdfExportResult>;
  getActivityLogs(limit?: number): Promise<ActivityLogRecord[]>;
  getAuthSessionState(): Promise<AuthSessionState>;
  loginAdmin(input: { identifier: string; password: string }): Promise<AdminUserPublic>;
  bootstrapFirstSuperAdmin(input: {
    email: string;
    username: string;
    fullName: string;
    password: string;
  }): Promise<AdminUserPublic>;
  logoutAdmin(): Promise<void>;
  changeOwnPassword(input: { currentPassword?: string; newPassword: string }): Promise<void>;
  fetchAdminUsers(): Promise<AdminUserPublic[]>;
  migratePrimarySuperAdmin(): Promise<{
    migrated: boolean;
    admin: AdminUserPublic;
    activityLogRecorded?: boolean;
  }>;
  createAdminUserAccount(input: {
    email: string;
    username: string;
    fullName: string;
    role: AdminRole;
    password: string;
  }): Promise<{ user: AdminUserPublic; note: string }>;
  updateAdminProfile(
    adminId: string,
    patch: {
      fullName?: string;
      avatarUrl?: string;
      role?: AdminRole;
      isActive?: boolean;
      newPassword?: string;
    }
  ): Promise<AdminUserPublic>;
  deleteSecretaryAccount(adminId: string): Promise<void>;
}
