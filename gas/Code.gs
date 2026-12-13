/**
 * ============================================================================
 * CLASS TASK TRACKER — GOOGLE APPS SCRIPT BACKEND
 * ============================================================================
 * Penghubung resmi antara Node.js Backend dan Google Sheets + Google Drive.
 *
 * CARA DEPLOY:
 * 1. Buka https://script.google.com dan buat project baru bernama "Class Task Tracker API".
 * 2. Salin seluruh isi file ini ke Code.gs dan simpan (Ctrl+S).
 * 3. Buka Project Settings (ikon gerigi) -> Script Properties -> tambahkan:
 *    - Key: SHARED_SECRET
 *    - Value: (buat string acak yang kuat, misalnya 32+ karakter, dan samakan dengan
 *      environment variable GAS_SHARED_SECRET di server Node.js)
 * 4. Di editor Apps Script, pilih fungsi `setupInitialDatabase` di toolbar atas lalu klik Run.
 *    Izinkan akses Google Sheets, Google Drive, dan Google Docs saat diminta.
 * 5. Klik Deploy -> New deployment -> pilih tipe "Web app":
 *    - Description: Class Task Tracker v1
 *    - Execute as: Me (akun pengelola/pemilik)
 *    - Who has access: Anyone
 * 6. Salin Web App URL dan masukkan ke environment variable GAS_WEB_APP_URL.
 * ============================================================================
 */

var TIMEZONE = 'Asia/Jakarta';
var SPREADSHEET_NAME = 'CLASS TASK TRACKER - DATABASE';
var ROOT_FOLDER_NAME = 'Class Task Tracker - Workspace';

var SHEETS = {
  TASKS: 'Tasks',
  TASK_STATUS: 'TaskStatus',
  ACTIVITY_LOGS: 'ActivityLogs',
  ADMINS: 'Admins',
};

var HEADERS = {
  Tasks: [
    'taskId',
    'title',
    'subjectId',
    'teacherId',
    'description',
    'sourceUrl',
    'attachmentUrl',
    'createdAt',
    'deadline',
    'status',
    'createdBy',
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
    'action',
    'taskId',
    'studentId',
    'timestamp',
    'description',
  ],
  Admins: [
    'adminId',
    'username',
    'fullName',
    'role',
    'passwordHash',
    'isActive',
    'createdAt',
    'lastLoginAt',
    'createdBy',
  ],
};

/**
 * Jalankan fungsi ini satu kali dari editor Apps Script untuk membuat
 * spreadsheet database, folder Google Drive, dan mengotorisasi izin Google.
 */
function setupInitialDatabase() {
  var info = ensureInitialized_();
  Logger.log('Inisialisasi berhasil: ' + JSON.stringify(info));
  return info;
}

function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'Class Task Tracker Apps Script Bridge',
    message: 'Endpoint aktif. Gunakan HTTP POST dengan SHARED_SECRET yang valid.',
    timestamp: nowJakarta_(),
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Payload kosong.' });
    }

    var body = JSON.parse(e.postData.contents);
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET');

    if (!expectedSecret) {
      return jsonResponse_({
        ok: false,
        error: 'SHARED_SECRET belum diatur di Script Properties Apps Script.',
      });
    }

    if (!constantTimeEquals_(String(body.secret || ''), String(expectedSecret))) {
      return jsonResponse_({ ok: false, error: 'Unauthorized: shared secret tidak valid.' });
    }

    var action = String(body.action || '');
    var payload = body.payload || {};

    switch (action) {
      case 'ping':
      case 'status':
      case 'initDatabase':
        return jsonResponse_({ ok: true, data: handleStatus_() });

      case 'runIntegrationTest':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleRunIntegrationTest_() });
        });

      case 'getPublicData':
        return jsonResponse_({ ok: true, data: handleGetPublicData_() });

      case 'getAuthState':
        return jsonResponse_({ ok: true, data: handleGetAuthState_() });

      case 'getAdmins':
        return jsonResponse_({ ok: true, data: handleGetAdmins_() });

      case 'findAdminByUsername':
        return jsonResponse_({ ok: true, data: handleFindAdminByUsername_(payload) });

      case 'createFirstSuperAdmin':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleCreateFirstSuperAdmin_(payload) });
        });

      case 'createAdmin':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleCreateAdmin_(payload) });
        });

      case 'updateAdmin':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleUpdateAdmin_(payload) });
        });

      case 'updateAdminLastLogin':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleUpdateAdminLastLogin_(payload) });
        });

      case 'createTask':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleCreateTask_(payload) });
        });

      case 'updateTask':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleUpdateTask_(payload) });
        });

      case 'archiveTask':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleSetTaskStatus_(payload, 'Archived', 'ARCHIVE_TASK') });
        });

      case 'restoreTask':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleSetTaskStatus_(payload, 'Active', 'RESTORE_TASK') });
        });

      case 'deleteTask':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleDeleteTask_(payload) });
        });

      case 'toggleStudentStatus':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleToggleStudentStatus_(payload) });
        });

      case 'bulkUpdateTaskStatus':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleBulkUpdateTaskStatus_(payload) });
        });

      case 'uploadAttachment':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleUploadAttachment_(payload) });
        });

      case 'exportTaskPdf':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleExportTaskPdf_(payload) });
        });

      case 'exportAllTasksPdf':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleExportAllTasksPdf_(payload) });
        });

      case 'getActivityLogs':
        return jsonResponse_({ ok: true, data: handleGetActivityLogs_(payload) });

      case 'createBackup':
        return withLock_(function () {
          return jsonResponse_({ ok: true, data: handleCreateBackup_(payload) });
        });

      default:
        return jsonResponse_({ ok: false, error: 'Aksi tidak dikenali: ' + action });
    }
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

/* --------------------------------------------------------------------------
 * HELPERS: TIMEZONE, SECURITY, LOCKING, INITIALIZATION
 * -------------------------------------------------------------------------- */

function nowJakarta_() {
  return Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss+07:00");
}

function todayDateJakarta_() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
}

function formatReadableJakarta_(isoStr) {
  if (!isoStr) return '-';
  try {
    var d = new Date(isoStr);
    if (isNaN(d.getTime())) return String(isoStr);
    return Utilities.formatDate(d, TIMEZONE, 'dd MMM yyyy, HH:mm') + ' WIB';
  } catch (e) {
    return String(isoStr);
  }
}

