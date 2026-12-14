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
