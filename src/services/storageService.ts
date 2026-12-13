import { formatSupabaseError, getSupabaseClient } from '../lib/supabase';
import type {
  AdminUserPublic,
  BackupResult,
  PdfExportResult,
  ReportExportRecord,
  ReportExportType,
  StorageUploadResult,
} from '../types';
import {
  sanitizeStorageFileName,
  validateAttachmentFile,
  validateAvatarFile,
} from '../utils/validation';
import { recordActivityLog } from './activityLogService';

export const TASK_ATTACHMENTS_BUCKET = 'task-attachments';
export const PROFILE_AVATARS_BUCKET = 'profile-avatars';
export const TASK_REPORTS_BUCKET = 'task-reports';

interface ReportExportRow {
  export_id: string;
  export_type: ReportExportType;
  task_id: string | null;
  file_name: string;
  storage_bucket: string;
  storage_path: string;
  file_size_bytes: number;
  created_by: string | null;
  created_by_name: string;
  created_at: string;
}

export async function uploadTaskAttachment(
  file: File,
  actor: AdminUserPublic,
  options?: { taskId?: string; previousPath?: string }
): Promise<StorageUploadResult> {
  validateAttachmentFile(file);
  const supabase = getSupabaseClient();

  const cleanName = sanitizeStorageFileName(file.name);
  const prefix = options?.taskId ? `tasks/${sanitizeStorageFileName(options.taskId)}` : 'tasks/general';
  const objectPath = `${prefix}/${Date.now()}-${cleanName}`;

  const { error: uploadError } = await supabase.storage
    .from(TASK_ATTACHMENTS_BUCKET)
    .upload(objectPath, file, {
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(formatSupabaseError(uploadError, 'Gagal mengunggah lampiran ke Supabase Storage.'));
  }

  // Hapus file lampiran sebelumnya jika mengganti file
  if (options?.previousPath && options.previousPath !== objectPath) {
    await supabase.storage
      .from(TASK_ATTACHMENTS_BUCKET)
      .remove([options.previousPath])
      .catch(() => undefined);
  }

  const { data: urlData } = supabase.storage
    .from(TASK_ATTACHMENTS_BUCKET)
    .getPublicUrl(objectPath);

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: options?.previousPath ? 'REPLACE_ATTACHMENT' : 'UPLOAD_ATTACHMENT',
    taskId: options?.taskId,
    description: `Mengunggah lampiran "${file.name}" ke Supabase Storage.`,
  });

  return {
    bucket: TASK_ATTACHMENTS_BUCKET,
    path: objectPath,
    publicUrl: urlData.publicUrl,
    fileName: file.name,
  };
}

export async function deleteTaskAttachment(
  storagePath: string,
  actor?: AdminUserPublic,
  taskId?: string
): Promise<void> {
  if (!storagePath) return;
  const supabase = getSupabaseClient();
  const { error } = await supabase.storage.from(TASK_ATTACHMENTS_BUCKET).remove([storagePath]);
  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal menghapus file lampiran dari Supabase Storage.'));
  }

  if (actor) {
    await recordActivityLog({
      adminId: actor.adminId,
      adminName: actor.fullName,
      action: 'DELETE_ATTACHMENT',
      taskId,
      description: `Menghapus file lampiran (${storagePath}) dari Supabase Storage.`,
    });
  }
}

export async function uploadAdminAvatar(
  adminId: string,
  file: File,
  actor: AdminUserPublic,
  previousPath?: string
): Promise<{ avatarUrl: string; avatarPath: string }> {
  validateAvatarFile(file);
  const supabase = getSupabaseClient();

  const cleanName = sanitizeStorageFileName(file.name);
  const objectPath = `${adminId}/${Date.now()}-${cleanName}`;

  const { error: uploadError } = await supabase.storage
    .from(PROFILE_AVATARS_BUCKET)
    .upload(objectPath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(formatSupabaseError(uploadError, 'Gagal mengunggah foto profil ke Supabase Storage.'));
  }

  const { data: urlData } = supabase.storage
    .from(PROFILE_AVATARS_BUCKET)
    .getPublicUrl(objectPath);

  const { error: dbError } = await supabase
    .from('admin_profiles')
    .update({
      avatar_url: urlData.publicUrl,
      avatar_path: objectPath,
    })
    .eq('id', adminId);

  if (dbError) {
    await supabase.storage.from(PROFILE_AVATARS_BUCKET).remove([objectPath]).catch(() => undefined);
    throw new Error(formatSupabaseError(dbError, 'Gagal memperbarui URL foto profil di database.'));
  }

  if (previousPath && previousPath !== objectPath) {
    await supabase.storage.from(PROFILE_AVATARS_BUCKET).remove([previousPath]).catch(() => undefined);
  }

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: previousPath ? 'REPLACE_AVATAR' : 'UPLOAD_AVATAR',
    description: `Memperbarui foto profil admin (${adminId}).`,
  });

  return {
    avatarUrl: urlData.publicUrl,
    avatarPath: objectPath,
  };
}

