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
