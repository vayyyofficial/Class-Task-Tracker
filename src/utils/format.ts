import type { StudentMaster } from '../config/masterData';
import type { TaskWithMetrics } from '../types';

export function formatDateId(value: string, withTime = false): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}

export function formatShortDateTime(value: string): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date) + ' WIB'
  );
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export type DeadlineUrgency = 'overdue' | 'today' | 'soon' | 'normal';

export function getDeadlineInfo(deadlineStr: string): {
  label: string;
  urgency: DeadlineUrgency;
  daysLeft: number;
} {
  if (!deadlineStr) {
    return { label: 'Tanpa batas waktu', urgency: 'normal', daysLeft: 999 };
  }
  const deadline = new Date(deadlineStr);
  if (Number.isNaN(deadline.getTime())) {
    return { label: deadlineStr, urgency: 'normal', daysLeft: 999 };
  }

  const now = new Date();
  const diffMs = deadline.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffMs < 0) {
    return {
      label: `Terlewat ${Math.abs(diffDays)} hari`,
      urgency: 'overdue',
      daysLeft: diffDays,
    };
  }
  if (diffDays <= 1) {
    return {
      label: 'Deadline dekat (< 24 jam)',
      urgency: 'today',
      daysLeft: diffDays,
    };
  }
  if (diffDays <= 3) {
    return {
      label: `${diffDays} hari lagi`,
      urgency: 'soon',
      daysLeft: diffDays,
    };
  }
  return {
    label: `${diffDays} hari lagi`,
    urgency: 'normal',
    daysLeft: diffDays,
  };
}

export function buildWhatsAppAnnouncement(
  task: TaskWithMetrics,
  pendingStudents: StudentMaster[],
  className: string
): string {
  const deadlineText = formatDateId(task.deadline, true);
  const lines = [
    '*PENGUMUMAN KETUNTASAN TUGAS*',
    `Kelas: ${className}`,
    '',
    `Mata Pelajaran: ${task.subjectName}`,
    `Tugas: ${task.title}`,
    `Guru: ${task.teacherName}`,
    `*Deadline: ${deadlineText} WIB*`,
    '',
  ];

  if (pendingStudents.length === 0) {
    lines.push('Seluruh siswa telah menyelesaikan tugas ini. Terima kasih atas kerja samanya!');
  } else {
    lines.push('Berikut daftar siswa yang belum menyelesaikan tugas:');
    lines.push('');
    pendingStudents.forEach((student, idx) => {
      lines.push(`${idx + 1}. ${student.fullName}`);
    });
    lines.push('');
    lines.push('Mohon segera menyelesaikan dan mengumpulkan tugas sebelum deadline.');
  }

  return lines.join('\n');
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function safeHttpUrl(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isImageUrl(url?: string | null): boolean {
  if (!url) return false;
  return /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(url);
}
