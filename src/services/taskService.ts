import type { RealtimeChannel } from '@supabase/supabase-js';
import { MASTER_DATA, getActiveStudents } from '../config/masterData';
import { formatSupabaseError, getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import type {
  AdminUserPublic,
  StudentCompletionStatus,
  TaskLifecycleStatus,
  TaskRecord,
  TaskStatusRecord,
} from '../types';
import { validateTaskInput } from '../utils/validation';
import { recordActivityLog } from './activityLogService';
import { deleteTaskAttachment } from './storageService';

interface TaskRow {
  task_id: string;
  title: string;
  subject_id: string;
  teacher_id: string;
  description: string;
  source_url: string;
  attachment_url: string;
  attachment_path: string;
  attachment_name: string;
  deadline: string;
  status: TaskLifecycleStatus;
  created_by: string | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

interface TaskStatusRow {
  task_id: string;
  student_id: string;
  completion_status: StudentCompletionStatus;
  completed_at: string | null;
  marked_by: string;
  notes: string;
}

function mapTaskRow(row: TaskRow): TaskRecord {
  return {
    taskId: row.task_id,
    title: row.title,
    subjectId: row.subject_id,
    teacherId: row.teacher_id,
    description: row.description || '',
    sourceUrl: row.source_url || '',
    attachmentUrl: row.attachment_url || '',
    attachmentPath: row.attachment_path || '',
    attachmentName: row.attachment_name || '',
    createdAt: row.created_at,
    deadline: row.deadline,
    status: row.status,
    createdBy: row.created_by || '',
    createdByName: row.created_by_name || '',
    updatedAt: row.updated_at,
  };
}

function mapTaskStatusRow(row: TaskStatusRow): TaskStatusRecord {
  return {
    taskId: row.task_id,
    studentId: row.student_id,
    completionStatus: row.completion_status === 'Completed' ? 'Completed' : 'Pending',
    completedAt: row.completed_at || '',
    markedBy: row.marked_by || '',
    notes: row.notes || '',
  };
}

export async function fetchPublicDashboardData(): Promise<{
  tasks: TaskRecord[];
  statuses: TaskStatusRecord[];
}> {
  if (!isSupabaseConfigured()) {
    return { tasks: [], statuses: [] };
  }

  const supabase = getSupabaseClient();
  const tasksRes = await supabase
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false });

  if (tasksRes.error) {
    throw new Error(formatSupabaseError(tasksRes.error, 'Gagal memuat daftar tugas dari Supabase.'));
  }

  const allStatusRows: TaskStatusRow[] = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('task_statuses')
      .select('task_id, student_id, completion_status, completed_at, marked_by, notes')
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(formatSupabaseError(error, 'Gagal memuat status ketuntasan siswa.'));
    }

    const batch = (data || []) as TaskStatusRow[];
    allStatusRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return {
    tasks: ((tasksRes.data || []) as TaskRow[]).map(mapTaskRow),
    statuses: allStatusRows.map(mapTaskStatusRow),
  };
}