function constantTimeEquals_(a, b) {
  if (a.length !== b.length) return false;
  var result = 0;
  for (var i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function ensureInitialized_() {
  var props = PropertiesService.getScriptProperties();
  var ssId = props.getProperty('SPREADSHEET_ID');
  var ss = null;

  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
    } catch (e) {
      ss = null;
    }
  }

  if (!ss) {
    ss = SpreadsheetApp.create(SPREADSHEET_NAME);
    ssId = ss.getId();
    props.setProperty('SPREADSHEET_ID', ssId);

    // Hapus sheet default kosong "Sheet1" setelah membuat sheet utama nanti
    var defaultSheet = ss.getSheetByName('Sheet1');
    Object.keys(HEADERS).forEach(function (sheetName) {
      var s = ss.getSheetByName(sheetName);
      if (!s) {
        s = ss.insertSheet(sheetName);
        s.getRange(1, 1, 1, HEADERS[sheetName].length).setValues([HEADERS[sheetName]]);
        s.setFrozenRows(1);
      }
    });
    if (defaultSheet && ss.getSheets().length > 1) {
      ss.deleteSheet(defaultSheet);
    }
  } else {
    Object.keys(HEADERS).forEach(function (sheetName) {
      var s = ss.getSheetByName(sheetName);
      if (!s) {
        s = ss.insertSheet(sheetName);
        s.getRange(1, 1, 1, HEADERS[sheetName].length).setValues([HEADERS[sheetName]]);
        s.setFrozenRows(1);
      } else if (s.getLastRow() === 0) {
        s.getRange(1, 1, 1, HEADERS[sheetName].length).setValues([HEADERS[sheetName]]);
        s.setFrozenRows(1);
      }
    });
  }

  var rootFolderId = props.getProperty('DRIVE_FOLDER_ID');
  var rootFolder = null;
  if (rootFolderId) {
    try {
      rootFolder = DriveApp.getFolderById(rootFolderId);
      if (rootFolder.isTrashed()) rootFolder = null;
    } catch (e) {
      rootFolder = null;
    }
  }

  if (!rootFolder) {
    rootFolder = DriveApp.createFolder(ROOT_FOLDER_NAME);
    rootFolderId = rootFolder.getId();
    props.setProperty('DRIVE_FOLDER_ID', rootFolderId);
  }

  var pdfFolder = getOrCreateSubfolder_(rootFolder, 'PDF Reports', 'PDF_FOLDER_ID', props);
  var attachmentsFolder = getOrCreateSubfolder_(rootFolder, 'Attachments', 'ATTACHMENTS_FOLDER_ID', props);
  var backupsFolder = getOrCreateSubfolder_(rootFolder, 'Backups', 'BACKUPS_FOLDER_ID', props);

  return {
    spreadsheet: ss,
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    spreadsheetUrl: ss.getUrl(),
    rootFolder: rootFolder,
    rootFolderId: rootFolder.getId(),
    rootFolderName: rootFolder.getName(),
    rootFolderUrl: rootFolder.getUrl(),
    pdfFolder: pdfFolder,
    attachmentsFolder: attachmentsFolder,
    backupsFolder: backupsFolder,
  };
}

function getOrCreateSubfolder_(parentFolder, name, propKey, props) {
  var id = props.getProperty(propKey);
  if (id) {
    try {
      var folder = DriveApp.getFolderById(id);
      if (!folder.isTrashed()) return folder;
    } catch (e) {}
  }
  var iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) {
    var existing = iter.next();
    props.setProperty(propKey, existing.getId());
    return existing;
  }
  var created = parentFolder.createFolder(name);
  props.setProperty(propKey, created.getId());
  return created;
}

function readSheetObjects_(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var isEmpty = row.every(function (cell) {
      return cell === '' || cell === null || cell === undefined;
    });
    if (isEmpty) continue;
    var obj = { _rowIndex: i + 1 };
    for (var j = 0; j < headers.length; j++) {
      obj[String(headers[j])] = row[j] !== undefined && row[j] !== null ? String(row[j]) : '';
    }
    rows.push(obj);
  }
  return rows;
}

function appendLog_(ss, adminId, action, taskId, studentId, description) {
  var sheet = ss.getSheetByName(SHEETS.ACTIVITY_LOGS);
  var logId = 'LOG-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  sheet.appendRow([
    logId,
    adminId || 'SYSTEM',
    action || '',
    taskId || '',
    studentId || '',
    nowJakarta_(),
    description || '',
  ]);
}

/* --------------------------------------------------------------------------
 * STATUS & PUBLIC BOOTSTRAP
 * -------------------------------------------------------------------------- */

function handleStatus_() {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var tasksSheet = ss.getSheetByName(SHEETS.TASKS);
  var statusSheet = ss.getSheetByName(SHEETS.TASK_STATUS);
  var logsSheet = ss.getSheetByName(SHEETS.ACTIVITY_LOGS);
  var adminsSheet = ss.getSheetByName(SHEETS.ADMINS);

  var allSheetsReady = Boolean(tasksSheet && statusSheet && logsSheet && adminsSheet);
  var driveReady = Boolean(info.rootFolder && info.pdfFolder && info.attachmentsFolder && info.backupsFolder);
  var pdfReady = false;
  try {
    pdfReady = typeof DocumentApp !== 'undefined' && Boolean(info.pdfFolder);
  } catch (e) {
    pdfReady = false;
  }

  var props = PropertiesService.getScriptProperties();
  var lastTestAt = props.getProperty('LAST_INTEGRATION_TEST_AT') || '';
  var lastLiveTest = lastTestAt
    ? {
        testedAt: lastTestAt,
        sheetsWriteRead: props.getProperty('LAST_SHEETS_RW') === 'true',
        driveWriteRead: props.getProperty('LAST_DRIVE_RW') === 'true',
        pdfReady: props.getProperty('LAST_PDF_READY') === 'true',
      }
    : null;

  return {
    connected: true,
    spreadsheetId: info.spreadsheetId,
    spreadsheetName: info.spreadsheetName,
    spreadsheetUrl: info.spreadsheetUrl,
    driveFolderId: info.rootFolderId,
    driveFolderName: info.rootFolderName,
    driveFolderUrl: info.rootFolderUrl,
    checkedAt: nowJakarta_(),
    lastLiveTest: lastLiveTest,
    checklist: {
      appsScript: 'connected',
      googleSheets: ss ? 'connected' : 'error',
      googleDrive: driveReady ? 'connected' : 'error',
      databaseInit: allSheetsReady ? 'connected' : 'config_required',
      pdfService: pdfReady ? 'connected' : 'error',
    },
    sheetStats: {
      tasksCount: tasksSheet ? Math.max(0, tasksSheet.getLastRow() - 1) : 0,
      taskStatusCount: statusSheet ? Math.max(0, statusSheet.getLastRow() - 1) : 0,
      activityLogsCount: logsSheet ? Math.max(0, logsSheet.getLastRow() - 1) : 0,
      adminsCount: adminsSheet ? Math.max(0, adminsSheet.getLastRow() - 1) : 0,
    },
  };
}

