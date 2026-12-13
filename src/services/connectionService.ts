import { formatSupabaseError, getSupabaseClient, getSupabaseEnvConfig } from '../lib/supabase';
import type { SupabaseConnectionMatrix, SupabaseConnectionStatus } from '../types';
import {
  PROFILE_AVATARS_BUCKET,
  TASK_ATTACHMENTS_BUCKET,
  TASK_REPORTS_BUCKET,
} from './storageService';

function buildUnconfiguredStatus(validationError: string | null, checkedAt: string): SupabaseConnectionStatus {
  return {
    configured: false,
    connected: false,
    testedLive: false,
    projectUrl: null,
    error: validationError,
    actionRequired:
      'Atur VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY pada file .env (lokal), Secrets (AI Studio), atau Environment Variables (Netlify), lalu muat ulang / deploy ulang.',
    checkedAt,
    matrix: {
      clientConfig: 'Error',
      postgresDatabase: 'Error',
      supabaseAuth: 'Error',
      supabaseStorage: 'Error',
      pdfAndRealtime: 'Not Ready',
    },
  };
}

export async function checkSupabaseConnection(runStorageUploadProbe = false): Promise<SupabaseConnectionStatus> {
  const config = getSupabaseEnvConfig();
  const checkedAt = new Date().toISOString();

  if (!config.configured) {
    return buildUnconfiguredStatus(config.validationError, checkedAt);
  }

  const supabase = getSupabaseClient();
  let dbConnected = false;
  let authConnected = false;
  let storageConnected = false;
  let dbErrorMsg: string | null = null;

  let studentsCount = 0;
  let teachersCount = 0;
  let subjectsCount = 0;
  let tasksCount = 0;
  let taskStatusCount = 0;
  let activityLogsCount = 0;
  let reportExportsCount = 0;

  try {
    const [studentsRes, teachersRes, subjectsRes, tasksRes, statusesRes] = await Promise.all([
      supabase.from('students').select('*', { count: 'exact', head: true }),
      supabase.from('teachers').select('*', { count: 'exact', head: true }),
      supabase.from('subjects').select('*', { count: 'exact', head: true }),
      supabase.from('tasks').select('*', { count: 'exact', head: true }),
      supabase.from('task_statuses').select('*', { count: 'exact', head: true }),
    ]);

    const firstErr =
      studentsRes.error ||
      teachersRes.error ||
      subjectsRes.error ||
      tasksRes.error ||
      statusesRes.error;

    if (firstErr) {
      dbErrorMsg = formatSupabaseError(firstErr);
    } else {
      dbConnected = true;
      studentsCount = studentsRes.count ?? 0;
      teachersCount = teachersRes.count ?? 0;
      subjectsCount = subjectsRes.count ?? 0;
      tasksCount = tasksRes.count ?? 0;
      taskStatusCount = statusesRes.count ?? 0;

      const [logsRes, exportsRes] = await Promise.all([
        supabase.from('activity_logs').select('*', { count: 'exact', head: true }),
        supabase.from('report_exports').select('*', { count: 'exact', head: true }),
      ]);
      activityLogsCount = logsRes.error ? 0 : (logsRes.count ?? 0);
      reportExportsCount = exportsRes.error ? 0 : (exportsRes.count ?? 0);

      if (studentsCount === 0 || teachersCount === 0 || subjectsCount === 0) {
        dbConnected = false;
        dbErrorMsg =
          'Tabel database sudah ada, tetapi master data siswa/guru/mapel masih kosong. Jalankan ulang supabase/migrations/202612110001_schema_and_master_data.sql.';
      }
    }
  } catch (err) {
    dbErrorMsg = formatSupabaseError(err, 'Gagal terhubung ke PostgreSQL Supabase.');
  }

  // Auth Check via RPC get_auth_state + getSession
  try {
    const [{ error: sessionErr }, { error: rpcErr }] = await Promise.all([
      supabase.auth.getSession(),
      supabase.rpc('get_auth_state'),
    ]);
    authConnected = !sessionErr && !rpcErr;
    if (!authConnected && !dbErrorMsg) {
      dbErrorMsg = formatSupabaseError(sessionErr || rpcErr, 'Fungsi auth RPC Supabase belum tersedia.');
    }
  } catch (err) {
    authConnected = false;
    if (!dbErrorMsg) {
      dbErrorMsg = formatSupabaseError(err, 'Gagal memverifikasi Supabase Auth.');
    }
  }

  // Storage Buckets Check
  let hasAttachments = false;
  let hasAvatars = false;
  let hasReports = false;

  try {
    const [attRes, avRes] = await Promise.all([
      supabase.storage.from(TASK_ATTACHMENTS_BUCKET).list('', { limit: 1 }),
      supabase.storage.from(PROFILE_AVATARS_BUCKET).list('', { limit: 1 }),
    ]);

    hasAttachments = !attRes.error;
    hasAvatars = !avRes.error;

    // Untuk bucket privat task-reports: list() bisa ditolak bagi anon namun berhasil bagi admin login
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.user) {
      const repRes = await supabase.storage.from(TASK_REPORTS_BUCKET).list('', { limit: 1 });
      hasReports = !repRes.error;

      // Uji tulis & hapus aman jika diminta dari tombol Test All Connections oleh admin
      if (runStorageUploadProbe && hasAttachments && hasReports) {
        const probePath = `health-check/probe-${Date.now()}.pdf`;
        const probeBlob = new Blob(['%PDF-1.4\n%Probe'], { type: 'application/pdf' });
        const { error: upErr } = await supabase.storage
          .from(TASK_REPORTS_BUCKET)
          .upload(probePath, probeBlob, { contentType: 'application/pdf', upsert: true });

        if (upErr) {
          hasReports = false;
          dbErrorMsg = formatSupabaseError(upErr, 'Uji tulis ke bucket task-reports gagal.');
        } else {
          await supabase.storage.from(TASK_REPORTS_BUCKET).remove([probePath]);
        }
      }
    } else {
      // Pada akses publik anon, cek apakah bucket task-reports memang privat (error bukan "Bucket not found")
      const repAnonRes = await supabase.storage.from(TASK_REPORTS_BUCKET).list('', { limit: 1 });
      const msg = String(repAnonRes.error?.message || '').toLowerCase();
      hasReports = !repAnonRes.error || (!msg.includes('not found') && !msg.includes('does not exist'));
    }

    storageConnected = hasAttachments && hasAvatars && hasReports;
    if (!storageConnected && !dbErrorMsg) {
      dbErrorMsg =
        'Sebagian bucket Supabase Storage (task-attachments, profile-avatars, task-reports) belum tersedia atau policy RLS Storage belum dijalankan.';
    }
  } catch (err) {
    storageConnected = false;
    if (!dbErrorMsg) {
      dbErrorMsg = formatSupabaseError(err, 'Gagal memeriksa Supabase Storage.');
    }
  }

  const allReady = dbConnected && authConnected && storageConnected;
  const matrix: SupabaseConnectionMatrix = {
    clientConfig: 'Connected',
    postgresDatabase: dbConnected ? 'Connected' : 'Error',
    supabaseAuth: authConnected ? 'Connected' : 'Error',
    supabaseStorage: storageConnected ? 'Connected' : 'Error',
    pdfAndRealtime: allReady ? 'Ready' : 'Not Ready',
  };

  return {
    configured: true,
    connected: dbConnected && authConnected,
    testedLive: runStorageUploadProbe && allReady,
    projectUrl: config.url,
    error: allReady ? null : dbErrorMsg,
    actionRequired: allReady
      ? null
      : 'Jalankan file SQL migration pada supabase/migrations/ di Supabase SQL Editor lalu klik Test All Connections.',
    checkedAt,
    matrix,
    dbStats: {
      studentsCount,
      teachersCount,
      subjectsCount,
      tasksCount,
      taskStatusCount,
      activityLogsCount,
      reportExportsCount,
    },
    storageBuckets: {
      taskAttachments: hasAttachments,
      profileAvatars: hasAvatars,
      taskReports: hasReports,
    },
  };
}
