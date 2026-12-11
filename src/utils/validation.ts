import { MASTER_DATA, getInstructorsForSubject } from '../config/masterData';
import type { AdminRole, TaskLifecycleStatus } from '../types';

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const ALLOWED_AVATAR_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export function validateHttpUrl(value: string, label: string): void {
  const trimmed = value.trim();
  if (!trimmed) return;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`${label} harus diawali http:// atau https://.`);
    }
  } catch {
    throw new Error(`${label} tidak valid. Gunakan URL http:// atau https://.`);
  }
}

export function validateTaskInput(input: {
  title: string;
  subjectId: string;
  teacherId: string;
  sourceUrl: string;
  attachmentUrl: string;
  deadline: string;
  status: TaskLifecycleStatus;
}) {
  const title = input.title.trim();
  if (title.length < 3) {
    throw new Error('Nama tugas wajib diisi minimal 3 karakter.');
  }
  if (!MASTER_DATA.subjects.some((s) => s.id === input.subjectId)) {
    throw new Error('Mata pelajaran tidak valid pada master data.');
  }
  const instructors = getInstructorsForSubject(input.subjectId, MASTER_DATA);
  if (!instructors.some((t) => t.id === input.teacherId)) {
    throw new Error('Guru/pengajar tidak sesuai dengan mata pelajaran yang dipilih.');
  }
  if (!input.deadline) {
    throw new Error('Batas pengumpulan (deadline) wajib diisi.');
  }
  validateHttpUrl(input.sourceUrl, 'Link sumber / materi');
  validateHttpUrl(input.attachmentUrl, 'URL lampiran');
  if (!['Active', 'Completed', 'Archived'].includes(input.status)) {
    throw new Error('Status tugas tidak valid.');
  }
}

export function validateUsername(username: string): string {
  const clean = username.trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,32}$/.test(clean)) {
    throw new Error('Username harus 3–32 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).');
  }
  return clean;
}

export function validateEmail(email: string): string {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    throw new Error('Format alamat email tidak valid.');
  }
  return clean;
}

export function validateFullName(fullName: string): string {
  const clean = fullName.trim();
  if (clean.length < 2) {
    throw new Error('Nama lengkap minimal 2 karakter.');
  }
  return clean;
}

export function validatePassword(password: string): void {
  if (password.length < 8) {
    throw new Error('Password minimal 8 karakter.');
  }
}

export function validateAdminRole(role: string): AdminRole {
  if (role !== 'SUPER_ADMIN' && role !== 'SECRETARY') {
    throw new Error('Role akun tidak valid.');
  }
  return role;
}

export function validateAttachmentFile(file: File): void {
  if (!file || file.size <= 0) {
    throw new Error('File lampiran tidak boleh kosong.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file lampiran maksimal 5 MB.');
  }
  if (file.type && !ALLOWED_ATTACHMENT_MIMES.has(file.type)) {
    throw new Error('Format lampiran tidak diizinkan. Gunakan PDF, gambar (PNG/JPG/WebP), atau dokumen Office.');
  }
}

export function validateAvatarFile(file: File): void {
  if (!file || file.size <= 0) {
    throw new Error('File foto profil tidak boleh kosong.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Ukuran foto profil maksimal 2 MB.');
  }
  if (!ALLOWED_AVATAR_MIMES.has(file.type)) {
    throw new Error('Foto profil harus berupa gambar PNG, JPG, atau WebP.');
  }
}

export function sanitizeStorageFileName(fileName: string): string {
  return fileName
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'file';
}