export async function createTask(
  payload: {
    title: string;
    subjectId: string;
    teacherId: string;
    description: string;
    sourceUrl: string;
    attachmentUrl: string;
    attachmentPath: string;
    attachmentName: string;
    createdAt: string;
    deadline: string;
    status: TaskLifecycleStatus;
  },
  actor: AdminUserPublic
): Promise<TaskRecord> {
  validateTaskInput(payload);
  const supabase = getSupabaseClient();

  const { data: insertedTask, error: insertErr } = await supabase
    .from('tasks')
    .insert({
      title: payload.title.trim(),
      subject_id: payload.subjectId,
      teacher_id: payload.teacherId,
      description: payload.description.trim(),
      source_url: payload.sourceUrl.trim(),
      attachment_url: payload.attachmentUrl.trim(),
      attachment_path: payload.attachmentPath.trim(),
      attachment_name: payload.attachmentName.trim(),
      created_at: payload.createdAt || new Date().toISOString(),
      deadline: payload.deadline,
      status: payload.status,
      created_by: actor.adminId,
      created_by_name: actor.fullName,
    })
    .select('*')
    .single();

  if (insertErr || !insertedTask) {
    throw new Error(formatSupabaseError(insertErr, 'Gagal membuat tugas baru di PostgreSQL Supabase.'));
  }

  const task = mapTaskRow(insertedTask as TaskRow);
  const activeStudents = getActiveStudents(MASTER_DATA);

  if (activeStudents.length > 0) {
    const initialStatusRows = activeStudents.map((student) => ({
      task_id: task.taskId,
      student_id: student.studentId,
      completion_status: 'Pending',
      completed_at: null,
      marked_by: '',
      marked_by_id: null,
      notes: '',
    }));

    const { error: statusErr } = await supabase
      .from('task_statuses')
      .upsert(initialStatusRows, { onConflict: 'task_id,student_id' });

    if (statusErr) {
      throw new Error(
        formatSupabaseError(statusErr, 'Tugas terbuat, namun gagal membuat daftar checklist siswa.')
      );
    }
  }

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'CREATE_TASK',
    taskId: task.taskId,
    description: `Membuat tugas "${task.title}" untuk ${activeStudents.length} siswa.`,
  });

  return task;
}

export async function updateTask(
  taskId: string,
  payload: {
    title: string;
    subjectId: string;
    teacherId: string;
    description: string;
    sourceUrl: string;
    attachmentUrl: string;
    attachmentPath: string;
    attachmentName: string;
    createdAt?: string;
    deadline: string;
    status: TaskLifecycleStatus;
    expectedUpdatedAt?: string;
  },
  actor: AdminUserPublic
): Promise<TaskRecord> {
  if (!taskId.trim()) throw new Error('ID tugas tidak valid.');
  validateTaskInput(payload);

  const supabase = getSupabaseClient();

  let query = supabase
    .from('tasks')
    .update({
      title: payload.title.trim(),
      subject_id: payload.subjectId,
      teacher_id: payload.teacherId,
      description: payload.description.trim(),
      source_url: payload.sourceUrl.trim(),
      attachment_url: payload.attachmentUrl.trim(),
      attachment_path: payload.attachmentPath.trim(),
      attachment_name: payload.attachmentName.trim(),
      ...(payload.createdAt ? { created_at: payload.createdAt } : {}),
      deadline: payload.deadline,
      status: payload.status,
    })
    .eq('task_id', taskId);

  if (payload.expectedUpdatedAt) {
    query = query.eq('updated_at', payload.expectedUpdatedAt);
  }

  const { data, error } = await query.select('*').maybeSingle();

  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal memperbarui tugas.'));
  }
  if (!data) {
    throw new Error(
      'Tugas tidak ditemukan atau baru saja diubah oleh pengelola lain. Muat ulang data lalu coba lagi.'
    );
  }

  const updated = mapTaskRow(data as TaskRow);

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'UPDATE_TASK',
    taskId: updated.taskId,
    description: `Memperbarui tugas "${updated.title}".`,
  });

  return updated;
}

export async function archiveTask(task: TaskRecord, actor: AdminUserPublic): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('tasks')
    .update({ status: 'Archived' })
    .eq('task_id', task.taskId);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal mengarsipkan tugas.'));
  }

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'ARCHIVE_TASK',
    taskId: task.taskId,
    description: `Mengarsipkan tugas "${task.title}".`,
  });
}

export async function restoreTask(task: TaskRecord, actor: AdminUserPublic): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('tasks')
    .update({ status: 'Active' })
    .eq('task_id', task.taskId);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal memulihkan tugas.'));
  }

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'RESTORE_TASK',
    taskId: task.taskId,
    description: `Memulihkan tugas "${task.title}" ke daftar aktif.`,
  });
}

