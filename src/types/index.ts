export type AdminRole = 'SUPER_ADMIN' | 'SECRETARY';

export type TaskLifecycleStatus = 'Active' | 'Completed' | 'Archived';

export type StudentCompletionStatus = 'Pending' | 'Completed';

export interface TaskRecord {
  taskId: string;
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
  createdBy: string;
  createdByName: string;
  updatedAt: string;
}

export interface TaskStatusRecord {
  taskId: string;
  studentId: string;
  completionStatus: StudentCompletionStatus;
  completedAt: string;
  markedBy: string;
  notes: string;
}

export interface TaskWithMetrics extends TaskRecord {
  totalStudents: number;
  completedCount: number;
  pendingCount: number;
  completionRate: number;
  subjectName: string;
  subjectCode: string;
  teacherName: string;
}

export interface ActivityLogRecord {
  logId: string;
  adminId: string;
  adminName: string;
  action: string;
  taskId: string;
  studentId: string;
  timestamp: string;
  description: string;
}

export interface AdminUserPublic {
  adminId: string;
  username: string;
  email: string;
  fullName: string;
  role: AdminRole;
  avatarUrl: string;
  avatarPath: string;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string;
  createdBy: string;
}

export type SupabaseCheckState = 'Connected' | 'Error' | 'Ready' | 'Not Ready';

export interface SupabaseConnectionMatrix {
  clientConfig: 'Connected' | 'Error';
  postgresDatabase: 'Connected' | 'Error';
  supabaseAuth: 'Connected' | 'Error';
  supabaseStorage: 'Connected' | 'Error';
  pdfAndRealtime: 'Ready' | 'Not Ready';
}

export interface SupabaseConnectionStatus {
  configured: boolean;
  connected: boolean;
  testedLive: boolean;
  projectUrl: string | null;
  error: string | null;
  actionRequired: string | null;
  checkedAt: string;
  matrix: SupabaseConnectionMatrix;
  dbStats?: {
    studentsCount: number;
    teachersCount: number;
    subjectsCount: number;
    tasksCount: number;
    taskStatusCount: number;
    activityLogsCount: number;
    reportExportsCount: number;
  };
  storageBuckets?: {
    taskAttachments: boolean;
    profileAvatars: boolean;
    taskReports: boolean;
  };
}

export interface AuthSessionState {
  authenticated: boolean;
  needsBootstrap: boolean;
  admin: AdminUserPublic | null;
  pendingProfileActivation?: boolean;
  pendingEmail?: string | null;
}

export type ReportExportType = 'TASK_PDF' | 'ALL_TASKS_PDF' | 'DATABASE_BACKUP';

export interface ReportExportRecord {
  exportId: string;
  exportType: ReportExportType;
  taskId: string | null;
  fileName: string;
  storageBucket: string;
  storagePath: string;
  fileSizeBytes: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  signedUrl?: string;
}

export interface PdfExportResult {
  exportId: string;
  fileName: string;
  storagePath: string;
  signedUrl: string;
  createdAt: string;
}

export interface BackupResult {
  exportId: string;
  fileName: string;
  storagePath: string;
  signedUrl: string;
  createdAt: string;
}

export interface StorageUploadResult {
  bucket: string;
  path: string;
  publicUrl: string;
  fileName: string;
}
