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