export async function deleteTask(task: TaskRecord, actor: AdminUserPublic): Promise<void> {
  const supabase = getSupabaseClient();

  if (task.attachmentPath) {
    await deleteTaskAttachment(task.attachmentPath).catch(() => undefined);
  }

  const { error } = await supabase.from('tasks').delete().eq('task_id', task.taskId);
  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal menghapus tugas secara permanen.'));
  }

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: 'DELETE_TASK',
    taskId: task.taskId,
    description: `Menghapus permanen tugas "${task.title}".`,
  });
}

export async function toggleStudentStatus(
  taskId: string,
  studentId: string,
  completionStatus: StudentCompletionStatus,
  actor: AdminUserPublic,
  notes = ''
): Promise<TaskStatusRecord> {
  const activeStudents = getActiveStudents(MASTER_DATA);
  const student = activeStudents.find((s) => s.studentId === studentId);
  if (!student) {
    throw new Error('Siswa tidak ditemukan dalam master data resmi.');
  }

  const supabase = getSupabaseClient();
  const nowIso = completionStatus === 'Completed' ? new Date().toISOString() : null;
  const markedBy = completionStatus === 'Completed' ? actor.fullName : '';

  const { data, error } = await supabase
    .from('task_statuses')
    .upsert(
      {
        task_id: taskId,
        student_id: studentId,
        completion_status: completionStatus,
        completed_at: nowIso,
        marked_by: markedBy,
        marked_by_id: completionStatus === 'Completed' ? actor.adminId : null,
        notes: notes.trim(),
      },
      { onConflict: 'task_id,student_id' }
    )
    .select('task_id, student_id, completion_status, completed_at, marked_by, notes')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Gagal menyimpan status siswa ke PostgreSQL.'));
  }

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: completionStatus === 'Completed' ? 'MARK_STUDENT_COMPLETED' : 'MARK_STUDENT_PENDING',
    taskId,
    studentId,
    description: `Menandai ${student.fullName} sebagai ${
      completionStatus === 'Completed' ? 'Selesai' : 'Belum Selesai'
    }.`,
  });

  return mapTaskStatusRow(data as TaskStatusRow);
}

export async function bulkUpdateTaskStatus(
  taskId: string,
  completionStatus: StudentCompletionStatus,
  actor: AdminUserPublic
): Promise<void> {
  const activeStudents = getActiveStudents(MASTER_DATA);
  if (activeStudents.length === 0) {
    throw new Error('Daftar siswa di master data kosong.');
  }

  const supabase = getSupabaseClient();
  const nowIso = completionStatus === 'Completed' ? new Date().toISOString() : null;
  const markedBy = completionStatus === 'Completed' ? actor.fullName : '';

  const rows = activeStudents.map((student) => ({
    task_id: taskId,
    student_id: student.studentId,
    completion_status: completionStatus,
    completed_at: nowIso,
    marked_by: markedBy,
    marked_by_id: completionStatus === 'Completed' ? actor.adminId : null,
    notes: '',
  }));

  const { error } = await supabase
    .from('task_statuses')
    .upsert(rows, { onConflict: 'task_id,student_id' });

  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal memperbarui status seluruh siswa.'));
  }

  await recordActivityLog({
    adminId: actor.adminId,
    adminName: actor.fullName,
    action: completionStatus === 'Completed' ? 'BULK_COMPLETE_TASK' : 'BULK_RESET_TASK',
    taskId,
    description: `Memperbarui massal ${activeStudents.length} siswa menjadi ${
      completionStatus === 'Completed' ? 'Selesai' : 'Belum Selesai'
    }.`,
  });
}

export function subscribeToTaskChanges(onChange: () => void): () => void {
  if (!isSupabaseConfigured()) return () => undefined;

  const supabase = getSupabaseClient();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const scheduleRefresh = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      onChange();
    }, 350);
  };

  const channel: RealtimeChannel = supabase
    .channel('ctt-public-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'tasks' },
      scheduleRefresh
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'task_statuses' },
      scheduleRefresh
    )
    .subscribe();

  return () => {
    if (timer) clearTimeout(timer);
    supabase.removeChannel(channel).catch(() => undefined);
  };
}
