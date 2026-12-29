import { useEffect, useState } from 'react';
import {
  Database,
  ExternalLink,
  HardDriveDownload,
  KeyRound,
  Plus,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { SkeletonSection, SkeletonTable } from '../../components/ui/Skeleton';
import { databaseRepository } from '../../services/database';
import type {
  AdminUserPublic,
  GoogleWorkspaceConnectionStatus,
  PdfExportResult,
} from '../../types';
import { formatShortDateTime, safeHttpUrl } from '../../utils/format';

interface AdminAccountsPageProps {
  currentAdmin: AdminUserPublic;
  connection: GoogleWorkspaceConnectionStatus | null;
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
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);
  const [migratingIdentity, setMigratingIdentity] = useState(false);

  const [ownFullName, setOwnFullName] = useState(currentAdmin.fullName);
  const [savingProfile, setSavingProfile] = useState(false);

  const [ownCurrentPassword, setOwnCurrentPassword] = useState('');
  const [ownNewPassword, setOwnNewPassword] = useState('');
  const [savingOwnPassword, setSavingOwnPassword] = useState(false);

  const [backingUp, setBackingUp] = useState(false);
  const [lastBackup, setLastBackup] = useState<PdfExportResult | null>(null);

  const loadUsers = async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    try {
      const list = await databaseRepository.fetchAdminUsers();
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
      const res = await databaseRepository.createAdminUserAccount({
        email,
        username,
        fullName,
        role: 'SECRETARY',
        password,
      });
      setUsers((prev) => [...prev, res.user]);
      setEmail('');
      setUsername('');
      setFullName('');
      setPassword('');
      onSuccess(res.note);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menambahkan akun pengelola.');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateOwnProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await databaseRepository.updateAdminProfile(currentAdmin.adminId, {
        fullName: ownFullName.trim(),
      });
      onCurrentAdminUpdated(updated);
      setUsers((prev) => prev.map((u) => (u.adminId === updated.adminId ? updated : u)));
      onSuccess('Profil Anda berhasil diperbarui.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleActive = async (user: AdminUserPublic) => {
    try {
      const updated = await databaseRepository.updateAdminProfile(user.adminId, {
        isActive: !user.isActive,
      });
      setUsers((prev) => prev.map((u) => (u.adminId === user.adminId ? updated : u)));
      onSuccess(`Akun @${user.username} ${updated.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    }
  };

  const handleDeleteSecretary = async (user: AdminUserPublic) => {
    if (user.role !== 'SECRETARY' || user.adminId === currentAdmin.adminId) return;
    if (!window.confirm(`Hapus permanen akun @${user.username}? Log aktivitas dan data tugas tetap dipertahankan.`)) return;
    try {
      await databaseRepository.deleteSecretaryAccount(user.adminId);
      setUsers((previous) => previous.filter((item) => item.adminId !== user.adminId));
      onSuccess(`Akun @${user.username} dihapus. Riwayat aktivitas tetap tersimpan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus akun Sekretaris.');
    }
  };

  const handleMigratePrimarySuperAdmin = async () => {
    const confirmed = window.confirm(
      'Perbarui identitas akun Super Admin yang sedang digunakan menjadi @kajenter.35 / Kajenter tanpa mengubah ID akun atau password?'
    );
    if (!confirmed) return;
    setMigratingIdentity(true);
    try {
      const result = await databaseRepository.migratePrimarySuperAdmin();
      onCurrentAdminUpdated(result.admin);
      setOwnFullName(result.admin.fullName);
      setUsers((previous) => previous.map((user) => user.adminId === result.admin.adminId ? result.admin : user));
      onSuccess(
        result.migrated
          ? result.activityLogRecorded === false
            ? 'Identitas diperbarui. Pencatatan activity log perlu diperiksa.'
            : 'Identitas Super Admin berhasil diperbarui. ID akun dan password tetap sama.'
          : 'Identitas akun sudah sesuai; tidak ada perubahan yang diperlukan.'
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Migrasi identitas Super Admin gagal.');
    } finally {
      setMigratingIdentity(false);
    }
  };

  const handleOwnPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOwnPassword(true);
    try {
      await databaseRepository.changeOwnPassword({
        currentPassword: ownCurrentPassword,
        newPassword: ownNewPassword,
      });
      setOwnCurrentPassword('');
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
      const backup = await databaseRepository.createDatabaseBackup();
      setLastBackup(backup);
      onSuccess(`Backup JSON "${backup.fileName}" tersimpan di Google Drive.`);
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
            ? 'Kelola akun Sekretaris dan Super Admin pada sheet Admins, perbarui profil, dan arsipkan backup ke Google Drive.'
            : 'Perbarui nama tampilan dan password akun Anda.'}
        </p>
      </div>

      {/* Profil Saya & Ganti Password Pribadi */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleUpdateOwnProfile}
          className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]"
        >
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-[#D71920] dark:text-[#EF4444]" />
            <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
              Identitas Pengelola
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
            @{currentAdmin.username} · {currentAdmin.email}
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-[#171717] dark:text-white">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={ownFullName}
                onChange={(e) => setOwnFullName(e.target.value)}
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan Nama'}
            </button>
          </div>
        </form>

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
            Password disimpan dalam format hash scrypt di Google Spreadsheet (minimal 8 karakter).
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#171717] dark:text-white">
                Password Saat Ini
              </label>
              <input
                type="password"
                required
                value={ownCurrentPassword}
                onChange={(e) => setOwnCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </div>
            <div>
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
          </div>
          <div className="mt-3 flex justify-end">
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

      {/* Khusus Super Admin */}
      {isSuperAdmin && (
        <>
          {(currentAdmin.username !== 'kajenter.35' || currentAdmin.fullName !== 'Kajenter' || Boolean(currentAdmin.email)) && (
            <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/60 dark:bg-amber-950/30">
              <h2 className="font-display text-sm font-semibold text-[#171717] dark:text-white">Migrasi Identitas Super Admin</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#525252] dark:text-[#D4D4D4]">
                Memperbarui akun ini menjadi @kajenter.35 / Kajenter dan mengosongkan email. ID akun, password hash, status, serta riwayat tetap dipertahankan. Migrasi berhenti tanpa mengubah data jika ditemukan lebih dari satu Super Admin atau username sudah dipakai.
              </p>
              <button
                type="button"
                onClick={handleMigratePrimarySuperAdmin}
                disabled={migratingIdentity}
                className="mt-3 rounded-lg bg-[#D71920] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
              >
                {migratingIdentity ? 'Memigrasikan...' : 'Perbarui Identitas dengan Aman'}
              </button>
            </section>
          )}
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D71920]/10 text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
                    Google Spreadsheet & Google Drive Backup
                  </h2>
                  <p className="text-xs text-[#737373] dark:text-[#A3A3A3]">
                    {connection?.connected
                      ? `Terhubung · ${connection.stats?.tasksCount ?? 0} Tugas · ${connection.stats?.taskStatusCount ?? 0} Status Siswa · ${connection.stats?.activityLogsCount ?? 0} Log`
                      : 'Google Spreadsheet belum dikonfigurasi'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenConnectionGuide}
                  className="rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
                >
                  Google Workspace Setup
                </button>

                <button
                  type="button"
                  disabled={backingUp || !connection?.connected}
                  onClick={handleBackup}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#333333] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
                >
                  <HardDriveDownload className="h-3.5 w-3.5" />
                  {backingUp ? 'Membuat Backup...' : 'Backup JSON ke Drive'}
                </button>
              </div>
            </div>

            {lastBackup && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <span className="font-medium text-[#171717] dark:text-white">
                  Backup terakhir: <span className="font-mono">{lastBackup.fileName}</span>
                </span>
                {safeHttpUrl(lastBackup.driveUrl) && (
                  <a
                    href={safeHttpUrl(lastBackup.driveUrl)!}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Buka di Google Drive <ExternalLink className="h-3.5 w-3.5" />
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
                Akun baru disimpan ke sheet Admins pada Google Spreadsheet.
              </p>

              <form onSubmit={handleCreateUser} className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#171717] dark:text-white">
                    Email (opsional)
                  </label>
                  <input
                    type="email"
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
                  <div className="w-full rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] px-3 py-2 text-sm text-[#171717] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white">
                    Sekretaris (Manajemen Tugas & Checklist)
                  </div>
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
                <SkeletonSection label="Memuat daftar admin..." className="p-2">
                  <SkeletonTable rows={4} cols={5} className="border-0" />
                </SkeletonSection>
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
                        return (
                          <tr key={user.adminId} className="hover:bg-[#F7F7F8] dark:hover:bg-[#1B1B1B]">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F7F7F8] text-xs font-semibold text-[#171717] dark:bg-[#1B1B1B] dark:text-white">
                                  {user.fullName.slice(0, 1).toUpperCase()}
                                </div>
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
                              {!isSelf && (
                                <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleActive(user)}
                                    className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
                                  >
                                    {user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                  </button>
                                  {user.role === 'SECRETARY' && <button type="button" onClick={() => handleDeleteSecretary(user)} className="rounded-lg border border-red-300 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40">Hapus</button>}
                                </div>
                              )}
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
