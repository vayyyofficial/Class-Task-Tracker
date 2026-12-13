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
