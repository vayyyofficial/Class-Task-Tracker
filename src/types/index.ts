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
  createdAt: string;
  deadline: string;
  status: TaskLifecycleStatus;
  createdBy: string;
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
  adminName?: string;
  action: string;
  taskId: string;
  studentId: string;
  timestamp: string;
  description: string;
}

export interface AdminUserPublic {
  adminId: string;
  username: string;
  fullName: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string;
  createdBy: string;
}

export interface GoogleConnectionMatrix {
  appsScript: 'Connected' | 'Error';
  googleSheets: 'Connected' | 'Error';
  googleDrive: 'Connected' | 'Error';
  databaseReadWrite: 'Connected' | 'Error';
  pdfExport: 'Ready' | 'Not Ready';
}

export interface GoogleConnectionStatus {
  configured: boolean;
  connected: boolean;
  testedLive: boolean;
  needsCodeUpdate?: boolean;
  spreadsheetId: string | null;
  spreadsheetName: string | null;
  spreadsheetUrl: string | null;
  driveFolderId: string | null;
  driveFolderName: string | null;
  driveFolderUrl: string | null;
  error: string | null;
  actionRequired?: string | null;
  checkedAt: string;
  matrix: GoogleConnectionMatrix;
  sheetStats?: {
    tasksCount: number;
    taskStatusCount: number;
    activityLogsCount: number;
    adminsCount: number;
  };
}

export interface AuthSessionState {
  authenticated: boolean;
  needsBootstrap: boolean;
  admin: AdminUserPublic | null;
}

export interface PdfExportResult {
  fileId: string;
  fileName: string;
  driveUrl: string;
  base64Pdf?: string;
  createdAt: string;
}

export interface BackupResult {
  fileId: string;
  fileName: string;
  driveUrl: string;
  createdAt: string;
}