function handleRunIntegrationTest_() {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var testId = 'TEST-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  var timestamp = nowJakarta_();

  // 1. Uji tulis & baca ulang pada sheet khusus IntegrationTest (tidak menyentuh data asli)
  var testSheetName = 'IntegrationTest';
  var testSheet = ss.getSheetByName(testSheetName);
  if (!testSheet) {
    testSheet = ss.insertSheet(testSheetName);
    testSheet.getRange(1, 1, 1, 3).setValues([['testId', 'timestamp', 'status']]);
    testSheet.setFrozenRows(1);
  }

  testSheet.appendRow([testId, timestamp, 'PING_WRITE']);
  SpreadsheetApp.flush();

  var lastRow = testSheet.getLastRow();
  var readBack = testSheet.getRange(lastRow, 1, 1, 3).getValues()[0];
  var sheetsWriteRead = lastRow > 1 && String(readBack[0]) === testId;

  // Bersihkan hanya baris pengujian milik proses tes ini
  if (lastRow > 1 && String(readBack[0]) === testId) {
    testSheet.deleteRow(lastRow);
  }

  // 2. Uji tulis, baca, dan hapus file sementara di Google Drive
  var testFileName = 'CTT_INTEGRATION_TEST_' + testId + '.txt';
  var driveFile = info.rootFolder.createFile(testFileName, 'Integration check ' + timestamp, MimeType.PLAIN_TEXT);
  var fetchedDriveFile = DriveApp.getFileById(driveFile.getId());
  var driveWriteRead = Boolean(fetchedDriveFile && fetchedDriveFile.getName() === testFileName);
  fetchedDriveFile.setTrashed(true);

  // 3. Uji kesiapan PDF Export (Google Docs -> PDF Blob -> Drive PDF folder -> hapus file tes)
  var tempDoc = DocumentApp.create('CTT_PDF_TEST_' + testId);
  tempDoc.getBody().appendParagraph('Integration PDF Check ' + timestamp);
  tempDoc.saveAndClose();

  var tempDocFile = DriveApp.getFileById(tempDoc.getId());
  var pdfBlob = tempDocFile.getAs('application/pdf').setName('CTT_PDF_TEST_' + testId + '.pdf');
  var tempPdfFile = info.pdfFolder.createFile(pdfBlob);
  var pdfReady = Boolean(tempPdfFile && tempPdfFile.getId() && pdfBlob.getBytes().length > 0);

  tempPdfFile.setTrashed(true);
  tempDocFile.setTrashed(true);

  var testedAt = nowJakarta_();
  var props = PropertiesService.getScriptProperties();
  props.setProperties({
    LAST_INTEGRATION_TEST_AT: testedAt,
    LAST_SHEETS_RW: String(Boolean(sheetsWriteRead)),
    LAST_DRIVE_RW: String(Boolean(driveWriteRead)),
    LAST_PDF_READY: String(Boolean(pdfReady)),
  });

  return {
    sheetsRead: true,
    sheetsWriteRead: sheetsWriteRead,
    driveWriteRead: driveWriteRead,
    pdfReady: pdfReady,
    spreadsheetId: info.spreadsheetId,
    spreadsheetName: info.spreadsheetName,
    spreadsheetUrl: info.spreadsheetUrl,
    driveFolderId: info.rootFolderId,
    driveFolderName: info.rootFolderName,
    driveFolderUrl: info.rootFolderUrl,
    testedAt: testedAt,
  };
}

function handleGetPublicData_() {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var tasks = readSheetObjects_(ss, SHEETS.TASKS).map(stripInternalRow_);
  var statuses = readSheetObjects_(ss, SHEETS.TASK_STATUS).map(stripInternalRow_);
  return {
    tasks: tasks,
    statuses: statuses,
  };
}

function stripInternalRow_(obj) {
  var copy = {};
  Object.keys(obj).forEach(function (k) {
    if (k !== '_rowIndex') copy[k] = obj[k];
  });
  return copy;
}

/* --------------------------------------------------------------------------
 * ADMINS & AUTHENTICATION
 * -------------------------------------------------------------------------- */

function handleGetAuthState_() {
  var info = ensureInitialized_();
  var admins = readSheetObjects_(info.spreadsheet, SHEETS.ADMINS);
  return {
    adminCount: admins.length,
    needsBootstrap: admins.length === 0,
  };
}

function handleGetAdmins_() {
  var info = ensureInitialized_();
  var admins = readSheetObjects_(info.spreadsheet, SHEETS.ADMINS);
  return admins.map(function (a) {
    return {
      adminId: a.adminId,
      username: a.username,
      fullName: a.fullName,
      role: a.role,
      isActive: String(a.isActive).toLowerCase() === 'true',
      createdAt: a.createdAt,
      lastLoginAt: a.lastLoginAt,
      createdBy: a.createdBy,
    };
  });
}

function handleFindAdminByUsername_(payload) {
  var info = ensureInitialized_();
  var username = String(payload.username || '').trim().toLowerCase();
  var admins = readSheetObjects_(info.spreadsheet, SHEETS.ADMINS);
  for (var i = 0; i < admins.length; i++) {
    if (String(admins[i].username).trim().toLowerCase() === username) {
      var a = admins[i];
      return {
        adminId: a.adminId,
        username: a.username,
        fullName: a.fullName,
        role: a.role,
        passwordHash: a.passwordHash,
        isActive: String(a.isActive).toLowerCase() === 'true',
        createdAt: a.createdAt,
        lastLoginAt: a.lastLoginAt,
        createdBy: a.createdBy,
      };
    }
  }
  return null;
}

function handleCreateFirstSuperAdmin_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var admins = readSheetObjects_(ss, SHEETS.ADMINS);
  if (admins.length > 0) {
    throw new Error('Akun Super Admin sudah diaktivasi sebelumnya.');
  }
  var adminId = 'ADM-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  var now = nowJakarta_();
  var sheet = ss.getSheetByName(SHEETS.ADMINS);
  sheet.appendRow([
    adminId,
    String(payload.username).trim(),
    String(payload.fullName).trim(),
    'SUPER_ADMIN',
    String(payload.passwordHash),
    'true',
    now,
    now,
    'BOOTSTRAP',
  ]);
  appendLog_(ss, adminId, 'BOOTSTRAP_SUPER_ADMIN', '', '', 'Aktivasi Super Admin pertama: ' + payload.username);
  return {
    adminId: adminId,
    username: String(payload.username).trim(),
    fullName: String(payload.fullName).trim(),
    role: 'SUPER_ADMIN',
    isActive: true,
    createdAt: now,
    lastLoginAt: now,
    createdBy: 'BOOTSTRAP',
  };
}

