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
