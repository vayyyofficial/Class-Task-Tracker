import { useEffect, useState } from 'react';
import { Database, ExternalLink, HardDriveDownload, KeyRound, Plus, ShieldCheck, UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import { formatShortDateTime, safeHttpUrl } from '../lib/format';
import type { AdminRole, AdminUserPublic, BackupResult, GoogleConnectionStatus } from '../types';

interface AdminAccountsPageProps {
  currentAdminId: string;
  connection: GoogleConnectionStatus | null;
  onRefreshConnection: () => Promise<void>;
  onOpenConnectionGuide: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminAccountsPage({
  currentAdminId,
  connection,
  onRefreshConnection,
  onOpenConnectionGuide,
  onSuccess,
  onError,
}: AdminAccountsPageProps) {
  const [users, setUsers] = useState<AdminUserPublic[]>([]);
  const [loading, setLoading] = useState(true);

  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<AdminRole>('SECRETARY');
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);

  const [resetTarget, setResetTarget] = useState<AdminUserPublic | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [savingReset, setSavingReset] = useState(false);

  const [backingUp, setBackingUp] = useState(false);
  const [lastBackup, setLastBackup] = useState<BackupResult | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminUsers();
      setUsers(res.users);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat daftar akun admin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await api.createAdminUser({
        username: username.trim(),
        fullName: fullName.trim(),
        role,
        password,
      });
      setUsers((prev) => [...prev, res.user]);
      setUsername('');
      setFullName('');
      setPassword('');
      setRole('SECRETARY');
      onSuccess(`Akun ${res.user.role} "${res.user.username}" berhasil ditambahkan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menambahkan akun admin.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (user: AdminUserPublic) => {
    try {
      const res = await api.updateAdminUser(user.adminId, { isActive: !user.isActive });
      setUsers((prev) => prev.map((u) => (u.adminId === user.adminId ? res.user : u)));
      onSuccess(`Akun ${user.username} ${res.user.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSavingReset(true);
    try {
      await api.updateAdminUser(resetTarget.adminId, { password: resetPasswordVal });
      onSuccess(`Password untuk ${resetTarget.username} berhasil diperbarui.`);
      setResetTarget(null);
      setResetPasswordVal('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mereset password.');
    } finally {
      setSavingReset(false);
    }
  };

  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const res = await api.createBackup();
      setLastBackup(res.backup);
      onSuccess(`Backup database "${res.backup.fileName}" berhasil disimpan ke Google Drive.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membuat backup database.');
    } finally {
      setBackingUp(false);
    }
  };

  const handleInitDb = async () => {
    try {
      await api.initDatabase();
      await onRefreshConnection();
      onSuccess('Struktur sheet database berhasil diverifikasi.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memverifikasi struktur Google Sheets.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
          Manajemen Akun Admin & Backup Data
        </h1>
        <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
          Khusus Super Admin: kelola otorisasi akun sekretaris, backup Google Sheets ke Google Drive, dan status koneksi.
        </p>
      </div>

      {/* Status Google Sheets & Backup */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 dark:border-[#333333] dark:bg-[#222222]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D71920]/10 text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
                {connection?.spreadsheetName || 'CLASS TASK TRACKER - DATABASE'}
              </h2>
              <p className="text-xs text-[#737373] dark:text-[#A3A3A3]">
                {connection?.connected
                  ? `Terhubung · ${connection.sheetStats?.tasksCount ?? 0} Tugas · ${connection.sheetStats?.taskStatusCount ?? 0} Status Siswa · ${connection.sheetStats?.activityLogsCount ?? 0} Log`
                  : 'Belum terhubung ke Google Apps Script'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenConnectionGuide}
              className="rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
            >
              Google Connection
            </button>

            <button
              type="button"
              onClick={handleInitDb}
              className="rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
            >
              Verifikasi Sheets
            </button>

            <button
              type="button"
              disabled={backingUp || !connection?.connected}
              onClick={handleBackup}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#333333] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
            >
              <HardDriveDownload className="h-3.5 w-3.5" />
              {backingUp ? 'Membuat Backup...' : 'Backup ke Google Drive'}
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
                Buka Backup di Drive <ExternalLink className="h-3.5 w-3.5" />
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
            Hanya Super Admin yang dapat mengotorisasi akun baru.
          </p>

          <form onSubmit={handleCreateUser} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#171717] dark:text-white">
                Username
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
                Nama Lengkap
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
                Password Awal (Min. 8 karakter)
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
              {creating ? 'Menyimpan...' : 'Buat Akun Admin'}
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
                    const isSelf = user.adminId === currentAdminId;
                    return (
                      <tr key={user.adminId} className="hover:bg-[#F7F7F8] dark:hover:bg-[#1B1B1B]">
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-[#171717] dark:text-white">
                            {user.fullName}
                          </div>
                          <div className="font-mono text-xs text-[#737373] dark:text-[#A3A3A3]">
                            @{user.username}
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
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(user);
                                setResetPasswordVal('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
                            >
                              <KeyRound className="h-3 w-3" />
                              Reset Password
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => handleToggleActive(user)}
                                className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
                              >
                                {user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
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

      {/* Modal Reset Password */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleResetPasswordSubmit}
            className="w-full max-w-sm rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl dark:border-[#333333] dark:bg-[#222222]"
          >
            <h3 className="font-display text-base font-semibold text-[#171717] dark:text-white">
              Reset Password @{resetTarget.username}
            </h3>
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Password Baru (Min. 8 karakter)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg border border-[#E5E5E5] px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:text-white dark:hover:bg-[#1B1B1B]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingReset}
                className="rounded-lg bg-[#D71920] px-4 py-2 text-xs font-medium text-white hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
              >
                {savingReset ? 'Menyimpan...' : 'Simpan Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
