/**
 * ============================================================================
 * CLASS TASK TRACKER — X ICP TKJ SMK TELKOM MALANG
 * BUNDLED GOOGLE APPS SCRIPT (SINGLE FILE)
 * ============================================================================
 * File ini digenerate otomatis dari 11 file modular di folder google-apps-script/
 * menggunakan perintah: npm run build:gas
 *
 * CARA PAKAI:
 * Cukup salin seluruh isi file ini ke file Code.gs di editor script.google.com.
 * Anda tidak perlu membuat banyak file satu per satu.
 * ============================================================================
 */


// ============================================================================
// MODULE: Config.gs
// ============================================================================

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


// ============================================================================
// MODULE: SpreadsheetService.gs
// ============================================================================

/**
 * SpreadsheetService.gs — Abstraksi Operasi Baca/Tulis Google Spreadsheet
 * Mengelola akses thread-safe menggunakan LockService dan mapping header otomatis.
 */

function openAppSpreadsheet_() {
  var id = getSpreadsheetId_();
  if (!id) {
    throw new Error('SPREADSHEET_ID belum dikonfigurasi pada Script Properties. Jalankan initializeDatabase() terlebih dahulu.');
  }
  return SpreadsheetApp.openById(id);
}

function getSheetOrThrow_(sheetName) {
  var ss = openAppSpreadsheet_();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('Sheet "' + sheetName + '" tidak ditemukan. Jalankan initializeDatabase() untuk membuat struktur sheet.');
  }
  return sheet;
}

function withScriptLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function readSheetObjects_(sheetName) {
  var sheet = getSheetOrThrow_(sheetName);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = values[0].map(function (h) { return String(h || '').trim(); });
  var rows = [];

  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var isEmpty = row.every(function (cell) { return cell === '' || cell === null; });
    if (isEmpty) continue;

    var obj = { _rowNumber: r + 1 };
    for (var c = 0; c < headers.length; c++) {
      var key = headers[c];
      if (!key) continue;
      var cellVal = row[c];
      if (cellVal instanceof Date) {
        obj[key] = cellVal.toISOString();
      } else {
        obj[key] = cellVal === null || cellVal === undefined ? '' : cellVal;
      }
    }
    rows.push(obj);
  }
  return rows;
}

function appendSheetObject_(sheetName, record) {
  return withScriptLock_(function () {
    var sheet = getSheetOrThrow_(sheetName);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      .map(function (header) { return String(header || '').trim(); });
    var rowValues = headers.map(function (col) {
      var val = record[col];
      return val === undefined || val === null ? '' : val;
    });
    sheet.appendRow(rowValues);
    return record;
  });
}

function updateSheetRowByKey_(sheetName, keyCol, keyValue, patchObj) {
  return withScriptLock_(function () {
    var sheet = getSheetOrThrow_(sheetName);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      .map(function (header) { return String(header || '').trim(); });
    var lastRow = sheet.getLastRow();
    var lastCol = headers.length;
    if (lastRow < 2) return null;

    var keyColIndex = headers.indexOf(keyCol);
    if (keyColIndex < 0) throw new Error('Kolom kunci tidak valid: ' + keyCol);

    var values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    for (var i = 0; i < values.length; i++) {
      if (String(values[i][keyColIndex]) === String(keyValue)) {
        var currentObj = {};
        for (var c = 0; c < headers.length; c++) {
          var colName = headers[c];
          currentObj[colName] = patchObj.hasOwnProperty(colName) ? patchObj[colName] : values[i][c];
        }
        var nextRow = headers.map(function (h) {
          return currentObj[h] === undefined || currentObj[h] === null ? '' : currentObj[h];
        });
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([nextRow]);
        return currentObj;
      }
    }
    return null;
  });
}

function deleteSheetRowsWhere_(sheetName, predicateFn) {
  return withScriptLock_(function () {
    var sheet = getSheetOrThrow_(sheetName);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      .map(function (header) { return String(header || '').trim(); });
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return 0;

    var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
    var deleted = 0;

    for (var i = values.length - 1; i >= 0; i--) {
      var obj = {};
      for (var c = 0; c < headers.length; c++) {
        obj[headers[c]] = values[i][c];
      }
      if (predicateFn(obj)) {
        sheet.deleteRow(i + 2);
        deleted++;
      }
    }
    return deleted;
  });
}


// ============================================================================
// MODULE: DriveService.gs
// ============================================================================

/**
 * DriveService.gs — Manajemen Folder, Lampiran Tugas, dan Arsip PDF di Google Drive
 */

function ensureFolderStructure_() {
  var rootId = getProperty_(CTT_CONFIG.PROP_KEYS.DRIVE_FOLDER_ID);
  var rootFolder = null;

  if (rootId) {
    try {
      rootFolder = DriveApp.getFolderById(rootId);
      if (rootFolder.isTrashed()) throw new Error('Folder utama telah berada di Sampah.');
    } catch (_err) {
      throw new Error('DRIVE_FOLDER_ID sudah diatur tetapi tidak dapat dibuka. Operasi dihentikan agar tidak membuat folder baru. Periksa izin dan Script Properties.');
    }
  }

  if (!rootFolder) {
    var existingRoots = DriveApp.getFoldersByName(CTT_CONFIG.DRIVE_ROOT_FOLDER_NAME);
    if (existingRoots.hasNext()) {
      rootFolder = existingRoots.next();
    } else {
      rootFolder = DriveApp.createFolder(CTT_CONFIG.DRIVE_ROOT_FOLDER_NAME);
    }
    setProperty_(CTT_CONFIG.PROP_KEYS.DRIVE_FOLDER_ID, rootFolder.getId());
  }

  var attachmentsFolder = getOrCreateConfiguredSubFolder_(
    CTT_CONFIG.PROP_KEYS.ATTACHMENTS_FOLDER_ID,
    rootFolder,
    CTT_CONFIG.DRIVE_ATTACHMENTS_FOLDER_NAME
  );
  var reportsFolder = getOrCreateConfiguredSubFolder_(
    CTT_CONFIG.PROP_KEYS.REPORTS_FOLDER_ID,
    rootFolder,
    CTT_CONFIG.DRIVE_REPORTS_FOLDER_NAME
  );

  return {
    rootFolderId: rootFolder.getId(),
    rootFolderUrl: rootFolder.getUrl(),
    attachmentsFolderId: attachmentsFolder.getId(),
    reportsFolderId: reportsFolder.getId(),
  };
}

function getOrCreateConfiguredSubFolder_(propertyKey, parentFolder, name) {
  var configuredId = getProperty_(propertyKey);
  if (configuredId) {
    try {
      var configuredFolder = DriveApp.getFolderById(configuredId);
      if (configuredFolder.isTrashed()) throw new Error('Folder telah berada di Sampah.');
      return configuredFolder;
    } catch (_err) {
      throw new Error(propertyKey + ' sudah diatur tetapi folder tidak dapat dibuka. Operasi dihentikan agar tidak mengganti Folder ID atau membuat folder baru.');
    }
  }
  var folder = findOrCreateSubFolder_(parentFolder, name);
  setProperty_(propertyKey, folder.getId());
  return folder;
}

function findOrCreateSubFolder_(parentFolder, name) {
  var iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(name);
}

