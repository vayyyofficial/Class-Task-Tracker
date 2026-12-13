/**
 * ============================================================================
 * CLASS TASK TRACKER — X ICP TKJ SMK TELKOM MALANG
 * BUNDLED GOOGLE APPS SCRIPT (SINGLE FILE)
 * ============================================================================
 * File ini digenerate otomatis dari 8 file modular di folder google-apps-script/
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
  APP_NAME: 'Class Task Tracker',
  CLASS_NAME: 'X ICP TKJ',
  SCHOOL_NAME: 'SMK Telkom Malang',
  SPREADSHEET_NAME: 'CLASS TASK TRACKER - X ICP TKJ',
  DRIVE_ROOT_FOLDER_NAME: 'CLASS TASK TRACKER - X ICP TKJ',
  DRIVE_ATTACHMENTS_FOLDER_NAME: 'Lampiran Tugas',
  DRIVE_REPORTS_FOLDER_NAME: 'Laporan PDF',
  SHEETS: {
    TASKS: 'Tasks',
    TASK_STATUS: 'TaskStatus',
    ACTIVITY_LOGS: 'ActivityLogs',
    ADMINS: 'Admins',
    SETTINGS: 'Settings',
  },
  PROP_KEYS: {
    API_SECRET: 'API_SECRET',
    SPREADSHEET_ID: 'SPREADSHEET_ID',
    DRIVE_FOLDER_ID: 'DRIVE_FOLDER_ID',
    ATTACHMENTS_FOLDER_ID: 'ATTACHMENTS_FOLDER_ID',
    REPORTS_FOLDER_ID: 'REPORTS_FOLDER_ID',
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
    ],
    Settings: [
      'key',
      'value',
      'description',
      'updatedAt',
    ],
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
    var headers = CTT_CONFIG.HEADERS[sheetName];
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
    var headers = CTT_CONFIG.HEADERS[sheetName];
    var lastRow = sheet.getLastRow();
    var lastCol = Math.max(sheet.getLastColumn(), headers.length);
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
    var headers = CTT_CONFIG.HEADERS[sheetName];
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
      if (rootFolder.isTrashed()) rootFolder = null;
    } catch (_err) {
      rootFolder = null;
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

  var attachmentsFolder = findOrCreateSubFolder_(rootFolder, CTT_CONFIG.DRIVE_ATTACHMENTS_FOLDER_NAME);
  var reportsFolder = findOrCreateSubFolder_(rootFolder, CTT_CONFIG.DRIVE_REPORTS_FOLDER_NAME);

  setProperty_(CTT_CONFIG.PROP_KEYS.ATTACHMENTS_FOLDER_ID, attachmentsFolder.getId());
  setProperty_(CTT_CONFIG.PROP_KEYS.REPORTS_FOLDER_ID, reportsFolder.getId());

  return {
    rootFolderId: rootFolder.getId(),
    rootFolderUrl: rootFolder.getUrl(),
    attachmentsFolderId: attachmentsFolder.getId(),
    reportsFolderId: reportsFolder.getId(),
  };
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
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  var emailClean = String(payload.email || '').trim().toLowerCase();
  var usernameClean = String(payload.username || '').trim().toLowerCase();

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email || '').trim().toLowerCase() === emailClean) {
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

function updateAdminRecord_(adminId, patch, actor) {
  var allowedPatch = {};
  if (patch.hasOwnProperty('fullName')) allowedPatch.fullName = String(patch.fullName || '').trim();
  if (patch.hasOwnProperty('role')) {
    allowedPatch.role = patch.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY';
  }
  if (patch.hasOwnProperty('isActive')) allowedPatch.isActive = Boolean(patch.isActive);
  if (patch.hasOwnProperty('avatarUrl')) allowedPatch.avatarUrl = String(patch.avatarUrl || '');
  if (patch.hasOwnProperty('passwordHash')) allowedPatch.passwordHash = String(patch.passwordHash || '');
  if (patch.hasOwnProperty('lastLoginAt')) allowedPatch.lastLoginAt = String(patch.lastLoginAt || '');

  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.ADMINS, 'adminId', adminId, allowedPatch);
  if (!updated) {
    throw new Error('Akun pengelola tidak ditemukan.');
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


// ============================================================================
// MODULE: TaskService.gs
// ============================================================================

/**
 * TaskService.gs — Manajemen Tugas & Checklist Ketuntasan Siswa
 */

