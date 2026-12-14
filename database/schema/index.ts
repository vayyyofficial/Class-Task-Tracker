export type SheetName = 'Tasks' | 'TaskStatus' | 'ActivityLogs' | 'Admins' | 'Settings' | 'Teachers' | 'Subjects' | 'TeacherSubjects' | 'Timetable' | 'AcademicPeriods';

export interface SheetColumnDefinition {
  name: string;
  type: 'string' | 'boolean' | 'datetime' | 'enum';
  required: boolean;
  description: string;
  enumValues?: readonly string[];
}

export interface SheetSchemaDefinition {
  sheetName: SheetName;
  primaryKey: string | string[];
  description: string;
  columns: SheetColumnDefinition[];
}

export const SPREADSHEET_SHEETS_SCHEMA: Record<SheetName, SheetSchemaDefinition> = {
  Tasks: {
    sheetName: 'Tasks',
    primaryKey: 'taskId',
    description: 'Menyimpan daftar tugas kelas yang dibuat oleh Sekretaris atau Super Admin.',
    columns: [
      { name: 'taskId', type: 'string', required: true, description: 'ID unik tugas (format TSK-XXXXXXXX).' },
      { name: 'title', type: 'string', required: true, description: 'Judul tugas kelas.' },
      { name: 'subjectId', type: 'string', required: true, description: 'Referensi ID mata pelajaran dari src/config/masterData.ts.' },
      { name: 'teacherId', type: 'string', required: true, description: 'Referensi ID guru/peran pengajar dari src/config/masterData.ts.' },
      { name: 'description', type: 'string', required: false, description: 'Instruksi dan deskripsi pengerjaan tugas.' },
      { name: 'sourceUrl', type: 'string', required: false, description: 'Tautan sumber materi atau pengumpulan eksternal.' },
      { name: 'attachmentUrl', type: 'string', required: false, description: 'URL file lampiran di Google Drive atau URL eksternal.' },
      { name: 'attachmentPath', type: 'string', required: false, description: 'ID file Google Drive untuk pengelolaan hapus/ganti file.' },
      { name: 'attachmentName', type: 'string', required: false, description: 'Nama asli file lampiran.' },
      { name: 'createdAt', type: 'datetime', required: true, description: 'Waktu tugas diberikan (ISO 8601).' },
      { name: 'deadline', type: 'datetime', required: true, description: 'Batas akhir pengumpulan tugas (ISO 8601).' },
      { name: 'status', type: 'enum', required: true, enumValues: ['Active', 'Completed', 'Archived'], description: 'Siklus hidup tugas.' },
      { name: 'createdBy', type: 'string', required: true, description: 'ID admin pembuat tugas.' },
      { name: 'createdByName', type: 'string', required: true, description: 'Nama admin pembuat tugas.' },
      { name: 'updatedAt', type: 'datetime', required: true, description: 'Waktu pembaruan terakhir (ISO 8601).' },
      { name: 'periodId', type: 'string', required: false, description: 'Referensi periode akademik; kosong untuk tugas lama.' },
    ],
  },
  TaskStatus: {
    sheetName: 'TaskStatus',
    primaryKey: ['taskId', 'studentId'],
    description: 'Menyimpan status penyelesaian tugas per siswa (26 siswa resmi X ICP TKJ).',
    columns: [
      { name: 'taskId', type: 'string', required: true, description: 'Referensi taskId pada sheet Tasks.' },
      { name: 'studentId', type: 'string', required: true, description: 'ID stabil siswa dari src/config/masterData.ts (STD-...).' },
      { name: 'completionStatus', type: 'enum', required: true, enumValues: ['Pending', 'Completed'], description: 'Status penyelesaian siswa.' },
      { name: 'completedAt', type: 'datetime', required: false, description: 'Waktu siswa ditandai selesai (ISO 8601).' },
      { name: 'markedBy', type: 'string', required: false, description: 'Nama admin yang menandai status.' },
      { name: 'notes', type: 'string', required: false, description: 'Catatan tambahan status siswa.' },
    ],
  },
  ActivityLogs: {
    sheetName: 'ActivityLogs',
    primaryKey: 'logId',
    description: 'Rekam jejak seluruh aktivitas perubahan data di aplikasi.',
    columns: [
      { name: 'logId', type: 'string', required: true, description: 'ID unik log (format LOG-XXXXXXXX).' },
      { name: 'adminId', type: 'string', required: true, description: 'ID admin pelaku perubahan.' },
      { name: 'adminName', type: 'string', required: true, description: 'Nama lengkap admin pelaku.' },
      { name: 'action', type: 'string', required: true, description: 'Kode aksi (CREATE_TASK, UPDATE_STUDENT_STATUS, dll).' },
      { name: 'taskId', type: 'string', required: false, description: 'ID tugas terkait jika ada.' },
      { name: 'studentId', type: 'string', required: false, description: 'ID siswa terkait jika ada.' },
      { name: 'timestamp', type: 'datetime', required: true, description: 'Waktu kejadian (ISO 8601).' },
      { name: 'description', type: 'string', required: true, description: 'Deskripsi aktivitas yang mudah dibaca.' },
    ],
  },
  Admins: {
    sheetName: 'Admins',
    primaryKey: 'adminId',
    description: 'Menyimpan akun pengelola kelas (Super Admin & Sekretaris) beserta hash scrypt.',
    columns: [
      { name: 'adminId', type: 'string', required: true, description: 'ID unik akun (format ADM-XXXXXXXX).' },
      { name: 'username', type: 'string', required: true, description: 'Username unik login.' },
      { name: 'email', type: 'string', required: true, description: 'Alamat email pengelola.' },
      { name: 'fullName', type: 'string', required: true, description: 'Nama lengkap pengelola.' },
      { name: 'role', type: 'enum', required: true, enumValues: ['SUPER_ADMIN', 'SECRETARY'], description: 'Hak akses pengelola.' },
      { name: 'passwordHash', type: 'string', required: true, description: 'Hash password scrypt (salt:hash) yang dibuat di backend.' },
      { name: 'avatarUrl', type: 'string', required: false, description: 'URL foto profil opsional.' },
      { name: 'isActive', type: 'boolean', required: true, description: 'Status aktif akun (TRUE/FALSE).' },
      { name: 'createdAt', type: 'datetime', required: true, description: 'Waktu pendaftaran akun.' },
      { name: 'lastLoginAt', type: 'datetime', required: false, description: 'Waktu login terakhir.' },
      { name: 'createdBy', type: 'string', required: true, description: 'ID admin pendaftar atau BOOTSTRAP.' },
      { name: 'mustChangePassword', type: 'boolean', required: false, description: 'Wajib mengganti password awal saat login pertama.' },
    ],
  },
  Settings: {
    sheetName: 'Settings',
    primaryKey: 'key',
    description: 'Menyimpan konfigurasi sistem dan metadata folder Google Drive/Spreadsheet.',
    columns: [
      { name: 'key', type: 'string', required: true, description: 'Kunci pengaturan unik.' },
      { name: 'value', type: 'string', required: true, description: 'Nilai pengaturan.' },
      { name: 'description', type: 'string', required: false, description: 'Keterangan pengaturan.' },
      { name: 'updatedAt', type: 'datetime', required: true, description: 'Waktu pembaruan terakhir.' },
    ],
  },
  Teachers: { sheetName: 'Teachers', primaryKey: 'teacherId', description: 'Guru dan peran pengajar.', columns: [
    { name: 'teacherId', type: 'string', required: true, description: 'ID guru stabil.' },
    { name: 'name', type: 'string', required: true, description: 'Nama guru atau pengajar.' },
    { name: 'whatsapp', type: 'string', required: false, description: 'Nomor WhatsApp internasional.' },
    { name: 'isPersonal', type: 'boolean', required: true, description: 'Penanda guru personal atau peran pengajar.' },
    { name: 'isActive', type: 'boolean', required: true, description: 'Status aktif.' },
  ] },
  Subjects: { sheetName: 'Subjects', primaryKey: 'subjectId', description: 'Mata pelajaran.', columns: [
    { name: 'subjectId', type: 'string', required: true, description: 'ID mapel stabil.' },
    { name: 'code', type: 'string', required: true, description: 'Kode mapel.' },
    { name: 'name', type: 'string', required: true, description: 'Nama mapel.' },
    { name: 'isActive', type: 'boolean', required: true, description: 'Status aktif.' },
  ] },
  TeacherSubjects: { sheetName: 'TeacherSubjects', primaryKey: ['subjectId', 'teacherId'], description: 'Relasi many-to-many guru dan mapel.', columns: [
    { name: 'subjectId', type: 'string', required: true, description: 'Referensi mapel.' },
    { name: 'teacherId', type: 'string', required: true, description: 'Referensi guru.' },
  ] },
  Timetable: { sheetName: 'Timetable', primaryKey: 'timetableId', description: 'Metadata jadwal tersimpan di Drive.', columns: [
    { name: 'timetableId', type: 'string', required: true, description: 'ID versi jadwal.' },
    { name: 'fileId', type: 'string', required: true, description: 'ID privat file Drive.' },
    { name: 'fileName', type: 'string', required: true, description: 'Nama file jadwal.' },
    { name: 'mimeType', type: 'string', required: true, description: 'MIME gambar.' },
    { name: 'uploadedBy', type: 'string', required: true, description: 'Admin pengunggah.' },
    { name: 'uploadedAt', type: 'datetime', required: true, description: 'Waktu upload.' },
    { name: 'isActive', type: 'boolean', required: true, description: 'Versi jadwal aktif.' },
  ] },
  AcademicPeriods: { sheetName: 'AcademicPeriods', primaryKey: 'periodId', description: 'Periode akademik dan arsip tugas.', columns: [
    { name: 'periodId', type: 'string', required: true, description: 'ID unik periode.' },
    { name: 'academicYear', type: 'string', required: true, description: 'Tahun ajaran.' },
    { name: 'semester', type: 'enum', required: true, enumValues: ['Gasal', 'Genap'], description: 'Semester.' },
    { name: 'startDate', type: 'string', required: false, description: 'Tanggal mulai.' },
    { name: 'endDate', type: 'string', required: false, description: 'Tanggal akhir.' },
    { name: 'name', type: 'string', required: true, description: 'Nama periode.' },
    { name: 'status', type: 'enum', required: true, enumValues: ['Active', 'Archived'], description: 'Periode aktif atau arsip.' },
  ] },
};

export const REQUIRED_SHEET_NAMES: readonly SheetName[] = [
  'Tasks',
  'TaskStatus',
  'ActivityLogs',
  'Admins',
  'Settings',
  'Teachers',
  'Subjects',
  'TeacherSubjects',
  'Timetable',
  'AcademicPeriods',
];