function uploadBase64FileToDrive_(payload, targetPropKey, fallbackSubfolderName) {
  var folders = ensureFolderStructure_();
  var folderId = getProperty_(targetPropKey) || folders.rootFolderId;
  var folder = DriveApp.getFolderById(folderId);
  if (!folder) {
    folder = findOrCreateSubFolder_(DriveApp.getFolderById(folders.rootFolderId), fallbackSubfolderName);
  }

  var fileName = String(payload.fileName || 'file').replace(/[^a-zA-Z0-9._-]+/g, '-');
  var mimeType = String(payload.mimeType || 'application/octet-stream');
  var base64Data = String(payload.base64Data || '');

  if (!base64Data) {
    throw new Error('Data file (base64Data) kosong.');
  }

  var decoded = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(decoded, mimeType, fileName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return {
    fileId: file.getId(),
    fileName: file.getName(),
    mimeType: file.getMimeType(),
    sizeBytes: file.getSize(),
    url: file.getUrl(),
    downloadUrl: 'https://drive.google.com/uc?export=view&id=' + file.getId(),
  };
}

function uploadTimetableFile_(payload) {
  var folders = ensureFolderStructure_();
  var folderId = getProperty_(CTT_CONFIG.PROP_KEYS.TIMETABLE_FOLDER_ID);
  var folder;
  if (folderId) {
    try {
      folder = DriveApp.getFolderById(folderId);
      if (folder.isTrashed()) throw new Error('Folder berada di Sampah.');
    } catch (_err) {
      throw new Error('TIMETABLE_FOLDER_ID tidak dapat dibuka. Upload dihentikan tanpa membuat folder pengganti.');
    }
  } else {
    folder = findOrCreateSubFolder_(DriveApp.getFolderById(folders.rootFolderId), CTT_CONFIG.DRIVE_TIMETABLE_FOLDER_NAME);
    setProperty_(CTT_CONFIG.PROP_KEYS.TIMETABLE_FOLDER_ID, folder.getId());
  }
  var mimeType = String(payload.mimeType || '');
  if (['image/png', 'image/jpeg', 'image/webp'].indexOf(mimeType) < 0) throw new Error('Format jadwal harus PNG, JPG, JPEG, atau WebP.');
  var data = String(payload.base64Data || '');
  if (!data) throw new Error('File jadwal kosong.');
  var blob = Utilities.newBlob(Utilities.base64Decode(data), mimeType, String(payload.fileName || 'jadwal'));
  var file = folder.createFile(blob);
  return { fileId: file.getId(), fileName: file.getName(), mimeType: file.getMimeType(), sizeBytes: file.getSize() };
}

function deleteDriveFileById_(fileId) {
  var cleanId = String(fileId || '').trim();
  if (!cleanId) return { deleted: false };
  try {
    var file = DriveApp.getFileById(cleanId);
    file.setTrashed(true);
    return { deleted: true, fileId: cleanId };
  } catch (_err) {
    return { deleted: false, fileId: cleanId };
  }
}

function listReportFilesFromDrive_(limit) {
  var folderId = getProperty_(CTT_CONFIG.PROP_KEYS.REPORTS_FOLDER_ID);
  if (!folderId) return [];
  try {
    var folder = DriveApp.getFolderById(folderId);
    var files = folder.getFiles();
    var result = [];
    while (files.hasNext()) {
      var f = files.next();
      if (f.isTrashed()) continue;
      result.push({
        exportId: f.getId(),
        fileId: f.getId(),
        fileName: f.getName(),
        mimeType: f.getMimeType(),
        fileSizeBytes: f.getSize(),
        driveUrl: f.getUrl(),
        createdAt: f.getDateCreated().toISOString(),
      });
    }
    result.sort(function (a, b) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return result.slice(0, limit || 25);
  } catch (_err) {
    return [];
  }
}


// ============================================================================
// MODULE: ActivityLogService.gs
// ============================================================================

/**
 * ActivityLogService.gs — Audit Trail & Riwayat Perubahan Sistem
 */

function recordActivityLog_(entry) {
  var log = {
    logId: generateId_('LOG'),
    adminId: String(entry.adminId || 'SYSTEM'),
    adminName: String(entry.adminName || 'System'),
    action: String(entry.action || 'UNKNOWN'),
    taskId: String(entry.taskId || ''),
    studentId: String(entry.studentId || ''),
    timestamp: nowIso_(),
    description: String(entry.description || ''),
  };
  return appendSheetObject_(CTT_CONFIG.SHEETS.ACTIVITY_LOGS, log);
}

function getActivityLogs_(limit) {
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ACTIVITY_LOGS);
  rows.sort(function (a, b) {
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });
  var maxRows = Number(limit) || 250;
  return rows.slice(0, maxRows).map(function (r) {
    return {
      logId: String(r.logId || ''),
      adminId: String(r.adminId || ''),
      adminName: String(r.adminName || ''),
      action: String(r.action || ''),
      taskId: String(r.taskId || ''),
      studentId: String(r.studentId || ''),
      timestamp: String(r.timestamp || ''),
      description: String(r.description || ''),
    };
  });
}


// ============================================================================
// MODULE: AuthService.gs
// ============================================================================

/**
 * AuthService.gs — Manajemen Akun Pengelola pada Sheet `Admins`
 * Hashing password (scrypt) dan penandatanganan token sesi dilakukan di Node.js/Netlify backend.
 */

function sanitizeAdminPublic_(row) {
  return {
    adminId: String(row.adminId || ''),
    username: String(row.username || ''),
    email: String(row.email || ''),
    fullName: String(row.fullName || ''),
    role: row.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY',
    avatarUrl: String(row.avatarUrl || ''),
    isActive: row.isActive === true || String(row.isActive).toUpperCase() === 'TRUE',
    createdAt: String(row.createdAt || ''),
    lastLoginAt: String(row.lastLoginAt || ''),
    createdBy: String(row.createdBy || ''),
    mustChangePassword: row.mustChangePassword === true || String(row.mustChangePassword).toUpperCase() === 'TRUE',
  };
}

function listAdminsPublic_() {
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  return rows.map(sanitizeAdminPublic_);
}

function countAdmins_() {
  return readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS).length;
}

function findAdminForAuth_(identifier) {
  var clean = String(identifier || '').trim().toLowerCase();
  if (!clean) return null;
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  for (var i = 0; i < rows.length; i++) {
    var email = String(rows[i].email || '').trim().toLowerCase();
    var username = String(rows[i].username || '').trim().toLowerCase();
    if (email === clean || username === clean) {
      return {
        adminId: String(rows[i].adminId || ''),
        username: String(rows[i].username || ''),
        email: String(rows[i].email || ''),
        fullName: String(rows[i].fullName || ''),
        role: rows[i].role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY',
        passwordHash: String(rows[i].passwordHash || ''),
        avatarUrl: String(rows[i].avatarUrl || ''),
        isActive: rows[i].isActive === true || String(rows[i].isActive).toUpperCase() === 'TRUE',
        createdAt: String(rows[i].createdAt || ''),
        lastLoginAt: String(rows[i].lastLoginAt || ''),
        createdBy: String(rows[i].createdBy || ''),
        mustChangePassword: rows[i].mustChangePassword === true || String(rows[i].mustChangePassword).toUpperCase() === 'TRUE',
      };
    }
  }
  return null;
}

function findAdminByIdPublic_(adminId) {
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].adminId) === String(adminId)) {
      return sanitizeAdminPublic_(rows[i]);
    }
  }
  return null;
}

function createAdminRecord_(payload) {
  if (payload.role === 'SUPER_ADMIN' && payload.isBootstrap !== true) {
    throw new Error('Super Admin hanya dapat dibuat melalui bootstrap pertama.');
  }
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  var emailClean = String(payload.email || '').trim().toLowerCase();
  var usernameClean = String(payload.username || '').trim().toLowerCase();

  for (var i = 0; i < rows.length; i++) {
    if (emailClean && String(rows[i].email || '').trim().toLowerCase() === emailClean) {
      throw new Error('Email sudah terdaftar pada sheet Admins.');
    }
    if (String(rows[i].username || '').trim().toLowerCase() === usernameClean) {
      throw new Error('Username sudah terdaftar pada sheet Admins.');
    }
  }

  var record = {
    adminId: generateId_('ADM'),
    username: usernameClean,
    email: emailClean,
    fullName: String(payload.fullName || '').trim(),
    role: payload.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY',
    passwordHash: String(payload.passwordHash || ''),
    avatarUrl: String(payload.avatarUrl || ''),
    isActive: payload.isActive !== false,
    createdAt: nowIso_(),
    lastLoginAt: payload.lastLoginAt || '',
    createdBy: String(payload.createdBy || 'SYSTEM'),
    mustChangePassword: payload.mustChangePassword === true,
  };

  appendSheetObject_(CTT_CONFIG.SHEETS.ADMINS, record);

  recordActivityLog_({
    adminId: payload.actorId || record.adminId,
    adminName: payload.actorName || record.fullName,
    action: payload.isBootstrap ? 'BOOTSTRAP_SUPER_ADMIN' : 'CREATE_ADMIN',
    description: 'Mendaftarkan pengelola @' + record.username + ' (' + record.role + ')',
  });

  return sanitizeAdminPublic_(record);
}

function createInitialSuperAdmin_(payload) {
  var record = withScriptLock_(function () {
    if (countAdmins_() !== 0) {
      throw new Error('Akun pengelola sudah terdaftar. Bootstrap Super Admin hanya dapat dilakukan sekali.');
    }
    var initial = {
      adminId: generateId_('ADM'),
      username: 'kajenter.35',
    email: '',
      fullName: 'Kajenter',
      role: 'SUPER_ADMIN',
      passwordHash: String(payload.passwordHash || ''),
      avatarUrl: '',
      isActive: true,
      createdAt: nowIso_(),
      lastLoginAt: payload.lastLoginAt || '',
      createdBy: 'BOOTSTRAP',
    mustChangePassword: false,
    };
    getSheetOrThrow_(CTT_CONFIG.SHEETS.ADMINS).appendRow(
      CTT_CONFIG.HEADERS.Admins.map(function (key) { return initial[key] || ''; })
    );
    return initial;
  });
  recordActivityLog_({
    adminId: record.adminId,
    adminName: record.fullName,
    action: 'BOOTSTRAP_SUPER_ADMIN',
    description: 'Mendaftarkan akun Super Admin utama @' + record.username,
  });
  return sanitizeAdminPublic_(record);
}

/**
 * One-time, idempotent migration of the currently authenticated primary admin.
 * This edits only identity columns; the adminId, passwordHash, status and history remain intact.
 */
