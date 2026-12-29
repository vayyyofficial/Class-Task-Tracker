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
