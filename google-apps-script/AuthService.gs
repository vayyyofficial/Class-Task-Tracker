/**
 * AuthService.gs — Manajemen Akun Pengelola pada Sheet `Admins`
 * Hashing password (scrypt) dan penandatanganan token sesi dilakukan di Node.js/Netlify backend.
 */

function sanitizeAdminPublic_(row) {
  return {
    adminId: String(row.adminId || ''),
    username: String(row.username || ''),
    email: String(row.email || ''),
    fullName: String(row.fullName || ''),
    role: row.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY',
    avatarUrl: String(row.avatarUrl || ''),
    isActive: row.isActive === true || String(row.isActive).toUpperCase() === 'TRUE',
    createdAt: String(row.createdAt || ''),
    lastLoginAt: String(row.lastLoginAt || ''),
    createdBy: String(row.createdBy || ''),
    mustChangePassword: row.mustChangePassword === true || String(row.mustChangePassword).toUpperCase() === 'TRUE',
  };
}

function listAdminsPublic_() {
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  return rows.map(sanitizeAdminPublic_);
}

function countAdmins_() {
  return readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS).length;
}

function findAdminForAuth_(identifier) {
  var clean = String(identifier || '').trim().toLowerCase();
  if (!clean) return null;
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  for (var i = 0; i < rows.length; i++) {
    var email = String(rows[i].email || '').trim().toLowerCase();
    var username = String(rows[i].username || '').trim().toLowerCase();
    if (email === clean || username === clean) {
      return {
        adminId: String(rows[i].adminId || ''),
        username: String(rows[i].username || ''),
        email: String(rows[i].email || ''),
        fullName: String(rows[i].fullName || ''),
        role: rows[i].role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY',
        passwordHash: String(rows[i].passwordHash || ''),
        avatarUrl: String(rows[i].avatarUrl || ''),
        isActive: rows[i].isActive === true || String(rows[i].isActive).toUpperCase() === 'TRUE',
        createdAt: String(rows[i].createdAt || ''),
        lastLoginAt: String(rows[i].lastLoginAt || ''),
        createdBy: String(rows[i].createdBy || ''),
        mustChangePassword: rows[i].mustChangePassword === true || String(rows[i].mustChangePassword).toUpperCase() === 'TRUE',
      };
    }
  }
  return null;
}

function findAdminByIdPublic_(adminId) {
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].adminId) === String(adminId)) {
      return sanitizeAdminPublic_(rows[i]);
    }
  }
  return null;
}

function createAdminRecord_(payload) {
  if (payload.role === 'SUPER_ADMIN' && payload.isBootstrap !== true) {
    throw new Error('Super Admin hanya dapat dibuat melalui bootstrap pertama.');
  }
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  var emailClean = String(payload.email || '').trim().toLowerCase();
  var usernameClean = String(payload.username || '').trim().toLowerCase();

  for (var i = 0; i < rows.length; i++) {
    if (emailClean && String(rows[i].email || '').trim().toLowerCase() === emailClean) {
      throw new Error('Email sudah terdaftar pada sheet Admins.');
    }
    if (String(rows[i].username || '').trim().toLowerCase() === usernameClean) {
      throw new Error('Username sudah terdaftar pada sheet Admins.');
    }
  }

  var record = {
    adminId: generateId_('ADM'),
    username: usernameClean,
    email: emailClean,
    fullName: String(payload.fullName || '').trim(),
    role: payload.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY',
    passwordHash: String(payload.passwordHash || ''),
    avatarUrl: String(payload.avatarUrl || ''),
    isActive: payload.isActive !== false,
    createdAt: nowIso_(),
    lastLoginAt: payload.lastLoginAt || '',
    createdBy: String(payload.createdBy || 'SYSTEM'),
    mustChangePassword: payload.mustChangePassword === true,
  };

  appendSheetObject_(CTT_CONFIG.SHEETS.ADMINS, record);

  recordActivityLog_({
    adminId: payload.actorId || record.adminId,
    adminName: payload.actorName || record.fullName,
    action: payload.isBootstrap ? 'BOOTSTRAP_SUPER_ADMIN' : 'CREATE_ADMIN',
    description: 'Mendaftarkan pengelola @' + record.username + ' (' + record.role + ')',
  });

  return sanitizeAdminPublic_(record);
}