function migratePrimarySuperAdmin_(payload, actor) {
  var migratedAdminId = String(payload.adminId || '').trim();
  var result = withScriptLock_(function () {
    var adminId = migratedAdminId;
    if (!adminId || !actor || String(actor.adminId || '') !== adminId) {
      throw new Error('Migrasi hanya dapat dijalankan oleh akun Super Admin yang sedang login.');
    }

    var sheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.ADMINS);
    var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
    var superAdmins = rows.filter(function (row) {
      return String(row.role || '').toUpperCase() === 'SUPER_ADMIN';
    });
    if (superAdmins.length !== 1 || String(superAdmins[0].adminId || '') !== adminId) {
      throw new Error('Migrasi dihentikan: harus ada tepat satu akun Super Admin dan akun itu harus sedang login. Tidak ada data yang diubah.');
    }
    var target = superAdmins[0];
    var isActive = target.isActive === true || String(target.isActive).toUpperCase() === 'TRUE';
    if (!isActive) throw new Error('Migrasi dihentikan: akun Super Admin tidak aktif.');

    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].adminId || '') !== adminId &&
          String(rows[i].username || '').trim().toLowerCase() === 'kajenter.35') {
        throw new Error('Migrasi dihentikan: username kajenter.35 sudah dipakai akun lain. Tidak ada data yang diubah.');
      }
    }

    var alreadyCanonical =
      String(target.username || '').trim().toLowerCase() === 'kajenter.35' &&
      String(target.fullName || '').trim() === 'Kajenter' &&
      !String(target.email || '').trim();
    if (alreadyCanonical) {
      return { migrated: false, admin: sanitizeAdminPublic_(target) };
    }

    var headers = CTT_CONFIG.HEADERS.Admins;
    var rowNumber = Number(target._rowNumber);
    if (!rowNumber || rowNumber < 2) throw new Error('Migrasi tidak dilakukan: baris akun tidak valid.');
    var nextRecord = Object.assign({}, target, {
      username: 'kajenter.35',
      fullName: 'Kajenter',
      email: '',
    });
    sheet.getRange(rowNumber, 1, 1, headers.length).setValues([
      headers.map(function (key) {
        var value = nextRecord[key];
        return value === undefined || value === null ? '' : value;
      }),
    ]);
    return { migrated: true, admin: sanitizeAdminPublic_(nextRecord) };
  });
  if (result.migrated) {
    try {
      recordActivityLog_({
        adminId: migratedAdminId,
        adminName: 'Kajenter',
        action: 'MIGRATE_PRIMARY_SUPER_ADMIN',
        description: 'Memperbarui identitas akun Super Admin utama; ID akun dan hash password dipertahankan.',
      });
      result.activityLogRecorded = true;
    } catch (_logError) {
      result.activityLogRecorded = false;
    }
  }
  return result;
}

function updateAdminRecord_(adminId, patch, actor) {
  var existingAdmin = null;
  var adminRows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  for (var a = 0; a < adminRows.length; a++) {
    if (String(adminRows[a].adminId) === String(adminId)) {
      existingAdmin = adminRows[a];
      break;
    }
  }
  if (existingAdmin && existingAdmin.role === 'SUPER_ADMIN' &&
      ((patch.hasOwnProperty('isActive') && patch.isActive === false) ||
       (patch.hasOwnProperty('role') && patch.role !== 'SUPER_ADMIN'))) {
    throw new Error('Identitas dan hak akses Super Admin utama tidak dapat diubah dari panel ini.');
  }
  var allowedPatch = {};
  if (patch.hasOwnProperty('fullName')) allowedPatch.fullName = String(patch.fullName || '').trim();
  if (patch.hasOwnProperty('role')) {
    allowedPatch.role = patch.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY';
  }
  if (patch.hasOwnProperty('isActive')) allowedPatch.isActive = Boolean(patch.isActive);
  if (patch.hasOwnProperty('avatarUrl')) allowedPatch.avatarUrl = String(patch.avatarUrl || '');
  if (patch.hasOwnProperty('passwordHash')) allowedPatch.passwordHash = String(patch.passwordHash || '');
  if (patch.hasOwnProperty('lastLoginAt')) allowedPatch.lastLoginAt = String(patch.lastLoginAt || '');
  if (patch.hasOwnProperty('mustChangePassword')) allowedPatch.mustChangePassword = Boolean(patch.mustChangePassword);

  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.ADMINS, 'adminId', adminId, allowedPatch);
  if (!updated) {
    throw new Error('Akun pengelola tidak ditemukan.');
  }
  if (updated.role === 'SUPER_ADMIN' && !updated.isActive) {
    throw new Error('Super Admin utama tidak dapat dinonaktifkan.');
  }

  if (actor && !patch.hasOwnProperty('lastLoginAt')) {
    recordActivityLog_({
      adminId: actor.adminId,
      adminName: actor.fullName,
      action: 'UPDATE_ADMIN',
      description: 'Memperbarui akun @' + updated.username,
    });
  }

  return sanitizeAdminPublic_(updated);
}

function deleteSecretaryRecord_(adminId, actor) {
  var removed = withScriptLock_(function () {
    if (!actor || !actor.adminId) {
      throw new Error('Hanya Super Admin yang dapat menghapus akun Sekretaris.');
    }
    var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
    var target = rows.filter(function (row) { return String(row.adminId) === String(adminId); })[0];
    if (!target) throw new Error('Akun tidak ditemukan.');
    if (String(target.role).toUpperCase() !== 'SECRETARY') throw new Error('Akun Super Admin tidak dapat dihapus.');
    getSheetOrThrow_(CTT_CONFIG.SHEETS.ADMINS).deleteRow(Number(target._rowNumber));
    return { adminId: String(target.adminId), username: String(target.username || '') };
  });
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: 'DELETE_SECRETARY', description: 'Menghapus akun Sekretaris @' + removed.username + '; riwayat aktivitas tetap disimpan.' });
  return { deleted: true, adminId: removed.adminId };
}


// ============================================================================
// MODULE: TaskService.gs
// ============================================================================

/**
 * TaskService.gs — Manajemen Tugas & Checklist Ketuntasan Siswa
 */

function normalizeTaskRow_(row) {
  return {
    taskId: String(row.taskId || ''),
    periodId: String(row.periodId || ''),
    title: String(row.title || ''),
    subjectId: String(row.subjectId || ''),
    teacherId: String(row.teacherId || ''),
    description: String(row.description || ''),
    sourceUrl: String(row.sourceUrl || ''),
    attachmentUrl: String(row.attachmentUrl || ''),
    attachmentPath: String(row.attachmentPath || ''),
    attachmentName: String(row.attachmentName || ''),
    createdAt: String(row.createdAt || ''),
    deadline: String(row.deadline || ''),
    status: row.status === 'Archived' ? 'Archived' : row.status === 'Completed' ? 'Completed' : 'Active',
    createdBy: String(row.createdBy || ''),
    createdByName: String(row.createdByName || ''),
    updatedAt: String(row.updatedAt || ''),
  };
}

function normalizeStatusRow_(row) {
  return {
    taskId: String(row.taskId || ''),
    studentId: String(row.studentId || ''),
    completionStatus: row.completionStatus === 'Completed' ? 'Completed' : 'Pending',
    completedAt: String(row.completedAt || ''),
    markedBy: String(row.markedBy || ''),
    notes: String(row.notes || ''),
  };
}

function getAllTasksAndStatuses_() {
  var tasks = readSheetObjects_(CTT_CONFIG.SHEETS.TASKS).map(normalizeTaskRow_);
  var statuses = readSheetObjects_(CTT_CONFIG.SHEETS.TASK_STATUS).map(normalizeStatusRow_);
  return {
    tasks: tasks,
    statuses: statuses,
  };
}

function getTaskDetail_(taskId) {
  var data = getAllTasksAndStatuses_();
  var task = null;
  for (var i = 0; i < data.tasks.length; i++) {
    if (data.tasks[i].taskId === taskId) {
      task = data.tasks[i];
      break;
    }
  }
  if (!task) throw new Error('Tugas tidak ditemukan.');
  var statuses = data.statuses.filter(function (s) { return s.taskId === taskId; });
  return { task: task, statuses: statuses };
}

function createTaskRecord_(payload, actor, studentIds) {
  var now = nowIso_();
  var task = {
    taskId: generateId_('TSK'),
    periodId: String(payload.periodId || ''),
    title: String(payload.title || '').trim(),
    subjectId: String(payload.subjectId || ''),
    teacherId: String(payload.teacherId || ''),
    description: String(payload.description || '').trim(),
    sourceUrl: String(payload.sourceUrl || '').trim(),
    attachmentUrl: String(payload.attachmentUrl || '').trim(),
    attachmentPath: String(payload.attachmentPath || '').trim(),
    attachmentName: String(payload.attachmentName || '').trim(),
    createdAt: String(payload.createdAt || now),
    deadline: String(payload.deadline || ''),
    status: payload.status === 'Archived' ? 'Archived' : payload.status === 'Completed' ? 'Completed' : 'Active',
    createdBy: actor.adminId,
    createdByName: actor.fullName,
    updatedAt: now,
  };

  appendSheetObject_(CTT_CONFIG.SHEETS.TASKS, task);

  // Buat baris TaskStatus awal (Pending) untuk seluruh siswa aktif jika daftar ID dikirim
  if (Array.isArray(studentIds) && studentIds.length > 0) {
    withScriptLock_(function () {
      var sheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.TASK_STATUS);
      var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
        .map(function (header) { return String(header || '').trim(); });
      var rows = studentIds.map(function (sid) {
        var record = { taskId: task.taskId, studentId: String(sid), completionStatus: 'Pending', completedAt: '', markedBy: '', notes: '' };
        return headers.map(function (header) { return record[header] === undefined ? '' : record[header]; });
      });
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
    });
  }

  recordActivityLog_({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'CREATE_TASK',
    taskId: task.taskId,
    description: 'Membuat tugas baru "' + task.title + '"',
  });

  return task;
}