function handleCreateAdmin_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var admins = readSheetObjects_(ss, SHEETS.ADMINS);
  var targetUsername = String(payload.username || '').trim().toLowerCase();
  for (var i = 0; i < admins.length; i++) {
    if (String(admins[i].username).trim().toLowerCase() === targetUsername) {
      throw new Error('Username "' + payload.username + '" sudah digunakan.');
    }
  }
  var adminId = 'ADM-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  var now = nowJakarta_();
  var sheet = ss.getSheetByName(SHEETS.ADMINS);
  sheet.appendRow([
    adminId,
    String(payload.username).trim(),
    String(payload.fullName).trim(),
    String(payload.role),
    String(payload.passwordHash),
    'true',
    now,
    '',
    String(payload.actorAdminId || ''),
  ]);
  appendLog_(
    ss,
    payload.actorAdminId,
    'CREATE_ADMIN',
    '',
    '',
    'Menambahkan akun ' + payload.role + ': ' + payload.username
  );
  return {
    adminId: adminId,
    username: String(payload.username).trim(),
    fullName: String(payload.fullName).trim(),
    role: String(payload.role),
    isActive: true,
    createdAt: now,
    lastLoginAt: '',
    createdBy: String(payload.actorAdminId || ''),
  };
}

function handleUpdateAdmin_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var sheet = ss.getSheetByName(SHEETS.ADMINS);
  var admins = readSheetObjects_(ss, SHEETS.ADMINS);
  var target = null;
  for (var i = 0; i < admins.length; i++) {
    if (admins[i].adminId === payload.adminId) {
      target = admins[i];
      break;
    }
  }
  if (!target) throw new Error('Akun admin tidak ditemukan.');

  var rowIdx = target._rowIndex;
  var nextFullName = payload.fullName !== undefined ? String(payload.fullName).trim() : target.fullName;
  var nextRole = payload.role !== undefined ? String(payload.role) : target.role;
  var nextHash = payload.passwordHash !== undefined ? String(payload.passwordHash) : target.passwordHash;
  var nextActive = payload.isActive !== undefined ? String(Boolean(payload.isActive)) : target.isActive;

  sheet
    .getRange(rowIdx, 3, 1, 4)
    .setValues([[nextFullName, nextRole, nextHash, nextActive]]);

  appendLog_(
    ss,
    payload.actorAdminId,
    'UPDATE_ADMIN',
    '',
    '',
    'Memperbarui akun admin: ' + target.username + ' (aktif=' + nextActive + ', role=' + nextRole + ')'
  );

  return {
    adminId: target.adminId,
    username: target.username,
    fullName: nextFullName,
    role: nextRole,
    isActive: nextActive === 'true',
    createdAt: target.createdAt,
    lastLoginAt: target.lastLoginAt,
    createdBy: target.createdBy,
  };
}

function handleUpdateAdminLastLogin_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var sheet = ss.getSheetByName(SHEETS.ADMINS);
  var admins = readSheetObjects_(ss, SHEETS.ADMINS);
  for (var i = 0; i < admins.length; i++) {
    if (admins[i].adminId === payload.adminId) {
      sheet.getRange(admins[i]._rowIndex, 8).setValue(nowJakarta_());
      return { updated: true };
    }
  }
  return { updated: false };
}

/* --------------------------------------------------------------------------
 * TASK CRUD & TASK STATUS BATCHING
 * -------------------------------------------------------------------------- */

function handleCreateTask_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var now = nowJakarta_();
  var datePart = Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd');
  var taskId = 'TSK-' + datePart + '-' + Utilities.getUuid().slice(0, 4).toUpperCase();

  var createdAt = payload.createdAt ? String(payload.createdAt) : now;
  var status = payload.status || 'Active';

  var tasksSheet = ss.getSheetByName(SHEETS.TASKS);
  tasksSheet.appendRow([
    taskId,
    String(payload.title).trim(),
    String(payload.subjectId),
    String(payload.teacherId),
    String(payload.description || ''),
    String(payload.sourceUrl || ''),
    String(payload.attachmentUrl || ''),
    createdAt,
    String(payload.deadline),
    status,
    String(payload.actorName || payload.actorAdminId || ''),
    now,
  ]);

  var studentIds = Array.isArray(payload.studentIds) ? payload.studentIds : [];
  if (studentIds.length > 0) {
    var existingStatuses = readSheetObjects_(ss, SHEETS.TASK_STATUS);
    var existingSet = {};
    existingStatuses.forEach(function (st) {
      if (st.taskId === taskId) existingSet[st.studentId] = true;
    });

    var rowsToInsert = [];
    studentIds.forEach(function (sid) {
      if (!existingSet[sid]) {
        existingSet[sid] = true;
        rowsToInsert.push([taskId, String(sid), 'Pending', '', '', '']);
      }
    });

    if (rowsToInsert.length > 0) {
      var statusSheet = ss.getSheetByName(SHEETS.TASK_STATUS);
      var startRow = statusSheet.getLastRow() + 1;
      statusSheet.getRange(startRow, 1, rowsToInsert.length, 6).setValues(rowsToInsert);
    }
  }

  appendLog_(
    ss,
    payload.actorAdminId,
    'CREATE_TASK',
    taskId,
    '',
    'Membuat tugas baru: "' + payload.title + '" (' + studentIds.length + ' siswa Pending)'
  );

  return {
    taskId: taskId,
    title: String(payload.title).trim(),
    subjectId: String(payload.subjectId),
    teacherId: String(payload.teacherId),
    description: String(payload.description || ''),
    sourceUrl: String(payload.sourceUrl || ''),
    attachmentUrl: String(payload.attachmentUrl || ''),
    createdAt: createdAt,
    deadline: String(payload.deadline),
    status: status,
    createdBy: String(payload.actorName || payload.actorAdminId || ''),
    updatedAt: now,
  };
}

