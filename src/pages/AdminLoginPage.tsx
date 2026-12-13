import { useState } from 'react';
import { ArrowLeft, Database, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import {
  bootstrapFirstSuperAdmin,
  loginAdmin,
  sendPasswordResetEmail,
} from '../services/authService';
import type { AdminUserPublic } from '../types';

interface AdminLoginPageProps {
  needsBootstrap: boolean;
  pendingProfileActivation?: boolean;
  pendingEmail?: string | null;
  connected: boolean;
  onSuccessLogin: (admin: AdminUserPublic) => void;
  onOpenInitialSetup: () => void;
  onBackPublic: () => void;
}

export function AdminLoginPage({
  needsBootstrap,
  pendingProfileActivation,
  pendingEmail,
  connected,
  onSuccessLogin,
  onOpenInitialSetup,
  onBackPublic,
}: AdminLoginPageProps) {
  const [email, setEmail] = useState(pendingEmail || '');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [resetMode, setResetMode] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      if (resetMode) {
        await sendPasswordResetEmail(email);
        setInfoMsg(
          'Tautan reset password telah dikirim ke email Anda (jika terdaftar di Supabase Auth).'
        );
        setResetMode(false);
        return;
      }

      if (needsBootstrap) {
        const res = await bootstrapFirstSuperAdmin({
          email: email || pendingEmail || '',
          username,
          fullName,
          password: password || 'placeholder-only-when-session-exists',
        });

        if (res.requiresEmailConfirmation || !res.admin) {
          setInfoMsg(res.message);
        } else {
          onSuccessLogin(res.admin);
        }
      } else {
        const loggedAdmin = await loginAdmin({
          email,
          password,
        });
        onSuccessLogin(loggedAdmin);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <button
        type="button"
        onClick={onBackPublic}
        className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-[#737373] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Kembali ke Dashboard
      </button>

      <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xs sm:p-8 dark:border-[#333333] dark:bg-[#222222]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D71920]/10 text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
            {resetMode ? (
              <KeyRound className="h-5 w-5" />
            ) : needsBootstrap ? (
              <ShieldCheck className="h-5 w-5" />
            ) : (
              <Lock className="h-5 w-5" />
            )}
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-[#171717] dark:text-white">
              {resetMode
                ? 'Reset Password Pengelola'
                : needsBootstrap
                  ? 'Aktivasi Super Admin Pertama'
                  : 'Login Pengelola Kelas'}
            </h1>
            <p className="text-xs text-[#737373] dark:text-[#A3A3A3]">
              {resetMode
                ? 'Kirim tautan pemulihan password melalui Supabase Auth.'
                : needsBootstrap
                  ? 'Buat akun Super Admin pertama melalui Supabase Auth.'
                  : 'Masuk sebagai Super Admin atau Sekretaris Kelas.'}
            </p>
          </div>
        </div>

        {!connected && (
          <div className="mt-5 space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="leading-relaxed">
              Koneksi Supabase belum siap. Pastikan Environment Variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) dan SQL Migration sudah dijalankan terlebih dahulu.
            </p>
            <button
              type="button"
              onClick={onOpenInitialSetup}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 font-medium text-white transition-colors hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-700"
            >
              <Database className="h-3.5 w-3.5" />
              Buka Supabase Connection
            </button>
          </div>
        )}

        {infoMsg && (
          <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            {infoMsg}
          </div>
        )}

        {errorMsg && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-[#D71920] dark:border-red-900/60 dark:bg-red-950/40 dark:text-[#EF4444]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {!pendingProfileActivation && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Email
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@smktelkom-mlg.sch.id"
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444] dark:focus:ring-[#EF4444]/20"
              />
            </div>
          )}

          {needsBootstrap && !resetMode && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                  Username
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="superadmin"
                  className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444] dark:focus:ring-[#EF4444]/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                  Nama Lengkap Super Admin
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama pengelola kelas"
                  className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444] dark:focus:ring-[#EF4444]/20"
                />
              </div>
            </>
          )}

          {!resetMode && !pendingProfileActivation && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Password
              </label>
              <input
                type="password"
                required
                minLength={needsBootstrap ? 8 : 1}
                autoComplete={needsBootstrap ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444] dark:focus:ring-[#EF4444]/20"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !connected}
            className="w-full rounded-lg bg-[#D71920] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
          >
            {submitting
              ? 'Memproses...'
              : resetMode
                ? 'Kirim Link Reset Password'
                : needsBootstrap
                  ? 'Aktivasi Super Admin & Masuk'
                  : 'Masuk ke Panel Pengelola'}
          </button>
        </form>

        {!needsBootstrap && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setResetMode((prev) => !prev);
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="text-xs font-medium text-[#D71920] hover:underline dark:text-[#EF4444]"
            >
              {resetMode ? 'Kembali ke form login' : 'Lupa password? Kirim link reset'}
            </button>
          </div>
        )}

        <p className="mt-4 text-center text-xs text-[#737373] dark:text-[#A3A3A3]">
          Akun pengelola diamankan dengan Supabase Authentication dan RLS.
        </p>
      </div>
    </div>
  );
}
