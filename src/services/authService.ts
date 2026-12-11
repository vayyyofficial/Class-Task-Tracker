import {
  createEphemeralAuthClient,
  formatSupabaseError,
  getSupabaseClient,
  isSupabaseConfigured,
} from '../lib/supabase';
import type { AdminRole, AdminUserPublic, AuthSessionState } from '../types';
import {
  validateAdminRole,
  validateEmail,
  validateFullName,
  validatePassword,
  validateUsername,
} from '../utils/validation';
import { recordActivityLog } from './activityLogService';

interface AdminProfileRow {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: AdminRole;
  avatar_url: string;
  avatar_path: string;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
  created_by: string | null;
}

function mapAdminProfile(row: AdminProfileRow): AdminUserPublic {
  return {
    adminId: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    avatarUrl: row.avatar_url || '',
    avatarPath: row.avatar_path || '',
    isActive: row.is_active,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at || '',
    createdBy: row.created_by || '',
  };
}

export async function getAuthSessionState(): Promise<AuthSessionState> {
  if (!isSupabaseConfigured()) {
    return { authenticated: false, needsBootstrap: false, admin: null };
  }

  const supabase = getSupabaseClient();

  let needsBootstrap = false;
  try {
    const { data: stateData } = await supabase.rpc('get_auth_state');
    if (stateData && typeof stateData === 'object' && 'needs_bootstrap' in stateData) {
      needsBootstrap = Boolean((stateData as { needs_bootstrap?: boolean }).needs_bootstrap);
    }
  } catch {
    needsBootstrap = false;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    return { authenticated: false, needsBootstrap, admin: null };
  }

  const { data: profileRow, error } = await supabase
    .from('admin_profiles')
    .select('*')
    .eq('id', session.user.id)
    .maybeSingle();

  if (error) {
    return { authenticated: false, needsBootstrap, admin: null };
  }

  if (!profileRow) {
    // Jika user sudah login Supabase Auth saat tabel admin_profiles masih kosong,
    // izinkan mereka menyelesaikan bootstrap Super Admin pertama.
    return {
      authenticated: false,
      needsBootstrap,
      admin: null,
      pendingProfileActivation: needsBootstrap,
      pendingEmail: session.user.email || null,
    };
  }

  const mapped = mapAdminProfile(profileRow as AdminProfileRow);
  if (!mapped.isActive) {
    await supabase.auth.signOut().catch(() => undefined);
    return { authenticated: false, needsBootstrap: false, admin: null };
  }

  return {
    authenticated: true,
    needsBootstrap: false,
    admin: mapped,
  };
}

export async function bootstrapFirstSuperAdmin(params: {
  email: string;
  username: string;
  fullName: string;
  password: string;
}): Promise<{
  admin: AdminUserPublic | null;
  requiresEmailConfirmation: boolean;
  message: string;
}> {
  const email = validateEmail(params.email);
  const username = validateUsername(params.username);
  const fullName = validateFullName(params.fullName);
  validatePassword(params.password);

  const supabase = getSupabaseClient();

  // Cek apakah user sudah memiliki sesi aktif (misal baru selesai konfirmasi email)
  const {
    data: { session: existingSession },
  } = await supabase.auth.getSession();

  let activeSession = existingSession;

  if (!activeSession) {
    const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
      email,
      password: params.password,
      options: {
        data: { username, full_name: fullName },
      },
    });

    if (signUpErr) {
      throw new Error(formatSupabaseError(signUpErr, 'Gagal mendaftarkan Super Admin di Supabase Auth.'));
    }

    if (!signUpData.session) {
      return {
        admin: null,
        requiresEmailConfirmation: true,
        message:
          'Akun Supabase Auth berhasil dibuat. Silakan klik link verifikasi di email Anda (atau matikan "Confirm email" di Supabase Auth -> Providers -> Email), lalu login kembali untuk mengaktifkan akses Super Admin.',
      };
    }

    activeSession = signUpData.session;
  }

  const { data: profileData, error: rpcError } = await supabase.rpc('bootstrap_first_super_admin', {
    p_username: username,
    p_full_name: fullName,
  });

  if (rpcError || !profileData) {
    throw new Error(formatSupabaseError(rpcError, 'Gagal mengaktifkan profil Super Admin pertama.'));
  }

  return {
    admin: mapAdminProfile(profileData as AdminProfileRow),
    requiresEmailConfirmation: false,
    message: 'Super Admin pertama berhasil diaktivasi.',
  };
}