function handleUpdateTask_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var sheet = ss.getSheetByName(SHEETS.TASKS);
  var tasks = readSheetObjects_(ss, SHEETS.TASKS);
  var target = null;
  for (var i = 0; i < tasks.length; i++) {
    if (tasks[i].taskId === payload.taskId) {
      target = tasks[i];
      break;
    }
  }
  if (!target) throw new Error('Tugas tidak ditemukan.');

  if (payload.expectedUpdatedAt && target.updatedAt && payload.expectedUpdatedAt !== target.updatedAt) {
    throw new Error('Konflik perubahan bersamaan: tugas telah diperbarui admin lain. Muat ulang data terlebih dahulu.');
  }

  var now = nowJakarta_();
  var updated = {
    taskId: target.taskId,
    title: payload.title !== undefined ? String(payload.title).trim() : target.title,
    subjectId: payload.subjectId !== undefined ? String(payload.subjectId) : target.subjectId,
    teacherId: payload.teacherId !== undefined ? String(payload.teacherId) : target.teacherId,
    description: payload.description !== undefined ? String(payload.description) : target.description,
    sourceUrl: payload.sourceUrl !== undefined ? String(payload.sourceUrl) : target.sourceUrl,
    attachmentUrl: payload.attachmentUrl !== undefined ? String(payload.attachmentUrl) : target.attachmentUrl,
    createdAt: payload.createdAt !== undefined ? String(payload.createdAt) : target.createdAt,
    deadline: payload.deadline !== undefined ? String(payload.deadline) : target.deadline,
    status: payload.status !== undefined ? String(payload.status) : target.status,
    createdBy: target.createdBy,
    updatedAt: now,
  };

  sheet.getRange(target._rowIndex, 2, 1, 11).setValues([[
    updated.title,
    updated.subjectId,
    updated.teacherId,
    updated.description,
    updated.sourceUrl,
    updated.attachmentUrl,
    updated.createdAt,
    updated.deadline,
    updated.status,
    updated.createdBy,
    updated.updatedAt,
  ]]);

  appendLog_(
    ss,
    payload.actorAdminId,
    'UPDATE_TASK',
    target.taskId,
    '',
    'Mengedit tugas: "' + updated.title + '"'
  );

  return updated;
}

function handleSetTaskStatus_(payload, newStatus, actionName) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var sheet = ss.getSheetByName(SHEETS.TASKS);
  var tasks = readSheetObjects_(ss, SHEETS.TASKS);
  var target = null;
  for (var i = 0; i < tasks.length; i++) {
    if (tasks[i].taskId === payload.taskId) {
      target = tasks[i];
      break;
    }
  }
  if (!target) throw new Error('Tugas tidak ditemukan.');

  var now = nowJakarta_();
  sheet.getRange(target._rowIndex, 10, 1, 3).setValues([[newStatus, target.createdBy, now]]);

  appendLog_(
    ss,
    payload.actorAdminId,
    actionName,
    target.taskId,
    '',
    (newStatus === 'Archived' ? 'Mengarsipkan tugas: "' : 'Memulihkan tugas: "') + target.title + '"'
  );

  return { taskId: target.taskId, status: newStatus, updatedAt: now };
}

function handleDeleteTask_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var tasksSheet = ss.getSheetByName(SHEETS.TASKS);
  var tasks = readSheetObjects_(ss, SHEETS.TASKS);
  var target = null;
  for (var i = 0; i < tasks.length; i++) {
    if (tasks[i].taskId === payload.taskId) {
      target = tasks[i];
      break;
    }
  }
  if (!target) throw new Error('Tugas tidak ditemukan.');

  tasksSheet.deleteRow(target._rowIndex);

  // Batch-filter dan tulis ulang TaskStatus untuk menghindari deleteRow berulang yang lambat
  var statusSheet = ss.getSheetByName(SHEETS.TASK_STATUS);
  if (statusSheet.getLastRow() > 1) {
    var allValues = statusSheet.getDataRange().getValues();
    var header = allValues[0];
    var keptRows = [header];
    for (var r = 1; r < allValues.length; r++) {
      if (String(allValues[r][0]) !== String(payload.taskId)) {
        keptRows.push(allValues[r]);
      }
    }
    statusSheet.clearContents();
    statusSheet.getRange(1, 1, keptRows.length, header.length).setValues(keptRows);
    statusSheet.setFrozenRows(1);
  }

  appendLog_(
    ss,
    payload.actorAdminId,
    'DELETE_TASK',
    target.taskId,
    '',
    'Menghapus permanen tugas: "' + target.title + '"'
  );

  return { deleted: true, taskId: target.taskId };
}

function handleToggleStudentStatus_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var taskId = String(payload.taskId);
  var studentId = String(payload.studentId);
  var completionStatus = payload.completionStatus === 'Completed' ? 'Completed' : 'Pending';
  var now = nowJakarta_();
  var completedAt = completionStatus === 'Completed' ? now : '';
  var markedBy = completionStatus === 'Completed' ? String(payload.actorName || payload.actorAdminId || '') : '';
  var notes = payload.notes !== undefined ? String(payload.notes) : '';

  var statusSheet = ss.getSheetByName(SHEETS.TASK_STATUS);
  var rows = readSheetObjects_(ss, SHEETS.TASK_STATUS);
  var matched = null;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].taskId === taskId && rows[i].studentId === studentId) {
      matched = rows[i];
      break;
    }
  }

  if (matched) {
    statusSheet
      .getRange(matched._rowIndex, 3, 1, 4)
      .setValues([[completionStatus, completedAt, markedBy, notes]]);
  } else {
    statusSheet.appendRow([taskId, studentId, completionStatus, completedAt, markedBy, notes]);
  }

  appendLog_(
    ss,
    payload.actorAdminId,
    'UPDATE_STUDENT_STATUS',
    taskId,
    studentId,
    'Mengubah status siswa ' + (payload.studentName || studentId) + ' menjadi ' + completionStatus
  );

  return {
    taskId: taskId,
    studentId: studentId,
    completionStatus: completionStatus,
    completedAt: completedAt,
    markedBy: markedBy,
    notes: notes,
  };
}

