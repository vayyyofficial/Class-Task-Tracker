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
