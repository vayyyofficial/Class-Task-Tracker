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