function handleBulkUpdateTaskStatus_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var taskId = String(payload.taskId);
  var studentIds = Array.isArray(payload.studentIds) ? payload.studentIds : [];
  var completionStatus = payload.completionStatus === 'Completed' ? 'Completed' : 'Pending';
  var now = nowJakarta_();
  var completedAt = completionStatus === 'Completed' ? now : '';
  var markedBy = completionStatus === 'Completed' ? String(payload.actorName || payload.actorAdminId || '') : '';

  var statusSheet = ss.getSheetByName(SHEETS.TASK_STATUS);
  var allValues = statusSheet.getLastRow() > 0 ? statusSheet.getDataRange().getValues() : [HEADERS.TaskStatus];
  var header = allValues[0];
  var keptRows = [header];

  for (var r = 1; r < allValues.length; r++) {
    if (String(allValues[r][0]) !== taskId) {
      keptRows.push(allValues[r]);
    }
  }

  var seen = {};
  studentIds.forEach(function (sid) {
    var s = String(sid);
    if (!seen[s]) {
      seen[s] = true;
      keptRows.push([taskId, s, completionStatus, completedAt, markedBy, '']);
    }
  });

  statusSheet.clearContents();
  statusSheet.getRange(1, 1, keptRows.length, header.length).setValues(keptRows);
  statusSheet.setFrozenRows(1);

  appendLog_(
    ss,
    payload.actorAdminId,
    'BULK_UPDATE_STATUS',
    taskId,
    '',
    'Memperbarui massal ' + studentIds.length + ' siswa menjadi ' + completionStatus
  );

  return {
    taskId: taskId,
    completionStatus: completionStatus,
    count: studentIds.length,
    updatedAt: now,
  };
}

/* --------------------------------------------------------------------------
 * GOOGLE DRIVE: ATTACHMENT UPLOAD & BACKUP
 * -------------------------------------------------------------------------- */

function handleUploadAttachment_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var fileName = String(payload.fileName || 'lampiran').replace(/[^\w.\-\s()]/g, '_');
  var mimeType = String(payload.mimeType || 'application/octet-stream');
  var base64Data = String(payload.base64Data || '');
  if (!base64Data) throw new Error('Data file lampiran kosong.');

  var bytes = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(bytes, mimeType, fileName);
  var file = info.attachmentsFolder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  appendLog_(
    ss,
    payload.actorAdminId,
    'UPLOAD_ATTACHMENT',
    payload.taskId || '',
    '',
    'Mengunggah lampiran ke Google Drive: ' + fileName
  );

  return {
    fileId: file.getId(),
    fileName: file.getName(),
    driveUrl: file.getUrl(),
  };
}

function handleCreateBackup_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var stamp = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd_HHmm');
  var backupName = 'Backup_ClassTaskTracker_' + stamp;
  var ssFile = DriveApp.getFileById(info.spreadsheetId);
  var copied = ssFile.makeCopy(backupName, info.backupsFolder);

  appendLog_(
    ss,
    payload.actorAdminId,
    'CREATE_BACKUP',
    '',
    '',
    'Membuat backup database Google Sheets: ' + backupName
  );

  return {
    fileId: copied.getId(),
    fileName: copied.getName(),
    driveUrl: copied.getUrl(),
    createdAt: nowJakarta_(),
  };
}

/* --------------------------------------------------------------------------
 * PDF EXPORT (A4 PROFESIONAL VIA GOOGLE DOCS -> GOOGLE DRIVE)
 * -------------------------------------------------------------------------- */

function sanitizeFilenamePart_(text) {
  return String(text || '')
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 40);
}

function styleTableHeaderRow_(row) {
  for (var c = 0; c < row.getNumCells(); c++) {
    var cell = row.getCell(c);
    cell.setBackgroundColor('#171717');
    var p = cell.getChild(0).asParagraph();
    p.editAsText().setForegroundColor('#FFFFFF').setBold(true).setFontSize(9);
  }
}

function styleDataRow_(row, isAlt) {
  for (var c = 0; c < row.getNumCells(); c++) {
    var cell = row.getCell(c);
    cell.setBackgroundColor(isAlt ? '#F7F7F8' : '#FFFFFF');
    var p = cell.getChild(0).asParagraph();
    p.editAsText().setForegroundColor('#171717').setFontSize(9).setBold(false);
  }
}