function updateTaskRecord_(taskId, payload, actor) {
  var existingRows = readSheetObjects_(CTT_CONFIG.SHEETS.TASKS);
  var current = null;
  for (var i = 0; i < existingRows.length; i++) {
    if (String(existingRows[i].taskId) === String(taskId)) {
      current = existingRows[i];
      break;
    }
  }
  if (!current) throw new Error('Tugas tidak ditemukan.');

  if (payload.expectedUpdatedAt && String(current.updatedAt) !== String(payload.expectedUpdatedAt)) {
    throw new Error('Tugas telah diubah oleh pengelola lain. Silakan muat ulang data terlebih dahulu.');
  }

  var patch = {
    title: String(payload.title || current.title).trim(),
    subjectId: String(payload.subjectId || current.subjectId),
    teacherId: String(payload.teacherId || current.teacherId),
    description: payload.hasOwnProperty('description') ? String(payload.description || '').trim() : current.description,
    sourceUrl: payload.hasOwnProperty('sourceUrl') ? String(payload.sourceUrl || '').trim() : current.sourceUrl,
    attachmentUrl: payload.hasOwnProperty('attachmentUrl') ? String(payload.attachmentUrl || '').trim() : current.attachmentUrl,
    attachmentPath: payload.hasOwnProperty('attachmentPath') ? String(payload.attachmentPath || '').trim() : current.attachmentPath,
    attachmentName: payload.hasOwnProperty('attachmentName') ? String(payload.attachmentName || '').trim() : current.attachmentName,
    createdAt: String(payload.createdAt || current.createdAt),
    deadline: String(payload.deadline || current.deadline),
    status: payload.status === 'Archived' ? 'Archived' : payload.status === 'Completed' ? 'Completed' : 'Active',
    updatedAt: nowIso_(),
    periodId: String(payload.periodId || current.periodId || ''),
  };

  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.TASKS, 'taskId', taskId, patch);

  recordActivityLog_({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'UPDATE_TASK',
    taskId: taskId,
    description: 'Memperbarui tugas "' + patch.title + '"',
  });

  return normalizeTaskRow_(updated);
}

function setTaskLifecycleStatus_(taskId, status, actor, actionLabel) {
  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.TASKS, 'taskId', taskId, {
    status: status,
    updatedAt: nowIso_(),
  });
  if (!updated) throw new Error('Tugas tidak ditemukan.');

  recordActivityLog_({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: actionLabel,
    taskId: taskId,
    description: (status === 'Archived' ? 'Mengarsipkan' : 'Memulihkan') + ' tugas "' + updated.title + '"',
  });

  return normalizeTaskRow_(updated);
}

function deleteTaskRecord_(taskId, actor) {
  var existingRows = readSheetObjects_(CTT_CONFIG.SHEETS.TASKS);
  var target = null;
  for (var i = 0; i < existingRows.length; i++) {
    if (String(existingRows[i].taskId) === String(taskId)) {
      target = existingRows[i];
      break;
    }
  }
  if (!target) throw new Error('Tugas tidak ditemukan.');

  if (target.attachmentPath) {
    deleteDriveFileById_(target.attachmentPath);
  }

  deleteSheetRowsWhere_(CTT_CONFIG.SHEETS.TASKS, function (row) {
    return String(row.taskId) === String(taskId);
  });
  deleteSheetRowsWhere_(CTT_CONFIG.SHEETS.TASK_STATUS, function (row) {
    return String(row.taskId) === String(taskId);
  });

  recordActivityLog_({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'DELETE_TASK',
    taskId: taskId,
    description: 'Menghapus permanen tugas "' + target.title + '"',
  });

  return { deleted: true, taskId: taskId };
}

function upsertStudentTaskStatus_(taskId, studentId, completionStatus, actor, notes) {
  var nextStatus = completionStatus === 'Completed' ? 'Completed' : 'Pending';
  var completedAt = nextStatus === 'Completed' ? nowIso_() : '';
  var markedBy = nextStatus === 'Completed' ? actor.fullName : '';

  return withScriptLock_(function () {
    var sheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.TASK_STATUS);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      .map(function (header) { return String(header || '').trim(); });
    var lastRow = sheet.getLastRow();
    var foundRow = -1;

    if (lastRow >= 2) {
      var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
      var taskIdIndex = headers.indexOf('taskId');
      var studentIdIndex = headers.indexOf('studentId');
      for (var i = 0; i < values.length; i++) {
        if (String(values[i][taskIdIndex]) === String(taskId) && String(values[i][studentIdIndex]) === String(studentId)) {
          foundRow = i + 2;
          break;
        }
      }
    }

    var record = {
      taskId: String(taskId),
      studentId: String(studentId),
      completionStatus: nextStatus,
      completedAt: completedAt,
      markedBy: markedBy,
      notes: String(notes || ''),
    };

    var rowArr = headers.map(function (header) { return record[header] === undefined ? '' : record[header]; });

    if (foundRow >= 2) {
      sheet.getRange(foundRow, 1, 1, headers.length).setValues([rowArr]);
    } else {
      sheet.appendRow(rowArr);
    }

    recordActivityLog_({
      adminId: actor.adminId,
      adminName: actor.fullName,
      action: 'UPDATE_STUDENT_STATUS',
      taskId: taskId,
      studentId: studentId,
      description: 'Mengubah status siswa ' + studentId + ' menjadi ' + nextStatus,
    });

    return record;
  });
}

function bulkUpsertTaskStatus_(taskId, studentIds, completionStatus, actor) {
  var nextStatus = completionStatus === 'Completed' ? 'Completed' : 'Pending';
  var completedAt = nextStatus === 'Completed' ? nowIso_() : '';
  var markedBy = nextStatus === 'Completed' ? actor.fullName : '';

  return withScriptLock_(function () {
    var sheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.TASK_STATUS);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      .map(function (header) { return String(header || '').trim(); });
    var lastRow = sheet.getLastRow();
    var rowByStudent = {};

    if (lastRow >= 2) {
      var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
      var taskIdIndex = headers.indexOf('taskId');
      var studentIdIndex = headers.indexOf('studentId');
      for (var i = 0; i < values.length; i++) {
        if (String(values[i][taskIdIndex]) === String(taskId)) {
          rowByStudent[String(values[i][studentIdIndex])] = i + 2;
        }
      }
    }

    var toAppend = [];
    var updatedRecords = [];

    for (var s = 0; s < studentIds.length; s++) {
      var sid = String(studentIds[s]);
      var statusRecord = { taskId: taskId, studentId: sid, completionStatus: nextStatus, completedAt: completedAt, markedBy: markedBy, notes: '' };
      var rowArr = headers.map(function (header) { return statusRecord[header] === undefined ? '' : statusRecord[header]; });
      if (rowByStudent[sid]) {
        sheet.getRange(rowByStudent[sid], 1, 1, headers.length).setValues([rowArr]);
      } else {
        toAppend.push(rowArr);
      }
      updatedRecords.push({
        taskId: taskId,
        studentId: sid,
        completionStatus: nextStatus,
        completedAt: completedAt,
        markedBy: markedBy,
        notes: '',
      });
    }

    if (toAppend.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, headers.length).setValues(toAppend);
    }

    recordActivityLog_({
      adminId: actor.adminId,
      adminName: actor.fullName,
      action: 'BULK_UPDATE_STATUS',
      taskId: taskId,
      description: 'Mengubah status seluruh siswa (' + studentIds.length + ') menjadi ' + nextStatus,
    });

    return updatedRecords;
  });
}


// ============================================================================
// MODULE: MasterDataService.gs
// ============================================================================

/** Persistent teacher, subject and teaching assignment records. */
function listTeacherRecords_(includeInactive) {
  return readSheetObjects_(CTT_CONFIG.SHEETS.TEACHERS)
    .filter(function (row) { return includeInactive || isSheetTrue_(row.isActive); })
    .map(function (row) {
      return {
        teacherId: String(row.teacherId || ''), name: String(row.name || ''),
        whatsapp: String(row.whatsapp || ''), isPersonal: isSheetTrue_(row.isPersonal),
        isActive: isSheetTrue_(row.isActive),
      };
    });
}

function listSubjectRecords_(includeInactive) {
  var links = readSheetObjects_(CTT_CONFIG.SHEETS.TEACHER_SUBJECTS);
  return readSheetObjects_(CTT_CONFIG.SHEETS.SUBJECTS)
    .filter(function (row) { return includeInactive || isSheetTrue_(row.isActive); })
    .map(function (row) {
      return {
        subjectId: String(row.subjectId || ''), code: String(row.code || ''),
        name: String(row.name || ''), isActive: isSheetTrue_(row.isActive),
        teacherIds: links.filter(function (link) { return String(link.subjectId) === String(row.subjectId); })
          .map(function (link) { return String(link.teacherId || ''); }),
      };
    });
}

function createTeacherRecord_(payload, actor) {
  var id = generateId_('TCH');
  var now = nowIso_();
  var record = {
    teacherId: id, name: String(payload.name || '').trim(), whatsapp: String(payload.whatsapp || '').trim(),
    isPersonal: payload.isPersonal !== false, isActive: true, createdAt: now, updatedAt: now,
  };
  appendSheetObject_(CTT_CONFIG.SHEETS.TEACHERS, record);
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: 'CREATE_TEACHER', description: 'Menambahkan data guru ' + record.name });
  return record;
}

function updateTeacherRecord_(teacherId, patch, actor) {
  var next = {
    name: String(patch.name || '').trim(),
    whatsapp: String(patch.whatsapp || '').trim(),
    updatedAt: nowIso_(),
  };
  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.TEACHERS, 'teacherId', teacherId, next);
  if (!updated) throw new Error('Guru tidak ditemukan.');
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: 'UPDATE_TEACHER', description: 'Memperbarui data guru ' + updated.name });
  return updated;
}

function archiveTeacherRecord_(teacherId, actor) {
  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.TEACHERS, 'teacherId', teacherId, { isActive: false, updatedAt: nowIso_() });
  if (!updated) throw new Error('Guru tidak ditemukan.');
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: 'ARCHIVE_TEACHER', description: 'Mengarsipkan guru ' + updated.name + '; relasi tugas tetap disimpan.' });
  return updated;
}

