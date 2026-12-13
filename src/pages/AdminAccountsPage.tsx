import { useEffect, useState } from 'react';
import {
  Database,
  ExternalLink,
  HardDriveDownload,
  KeyRound,
  Mail,
  Plus,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { AvatarUpload } from '../components/AvatarUpload';
import {
  createAdminUserAccount,
  fetchAdminUsers,
  sendPasswordResetEmail,
  updateAdminProfile,
  updateOwnPassword,
} from '../services/authService';
import { createDatabaseBackupInStorage } from '../services/storageService';
import type {
  AdminRole,
  AdminUserPublic,
  BackupResult,
  SupabaseConnectionStatus,
} from '../types';
import { formatShortDateTime, safeHttpUrl } from '../utils/format';

interface AdminAccountsPageProps {
  currentAdmin: AdminUserPublic;
  connection: SupabaseConnectionStatus | null;
  onCurrentAdminUpdated: (updated: AdminUserPublic) => void;
  onOpenConnectionGuide: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminAccountsPage({
  currentAdmin,
  connection,
  onCurrentAdminUpdated,
  onOpenConnectionGuide,
  onSuccess,
  onError,
}: AdminAccountsPageProps) {
  const isSuperAdmin = currentAdmin.role === 'SUPER_ADMIN';

  const [users, setUsers] = useState<AdminUserPublic[]>([]);
  const [loading, setLoading] = useState(isSuperAdmin);

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<AdminRole>('SECRETARY');
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);

  const [ownNewPassword, setOwnNewPassword] = useState('');
  const [savingOwnPassword, setSavingOwnPassword] = useState(false);

  const [sendingResetId, setSendingResetId] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [lastBackup, setLastBackup] = useState<BackupResult | null>(null);

  const loadUsers = async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    try {
      const list = await fetchAdminUsers();
      setUsers(list);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat daftar akun admin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) {
      loadUsers();
    }
  }, [isSuperAdmin]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await createAdminUserAccount({
        email,
        username,
        fullName,
        role,
        password,
      });
      setUsers((prev) => [...prev, res.user]);
      setEmail('');
      setUsername('');
      setFullName('');
      setPassword('');
      setRole('SECRETARY');
      onSuccess(res.note);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menambahkan akun pengelola.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (user: AdminUserPublic) => {
    try {
      const updated = await updateAdminProfile(
        user.adminId,
        { isActive: !user.isActive },
        currentAdmin
      );
      setUsers((prev) => prev.map((u) => (u.adminId === user.adminId ? updated : u)));
      onSuccess(`Akun @${user.username} ${updated.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    }
  };

  const handleToggleRole = async (user: AdminUserPublic) => {
    const nextRole: AdminRole = user.role === 'SUPER_ADMIN' ? 'SECRETARY' : 'SUPER_ADMIN';
    try {
      const updated = await updateAdminProfile(user.adminId, { role: nextRole }, currentAdmin);
      setUsers((prev) => prev.map((u) => (u.adminId === user.adminId ? updated : u)));
      onSuccess(`Role @${user.username} diubah menjadi ${updated.role}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengubah role akun.');
    }
  };

  const handleSendResetEmail = async (user: AdminUserPublic) => {
    setSendingResetId(user.adminId);
    try {
      await sendPasswordResetEmail(user.email);
      onSuccess(`Link reset password dikirim ke email ${user.email}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengirim email reset password.');
    } finally {
      setSendingResetId(null);
    }
  };

  const handleOwnPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOwnPassword(true);
    try {
      await updateOwnPassword(ownNewPassword, currentAdmin);
      setOwnNewPassword('');
      onSuccess('Password akun Anda berhasil diperbarui.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memperbarui password.');
    } finally {
      setSavingOwnPassword(false);
    }
  };

  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const backup = await createDatabaseBackupInStorage(currentAdmin);
      setLastBackup(backup);
      onSuccess(`Backup database "${backup.fileName}" tersimpan di bucket privat Supabase Storage.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membuat backup database.');
    } finally {
      setBackingUp(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
          {isSuperAdmin ? 'Manajemen Akun Pengelola & Backup Data' : 'Profil & Keamanan Akun'}
        </h1>
        <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
          {isSuperAdmin
            ? 'Kelola foto profil, otorisasi sekretaris/admin via Supabase Auth, dan backup database PostgreSQL ke Supabase Storage.'
            : 'Kelola foto profil dan perbarui password akun Anda.'}
        </p>
      </div>

      {/* Profil Saya (Foto Profil di Bucket `profile-avatars` & Ganti Password Pribadi) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
          <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
            Foto Profil Saya
          </h2>
          <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
            Unggah, pratinjau, ganti, atau hapus foto profil pada bucket Supabase Storage (profile-avatars, maks 2 MB).
          </p>
          <div className="mt-4">
            <AvatarUpload
              targetUser={currentAdmin}
              actor={currentAdmin}
              onUpdated={(avatarUrl, avatarPath) => {
                const updated = { ...currentAdmin, avatarUrl, avatarPath };
                onCurrentAdminUpdated(updated);
                setUsers((prev) =>
                  prev.map((u) => (u.adminId === currentAdmin.adminId ? updated : u))
                );
              }}
              onSuccess={onSuccess}
              onError={onError}
            />
          </div>
          <div className="mt-4 border-t border-[#E5E5E5] pt-3 text-xs text-[#737373] dark:border-[#333333] dark:text-[#A3A3A3]">
            <span>@{currentAdmin.username}</span> · <span>{currentAdmin.email}</span>
          </div>
        </div>

        <form
          onSubmit={handleOwnPasswordSubmit}
          className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#D71920] dark:text-[#EF4444]" />
            <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
              Perbarui Password Pribadi
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
            Password diperbarui langsung melalui Supabase Auth (minimal 8 karakter).
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-[#171717] dark:text-white">
                Password Baru
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={ownNewPassword}
                onChange={(e) => setOwnNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </div>
            <button
              type="submit"
              disabled={savingOwnPassword}
              className="rounded-lg bg-[#D71920] px-4 py-2 text-xs font-medium text-white hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
            >
              {savingOwnPassword ? 'Menyimpan...' : 'Simpan Password'}
            </button>
          </div>
        </form>
      </div>

      {/* Khusus Super Admin: Status PostgreSQL & Manajemen Akun */}
      {isSuperAdmin && (
        <>
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D71920]/10 text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
                    PostgreSQL Database & Supabase Storage
                  </h2>
                  <p className="text-xs text-[#737373] dark:text-[#A3A3A3]">
                    {connection?.connected
                      ? `Terhubung · ${connection.dbStats?.tasksCount ?? 0} Tugas · ${connection.dbStats?.taskStatusCount ?? 0} Status Siswa · ${connection.dbStats?.activityLogsCount ?? 0} Log`
                      : 'Menunggu sambungan Supabase'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenConnectionGuide}
                  className="rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
                >
                  Supabase Connection
                </button>

                <button
                  type="button"
                  disabled={backingUp || !connection?.connected}
                  onClick={handleBackup}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#333333] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
                >
                  <HardDriveDownload className="h-3.5 w-3.5" />
                  {backingUp ? 'Membuat Backup...' : 'Backup JSON ke Storage'}
                </button>
              </div>
            </div>

            {lastBackup && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <span className="font-medium text-[#171717] dark:text-white">
                  Backup terakhir: <span className="font-mono">{lastBackup.fileName}</span>
                </span>
                {safeHttpUrl(lastBackup.signedUrl) && (
                  <a
                    href={safeHttpUrl(lastBackup.signedUrl)!}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Unduh Backup (Signed URL) <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Form Tambah Admin / Sekretaris */}
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 lg:col-span-4 dark:border-[#333333] dark:bg-[#222222]">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#D71920] dark:text-[#EF4444]" />
                <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
                  Tambah Akun Pengelola
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
                Akun didaftarkan ke Supabase Auth & tabel admin_profiles tanpa memutus sesi Anda.
              </p>

              <form onSubmit={handleCreateUser} className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#171717] dark:text-white">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="sekretaris@smktelkom-mlg.sch.id"
                    className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#171717] dark:text-white">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="sekretaris_kelas"
                    className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#171717] dark:text-white">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama Sekretaris"
                    className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#171717] dark:text-white">
                    Role / Hak Akses
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as AdminRole)}
                    className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
                  >
                    <option value="SECRETARY">Sekretaris (Manajemen Tugas & Checklist)</option>
                    <option value="SUPER_ADMIN">Super Admin (Akses Penuh)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#171717] dark:text-white">
                    Password Awal (Min. 8 karakter) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D71920] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
                >
                  <Plus className="h-4 w-4" />
                  {creating ? 'Mendaftarkan...' : 'Buat Akun Admin'}
                </button>
              </form>
            </div>

            {/* Daftar Akun Admin */}
            <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white lg:col-span-8 dark:border-[#333333] dark:bg-[#222222]">
              <div className="border-b border-[#E5E5E5] px-5 py-4 dark:border-[#333333]">
                <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
                  Daftar Akun Terdaftar
                </h2>
              </div>

              {loading ? (
                <div className="p-10 text-center text-sm text-[#737373] dark:text-[#A3A3A3]">
                  Memuat daftar admin...
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E5E5E5] bg-[#F7F7F8] text-xs font-medium text-[#737373] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3]">
                      <tr>
                        <th className="px-5 py-3">Pengguna</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Login Terakhir</th>
                        <th className="px-5 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5] dark:divide-[#333333]">
                      {users.map((user) => {
                        const isSelf = user.adminId === currentAdmin.adminId;
                        const userAvatar = safeHttpUrl(user.avatarUrl);
                        return (
                          <tr key={user.adminId} className="hover:bg-[#F7F7F8] dark:hover:bg-[#1B1B1B]">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2.5">
                                {userAvatar ? (
                                  <img
                                    src={userAvatar}
                                    alt={user.fullName}
                                    className="h-8 w-8 rounded-full border border-[#E5E5E5] object-cover dark:border-[#333333]"
                                  />
                                ) : (
                                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F7F7F8] text-xs font-semibold text-[#171717] dark:bg-[#1B1B1B] dark:text-white">
                                    {user.fullName.slice(0, 1).toUpperCase()}
                                  </div>
                                )}
                                <div>
                                  <div className="font-medium text-[#171717] dark:text-white">
                                    {user.fullName}
                                  </div>
                                  <div className="font-mono text-xs text-[#737373] dark:text-[#A3A3A3]">
                                    @{user.username} · {user.email}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-xs font-medium text-[#171717] dark:text-white">
                              {user.role === 'SUPER_ADMIN' ? (
                                <span className="inline-flex items-center gap-1 text-[#D71920] dark:text-[#EF4444]">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  Super Admin
                                </span>
                              ) : (
                                'Sekretaris'
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-xs font-medium">
                              <span
                                className={
                                  user.isActive
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-[#D71920] dark:text-[#EF4444]'
                                }
                              >
                                {user.isActive ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#737373] dark:text-[#A3A3A3]">
                              {user.lastLoginAt ? formatShortDateTime(user.lastLoginAt) : 'Belum pernah'}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                <button
                                  type="button"
                                  disabled={sendingResetId === user.adminId}
                                  onClick={() => handleSendResetEmail(user)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
                                >
                                  <Mail className="h-3 w-3" />
                                  {sendingResetId === user.adminId ? 'Mengirim...' : 'Kirim Reset Email'}
                                </button>
                                {!isSelf && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleRole(user)}
                                      className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
                                    >
                                      {user.role === 'SUPER_ADMIN' ? 'Jadikan Sekretaris' : 'Jadikan Super Admin'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleActive(user)}
                                      className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
                                    >
                                      {user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
