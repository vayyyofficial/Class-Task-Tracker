import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  configured: boolean;
  validationError: string | null;
}

function cleanEnvValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getSupabaseEnvConfig(): SupabaseEnvConfig {
  const env = import.meta.env as Record<string, unknown>;
  const url = cleanEnvValue(env.VITE_SUPABASE_URL);
  const anonKey = cleanEnvValue(
    env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY
  );

  if (!url || !anonKey) {
    return {
      url,
      anonKey,
      configured: false,
      validationError:
        !url && !anonKey
          ? 'VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum diatur pada Environment Variables.'
          : !url
            ? 'VITE_SUPABASE_URL belum diatur pada Environment Variables.'
            : 'VITE_SUPABASE_ANON_KEY belum diatur pada Environment Variables.',
    };
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        url,
        anonKey,
        configured: false,
        validationError: 'Format VITE_SUPABASE_URL harus diawali https://',
      };
    }
  } catch {
    return {
      url,
      anonKey,
      configured: false,
      validationError: 'Format VITE_SUPABASE_URL tidak valid.',
    };
  }

  const isSecretKeyPrefix = anonKey.startsWith('sb_secret_');
  let isServiceRoleJwt = false;
  if (anonKey.split('.').length === 3) {
    try {
      const payloadJson = atob(anonKey.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
      const payload = JSON.parse(payloadJson) as { role?: string };
      if (payload.role === 'service_role') {
        isServiceRoleJwt = true;
      }
    } catch {
      // Non-JWT publishable keys (sb_publishable_...) are allowed
    }
  }

  if (isSecretKeyPrefix || isServiceRoleJwt) {
    return {
      url,
      anonKey: '',
      configured: false,
      validationError:
        'Kunci service_role / secret key tidak boleh digunakan di frontend. Gunakan anon public key atau publishable key pada VITE_SUPABASE_ANON_KEY.',
    };
  }

  return {
    url,
    anonKey,
    configured: true,
    validationError: null,
  };
}

let singletonClient: SupabaseClient | null = null;

/**
 * Klien Supabase terpusat untuk seluruh halaman, layanan, auth, storage, dan realtime.
 */
export function getSupabaseClient(): SupabaseClient {
  const config = getSupabaseEnvConfig();
  if (!config.configured) {
    throw new Error(config.validationError || 'Konfigurasi Supabase belum diatur.');
  }

  if (!singletonClient) {
    singletonClient = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'ctt_supabase_auth',
      },
      realtime: {
        params: {
          eventsPerSecond: 5,
        },
      },
    });
  }

  return singletonClient;
}

/**
 * Klien auth non-persisten khusus digunakan oleh Super Admin saat mendaftarkan
 * akun sekretaris/admin baru via Supabase Auth agar sesi aktif Super Admin tidak tergantikan.
 */
export function createEphemeralAuthClient(): SupabaseClient {
  const config = getSupabaseEnvConfig();
  if (!config.configured) {
    throw new Error(config.validationError || 'Konfigurasi Supabase belum diatur.');
  }

  return createClient(config.url, config.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnvConfig().configured;
}

export function formatSupabaseError(err: unknown, fallback = 'Terjadi kesalahan pada database Supabase.'): string {
  if (!err) return fallback;
  if (typeof err === 'string') return err;

  const candidate = err as {
    message?: string;
    details?: string;
    hint?: string;
    code?: string;
  };
  const raw = candidate.message || fallback;

  if (candidate.code === '42501' || raw.toLowerCase().includes('row-level security')) {
    return 'Akses ditolak oleh kebijakan keamanan database (RLS). Pastikan Anda login dengan akun pengelola aktif.';
  }
  if (candidate.code === '23505' || raw.toLowerCase().includes('duplicate key')) {
    return 'Data dengan identitas atau username/email yang sama sudah terdaftar.';
  }
  if (candidate.code === '42P01' || raw.toLowerCase().includes('does not exist')) {
    return 'Tabel atau fungsi database Supabase belum dibuat. Jalankan SQL Migration di Supabase SQL Editor terlebih dahulu.';
  }
  if (raw.toLowerCase().includes('invalid login credentials')) {
    return 'Email atau password salah.';
  }
  if (raw.toLowerCase().includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Silakan cek kotak masuk email Anda atau nonaktifkan Confirm Email di pengaturan Supabase Auth.';
  }
  return raw;
}