function createSubjectRecord_(payload, actor) {
  var id = generateId_('SUB');
  var now = nowIso_();
  var record = { subjectId: id, code: String(payload.code || '').trim().toUpperCase(), name: String(payload.name || '').trim(), isActive: true, createdAt: now, updatedAt: now };
  appendSheetObject_(CTT_CONFIG.SHEETS.SUBJECTS, record);
  replaceSubjectTeachers_(id, payload.teacherIds || []);
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: 'CREATE_SUBJECT', description: 'Menambahkan mata pelajaran ' + record.name });
  return listSubjectRecords_(true).filter(function (row) { return row.subjectId === id; })[0];
}

function updateSubjectRecord_(subjectId, payload, actor) {
  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.SUBJECTS, 'subjectId', subjectId, {
    code: String(payload.code || '').trim().toUpperCase(),
    name: String(payload.name || '').trim(), updatedAt: nowIso_(),
  });
  if (!updated) throw new Error('Mata pelajaran tidak ditemukan.');
  replaceSubjectTeachers_(subjectId, payload.teacherIds || []);
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: 'UPDATE_SUBJECT', description: 'Memperbarui mata pelajaran ' + updated.name });
  return listSubjectRecords_(true).filter(function (row) { return row.subjectId === subjectId; })[0];
}

function replaceSubjectTeachers_(subjectId, teacherIds) {
  var cleanIds = Array.from(new Set((Array.isArray(teacherIds) ? teacherIds : []).map(String)));
  var knownTeachers = {};
  listTeacherRecords_(true).forEach(function (teacher) { knownTeachers[teacher.teacherId] = true; });
  cleanIds.forEach(function (id) { if (!knownTeachers[id]) throw new Error('ID guru pada relasi mata pelajaran tidak valid.'); });
  withScriptLock_(function () {
    var sheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.TEACHER_SUBJECTS);
    var rows = readSheetObjects_(CTT_CONFIG.SHEETS.TEACHER_SUBJECTS);
    for (var i = rows.length - 1; i >= 0; i--) {
      if (String(rows[i].subjectId) === String(subjectId)) sheet.deleteRow(Number(rows[i]._rowNumber));
    }
    if (cleanIds.length) {
      var now = nowIso_();
      sheet.getRange(sheet.getLastRow() + 1, 1, cleanIds.length, 3)
        .setValues(cleanIds.map(function (id) { return [subjectId, id, now]; }));
    }
  });
}

function archiveSubjectRecord_(subjectId, actor) {
  var linked = readSheetObjects_(CTT_CONFIG.SHEETS.TASKS).some(function (task) { return String(task.subjectId) === String(subjectId); });
  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.SUBJECTS, 'subjectId', subjectId, { isActive: false, updatedAt: nowIso_() });
  if (!updated) throw new Error('Mata pelajaran tidak ditemukan.');
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: 'ARCHIVE_SUBJECT', description: 'Mengarsipkan ' + updated.name + (linked ? '; riwayat tugas tetap tersimpan.' : '.') });
  return updated;
}

function isSheetTrue_(value) {
  return value === true || String(value).toUpperCase() === 'TRUE';
}


// ============================================================================
// MODULE: AcademicService.gs
// ============================================================================

function listAcademicPeriods_() {
  return readSheetObjects_(CTT_CONFIG.SHEETS.ACADEMIC_PERIODS).map(function (row) {
    return {
      periodId: String(row.periodId || ''), academicYear: String(row.academicYear || ''),
      semester: row.semester === 'Genap' ? 'Genap' : 'Gasal', startDate: String(row.startDate || ''),
      endDate: String(row.endDate || ''), name: String(row.name || ''),
      status: row.status === 'Active' ? 'Active' : 'Archived', notes: String(row.notes || ''),
      updatedAt: String(row.updatedAt || ''),
    };
  });
}

function getActiveAcademicPeriod_() {
  var rows = listAcademicPeriods_().filter(function (period) { return period.status === 'Active'; });
  if (rows.length !== 1) throw new Error('Harus ada tepat satu periode akademik aktif. Periksa Pengaturan Akademik.');
  return rows[0];
}

function saveAcademicPeriod_(payload, actor, periodId) {
  var id = periodId || generateId_('PER');
  var record = {
    periodId: id, academicYear: String(payload.academicYear || '').trim(),
    semester: payload.semester === 'Genap' ? 'Genap' : 'Gasal',
    startDate: String(payload.startDate || ''), endDate: String(payload.endDate || ''),
    name: String(payload.name || '').trim(), status: payload.status === 'Active' ? 'Active' : 'Archived',
    notes: String(payload.notes || '').trim(), updatedAt: nowIso_(), updatedBy: actor.adminId,
  };
  var result = withScriptLock_(function () {
    var sheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.ACADEMIC_PERIODS);
    var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ACADEMIC_PERIODS);
    if (periodId && !rows.some(function (row) { return String(row.periodId) === String(periodId); })) throw new Error('Periode akademik tidak ditemukan.');
    if (record.status === 'Active') {
      rows.forEach(function (row) {
        if (String(row.periodId) !== id && row.status === 'Active') {
          sheet.getRange(Number(row._rowNumber), 7).setValue('Archived');
        }
      });
    }
    if (periodId) {
      var target = rows.filter(function (row) { return String(row.periodId) === id; })[0];
      var headers = CTT_CONFIG.HEADERS.AcademicPeriods;
      var next = Object.assign({}, target, record);
      sheet.getRange(Number(target._rowNumber), 1, 1, headers.length)
        .setValues([headers.map(function (key) { return next[key] || ''; })]);
    } else {
      sheet.appendRow(CTT_CONFIG.HEADERS.AcademicPeriods.map(function (key) { return record[key] || ''; }));
    }
    return record;
  });
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: periodId ? 'UPDATE_ACADEMIC_PERIOD' : 'CREATE_ACADEMIC_PERIOD', description: 'Menyimpan periode akademik ' + record.name });
  return result;
}

function activateAcademicPeriod_(periodId, actor) {
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ACADEMIC_PERIODS);
  var target = rows.filter(function (row) { return String(row.periodId) === String(periodId); })[0];
  if (!target) throw new Error('Periode akademik tidak ditemukan.');
  var payload = {
    academicYear: target.academicYear, semester: target.semester, startDate: target.startDate,
    endDate: target.endDate, name: target.name, status: 'Active', notes: target.notes,
  };
  return saveAcademicPeriod_(payload, actor, periodId);
}


// ============================================================================
// MODULE: TimetableService.gs
// ============================================================================

function getCurrentTimetable_() {
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.TIMETABLE)
    .filter(function (row) { return isSheetTrue_(row.isActive); })
    .sort(function (a, b) { return String(b.uploadedAt).localeCompare(String(a.uploadedAt)); });
  if (!rows.length) return null;
  var row = rows[0];
  return {
    timetableId: String(row.timetableId || ''), fileId: String(row.fileId || ''),
    fileName: String(row.fileName || ''), mimeType: String(row.mimeType || ''),
    uploadedAt: String(row.uploadedAt || ''), uploadedBy: String(row.uploadedBy || ''),
  };
}

function getTimetableImage_(timetableId) {
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.TIMETABLE);
  var row = rows.filter(function (item) {
    return String(item.timetableId) === String(timetableId) && isSheetTrue_(item.isActive);
  })[0];
  if (!row) throw new Error('Jadwal tidak ditemukan.');
  var file = DriveApp.getFileById(String(row.fileId));
  return { mimeType: String(row.mimeType), base64Data: Utilities.base64Encode(file.getBlob().getBytes()) };
}

function saveTimetableRecord_(payload, actor) {
  var upload = uploadTimetableFile_(payload);
  var record = {
    timetableId: generateId_('TT'), fileId: upload.fileId, fileName: upload.fileName,
    mimeType: upload.mimeType, uploadedBy: actor.fullName, uploadedAt: nowIso_(), isActive: true,
  };
  withScriptLock_(function () {
    var sheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.TIMETABLE);
    var existing = readSheetObjects_(CTT_CONFIG.SHEETS.TIMETABLE);
    existing.forEach(function (row) {
      if (isSheetTrue_(row.isActive)) sheet.getRange(Number(row._rowNumber), 7).setValue(false);
    });
    sheet.appendRow(CTT_CONFIG.HEADERS.Timetable.map(function (key) { return record[key] || ''; }));
  });
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: 'UPLOAD_TIMETABLE', description: 'Mengunggah jadwal ' + record.fileName });
  return record;
}

function deleteCurrentTimetable_(actor) {
  var current = getCurrentTimetable_();
  if (!current) return { deleted: false };
  withScriptLock_(function () {
    var sheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.TIMETABLE);
    var rows = readSheetObjects_(CTT_CONFIG.SHEETS.TIMETABLE);
    var row = rows.filter(function (item) { return String(item.timetableId) === current.timetableId; })[0];
    if (row) sheet.getRange(Number(row._rowNumber), 7).setValue(false);
  });
  deleteDriveFileById_(current.fileId);
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: 'DELETE_TIMETABLE', description: 'Menghapus jadwal aktif ' + current.fileName });
  return { deleted: true, timetableId: current.timetableId };
}

var TIMETABLE_DAYS_ORDER_ = {
  Senin: 1,
  Selasa: 2,
  Rabu: 3,
  Kamis: 4,
  Jumat: 5,
  Sabtu: 6,
};

