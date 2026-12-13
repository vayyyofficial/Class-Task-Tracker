# Panduan Struktur Database — Google Spreadsheet & Master Data

## 1. Pemisahan Data

1. **Master Data Resmi Kelas (`src/config/masterData.ts`)**:
   - Berisi **26 siswa resmi**, **15 guru personal + 2 peran pengajar**, dan **18 mata pelajaran** kelas **X ICP TKJ SMK Telkom Malang**.
   - Bersifat read-only dari UI (tidak dapat ditambah/edit/hapus lewat Admin Panel).
   - `studentId` diturunkan secara stabil dari nama lengkap (`STD-...`), sehingga ID siswa selalu konsisten dengan baris di sheet `TaskStatus`.
2. **Database Transaksional (`Google Spreadsheet: CLASS TASK TRACKER - X ICP TKJ`)**:
   - Berisi 5 sheet resmi yang dibuat otomatis oleh `initializeDatabase()` di `google-apps-script/Setup.gs`.

---

## 2. Spesifikasi 5 Sheet Resmi

### Sheet 1: `Tasks`
Menyimpan seluruh tugas kelas.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `taskId` | string | Primary key (`TSK-XXXXXXXX`) |
| `title` | string | Judul tugas |
| `subjectId` | string | ID mapel dari `masterData.ts` (`SUB-...`) |
| `teacherId` | string | ID guru/peran dari `masterData.ts` (`TCH-...` / `ROLE-...`) |
| `description` | string | Instruksi tugas |
| `sourceUrl` | string | Tautan materi/pengumpulan opsional |
| `attachmentUrl` | string | URL lampiran Google Drive / eksternal |
| `attachmentPath` | string | ID file Google Drive untuk hapus/ganti lampiran |
| `attachmentName` | string | Nama asli file lampiran |
| `createdAt` | datetime | Waktu tugas dibuat (ISO 8601) |
| `deadline` | datetime | Batas waktu pengumpulan (ISO 8601) |
| `status` | enum | `Active` \| `Completed` \| `Archived` |
| `createdBy` | string | `adminId` pembuat |
| `createdByName` | string | Nama lengkap pembuat |
| `updatedAt` | datetime | Waktu pembaruan terakhir |

### Sheet 2: `TaskStatus`
Menyimpan status ketuntasan per siswa untuk setiap tugas.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `taskId` | string | Referensi `Tasks.taskId` |
| `studentId` | string | Referensi siswa dari `masterData.ts` (`STD-...`) |
| `completionStatus` | enum | `Pending` \| `Completed` |
| `completedAt` | datetime | Waktu dikonfirmasi selesai |
| `markedBy` | string | Nama admin yang menandai |
| `notes` | string | Catatan opsional |

### Sheet 3: `ActivityLogs`
Menyimpan audit trail seluruh perubahan oleh admin/sekretaris.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `logId` | string | Primary key (`LOG-XXXXXXXX`) |
| `adminId` | string | Pelaku perubahan |
| `adminName` | string | Nama lengkap pelaku |
| `action` | string | Kode aktivitas (`CREATE_TASK`, `UPDATE_STUDENT_STATUS`, dll.) |
| `taskId` | string | ID tugas terkait (opsional) |
| `studentId` | string | ID siswa terkait (opsional) |
| `timestamp` | datetime | Waktu kejadian (ISO 8601) |
| `description` | string | Ringkasan perubahan |

### Sheet 4: `Admins`
Menyimpan akun pengelola (`SUPER_ADMIN` & `SECRETARY`).

| Kolom | Tipe | Keterangan |
|---|---|---|
| `adminId` | string | Primary key (`ADM-XXXXXXXX`) |
| `username` | string | Username unik (huruf kecil) |
| `email` | string | Alamat email unik |
| `fullName` | string | Nama lengkap pengelola |
| `role` | enum | `SUPER_ADMIN` \| `SECRETARY` |
| `passwordHash` | string | Hash `scrypt` (`saltHex:derivedHex`) |
| `avatarUrl` | string | URL avatar opsional |
| `isActive` | boolean | `TRUE` \| `FALSE` |
| `createdAt` | datetime | Waktu pembuatan akun |
| `lastLoginAt` | datetime | Waktu login terakhir |
| `createdBy` | string | `BOOTSTRAP` atau `adminId` pembuat |

### Sheet 5: `Settings`
Menyimpan metadata aplikasi dan ID folder Google Drive.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `key` | string | Primary key pengaturan |
| `value` | string | Nilai pengaturan |
| `description` | string | Deskripsi pengaturan |
| `updatedAt` | datetime | Waktu pembaruan terakhir |

---

## 3. Struktur Folder Google Drive

Saat `initializeDatabase()` dijalankan, sistem membuat struktur folder berikut:

```text
CLASS TASK TRACKER - X ICP TKJ/
├── [Spreadsheet] CLASS TASK TRACKER - X ICP TKJ
├── Lampiran Tugas/       # File PDF/gambar/dokumen lampiran soal tugas
└── Laporan PDF/          # Arsip laporan PDF per tugas, rekap all-tasks, & backup JSON
```
