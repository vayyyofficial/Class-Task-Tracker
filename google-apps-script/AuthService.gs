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
  var rows = readSheetObjects_(CTT_CONFIG.SHEETS.ADMINS);
  var emailClean = String(payload.email || '').trim().toLowerCase();
  var usernameClean = String(payload.username || '').trim().toLowerCase();

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email || '').trim().toLowerCase() === emailClean) {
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

function updateAdminRecord_(adminId, patch, actor) {
  var allowedPatch = {};
  if (patch.hasOwnProperty('fullName')) allowedPatch.fullName = String(patch.fullName || '').trim();
  if (patch.hasOwnProperty('role')) {
    allowedPatch.role = patch.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SECRETARY';
  }
  if (patch.hasOwnProperty('isActive')) allowedPatch.isActive = Boolean(patch.isActive);
  if (patch.hasOwnProperty('avatarUrl')) allowedPatch.avatarUrl = String(patch.avatarUrl || '');
  if (patch.hasOwnProperty('passwordHash')) allowedPatch.passwordHash = String(patch.passwordHash || '');
  if (patch.hasOwnProperty('lastLoginAt')) allowedPatch.lastLoginAt = String(patch.lastLoginAt || '');

  var updated = updateSheetRowByKey_(CTT_CONFIG.SHEETS.ADMINS, 'adminId', adminId, allowedPatch);
  if (!updated) {
    throw new Error('Akun pengelola tidak ditemukan.');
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