function ensureTimetableEntriesSheet_() {
  var ss = openAppSpreadsheet_();
  var sheetName = CTT_CONFIG.SHEETS.TIMETABLE_ENTRIES;
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    ensureSheetHeaderColumns_(sheet, CTT_CONFIG.HEADERS.TimetableEntries);
  } else if (sheet.getLastRow() === 0) {
    ensureSheetHeaderColumns_(sheet, CTT_CONFIG.HEADERS.TimetableEntries);
  }
  return sheet;
}

function normalizeTimetableTime_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Asia/Jakarta', 'HH:mm');
  }
  var str = String(val || '').trim();
  var m = str.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return str;
  var hh = m[1].length === 1 ? '0' + m[1] : m[1];
  return hh + ':' + m[2];
}

function getTimetableEntries_() {
  ensureTimetableEntriesSheet_();
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.TIMETABLE_ENTRIES)
    .filter(function (row) { return isSheetTrue_(row.isActive); })
    .map(function (row) {
      return {
        entryId: String(row.entryId || ''),
        day: String(row.day || ''),
        startTime: normalizeTimetableTime_(row.startTime),
        endTime: normalizeTimetableTime_(row.endTime),
        subjectId: String(row.subjectId || ''),
        subjectName: String(row.subjectName || ''),
        teacherId: String(row.teacherId || ''),
        teacherName: String(row.teacherName || ''),
        createdAt: String(row.createdAt || ''),
        updatedAt: String(row.updatedAt || ''),
        updatedBy: String(row.updatedBy || ''),
      };
    });

  rows.sort(function (a, b) {
    var da = TIMETABLE_DAYS_ORDER_[a.day] || 99;
    var db = TIMETABLE_DAYS_ORDER_[b.day] || 99;
    if (da !== db) return da - db;
    return String(a.startTime).localeCompare(String(b.startTime));
  });

  return rows;
}

function saveTimetableEntry_(payload, actor) {
  var entryId = String(payload.entryId || '').trim();
  var day = String(payload.day || '').trim();
  var startTime = normalizeTimetableTime_(payload.startTime);
  var endTime = normalizeTimetableTime_(payload.endTime);
  var subjectId = String(payload.subjectId || '').trim();
  var teacherId = String(payload.teacherId || '').trim();

  if (!TIMETABLE_DAYS_ORDER_[day]) {
    throw new Error('Hari jadwal tidak valid.');
  }
  if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
    throw new Error('Format jam mulai dan jam selesai harus HH:mm.');
  }
  if (startTime >= endTime) {
    throw new Error('Jam mulai harus lebih awal daripada jam selesai.');
  }

  var subjects = listSubjectRecords_(true);
  var matchedSubject = subjects.filter(function (s) { return s.subjectId === subjectId; })[0];
  if (!matchedSubject) {
    throw new Error('Mata pelajaran tidak ditemukan pada master data.');
  }

  var teachers = listTeacherRecords_(true);
  var matchedTeacher = teachers.filter(function (t) { return t.teacherId === teacherId; })[0];
  if (!matchedTeacher) {
    throw new Error('Guru pengajar tidak ditemukan pada master data.');
  }

  var existingEntries = getTimetableEntries_();
  for (var i = 0; i < existingEntries.length; i++) {
    var item = existingEntries[i];
    if (entryId && item.entryId === entryId) continue;
    if (item.day === day && startTime < item.endTime && endTime > item.startTime) {
      throw new Error(
        'Jadwal bentrok pada hari ' + day + ' dengan ' + item.subjectName + ' (' + item.startTime + '–' + item.endTime + ').'
      );
    }
  }

  var now = nowIso_();
  if (entryId) {
    var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.TIMETABLE_ENTRIES, 'entryId', entryId, {
      day: day,
      startTime: startTime,
      endTime: endTime,
      subjectId: matchedSubject.subjectId,
      subjectName: matchedSubject.name,
      teacherId: matchedTeacher.teacherId,
      teacherName: matchedTeacher.name,
      updatedAt: now,
      updatedBy: actor.fullName,
    });
    if (!updated) throw new Error('Entri jadwal tidak ditemukan.');
    recordActivityLog_({
      adminId: actor.adminId,
      adminName: actor.fullName,
      action: 'UPDATE_TIMETABLE_ENTRY',
      description: 'Memperbarui jadwal ' + day + ' ' + startTime + '–' + endTime + ' (' + matchedSubject.name + ')',
    });
    return {
      entryId: entryId,
      day: day,
      startTime: startTime,
      endTime: endTime,
      subjectId: matchedSubject.subjectId,
      subjectName: matchedSubject.name,
      teacherId: matchedTeacher.teacherId,
      teacherName: matchedTeacher.name,
      createdAt: String(updated.createdAt || now),
      updatedAt: now,
      updatedBy: actor.fullName,
    };
  }

  var record = {
    entryId: generateId_('TTE'),
    day: day,
    startTime: startTime,
    endTime: endTime,
    subjectId: matchedSubject.subjectId,
    subjectName: matchedSubject.name,
    teacherId: matchedTeacher.teacherId,
    teacherName: matchedTeacher.name,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    updatedBy: actor.fullName,
  };
  ensureTimetableEntriesSheet_();
  appendSheetObject_(CTT_CONFIG.SHEETS.TIMETABLE_ENTRIES, record);
  recordActivityLog_({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'CREATE_TIMETABLE_ENTRY',
    description: 'Menambahkan jadwal ' + day + ' ' + startTime + '–' + endTime + ' (' + matchedSubject.name + ')',
  });
  return record;
}

function deleteTimetableEntry_(entryId, actor) {
  var cleanId = String(entryId || '').trim();
  if (!cleanId) throw new Error('ID jadwal wajib diisi.');
  ensureTimetableEntriesSheet_();
  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.TIMETABLE_ENTRIES, 'entryId', cleanId, {
    isActive: false,
    updatedAt: nowIso_(),
    updatedBy: actor.fullName,
  });
  if (!updated) throw new Error('Entri jadwal tidak ditemukan.');
  recordActivityLog_({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'DELETE_TIMETABLE_ENTRY',
    description: 'Menghapus jadwal ' + updated.day + ' ' + normalizeTimetableTime_(updated.startTime) + ' (' + updated.subjectName + ')',
  });
  return { deleted: true, entryId: cleanId };
}


// ============================================================================
// MODULE: Setup.gs
// ============================================================================

/**
 * Setup.gs — Sistem Inisialisasi Database Google Spreadsheet & Google Drive
 * Idempotent: Aman dijalankan berulang kali tanpa menghapus atau menimpa data yang sudah ada.
 */

function initializeDatabase(seedData) {
  var ss = null;
  var ssId = getSpreadsheetId_();
  var createdNewSpreadsheet = false;

  // 1. Cek atau buat Spreadsheet utama (tidak menimpa jika sudah ada)
  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
    } catch (_err) {
      throw new Error('SPREADSHEET_ID sudah diatur tetapi tidak dapat dibuka. Inisialisasi dihentikan agar tidak membuat Spreadsheet baru. Periksa izin dan Script Properties.');
    }
  }

  if (!ss) {
    ss = SpreadsheetApp.create(CTT_CONFIG.SPREADSHEET_NAME);
    ssId = ss.getId();
    setProperty_(CTT_CONFIG.PROP_KEYS.SPREADSHEET_ID, ssId);
    createdNewSpreadsheet = true;
  }

  // Pastikan sheet lama dan tambahan tersedia tanpa menghapus atau menimpa baris lama.
  var requiredSheets = [
    CTT_CONFIG.SHEETS.TASKS,
    CTT_CONFIG.SHEETS.TASK_STATUS,
    CTT_CONFIG.SHEETS.ACTIVITY_LOGS,
    CTT_CONFIG.SHEETS.ADMINS,
    CTT_CONFIG.SHEETS.SETTINGS,
    CTT_CONFIG.SHEETS.TEACHERS,
    CTT_CONFIG.SHEETS.SUBJECTS,
    CTT_CONFIG.SHEETS.TEACHER_SUBJECTS,
    CTT_CONFIG.SHEETS.TIMETABLE,
    CTT_CONFIG.SHEETS.TIMETABLE_ENTRIES,
    CTT_CONFIG.SHEETS.ACADEMIC_PERIODS,
  ];

  var sheetSummary = {};

  for (var i = 0; i < requiredSheets.length; i++) {
    var name = requiredSheets[i];
    var sheet = ss.getSheetByName(name);
    var createdSheet = false;

    if (!sheet) {
      sheet = ss.insertSheet(name);
      createdSheet = true;
    }

    ensureSheetHeaderColumns_(sheet, CTT_CONFIG.HEADERS[name]);

    sheetSummary[name] = {
      exists: true,
      created: createdSheet,
      rowCount: Math.max(0, sheet.getLastRow() - 1),
    };
  }

  // Hapus default Sheet1 hanya ketika tidak ada data dan tidak ada sheet kustom lain.
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > requiredSheets.length && defaultSheet.getLastRow() === 0) {
    ss.deleteSheet(defaultSheet);
  }

  // 3. Inisialisasi struktur folder Google Drive
  var driveInfo = ensureFolderStructure_();

  // Pindahkan spreadsheet ke folder root jika baru dibuat
  if (createdNewSpreadsheet) {
    try {
      var ssFile = DriveApp.getFileById(ssId);
      var rootFolder = DriveApp.getFolderById(driveInfo.rootFolderId);
      ssFile.moveTo(rootFolder);
    } catch (_moveErr) {
      // Abaikan jika izin moveTo terbatas
    }
  }

  // 4. Pastikan default Settings tersedia (hanya tambah key yang belum ada)
  ensureDefaultSettings_(driveInfo, ssId);
  seedDynamicMasterData_(seedData || {});

  return {
    initialized: true,
    createdNewSpreadsheet: createdNewSpreadsheet,
    spreadsheetId: ssId,
    spreadsheetName: ss.getName(),
    spreadsheetUrl: ss.getUrl(),
    driveFolderId: driveInfo.rootFolderId,
    driveFolderUrl: driveInfo.rootFolderUrl,
    sheets: sheetSummary,
    checkedAt: nowIso_(),
  };
}