export async function loginAdmin(params: {
  email: string;
  password: string;
  bootstrapUsername?: string;
  bootstrapFullName?: string;
}): Promise<AdminUserPublic> {
  const email = validateEmail(params.email);
  if (!params.password) {
    throw new Error('Password wajib diisi.');
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: params.password,
  });

  if (error || !data.user) {
    throw new Error(formatSupabaseError(error, 'Email atau password salah.'));
  }

  const { data: profileRow, error: profileErr } = await supabase
    .from('admin_profiles')
    .select('*')
    .eq('id', data.user.id)
    .maybeSingle();

  if (profileErr) {
    await supabase.auth.signOut().catch(() => undefined);
    throw new Error(formatSupabaseError(profileErr, 'Gagal membaca profil admin.'));
  }

  if (!profileRow) {
    // Cek apakah ini Super Admin pertama yang baru selesai verifikasi email
    const { data: authState } = await supabase.rpc('get_auth_state');
    const needsBootstrap = Boolean((authState as { needs_bootstrap?: boolean } | null)?.needs_bootstrap);

    if (needsBootstrap) {
      const meta = (data.user.user_metadata || {}) as { username?: string; full_name?: string };
      const fallbackUsername =
        params.bootstrapUsername ||
        meta.username ||
        email.split('@')[0].replace(/[^a-z0-9_.-]/gi, '_').slice(0, 24) ||
        'superadmin';
      const fallbackFullName = params.bootstrapFullName || meta.full_name || 'Super Admin Kelas';

      const { data: bootstrapped, error: bootErr } = await supabase.rpc(
        'bootstrap_first_super_admin',
        {
          p_username: validateUsername(fallbackUsername),
          p_full_name: validateFullName(fallbackFullName),
        }
      );

      if (bootErr || !bootstrapped) {
        await supabase.auth.signOut().catch(() => undefined);
        throw new Error(formatSupabaseError(bootErr, 'Gagal menyelesaikan aktivasi Super Admin pertama.'));
      }
      return mapAdminProfile(bootstrapped as AdminProfileRow);
    }

    await supabase.auth.signOut().catch(() => undefined);
    throw new Error('Akun email Anda belum terdaftar sebagai pengelola kelas. Hubungi Super Admin.');
  }

  const admin = mapAdminProfile(profileRow as AdminProfileRow);
  if (!admin.isActive) {
    await supabase.auth.signOut().catch(() => undefined);
    throw new Error('Akun pengelola ini telah dinonaktifkan oleh Super Admin.');
  }

  try {
    await supabase.rpc('record_admin_login');
  } catch {
    // Non-blocking login audit update
  }
  return admin;
}

export async function logoutAdmin(): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = getSupabaseClient();
  await supabase.auth.signOut();
}

export async function sendPasswordResetEmail(emailInput: string): Promise<void> {
  const email = validateEmail(emailInput);
  const supabase = getSupabaseClient();
  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;

  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal mengirim email reset password.'));
  }
}

export async function updateOwnPassword(newPassword: string, actor: AdminUserPublic): Promise<void> {
  validatePassword(newPassword);
  const supabase = getSupabaseClient();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal memperbarui password Anda.'));
  }

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'CHANGE_OWN_PASSWORD',
    description: `Memperbarui password akun @${actor.username}.`,
  });
}

export async function fetchAdminUsers(): Promise<AdminUserPublic[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('admin_profiles')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal mengambil daftar akun pengelola.'));
  }

  return ((data || []) as AdminProfileRow[]).map(mapAdminProfile);
}

export async function createAdminUserAccount(params: {
  email: string;
  username: string;
  fullName: string;
  role: AdminRole;
  password: string;
}): Promise<{ user: AdminUserPublic; note: string }> {
  const email = validateEmail(params.email);
  const username = validateUsername(params.username);
  const fullName = validateFullName(params.fullName);
  const role = validateAdminRole(params.role);
  validatePassword(params.password);

  // Gunakan klien auth ephemeral agar sesi Super Admin tidak tergeser saat signUp
  const ephemeral = createEphemeralAuthClient();
  const { data: signUpData, error: signUpErr } = await ephemeral.auth.signUp({
    email,
    password: params.password,
    options: {
      data: { username, full_name: fullName },
    },
  });

  if (signUpErr || !signUpData.user) {
    throw new Error(
      formatSupabaseError(signUpErr, 'Gagal mendaftarkan email ke Supabase Auth.')
    );
  }

  // Supabase Auth mengembalikan identities: [] jika email sudah terdaftar sebelumnya
  if (Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
    throw new Error('Alamat email tersebut sudah terdaftar di Supabase Auth.');
  }

  const supabase = getSupabaseClient();
  const { data: profileData, error: rpcErr } = await supabase.rpc(
    'create_admin_profile_by_super_admin',
    {
      p_user_id: signUpData.user.id,
      p_username: username,
      p_email: email,
      p_full_name: fullName,
      p_role: role,
    }
  );

  if (rpcErr || !profileData) {
    throw new Error(
      formatSupabaseError(rpcErr, 'Gagal menyimpan profil pengelola ke database.')
    );
  }

  const created = mapAdminProfile(profileData as AdminProfileRow);
  const needsVerify = !signUpData.session;
  return {
    user: created,
    note: needsVerify
      ? `Akun ${created.username} dibuat. Jika "Confirm email" aktif di Supabase, minta pemilik akun klik tautan verifikasi di email ${created.email}.`
      : `Akun ${created.role} "@${created.username}" siap digunakan.`,
  };
}

export async function updateAdminProfile(
  adminId: string,
  payload: { fullName?: string; role?: AdminRole; isActive?: boolean },
  actor: AdminUserPublic
): Promise<AdminUserPublic> {
  const supabase = getSupabaseClient();
  const updates: Record<string, unknown> = {};

  if (payload.fullName !== undefined) {
    updates.full_name = validateFullName(payload.fullName);
  }
  if (payload.role !== undefined) {
    updates.role = validateAdminRole(payload.role);
  }
  if (payload.isActive !== undefined) {
    if (adminId === actor.adminId && payload.isActive === false) {
      throw new Error('Anda tidak dapat menonaktifkan akun Anda sendiri.');
    }
    updates.is_active = payload.isActive;
  }

  const { data, error } = await supabase
    .from('admin_profiles')
    .update(updates)
    .eq('id', adminId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Gagal memperbarui akun pengelola.'));
  }

  const updated = mapAdminProfile(data as AdminProfileRow);

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'UPDATE_ADMIN',
    description: `Memperbarui akun @${updated.username} (Role: ${updated.role}, Aktif: ${updated.isActive ? 'Ya' : 'Tidak'}).`,
  });

  return updated;
}