function handleExportTaskPdf_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var taskId = String(payload.taskId);
  var className = String(payload.className || 'Kelas');
  var subjectMap = payload.subjectMap || {};
  var teacherMap = payload.teacherMap || {};
  var students = Array.isArray(payload.students) ? payload.students : [];

  var tasks = readSheetObjects_(ss, SHEETS.TASKS);
  var task = null;
  for (var i = 0; i < tasks.length; i++) {
    if (tasks[i].taskId === taskId) {
      task = tasks[i];
      break;
    }
  }
  if (!task) throw new Error('Tugas tidak ditemukan di Google Sheets.');

  var allStatuses = readSheetObjects_(ss, SHEETS.TASK_STATUS);
  var statusByStudent = {};
  allStatuses.forEach(function (st) {
    if (st.taskId === taskId) statusByStudent[st.studentId] = st;
  });

  var completedStudents = [];
  var pendingStudents = [];
  students.forEach(function (student) {
    var st = statusByStudent[student.id];
    if (st && st.completionStatus === 'Completed') {
      completedStudents.push({ student: student, status: st });
    } else {
      pendingStudents.push({ student: student, status: st || null });
    }
  });

  var total = students.length;
  var completedCount = completedStudents.length;
  var pendingCount = pendingStudents.length;
  var pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  var subjectInfo = subjectMap[task.subjectId] || { code: task.subjectId, name: task.subjectId };
  var teacherName = teacherMap[task.teacherId] || task.teacherId;
  var dateStr = todayDateJakarta_();

  var docTitle = 'TEMP_PDF_' + taskId + '_' + Date.now();
  var doc = DocumentApp.create(docTitle);
  var body = doc.getBody();
  // A4 dimensions in points (210mm x 297mm)
  body.setPageWidth(595.27);
  body.setPageHeight(841.89);
  body.setMarginTop(42);
  body.setMarginBottom(42);
  body.setMarginLeft(42);
  body.setMarginRight(42);

  var header = doc.addHeader();
  header
    .appendParagraph('SMK Telkom Malang · ' + className + ' — Laporan Ketuntasan Tugas')
    .setAlignment(DocumentApp.HorizontalAlignment.RIGHT)
    .editAsText()
    .setFontSize(8)
    .setForegroundColor('#737373');

  var footer = doc.addFooter();
  footer
    .appendParagraph('Class Task Tracker · SMK Telkom Malang · ' + formatReadableJakarta_(nowJakarta_()))
    .setAlignment(DocumentApp.HorizontalAlignment.CENTER)
    .editAsText()
    .setFontSize(8)
    .setForegroundColor('#737373');

  var titlePara = body.appendParagraph('LAPORAN KETUNTASAN TUGAS KELAS');
  titlePara.setHeading(DocumentApp.ParagraphHeading.HEADING1);
  titlePara.editAsText().setBold(true).setFontSize(16).setForegroundColor('#D71920');

  var subPara = body.appendParagraph('SMK Telkom Malang · ' + className + ' · Tanggal Laporan: ' + formatReadableJakarta_(nowJakarta_()));
  subPara.editAsText().setFontSize(9.5).setForegroundColor('#737373');
  body.appendParagraph('');

  // Tabel Detail Tugas
  var metaRows = [
    ['Judul Tugas', task.title],
    ['Mata Pelajaran', subjectInfo.name + (subjectInfo.code ? ' (' + subjectInfo.code + ')' : '')],
    ['Guru Pengampu', teacherName],
    ['Batas Pengumpulan', formatReadableJakarta_(task.deadline)],
    ['Status Tugas', task.status],
    ['Deskripsi', task.description || '-'],
  ];
  var metaTable = body.appendTable(metaRows);
  metaTable.setBorderColor('#E5E5E5');
  for (var r = 0; r < metaTable.getNumRows(); r++) {
    var row = metaTable.getRow(r);
    row.getCell(0).setWidth(140).setBackgroundColor('#F7F7F8');
    row.getCell(0).getChild(0).asParagraph().editAsText().setBold(true).setFontSize(9.5).setForegroundColor('#171717');
    row.getCell(1).getChild(0).asParagraph().editAsText().setFontSize(9.5).setForegroundColor('#171717');
  }

  body.appendParagraph('');

  // Ringkasan Statistik
  var statsTable = body.appendTable([
    ['Total Siswa', 'Sudah Selesai', 'Belum Selesai', 'Persentase Ketuntasan'],
    [String(total), String(completedCount), String(pendingCount), pct + '%'],
  ]);
  statsTable.setBorderColor('#E5E5E5');
  styleTableHeaderRow_(statsTable.getRow(0));
  for (var sc = 0; sc < 4; sc++) {
    var valCell = statsTable.getRow(1).getCell(sc);
    valCell.setBackgroundColor('#F7F7F8');
    valCell.getChild(0).asParagraph().editAsText().setBold(true).setFontSize(11).setForegroundColor('#171717');
  }

  body.appendParagraph('');

  // Daftar Belum Selesai
  var hPending = body.appendParagraph('Daftar Siswa Belum Selesai (' + pendingCount + ')');
  hPending.setHeading(DocumentApp.ParagraphHeading.HEADING2);
  hPending.editAsText().setBold(true).setFontSize(12).setForegroundColor('#B5121B');

  if (pendingStudents.length === 0) {
    body.appendParagraph('Seluruh siswa telah menyelesaikan tugas ini.').editAsText().setFontSize(9.5).setForegroundColor('#15803D');
  } else {
    var pRows = [['No', 'Nama Siswa', 'Status']];
    pendingStudents.forEach(function (item, idx) {
      pRows.push([
        String(idx + 1),
        item.student.name,
        'Belum Selesai',
      ]);
    });
    var pTable = body.appendTable(pRows);
    pTable.setBorderColor('#E5E5E5');
    styleTableHeaderRow_(pTable.getRow(0));
    for (var pr = 1; pr < pTable.getNumRows(); pr++) {
      styleDataRow_(pTable.getRow(pr), pr % 2 === 0);
    }
  }

  body.appendParagraph('');

  // Daftar Sudah Selesai
  var hDone = body.appendParagraph('Daftar Siswa Sudah Selesai (' + completedCount + ')');
  hDone.setHeading(DocumentApp.ParagraphHeading.HEADING2);
  hDone.editAsText().setBold(true).setFontSize(12).setForegroundColor('#15803D');

  if (completedStudents.length === 0) {
    body.appendParagraph('Belum ada siswa yang tercatat menyelesaikan tugas ini.').editAsText().setFontSize(9.5).setForegroundColor('#737373');
  } else {
    var dRows = [['No', 'Nama Siswa', 'Waktu Konfirmasi', 'Dicatat Oleh']];
    completedStudents.forEach(function (item, idx) {
      dRows.push([
        String(idx + 1),
        item.student.name,
        formatReadableJakarta_(item.status.completedAt),
        item.status.markedBy || '-',
      ]);
    });
    var dTable = body.appendTable(dRows);
    dTable.setBorderColor('#E5E5E5');
    styleTableHeaderRow_(dTable.getRow(0));
    for (var dr = 1; dr < dTable.getNumRows(); dr++) {
      styleDataRow_(dTable.getRow(dr), dr % 2 === 0);
    }
  }

  doc.saveAndClose();

  var pdfName =
    'Rekap_' +
    sanitizeFilenamePart_(subjectInfo.code || subjectInfo.name) +
    '_' +
    sanitizeFilenamePart_(task.title) +
    '_' +
    dateStr +
    '.pdf';

  var tempDocFile = DriveApp.getFileById(doc.getId());
  var pdfBlob = tempDocFile.getAs('application/pdf').setName(pdfName);
  var pdfFile = info.pdfFolder.createFile(pdfBlob);
  pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  tempDocFile.setTrashed(true);

  var base64Pdf = Utilities.base64Encode(pdfBlob.getBytes());

  appendLog_(
    ss,
    payload.actorAdminId,
    'EXPORT_TASK_PDF',
    taskId,
    '',
    'Membuat laporan PDF tugas: ' + pdfName
  );

  return {
    fileId: pdfFile.getId(),
    fileName: pdfFile.getName(),
    driveUrl: pdfFile.getUrl(),
    base64Pdf: base64Pdf,
    createdAt: nowJakarta_(),
  };
}