function ensureSheetHeaderColumns_(sheet, expectedHeaders) {
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, expectedHeaders.length).setFontWeight('bold');
    return;
  }
  var actual = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0]
    .map(function (value) { return String(value || '').trim(); });
  var seen = {};
  actual.forEach(function (header) {
    if (!header) return;
    if (seen[header]) throw new Error('Header duplikat pada sheet ' + sheet.getName() + ': ' + header + '. Migrasi dihentikan.');
    seen[header] = true;
  });
  var missing = expectedHeaders.filter(function (header) { return actual.indexOf(header) < 0; });
  if (missing.length) {
    sheet.getRange(1, actual.length + 1, 1, missing.length).setValues([missing]);
  }
}

function migrateExistingDatabase(seedData) {
  return withScriptLock_(function () {
  var ssId = getSpreadsheetId_();
  if (!ssId) throw new Error('Migrasi dihentikan: SPREADSHEET_ID belum diatur. Tidak ada Spreadsheet baru yang dibuat.');
  var ss;
  try {
    ss = SpreadsheetApp.openById(ssId);
  } catch (_err) {
    throw new Error('Migrasi dihentikan: Spreadsheet yang sudah dikonfigurasi tidak dapat dibuka. Tidak ada ID atau data yang diubah.');
  }
  var sheetSummary = {};
  var names = Object.keys(CTT_CONFIG.HEADERS);
  for (var i = 0; i < names.length; i++) {
    var sheetName = names[i];
    var sheet = ss.getSheetByName(sheetName);
    var created = false;
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      created = true;
    }
    ensureSheetHeaderColumns_(sheet, CTT_CONFIG.HEADERS[sheetName]);
    sheetSummary[sheetName] = { exists: true, created: created, rowCount: Math.max(0, sheet.getLastRow() - 1) };
  }
  seedDynamicMasterData_(seedData || {});
  return { initialized: true, createdNewSpreadsheet: false, spreadsheetName: ss.getName(), sheets: sheetSummary, checkedAt: nowIso_() };
  });
}

function seedDynamicMasterData_(seedData) {
  var now = nowIso_();
  var teachers = Array.isArray(seedData.teachers) ? seedData.teachers : [];
  var subjects = Array.isArray(seedData.subjects) ? seedData.subjects : [];
  var links = Array.isArray(seedData.teacherSubjects) ? seedData.teacherSubjects : [];

  var teachersSheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.TEACHERS);
  if (teachersSheet.getLastRow() <= 1 && teachers.length) {
    teachersSheet.getRange(2, 1, teachers.length, CTT_CONFIG.HEADERS.Teachers.length).setValues(
      teachers.map(function (teacher) {
        return [teacher.teacherId, teacher.name, '', teacher.isPersonal !== false, true, now, now];
      })
    );
  }

  var subjectsSheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.SUBJECTS);
  if (subjectsSheet.getLastRow() <= 1 && subjects.length) {
    subjectsSheet.getRange(2, 1, subjects.length, CTT_CONFIG.HEADERS.Subjects.length).setValues(
      subjects.map(function (subject) {
        return [subject.subjectId, subject.code, subject.name, true, now, now];
      })
    );
  }

  var linksSheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.TEACHER_SUBJECTS);
  if (linksSheet.getLastRow() <= 1 && links.length) {
    linksSheet.getRange(2, 1, links.length, CTT_CONFIG.HEADERS.TeacherSubjects.length).setValues(
      links.map(function (link) { return [link.subjectId, link.teacherId, now]; })
    );
  }

  var periodsSheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.ACADEMIC_PERIODS);
  if (periodsSheet.getLastRow() <= 1) {
    periodsSheet.appendRow([
      'PER-2026-GASAL', '2026/2027', 'Gasal', '', '', 'Semester Gasal 2026/2027',
      'Active', '', now, now, 'SYSTEM',
    ]);
  }
}

function ensureDefaultSettings_(driveInfo, ssId) {
  var sheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.SETTINGS);
  var existing = readSheetObjects_(CTT_CONFIG.SHEETS.SETTINGS);
  var existingKeys = {};
  for (var i = 0; i < existing.length; i++) {
    existingKeys[String(existing[i].key)] = true;
  }

  var defaults = [
    ['app_name', CTT_CONFIG.APP_NAME, 'Nama aplikasi monitoring kelas'],
    ['school_name', CTT_CONFIG.SCHOOL_NAME, 'Nama sekolah resmi'],
    ['class_name', CTT_CONFIG.CLASS_NAME, 'Nama kelas aktif'],
    ['spreadsheet_id', ssId, 'ID Google Spreadsheet utama'],
    ['drive_folder_id', driveInfo.rootFolderId, 'ID folder root Google Drive'],
    ['attachments_folder_id', driveInfo.attachmentsFolderId, 'ID subfolder lampiran tugas'],
    ['reports_folder_id', driveInfo.reportsFolderId, 'ID subfolder laporan PDF'],
  ];

  var now = nowIso_();
  for (var d = 0; d < defaults.length; d++) {
    if (!existingKeys[defaults[d][0]]) {
      sheet.appendRow([defaults[d][0], defaults[d][1], defaults[d][2], now]);
    }
  }
}

function getWorkspaceDiagnostics_() {
  var ssId = getSpreadsheetId_();
  var secretConfigured = Boolean(getApiSecret_());
  var spreadsheetConnected = false;
  var spreadsheetUrl = null;
  var spreadsheetName = null;
  var driveConnected = false;
  var driveFolderUrl = null;
  var sheetsStatus = {};
  var stats = {
    tasksCount: 0,
    taskStatusCount: 0,
    activityLogsCount: 0,
    adminsCount: 0,
    settingsCount: 0,
    teachersCount: 0,
    subjectsCount: 0,
    teacherSubjectsCount: 0,
    timetableCount: 0,
    academicPeriodsCount: 0,
  };

  if (ssId) {
    try {
      var ss = SpreadsheetApp.openById(ssId);
      spreadsheetConnected = true;
      spreadsheetUrl = ss.getUrl();
      spreadsheetName = ss.getName();

      var names = Object.keys(CTT_CONFIG.HEADERS);
      for (var i = 0; i < names.length; i++) {
        var sh = ss.getSheetByName(names[i]);
        var count = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
        sheetsStatus[names[i]] = Boolean(sh);
        if (names[i] === 'Tasks') stats.tasksCount = count;
        if (names[i] === 'TaskStatus') stats.taskStatusCount = count;
        if (names[i] === 'ActivityLogs') stats.activityLogsCount = count;
        if (names[i] === 'Admins') stats.adminsCount = count;
        if (names[i] === 'Settings') stats.settingsCount = count;
        if (names[i] === 'Teachers') stats.teachersCount = count;
        if (names[i] === 'Subjects') stats.subjectsCount = count;
        if (names[i] === 'TeacherSubjects') stats.teacherSubjectsCount = count;
        if (names[i] === 'Timetable') stats.timetableCount = count;
        if (names[i] === 'AcademicPeriods') stats.academicPeriodsCount = count;
      }
    } catch (_err) {
      spreadsheetConnected = false;
    }
  }

  var driveId = getDriveRootFolderId_();
  if (driveId) {
    try {
      var folder = DriveApp.getFolderById(driveId);
      if (!folder.isTrashed()) {
        driveConnected = true;
        driveFolderUrl = folder.getUrl();
      }
    } catch (_err2) {
      driveConnected = false;
    }
  }

  var allSheetsReady =
    Boolean(sheetsStatus.Tasks) &&
    Boolean(sheetsStatus.TaskStatus) &&
    Boolean(sheetsStatus.ActivityLogs) &&
    Boolean(sheetsStatus.Admins) &&
    Boolean(sheetsStatus.Settings);
  allSheetsReady = allSheetsReady &&
    Boolean(sheetsStatus.Teachers) && Boolean(sheetsStatus.Subjects) &&
    Boolean(sheetsStatus.TeacherSubjects) && Boolean(sheetsStatus.Timetable) &&
    Boolean(sheetsStatus.AcademicPeriods);

  return {
    configured: secretConfigured && Boolean(ssId),
    connected: secretConfigured && spreadsheetConnected && allSheetsReady,
    apiSecretConfigured: secretConfigured,
    spreadsheetConnected: spreadsheetConnected,
    spreadsheetId: ssId || null,
    spreadsheetName: spreadsheetName,
    spreadsheetUrl: spreadsheetUrl,
    driveConnected: driveConnected,
    driveFolderId: driveId || null,
    driveFolderUrl: driveFolderUrl,
    sheets: sheetsStatus,
    allSheetsReady: allSheetsReady,
    stats: stats,
    checkedAt: nowIso_(),
  };
}


// ============================================================================
// MODULE: Api.gs
// ============================================================================

/**
 * Api.gs — HTTP Endpoint Router (doGet / doPost) untuk Backend Express & Netlify Functions
 */

