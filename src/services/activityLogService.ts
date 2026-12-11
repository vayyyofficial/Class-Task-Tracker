import { getSupabaseClient } from '../lib/supabase';
import type { ActivityLogRecord } from '../types';

interface ActivityLogRow {
  log_id: string;
  admin_id: string | null;
  admin_name: string;
  action: string;
  task_id: string;
  student_id: string;
  description: string;
  created_at: string;
}

export async function recordActivityLog(params: {
  adminId?: string | null;
  adminName: string;
  action: string;
  taskId?: string;
  studentId?: string;
  description: string;
}): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('activity_logs').insert({
    admin_id: params.adminId || null,
    admin_name: params.adminName,
    action: params.action,
    task_id: params.taskId || '',
    student_id: params.studentId || '',
    description: params.description,
  });

  if (error) {
    console.warn('Gagal mencatat activity log:', error.message);
  }
}

export async function fetchActivityLogs(limit = 250): Promise<ActivityLogRecord[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('activity_logs')
    .select('log_id, admin_id, admin_name, action, task_id, student_id, description, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }

  return ((data || []) as ActivityLogRow[]).map((row) => ({
    logId: row.log_id,
    adminId: row.admin_id || '',
    adminName: row.admin_name || row.admin_id || 'Sistem',
    action: row.action,
    taskId: row.task_id || '',
    studentId: row.student_id || '',
    timestamp: row.created_at,
    description: row.description,
  }));
}
