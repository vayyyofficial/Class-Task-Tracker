/**
 * DriveService.gs — Manajemen Folder, Lampiran Tugas, dan Arsip PDF di Google Drive
 */

function ensureFolderStructure_() {
  var rootId = getProperty_(CTT_CONFIG.PROP_KEYS.DRIVE_FOLDER_ID);
  var rootFolder = null;

  if (rootId) {
    try {
      rootFolder = DriveApp.getFolderById(rootId);
      if (rootFolder.isTrashed()) throw new Error('Folder utama telah berada di Sampah.');
    } catch (_err) {
      throw new Error('DRIVE_FOLDER_ID sudah diatur tetapi tidak dapat dibuka. Operasi dihentikan agar tidak membuat folder baru. Periksa izin dan Script Properties.');
    }
  }

  if (!rootFolder) {
    var existingRoots = DriveApp.getFoldersByName(CTT_CONFIG.DRIVE_ROOT_FOLDER_NAME);
    if (existingRoots.hasNext()) {
      rootFolder = existingRoots.next();
    } else {
      rootFolder = DriveApp.createFolder(CTT_CONFIG.DRIVE_ROOT_FOLDER_NAME);
    }
    setProperty_(CTT_CONFIG.PROP_KEYS.DRIVE_FOLDER_ID, rootFolder.getId());
  }

  var attachmentsFolder = getOrCreateConfiguredSubFolder_(
    CTT_CONFIG.PROP_KEYS.ATTACHMENTS_FOLDER_ID,
    rootFolder,
    CTT_CONFIG.DRIVE_ATTACHMENTS_FOLDER_NAME
  );
  var reportsFolder = getOrCreateConfiguredSubFolder_(
    CTT_CONFIG.PROP_KEYS.REPORTS_FOLDER_ID,
    rootFolder,
    CTT_CONFIG.DRIVE_REPORTS_FOLDER_NAME
  );

  return {
    rootFolderId: rootFolder.getId(),
    rootFolderUrl: rootFolder.getUrl(),
    attachmentsFolderId: attachmentsFolder.getId(),
    reportsFolderId: reportsFolder.getId(),
  };
}

function getOrCreateConfiguredSubFolder_(propertyKey, parentFolder, name) {
  var configuredId = getProperty_(propertyKey);
  if (configuredId) {
    try {
      var configuredFolder = DriveApp.getFolderById(configuredId);
      if (configuredFolder.isTrashed()) throw new Error('Folder telah berada di Sampah.');
      return configuredFolder;
    } catch (_err) {
      throw new Error(propertyKey + ' sudah diatur tetapi folder tidak dapat dibuka. Operasi dihentikan agar tidak mengganti Folder ID atau membuat folder baru.');
    }
  }
  var folder = findOrCreateSubFolder_(parentFolder, name);
  setProperty_(propertyKey, folder.getId());
  return folder;
}

function findOrCreateSubFolder_(parentFolder, name) {
  var iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(name);
}

function uploadBase64FileToDrive_(payload, targetPropKey, fallbackSubfolderName) {
  var folders = ensureFolderStructure_();
  var folderId = getProperty_(targetPropKey) || folders.rootFolderId;
  var folder = DriveApp.getFolderById(folderId);
  if (!folder) {
    folder = findOrCreateSubFolder_(DriveApp.getFolderById(folders.rootFolderId), fallbackSubfolderName);
  }

  var fileName = String(payload.fileName || 'file').replace(/[^a-zA-Z0-9._-]+/g, '-');
  var mimeType = String(payload.mimeType || 'application/octet-stream');
  var base64Data = String(payload.base64Data || '');

  if (!base64Data) {
    throw new Error('Data file (base64Data) kosong.');
  }

  var decoded = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(decoded, mimeType, fileName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return {
    fileId: file.getId(),
    fileName: file.getName(),
    mimeType: file.getMimeType(),
    sizeBytes: file.getSize(),
    url: file.getUrl(),
    downloadUrl: 'https://drive.google.com/uc?export=view&id=' + file.getId(),
  };
}

function uploadTimetableFile_(payload) {
  var folders = ensureFolderStructure_();
  var folderId = getProperty_(CTT_CONFIG.PROP_KEYS.TIMETABLE_FOLDER_ID);
  var folder;
  if (folderId) {
    try {
      folder = DriveApp.getFolderById(folderId);
      if (folder.isTrashed()) throw new Error('Folder berada di Sampah.');
    } catch (_err) {
      throw new Error('TIMETABLE_FOLDER_ID tidak dapat dibuka. Upload dihentikan tanpa membuat folder pengganti.');
    }
  } else {
    folder = findOrCreateSubFolder_(DriveApp.getFolderById(folders.rootFolderId), CTT_CONFIG.DRIVE_TIMETABLE_FOLDER_NAME);
    setProperty_(CTT_CONFIG.PROP_KEYS.TIMETABLE_FOLDER_ID, folder.getId());
  }
  var mimeType = String(payload.mimeType || '');
  if (['image/png', 'image/jpeg', 'image/webp'].indexOf(mimeType) < 0) throw new Error('Format jadwal harus PNG, JPG, JPEG, atau WebP.');
  var data = String(payload.base64Data || '');
  if (!data) throw new Error('File jadwal kosong.');
  var blob = Utilities.newBlob(Utilities.base64Decode(data), mimeType, String(payload.fileName || 'jadwal'));
  var file = folder.createFile(blob);
  return { fileId: file.getId(), fileName: file.getName(), mimeType: file.getMimeType(), sizeBytes: file.getSize() };
}

function deleteDriveFileById_(fileId) {
  var cleanId = String(fileId || '').trim();
  if (!cleanId) return { deleted: false };
  try {
    var file = DriveApp.getFileById(cleanId);
    file.setTrashed(true);
    return { deleted: true, fileId: cleanId };
  } catch (_err) {
    return { deleted: false, fileId: cleanId };
  }
}

function listReportFilesFromDrive_(limit) {
  var folderId = getProperty_(CTT_CONFIG.PROP_KEYS.REPORTS_FOLDER_ID);
  if (!folderId) return [];
  try {
    var folder = DriveApp.getFolderById(folderId);
    var files = folder.getFiles();
    var result = [];
    while (files.hasNext()) {
      var f = files.next();
      if (f.isTrashed()) continue;
      result.push({
        exportId: f.getId(),
        fileId: f.getId(),
        fileName: f.getName(),
        mimeType: f.getMimeType(),
        fileSizeBytes: f.getSize(),
        driveUrl: f.getUrl(),
        createdAt: f.getDateCreated().toISOString(),
      });
    }
    result.sort(function (a, b) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return result.slice(0, limit || 25);
  } catch (_err) {
    return [];
  }
}