function handleExportAllTasksPdf_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var className = String(payload.className || 'Kelas');
  var subjectMap = payload.subjectMap || {};
  var teacherMap = payload.teacherMap || {};
  var students = Array.isArray(payload.students) ? payload.students : [];

  var allTasks = readSheetObjects_(ss, SHEETS.TASKS).filter(function (t) {
    return t.status !== 'Archived';
  });
  var allStatuses = readSheetObjects_(ss, SHEETS.TASK_STATUS);

  var statusMap = {};
  allStatuses.forEach(function (st) {
    if (!statusMap[st.taskId]) statusMap[st.taskId] = {};
    statusMap[st.taskId][st.studentId] = st;
  });

  var activeCount = 0;
  var fullCompleteCount = 0;
  var incompleteCount = 0;

  var taskSummaries = allTasks.map(function (t) {
    var tStatusMap = statusMap[t.taskId] || {};
    var done = 0;
    var pendingNames = [];
    students.forEach(function (s) {
      var rec = tStatusMap[s.id];
      if (rec && rec.completionStatus === 'Completed') {
        done++;
      } else {
        pendingNames.push(s.name);
      }
    });
    var total = students.length;
    var pct = total > 0 ? Math.round((done / total) * 100) : 0;
    if (t.status === 'Active') activeCount++;
    if (total > 0 && done === total) {
      fullCompleteCount++;
    } else {
      incompleteCount++;
    }
    return {
      task: t,
      done: done,
      pending: total - done,
      total: total,
      pct: pct,
      pendingNames: pendingNames,
    };
  });

  var dateStr = todayDateJakarta_();
  var doc = DocumentApp.create('TEMP_ALL_PDF_' + Date.now());
  var body = doc.getBody();
  body.setPageWidth(595.27);
  body.setPageHeight(841.89);
  body.setMarginTop(42);
  body.setMarginBottom(42);
  body.setMarginLeft(42);
  body.setMarginRight(42);

  var header = doc.addHeader();
  header
    .appendParagraph('SMK Telkom Malang · ' + className + ' — Rekapitulasi Seluruh Tugas')
    .setAlignment(DocumentApp.HorizontalAlignment.RIGHT)
    .editAsText()
    .setFontSize(8)
    .setForegroundColor('#737373');

  var footer = doc.addFooter();
  footer
    .appendParagraph('Class Task Tracker · SMK Telkom Malang · ' + formatReadableJakarta_(nowJakarta_()))
    .setAlignment(DocumentApp.HorizontalAlignment.CENTER)
    .editAsText()
    .setFontSize(8)
    .setForegroundColor('#737373');

  var titlePara = body.appendParagraph('LAPORAN REKAPITULASI SELURUH TUGAS');
  titlePara.setHeading(DocumentApp.ParagraphHeading.HEADING1);
  titlePara.editAsText().setBold(true).setFontSize(16).setForegroundColor('#D71920');

  body
    .appendParagraph('SMK Telkom Malang · ' + className + ' · Tanggal Laporan: ' + formatReadableJakarta_(nowJakarta_()))
    .editAsText()
    .setFontSize(9.5)
    .setForegroundColor('#737373');
  body.appendParagraph('');

  var summaryTable = body.appendTable([
    ['Total Tugas (Non-Arsip)', 'Tugas Aktif', 'Tuntas 100%', 'Belum Tuntas'],
    [String(allTasks.length), String(activeCount), String(fullCompleteCount), String(incompleteCount)],
  ]);
  summaryTable.setBorderColor('#E5E5E5');
  styleTableHeaderRow_(summaryTable.getRow(0));
  for (var c = 0; c < 4; c++) {
    var cell = summaryTable.getRow(1).getCell(c);
    cell.setBackgroundColor('#F7F7F8');
    cell.getChild(0).asParagraph().editAsText().setBold(true).setFontSize(11).setForegroundColor('#171717');
  }

  body.appendParagraph('');

  var hTable = body.appendParagraph('Ringkasan Ketuntasan Setiap Tugas');
  hTable.setHeading(DocumentApp.ParagraphHeading.HEADING2);
  hTable.editAsText().setBold(true).setFontSize(12).setForegroundColor('#171717');

  if (taskSummaries.length === 0) {
    body.appendParagraph('Belum ada tugas yang tercatat di Google Sheets.').editAsText().setFontSize(9.5);
  } else {
    var tableRows = [['No', 'Tugas', 'Mapel', 'Guru', 'Deadline', 'Tuntas']];
    taskSummaries.forEach(function (item, idx) {
      var sub = subjectMap[item.task.subjectId] || { code: item.task.subjectId, name: item.task.subjectId };
      var tch = teacherMap[item.task.teacherId] || item.task.teacherId;
      tableRows.push([
        String(idx + 1),
        item.task.title,
        sub.code || sub.name,
        tch,
        formatReadableJakarta_(item.task.deadline),
        item.done + '/' + item.total + ' (' + item.pct + '%)',
      ]);
    });
    var tTable = body.appendTable(tableRows);
    tTable.setBorderColor('#E5E5E5');
    styleTableHeaderRow_(tTable.getRow(0));
    for (var tr = 1; tr < tTable.getNumRows(); tr++) {
      styleDataRow_(tTable.getRow(tr), tr % 2 === 0);
    }

    body.appendParagraph('');

    var hDetail = body.appendParagraph('Rincian Siswa Belum Selesai Per Tugas');
    hDetail.setHeading(DocumentApp.ParagraphHeading.HEADING2);
    hDetail.editAsText().setBold(true).setFontSize(12).setForegroundColor('#B5121B');

    taskSummaries.forEach(function (item, idx) {
      var sub = subjectMap[item.task.subjectId] || { code: item.task.subjectId, name: item.task.subjectId };
      var pTitle = body.appendParagraph(
        (idx + 1) + '. ' + item.task.title + ' (' + (sub.code || sub.name) + ') — ' + item.pct + '% tuntas'
      );
      pTitle.editAsText().setBold(true).setFontSize(10).setForegroundColor('#171717');
      if (item.pendingNames.length === 0) {
        body.appendParagraph('   Semua siswa sudah menyelesaikan tugas ini.').editAsText().setFontSize(9).setForegroundColor('#15803D');
      } else {
        body
          .appendParagraph('   Belum selesai (' + item.pendingNames.length + '): ' + item.pendingNames.join(', '))
          .editAsText()
          .setFontSize(9)
          .setForegroundColor('#D71920');
      }
    });
  }

  doc.saveAndClose();

  var pdfName = 'Rekap_Semua_Tugas_' + sanitizeFilenamePart_(className) + '_' + dateStr + '.pdf';
  var tempDocFile = DriveApp.getFileById(doc.getId());
  var pdfBlob = tempDocFile.getAs('application/pdf').setName(pdfName);
  var pdfFile = info.pdfFolder.createFile(pdfBlob);
  pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  tempDocFile.setTrashed(true);

  var base64Pdf = Utilities.base64Encode(pdfBlob.getBytes());

  appendLog_(
    ss,
    payload.actorAdminId,
    'EXPORT_ALL_PDF',
    '',
    '',
    'Membuat laporan PDF seluruh tugas: ' + pdfName
  );

  return {
    fileId: pdfFile.getId(),
    fileName: pdfFile.getName(),
    driveUrl: pdfFile.getUrl(),
    base64Pdf: base64Pdf,
    createdAt: nowJakarta_(),
  };
}

/* --------------------------------------------------------------------------
 * ACTIVITY LOGS
 * -------------------------------------------------------------------------- */

function handleGetActivityLogs_(payload) {
  var info = ensureInitialized_();
  var ss = info.spreadsheet;
  var logs = readSheetObjects_(ss, SHEETS.ACTIVITY_LOGS).map(stripInternalRow_);
  logs.reverse();
  var limit = Number(payload && payload.limit) || 200;
  return logs.slice(0, limit);
}