function createInitialSuperAdmin_(payload) {
  var record = withScriptLock_(function () {
    if (countAdmins_() !== 0) {
      throw new Error('Akun pengelola sudah terdaftar. Bootstrap Super Admin hanya dapat dilakukan sekali.');
    }
    var initial = {
      adminId: generateId_('ADM'),
      username: 'kajenter.35',
    email: '',
      fullName: 'Kajenter',
      role: 'SUPER_ADMIN',
      passwordHash: String(payload.passwordHash || ''),
      avatarUrl: '',
      isActive: true,
      createdAt: nowIso_(),
      lastLoginAt: payload.lastLoginAt || '',
      createdBy: 'BOOTSTRAP',
    mustChangePassword: false,
    };
    getSheetOrThrow_(CTT_CONFIG.SHEETS.ADMINS).appendRow(
      CTT_CONFIG.HEADERS.Admins.map(function (key) { return initial[key] || ''; })
    );
    return initial;
  });
  recordActivityLog_({
    adminId: record.adminId,
    adminName: record.fullName,
    action: 'BOOTSTRAP_SUPER_ADMIN',
    description: 'Mendaftarkan akun Super Admin utama @' + record.username,
  });
  return sanitizeAdminPublic_(record);
}

/**
 * One-time, idempotent migration of the currently authenticated primary admin.
 * This edits only identity columns; the adminId, passwordHash, status and history remain intact.
 */
function migratePrimarySuperAdmin_(payload, actor) {
  var migratedAdminId = String(payload.adminId || '').trim();
  var result = withScriptLock_(function () {
    var adminId = migratedAdminId;
    if (!adminId || !actor || String(actor.adminId || '') !== adminId) {
      throw new Error('Migrasi hanya dapat dijalankan oleh akun Super Admin yang sedang login.');
    }

    var sheet = getSheetOrThrow_(CTT_CONFIG.SHEETS.ADMINS);
    var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
    var superAdmins = rows.filter(function (row) {
      return String(row.role || '').toUpperCase() === 'SUPER_ADMIN';
    });
    if (superAdmins.length !== 1 || String(superAdmins[0].adminId || '') !== adminId) {
      throw new Error('Migrasi dihentikan: harus ada tepat satu akun Super Admin dan akun itu harus sedang login. Tidak ada data yang diubah.');
    }
    var target = superAdmins[0];
    var isActive = target.isActive === true || String(target.isActive).toUpperCase() === 'TRUE';
    if (!isActive) throw new Error('Migrasi dihentikan: akun Super Admin tidak aktif.');

    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].adminId || '') !== adminId &&
          String(rows[i].username || '').trim().toLowerCase() === 'kajenter.35') {
        throw new Error('Migrasi dihentikan: username kajenter.35 sudah dipakai akun lain. Tidak ada data yang diubah.');
      }
    }

    var alreadyCanonical =
      String(target.username || '').trim().toLowerCase() === 'kajenter.35' &&
      String(target.fullName || '').trim() === 'Kajenter' &&
      !String(target.email || '').trim();
    if (alreadyCanonical) {
      return { migrated: false, admin: sanitizeAdminPublic_(target) };
    }

    var headers = CTT_CONFIG.HEADERS.Admins;
    var rowNumber = Number(target._rowNumber);
    if (!rowNumber || rowNumber < 2) throw new Error('Migrasi tidak dilakukan: baris akun tidak valid.');
    var nextRecord = Object.assign({}, target, {
      username: 'kajenter.35',
      fullName: 'Kajenter',
      email: '',
    });
    sheet.getRange(rowNumber, 1, 1, headers.length).setValues([
      headers.map(function (key) {
        var value = nextRecord[key];
        return value === undefined || value === null ? '' : value;
      }),
    ]);
    return { migrated: true, admin: sanitizeAdminPublic_(nextRecord) };
  });
  if (result.migrated) {
    try {
      recordActivityLog_({
        adminId: migratedAdminId,
        adminName: 'Kajenter',
        action: 'MIGRATE_PRIMARY_SUPER_ADMIN',
        description: 'Memperbarui identitas akun Super Admin utama; ID akun dan hash password dipertahankan.',
      });
      result.activityLogRecorded = true;
    } catch (_logError) {
      result.activityLogRecorded = false;
    }
  }
  return result;
}

