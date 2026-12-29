export type AdminRole = 'SUPER_ADMIN' | 'SECRETARY';

export type TaskLifecycleStatus = 'Active' | 'Completed' | 'Archived';

export type StudentCompletionStatus = 'Pending' | 'Completed';

export interface TaskRecord {
  taskId: string;
  periodId: string;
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

export interface TeacherRecord {
  teacherId: string;
  name: string;
  whatsapp: string;
  isPersonal: boolean;
  isActive: boolean;
}

export interface SubjectRecord {
  subjectId: string;
  code: string;
  name: string;
  isActive: boolean;
  teacherIds: string[];
}

export interface AcademicPeriodRecord {
  periodId: string;
  academicYear: string;
  semester: 'Gasal' | 'Genap';
  startDate: string;
  endDate: string;
  name: string;
  status: 'Active' | 'Archived';
  notes: string;
  updatedAt: string;
}

export interface TimetableRecord {
  timetableId: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  uploadedAt: string;
  uploadedBy: string;
  imageUrl: string;
}

export type TimetableDay = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';

export interface TimetableEntryRecord {
  entryId: string;
  day: TimetableDay;
  startTime: string;
  endTime: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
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
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string;
  createdBy: string;
  mustChangePassword?: boolean;
}

export type GoogleWorkspaceStageStatus =
  | 'Not Configured'
  | 'Needs Initialization'
  | 'Connection Error'
  | 'Connected';

export interface GoogleWorkspaceConnectionStatus {
  configured: boolean;
  connected: boolean;
  statusLabel: GoogleWorkspaceStageStatus;
  message: string;
  env: {
    hasGasUrl: boolean;
    hasGasSecret: boolean;
    hasSessionSecret: boolean;
    gasUrlValid: boolean;
    gasUrlMessage: string;
  };
  spreadsheetId: string | null;
  spreadsheetName: string | null;
  spreadsheetUrl: string | null;
  driveFolderId: string | null;
  driveFolderUrl: string | null;
  sheets: {
    Tasks: boolean;
    TaskStatus: boolean;
    ActivityLogs: boolean;
    Admins: boolean;
    Settings: boolean;
    Teachers: boolean;
    Subjects: boolean;
    TeacherSubjects: boolean;
    Timetable: boolean;
    AcademicPeriods: boolean;
  };
  allSheetsReady: boolean;
  stats: {
    tasksCount: number;
    taskStatusCount: number;
    activityLogsCount: number;
    adminsCount: number;
    settingsCount: number;
    teachersCount: number;
    subjectsCount: number;
    teacherSubjectsCount: number;
    timetableCount: number;
    academicPeriodsCount: number;
  };
  checkedAt: string;
}

export interface AuthSessionState {
  authenticated: boolean;
  needsBootstrap: boolean;
  configured: boolean;
  admin: AdminUserPublic | null;
}

export type ReportExportType = 'TASK_PDF' | 'ALL_TASKS_PDF' | 'DATABASE_BACKUP';

export interface ReportExportRecord {
  exportId: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  driveUrl: string;
  createdAt: string;
}

export interface PdfExportResult {
  exportId: string;
  fileName: string;
  driveUrl: string;
  fileSizeBytes: number;
  createdAt: string;
}

export interface StorageUploadResult {
  fileId: string;
  path: string;
  publicUrl: string;
  fileName: string;
  sizeBytes: number;
}