export async function removeAdminAvatar(
  adminId: string,
  currentPath: string,
  actor: AdminUserPublic
): Promise<void> {
  const supabase = getSupabaseClient();
  const { error: dbError } = await supabase
    .from('admin_profiles')
    .update({
      avatar_url: '',
      avatar_path: '',
    })
    .eq('id', adminId);

  if (dbError) {
    throw new Error(formatSupabaseError(dbError, 'Gagal menghapus referensi foto profil.'));
  }

  if (currentPath) {
    await supabase.storage.from(PROFILE_AVATARS_BUCKET).remove([currentPath]).catch(() => undefined);
  }

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'DELETE_AVATAR',
    description: `Menghapus foto profil admin (${adminId}).`,
  });
}

export async function savePdfReportToStorage(params: {
  exportType: 'TASK_PDF' | 'ALL_TASKS_PDF';
  taskId?: string;
  blob: Blob;
  fileName: string;
  actor: AdminUserPublic;
}): Promise<PdfExportResult> {
  const supabase = getSupabaseClient();
  const folder = params.exportType === 'TASK_PDF' ? 'per-task' : 'all-tasks';
  const cleanName = sanitizeStorageFileName(params.fileName);
  const objectPath = `${folder}/${Date.now()}-${cleanName}`;

  const { error: uploadError } = await supabase.storage
    .from(TASK_REPORTS_BUCKET)
    .upload(objectPath, params.blob, {
      contentType: 'application/pdf',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(formatSupabaseError(uploadError, 'Gagal menyimpan PDF ke bucket privat Supabase Storage.'));
  }

  const { data: insertedRow, error: insertError } = await supabase
    .from('report_exports')
    .insert({
      export_type: params.exportType,
      task_id: params.taskId || null,
      file_name: params.fileName,
      storage_bucket: TASK_REPORTS_BUCKET,
      storage_path: objectPath,
      file_size_bytes: params.blob.size,
      created_by: params.actor.adminId,
      created_by_name: params.actor.fullName,
    })
    .select('*')
    .single();

  if (insertError) {
    throw new Error(formatSupabaseError(insertError, 'PDF terunggah, namun gagal mencatat riwayat ekspor.'));
  }

  const row = insertedRow as ReportExportRow;
  const { data: signedData, error: signErr } = await supabase.storage
    .from(TASK_REPORTS_BUCKET)
    .createSignedUrl(objectPath, 3600);

  if (signErr || !signedData?.signedUrl) {
    throw new Error(formatSupabaseError(signErr, 'Gagal membuat Signed URL akses PDF privat.'));
  }

  await recordActivityLog({
    adminId: params.actor.adminId,
    adminName: params.actor.fullName,
    action: params.exportType === 'TASK_PDF' ? 'EXPORT_TASK_PDF' : 'EXPORT_ALL_PDF',
    taskId: params.taskId,
    description: `Mengekspor laporan PDF "${params.fileName}" ke Supabase Storage.`,
  });

  return {
    exportId: row.export_id,
    fileName: row.file_name,
    storagePath: row.storage_path,
    signedUrl: signedData.signedUrl,
    createdAt: row.created_at,
  };
}

export async function createDatabaseBackupInStorage(actor: AdminUserPublic): Promise<BackupResult> {
  const supabase = getSupabaseClient();

  const [studentsRes, teachersRes, subjectsRes, tasksRes, logsRes] = await Promise.all([
    supabase.from('students').select('*').order('student_number'),
    supabase.from('teachers').select('*').order('id'),
    supabase.from('subjects').select('*').order('id'),
    supabase.from('tasks').select('*').order('created_at', { ascending: false }),
    supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(1000),
  ]);

  const firstError =
    studentsRes.error ||
    teachersRes.error ||
    subjectsRes.error ||
    tasksRes.error ||
    logsRes.error;

  if (firstError) {
    throw new Error(formatSupabaseError(firstError, 'Gagal membaca tabel database untuk backup.'));
  }

  const allStatuses: Record<string, unknown>[] = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from('task_statuses')
      .select('*')
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) {
      throw new Error(formatSupabaseError(error, 'Gagal membaca status siswa untuk backup.'));
    }
    const batch = (data || []) as Record<string, unknown>[];
    allStatuses.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  const snapshot = {
    exportedAt: new Date().toISOString(),
    exportedBy: {
      adminId: actor.adminId,
      username: actor.username,
      fullName: actor.fullName,
    },
    tables: {
      students: studentsRes.data || [],
      teachers: teachersRes.data || [],
      subjects: subjectsRes.data || [],
      tasks: tasksRes.data || [],
      task_statuses: allStatuses,
      activity_logs: logsRes.data || [],
    },
  };

  const jsonBlob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  const dateStamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `Backup-ClassTaskTracker-${dateStamp}.json`;
  const objectPath = `backups/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(TASK_REPORTS_BUCKET)
    .upload(objectPath, jsonBlob, {
      contentType: 'application/json',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(formatSupabaseError(uploadError, 'Gagal mengunggah backup JSON ke Supabase Storage.'));
  }

  const { data: insertedRow, error: insertError } = await supabase
    .from('report_exports')
    .insert({
      export_type: 'DATABASE_BACKUP',
      task_id: null,
      file_name: fileName,
      storage_bucket: TASK_REPORTS_BUCKET,
      storage_path: objectPath,
      file_size_bytes: jsonBlob.size,
      created_by: actor.adminId,
      created_by_name: actor.fullName,
    })
    .select('*')
    .single();

  if (insertError) {
    throw new Error(formatSupabaseError(insertError, 'Backup tersimpan, namun gagal mencatat riwayat export.'));
  }

  const row = insertedRow as ReportExportRow;
  const { data: signedData } = await supabase.storage
    .from(TASK_REPORTS_BUCKET)
    .createSignedUrl(objectPath, 3600);

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'DATABASE_BACKUP',
    description: `Membuat snapshot backup JSON "${fileName}" ke Supabase Storage.`,
  });

  return {
    exportId: row.export_id,
    fileName: row.file_name,
    storagePath: row.storage_path,
    signedUrl: signedData?.signedUrl || '',
    createdAt: row.created_at,
  };
}

export async function fetchReportExports(limit = 30): Promise<ReportExportRecord[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('report_exports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal memuat riwayat file laporan.'));
  }

  const rows = (data || []) as ReportExportRow[];
  const records: ReportExportRecord[] = [];

  for (const row of rows) {
    const { data: signed } = await supabase.storage
      .from(row.storage_bucket || TASK_REPORTS_BUCKET)
      .createSignedUrl(row.storage_path, 3600);

    records.push({
      exportId: row.export_id,
      exportType: row.export_type,
      taskId: row.task_id,
      fileName: row.file_name,
      storageBucket: row.storage_bucket,
      storagePath: row.storage_path,
      fileSizeBytes: row.file_size_bytes,
      createdBy: row.created_by || '',
      createdByName: row.created_by_name || 'Pengelola',
      createdAt: row.created_at,
      signedUrl: signed?.signedUrl || undefined,
    });
  }

  return records;
}

export async function deleteReportExport(record: ReportExportRecord, actor: AdminUserPublic): Promise<void> {
  const supabase = getSupabaseClient();
  const { error: delObjErr } = await supabase.storage
    .from(record.storageBucket || TASK_REPORTS_BUCKET)
    .remove([record.storagePath]);

  if (delObjErr) {
    throw new Error(formatSupabaseError(delObjErr, 'Gagal menghapus file laporan dari Supabase Storage.'));
  }

  const { error: delRowErr } = await supabase
    .from('report_exports')
    .delete()
    .eq('export_id', record.exportId);

  if (delRowErr) {
    throw new Error(formatSupabaseError(delRowErr, 'Gagal menghapus catatan laporan.'));
  }

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'DELETE_REPORT_EXPORT',
    taskId: record.taskId || undefined,
    description: `Menghapus file laporan "${record.fileName}" dari Supabase Storage.`,
  });
}