function jsonResponse_(status, payload) {
  return ContentService
    .createTextOutput(JSON.stringify({
      ok: status >= 200 && status < 300,
      status: status,
      data: payload,
      timestamp: nowIso_(),
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function errorResponse_(status, message) {
  return ContentService
    .createTextOutput(JSON.stringify({
      ok: false,
      status: status,
      error: String(message || 'Terjadi kesalahan pada Google Apps Script.'),
      timestamp: nowIso_(),
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function verifySecretOrThrow_(providedSecret) {
  var expected = getApiSecret_();
  if (!expected) {
    throw new Error('API_SECRET belum diatur di Script Properties Google Apps Script.');
  }
  if (!constantTimeEquals_(providedSecret, expected)) {
    throw new Error('Akses ditolak: API_SECRET tidak cocok.');
  }
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'health';
    if (action === 'health') {
      return jsonResponse_(200, {
        service: 'Kajenter Task GAS API',
        status: 'online',
        className: CTT_CONFIG.CLASS_NAME,
      });
    }
    return errorResponse_(400, 'Gunakan metode POST terautentikasi untuk operasi data.');
  } catch (err) {
    return errorResponse_(500, err.message);
  }
}

function doPost(e) {
  try {
    var bodyText = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(bodyText);
    verifySecretOrThrow_(body.secret);

    var action = String(body.action || '');
    var payload = body.payload || {};
    var actor = body.actor || { adminId: 'SYSTEM', fullName: 'System' };

    switch (action) {
      case 'getStatus':
        return jsonResponse_(200, getWorkspaceDiagnostics_());

      case 'initializeDatabase':
        return jsonResponse_(200, initializeDatabase(payload.masterData || {}));

      case 'migrateExistingDatabase':
        return jsonResponse_(200, migrateExistingDatabase(payload.masterData || {}));

      case 'getPublicDashboard': {
        var diag = getWorkspaceDiagnostics_();
        if (!diag.connected) {
          return jsonResponse_(200, {
            connected: false,
            tasks: [],
            statuses: [],
            needsBootstrap: false,
          });
        }
        var data = getAllTasksAndStatuses_();
        return jsonResponse_(200, {
          connected: true,
          tasks: data.tasks,
          statuses: data.statuses,
          needsBootstrap: countAdmins_() === 0,
        });
      }

      case 'getTasks':
        return jsonResponse_(200, getAllTasksAndStatuses_());

      case 'getTaskDetail':
        return jsonResponse_(200, getTaskDetail_(String(payload.taskId || '')));

      case 'createTask':
        return jsonResponse_(201, createTaskRecord_(payload.task || payload, actor, payload.studentIds || []));

      case 'updateTask':
        return jsonResponse_(200, updateTaskRecord_(String(payload.taskId || ''), payload.task || payload, actor));

      case 'archiveTask':
        return jsonResponse_(200, setTaskLifecycleStatus_(String(payload.taskId || ''), 'Archived', actor, 'ARCHIVE_TASK'));

      case 'restoreTask':
        return jsonResponse_(200, setTaskLifecycleStatus_(String(payload.taskId || ''), 'Active', actor, 'RESTORE_TASK'));

      case 'deleteTask':
        return jsonResponse_(200, deleteTaskRecord_(String(payload.taskId || ''), actor));

      case 'toggleStudentStatus':
        return jsonResponse_(200, upsertStudentTaskStatus_(
          String(payload.taskId || ''),
          String(payload.studentId || ''),
          String(payload.completionStatus || 'Pending'),
          actor,
          payload.notes || ''
        ));

      case 'bulkUpdateTaskStatus':
        return jsonResponse_(200, bulkUpsertTaskStatus_(
          String(payload.taskId || ''),
          payload.studentIds || [],
          String(payload.completionStatus || 'Completed'),
          actor
        ));

      case 'getActivityLogs':
        return jsonResponse_(200, getActivityLogs_(payload.limit));

      case 'uploadAttachment': {
        var uploaded = uploadBase64FileToDrive_(
          payload,
          CTT_CONFIG.PROP_KEYS.ATTACHMENTS_FOLDER_ID,
          CTT_CONFIG.DRIVE_ATTACHMENTS_FOLDER_NAME
        );
        return jsonResponse_(201, {
          fileId: uploaded.fileId,
          path: uploaded.fileId,
          publicUrl: uploaded.url,
          fileName: uploaded.fileName,
          sizeBytes: uploaded.sizeBytes,
        });
      }

      case 'deleteAttachment':
        return jsonResponse_(200, deleteDriveFileById_(String(payload.fileId || payload.path || '')));

      case 'saveReportExport': {
        var savedFile = uploadBase64FileToDrive_(
          payload,
          CTT_CONFIG.PROP_KEYS.REPORTS_FOLDER_ID,
          CTT_CONFIG.DRIVE_REPORTS_FOLDER_NAME
        );
        recordActivityLog_({
          adminId: actor.adminId,
          adminName: actor.fullName,
          action: payload.exportType === 'DATABASE_BACKUP' ? 'DATABASE_BACKUP' : 'EXPORT_PDF_REPORT',
          taskId: payload.taskId || '',
          description: 'Menyimpan file arsip "' + savedFile.fileName + '" ke Google Drive',
        });
        return jsonResponse_(201, {
          exportId: savedFile.fileId,
          fileName: savedFile.fileName,
          driveUrl: savedFile.url,
          fileSizeBytes: savedFile.sizeBytes,
          createdAt: nowIso_(),
        });
      }

      case 'getReportExports':
        return jsonResponse_(200, listReportFilesFromDrive_(payload.limit || 25));

      case 'deleteReportExport':
        return jsonResponse_(200, deleteDriveFileById_(String(payload.fileId || payload.exportId || '')));

      case 'getAdmins':
        return jsonResponse_(200, listAdminsPublic_());

      case 'getAdminById':
        return jsonResponse_(200, findAdminByIdPublic_(String(payload.adminId || '')));

      case 'getTeachers':
        return jsonResponse_(200, listTeacherRecords_(Boolean(payload.includeInactive)));

      case 'createTeacher':
        return jsonResponse_(201, createTeacherRecord_(payload, actor));

      case 'updateTeacher':
        return jsonResponse_(200, updateTeacherRecord_(String(payload.teacherId || ''), payload.patch || {}, actor));

      case 'archiveTeacher':
        return jsonResponse_(200, archiveTeacherRecord_(String(payload.teacherId || ''), actor));

      case 'getSubjects':
        return jsonResponse_(200, listSubjectRecords_(Boolean(payload.includeInactive)));

      case 'createSubject':
        return jsonResponse_(201, createSubjectRecord_(payload, actor));

      case 'updateSubject':
        return jsonResponse_(200, updateSubjectRecord_(String(payload.subjectId || ''), payload.subject || {}, actor));

      case 'archiveSubject':
        return jsonResponse_(200, archiveSubjectRecord_(String(payload.subjectId || ''), actor));

      case 'getAcademicPeriods':
        return jsonResponse_(200, listAcademicPeriods_());

      case 'getActiveAcademicPeriod':
        return jsonResponse_(200, getActiveAcademicPeriod_());

      case 'saveAcademicPeriod':
        return jsonResponse_(payload.periodId ? 200 : 201, saveAcademicPeriod_(payload.period || {}, actor, String(payload.periodId || '')));

      case 'activateAcademicPeriod':
        return jsonResponse_(200, activateAcademicPeriod_(String(payload.periodId || ''), actor));

      case 'getTimetable':
        return jsonResponse_(200, getCurrentTimetable_());

      case 'getTimetableImage':
        return jsonResponse_(200, getTimetableImage_(String(payload.timetableId || '')));

      case 'saveTimetable':
        return jsonResponse_(201, saveTimetableRecord_(payload, actor));

      case 'deleteTimetable':
        return jsonResponse_(200, deleteCurrentTimetable_(actor));

      case 'getTimetableEntries':
        return jsonResponse_(200, getTimetableEntries_());

      case 'saveTimetableEntry':
        return jsonResponse_(payload.entryId ? 200 : 201, saveTimetableEntry_(payload, actor));

      case 'deleteTimetableEntry':
        return jsonResponse_(200, deleteTimetableEntry_(String(payload.entryId || ''), actor));

      case 'getAdminForAuth':
        return jsonResponse_(200, {
          admin: findAdminForAuth_(payload.identifier),
          needsBootstrap: countAdmins_() === 0,
        });

      case 'getAuthBootstrapStatus':
        return jsonResponse_(200, {
          needsBootstrap: countAdmins_() === 0,
        });

      case 'createAdmin':
        return jsonResponse_(201, createAdminRecord_(payload));

      case 'bootstrapAdmin':
        return jsonResponse_(201, createInitialSuperAdmin_(payload));

      case 'migratePrimarySuperAdmin':
        return jsonResponse_(200, migratePrimarySuperAdmin_(payload, actor));

      case 'updateAdmin':
        return jsonResponse_(200, updateAdminRecord_(String(payload.adminId || ''), payload.patch || {}, actor));

      case 'deleteSecretary':
        return jsonResponse_(200, deleteSecretaryRecord_(String(payload.adminId || ''), actor));

      default:
        return errorResponse_(400, 'Action tidak dikenal: ' + action);
    }
  } catch (err) {
    var msg = err && err.message ? err.message : String(err);
    var status = msg.indexOf('Akses ditolak') >= 0 ? 401 : 400;
    return errorResponse_(status, msg);
  }
}
