# Database Schema — Google Spreadsheet

Class Task Tracker menggunakan **Google Spreadsheet** sebagai database utama melalui perantara **Google Apps Script Web App (`google-apps-script/`)** dan **Backend API (`backend/` / `netlify/functions/`)**.

## Prinsip Desain

1. **Master Data Statis Terpusat (`src/config/masterData.ts`)**:
   Data resmi **26 siswa**, **15 guru personal + 2 peran pengajar**, dan **18 mata pelajaran** untuk **X ICP TKJ SMK Telkom Malang** disimpan secara eksklusif di `src/config/masterData.ts` (read-only dari UI). Data tersebut tidak diduplikasi ke tab Spreadsheet agar tidak terjadi ketidaksinkronan.
2. **5 Sheet Operasional Resmi**:
   - `Tasks`: menyimpan tugas kelas (`Active`, `Completed`, `Archived`).
   - `TaskStatus`: menyimpan status ketuntasan per pasangan `(taskId, studentId)`.
   - `ActivityLogs`: menyimpan audit trail seluruh perubahan oleh admin/sekretaris.
   - `Admins`: menyimpan akun `SUPER_ADMIN` dan `SECRETARY` dengan `passwordHash` berbasis `scrypt` (tanpa password plaintext).
   - `Settings`: menyimpan metadata aplikasi dan referensi ID folder Google Drive.
3. **Inisialisasi Idempotent**:
   Fungsi `initializeDatabase()` di `google-apps-script/Setup.gs` aman dijalankan berulang kali:
   - Hanya membuat Spreadsheet `CLASS TASK TRACKER - X ICP TKJ` jika `SPREADSHEET_ID` belum ada.
   - Hanya membuat sheet & header kolom jika belum ada atau baris masih kosong.
   - Tidak pernah menimpa atau menghapus data yang sudah tercatat.