function updateAdminRecord_(adminId, patch, actor) {
  var existingAdmin = null;
  var adminRows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  for (var a = 0; a < adminRows.length; a++) {
    if (String(adminRows[a].adminId) === String(adminId)) {
      existingAdmin = adminRows[a];
      break;
    }
  }
  if (existingAdmin && existingAdmin.role === 'SUPER_ADMIN' &&
      ((patch.hasOwnProperty('isActive') && patch.isActive === false) ||
       (patch.hasOwnProperty('role') && patch.role !== 'SUPER_ADMIN'))) {
    throw new Error('Identitas dan hak akses Super Admin utama tidak dapat diubah dari panel ini.');
  }
  var allowedPatch = {};
  if (patch.hasOwnProperty('fullName')) allowedPatch.fullName = String(patch.fullName || '').trim();
  if (patch.hasOwnProperty('role')) {
    allowedPatch.role = patch.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY';
  }
  if (patch.hasOwnProperty('isActive')) allowedPatch.isActive = Boolean(patch.isActive);
  if (patch.hasOwnProperty('avatarUrl')) allowedPatch.avatarUrl = String(patch.avatarUrl || '');
  if (patch.hasOwnProperty('passwordHash')) allowedPatch.passwordHash = String(patch.passwordHash || '');
  if (patch.hasOwnProperty('lastLoginAt')) allowedPatch.lastLoginAt = String(patch.lastLoginAt || '');
  if (patch.hasOwnProperty('mustChangePassword')) allowedPatch.mustChangePassword = Boolean(patch.mustChangePassword);

  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.ADMINS, 'adminId', adminId, allowedPatch);
  if (!updated) {
    throw new Error('Akun pengelola tidak ditemukan.');
  }
  if (updated.role === 'SUPER_ADMIN' && !updated.isActive) {
    throw new Error('Super Admin utama tidak dapat dinonaktifkan.');
  }

  if (actor && !patch.hasOwnProperty('lastLoginAt')) {
    recordActivityLog_({
      adminId: actor.adminId,
      adminName: actor.fullName,
      action: 'UPDATE_ADMIN',
      description: 'Memperbarui akun @' + updated.username,
    });
  }

  return sanitizeAdminPublic_(updated);
}

function deleteSecretaryRecord_(adminId, actor) {
  var removed = withScriptLock_(function () {
    if (!actor || !actor.adminId) {
      throw new Error('Hanya Super Admin yang dapat menghapus akun Sekretaris.');
    }
    var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
    var target = rows.filter(function (row) { return String(row.adminId) === String(adminId); })[0];
    if (!target) throw new Error('Akun tidak ditemukan.');
    if (String(target.role).toUpperCase() !== 'SECRETARY') throw new Error('Akun Super Admin tidak dapat dihapus.');
    getSheetOrThrow_(CTT_CONFIG.SHEETS.ADMINS).deleteRow(Number(target._rowNumber));
    return { adminId: String(target.adminId), username: String(target.username || '') };
  });
  recordActivityLog_({ adminId: actor.adminId, adminName: actor.fullName, action: 'DELETE_SECRETARY', description: 'Menghapus akun Sekretaris @' + removed.username + '; riwayat aktivitas tetap disimpan.' });
  return { deleted: true, adminId: removed.adminId };
}
