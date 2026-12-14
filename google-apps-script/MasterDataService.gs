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
