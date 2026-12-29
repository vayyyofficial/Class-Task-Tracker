/**
 * Config.gs — Konfigurasi Terpusat Google Apps Script
 * Class Task Tracker — X ICP TKJ SMK Telkom Malang
 *
 * ATURAN KEAMANAN:
 * - JANGAN menulis API_SECRET, SPREADSHEET_ID, atau DRIVE_FOLDER_ID secara hardcoded di file ini.
 * - Seluruh rahasia & ID resource disimpan di Script Properties (File -> Project Settings -> Script Properties).
 */

var CTT_CONFIG = {
  APP_NAME: 'Kajenter Task',
  CLASS_NAME: 'X ICP TKJ',
  SCHOOL_NAME: 'SMK Telkom Malang',
  SPREADSHEET_NAME: 'CLASS TASK TRACKER - X ICP TKJ',
  DRIVE_ROOT_FOLDER_NAME: 'CLASS TASK TRACKER - X ICP TKJ',
  DRIVE_ATTACHMENTS_FOLDER_NAME: 'Lampiran Tugas',
  DRIVE_REPORTS_FOLDER_NAME: 'Laporan PDF',
  DRIVE_TIMETABLE_FOLDER_NAME: 'Jadwal Pelajaran',
  SHEETS: {
    TASKS: 'Tasks',
    TASK_STATUS: 'TaskStatus',
    ACTIVITY_LOGS: 'ActivityLogs',
    ADMINS: 'Admins',
    SETTINGS: 'Settings',
    TEACHERS: 'Teachers',
    SUBJECTS: 'Subjects',
    TEACHER_SUBJECTS: 'TeacherSubjects',
    TIMETABLE: 'Timetable',
    TIMETABLE_ENTRIES: 'TimetableEntries',
    ACADEMIC_PERIODS: 'AcademicPeriods',
  },
  PROP_KEYS: {
    API_SECRET: 'API_SECRET',
    SPREADSHEET_ID: 'SPREADSHEET_ID',
    DRIVE_FOLDER_ID: 'DRIVE_FOLDER_ID',
    ATTACHMENTS_FOLDER_ID: 'ATTACHMENTS_FOLDER_ID',
    REPORTS_FOLDER_ID: 'REPORTS_FOLDER_ID',
    TIMETABLE_FOLDER_ID: 'TIMETABLE_FOLDER_ID',
  },
  HEADERS: {
    Tasks: [
      'taskId',
      'title',
      'subjectId',
      'teacherId',
      'description',
      'sourceUrl',
      'attachmentUrl',
      'attachmentPath',
      'attachmentName',
      'createdAt',
      'deadline',
      'status',
      'createdBy',
      'createdByName',
      'updatedAt',
      'periodId',
    ],
    TaskStatus: [
      'taskId',
      'studentId',
      'completionStatus',
      'completedAt',
      'markedBy',
      'notes',
    ],
    ActivityLogs: [
      'logId',
      'adminId',
      'adminName',
      'action',
      'taskId',
      'studentId',
      'timestamp',
      'description',
    ],
    Admins: [
      'adminId',
      'username',
      'email',
      'fullName',
      'role',
      'passwordHash',
      'avatarUrl',
      'isActive',
      'createdAt',
      'lastLoginAt',
      'createdBy',
      'mustChangePassword',
    ],
    Settings: [
      'key',
      'value',
      'description',
      'updatedAt',
    ],
    Teachers: ['teacherId', 'name', 'whatsapp', 'isPersonal', 'isActive', 'createdAt', 'updatedAt'],
    Subjects: ['subjectId', 'code', 'name', 'isActive', 'createdAt', 'updatedAt'],
    TeacherSubjects: ['subjectId', 'teacherId', 'createdAt'],
    Timetable: ['timetableId', 'fileId', 'fileName', 'mimeType', 'uploadedBy', 'uploadedAt', 'isActive'],
    TimetableEntries: ['entryId', 'day', 'startTime', 'endTime', 'subjectId', 'subjectName', 'teacherId', 'teacherName', 'isActive', 'createdAt', 'updatedAt', 'updatedBy'],
    AcademicPeriods: ['periodId', 'academicYear', 'semester', 'startDate', 'endDate', 'name', 'status', 'notes', 'createdAt', 'updatedAt', 'updatedBy'],
  },
};

function getScriptProps_() {
  return PropertiesService.getScriptProperties();
}

function getProperty_(key) {
  return String(getScriptProps_().getProperty(key) || '').trim();
}

function setProperty_(key, value) {
  if (value === null || value === undefined) return;
  getScriptProps_().setProperty(key, String(value).trim());
}

function getApiSecret_() {
  return getProperty_(CTT_CONFIG.PROP_KEYS.API_SECRET);
}

function getSpreadsheetId_() {
  return getProperty_(CTT_CONFIG.PROP_KEYS.SPREADSHEET_ID);
}

function getDriveRootFolderId_() {
  return getProperty_(CTT_CONFIG.PROP_KEYS.DRIVE_FOLDER_ID);
}

function constantTimeEquals_(a, b) {
  var strA = String(a || '');
  var strB = String(b || '');
  if (!strA || !strB || strA.length !== strB.length) return false;
  var diff = 0;
  for (var i = 0; i < strA.length; i++) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

function nowIso_() {
  return new Date().toISOString();
}

function generateId_(prefix) {
  return prefix + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();
}