function normalizeTaskRow_(row) {
  return {
    taskId: String(row.taskId || ''),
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
      var rows = studentIds.map(function (sid) {
        return [task.taskId, String(sid), 'Pending', '', '', ''];
      });
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 6).setValues(rows);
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
    var headers = CTT_CONFIG.HEADERS.TaskStatus;
    var lastRow = sheet.getLastRow();
    var foundRow = -1;

    if (lastRow >= 2) {
      var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
      for (var i = 0; i < values.length; i++) {
        if (String(values[i][0]) === String(taskId) && String(values[i][1]) === String(studentId)) {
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

    var rowArr = [
      record.taskId,
      record.studentId,
      record.completionStatus,
      record.completedAt,
      record.markedBy,
      record.notes,
    ];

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
    var headers = CTT_CONFIG.HEADERS.TaskStatus;
    var lastRow = sheet.getLastRow();
    var rowByStudent = {};

    if (lastRow >= 2) {
      var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
      for (var i = 0; i < values.length; i++) {
        if (String(values[i][0]) === String(taskId)) {
          rowByStudent[String(values[i][1])] = i + 2;
        }
      }
    }

    var toAppend = [];
    var updatedRecords = [];

    for (var s = 0; s < studentIds.length; s++) {
      var sid = String(studentIds[s]);
      var rowArr = [taskId, sid, nextStatus, completedAt, markedBy, ''];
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
// MODULE: Setup.gs
// ============================================================================

/**
 * Setup.gs — Sistem Inisialisasi Database Google Spreadsheet & Google Drive
 * Idempotent: Aman dijalankan berulang kali tanpa menghapus atau menimpa data yang sudah ada.
 */

function initializeDatabase() {
  var ss = null;
  var ssId = getSpreadsheetId_();
  var createdNewSpreadsheet = false;

  // 1. Cek atau buat Spreadsheet utama (tidak menimpa jika sudah ada)
  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
    } catch (_err) {
      ss = null;
    }
  }

  if (!ss) {
    ss = SpreadsheetApp.create(CTT_CONFIG.SPREADSHEET_NAME);
    ssId = ss.getId();
    setProperty_(CTT_CONFIG.PROP_KEYS.SPREADSHEET_ID, ssId);
    createdNewSpreadsheet = true;
  }

  // 2. Pastikan 5 sheet resmi tersedia dengan header kolom jika masih kosong
  var requiredSheets = [
    CTT_CONFIG.SHEETS.TASKS,
    CTT_CONFIG.SHEETS.TASK_STATUS,
    CTT_CONFIG.SHEETS.ACTIVITY_LOGS,
    CTT_CONFIG.SHEETS.ADMINS,
    CTT_CONFIG.SHEETS.SETTINGS,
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

    var headers = CTT_CONFIG.HEADERS[name];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    }

    sheetSummary[name] = {
      exists: true,
      created: createdSheet,
      rowCount: Math.max(0, sheet.getLastRow() - 1),
    };
  }

  // Hapus default Sheet1 jika masih kosong dan bukan bagian dari 5 sheet utama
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
  };

  if (ssId) {
    try {
      var ss = SpreadsheetApp.openById(ssId);
      spreadsheetConnected = true;
      spreadsheetUrl = ss.getUrl();
      spreadsheetName = ss.getName();

      var names = ['Tasks', 'TaskStatus', 'ActivityLogs', 'Admins', 'Settings'];
      for (var i = 0; i < names.length; i++) {
        var sh = ss.getSheetByName(names[i]);
        var count = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
        sheetsStatus[names[i]] = Boolean(sh);
        if (names[i] === 'Tasks') stats.tasksCount = count;
        if (names[i] === 'TaskStatus') stats.taskStatusCount = count;
        if (names[i] === 'ActivityLogs') stats.activityLogsCount = count;
        if (names[i] === 'Admins') stats.adminsCount = count;
        if (names[i] === 'Settings') stats.settingsCount = count;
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
        service: 'Class Task Tracker GAS API',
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
        return jsonResponse_(200, initializeDatabase());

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

      case 'updateAdmin':
        return jsonResponse_(200, updateAdminRecord_(String(payload.adminId || ''), payload.patch || {}, actor));

      default:
        return errorResponse_(400, 'Action tidak dikenal: ' + action);
    }
  } catch (err) {
    var msg = err && err.message ? err.message : String(err);
    var status = msg.indexOf('Akses ditolak') >= 0 ? 401 : 400;
    return errorResponse_(status, msg);
  }
}
