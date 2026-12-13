# Inventaris Fitur — Class Task Tracker (X ICP TKJ SMK Telkom Malang)

Dokumen ini mencatat seluruh fitur yang tersedia di project sebelum dan sesudah proses analisis, perapian, verifikasi build, dan persiapan integrasi Google Spreadsheet.

---

## 1. Daftar Halaman & Routing (`src/app/routes.ts`)

| View ID | Path URL | Akses | Komponen Utama | Fungsi |
|---|---|---|---|---|
| `dashboard` | `/` atau `/dashboard` | Public | `src/features/dashboard/DashboardPage.tsx` | Ringkasan statistik kelas, tugas aktif, progres ketuntasan, pencarian, dan akses cepat. |
| `tasks` | `/tasks` | Public | `src/features/tasks/TasksPage.tsx` | Daftar seluruh tugas dengan filter status (`Active`, `Completed`, `Archived`), mata pelajaran, dan pencarian. |
| `task-detail` | `/tasks/:taskId` | Public (baca) / Admin (checklist) | `src/features/tasks/TaskDetailPage.tsx` | Detail instruksi tugas, lampiran, link sumber, dan checklist ketuntasan 26 siswa resmi. |
| `student-recap` | `/recap` atau `/student-recap` | Public | `src/features/students/StudentRecapPage.tsx` | Rekap ketuntasan seluruh 26 siswa dan rincian tugas per siswa. |
| `admin-login` | `/admin/login` atau `/login` | Public | `src/features/authentication/AdminLoginPage.tsx` | Login pengelola (Super Admin / Sekretaris) serta aktivasi Super Admin pertama (bootstrap). |
| `admin-tasks` | `/admin/tasks` | Admin (`SECRETARY` & `SUPER_ADMIN`) | `src/features/tasks/TasksPage.tsx` | Manajemen tugas: buat baru, edit, arsipkan, pulihkan, dan hapus permanen. |
| `reports` | `/admin/reports` | Admin (`SECRETARY` & `SUPER_ADMIN`) | `src/features/reports/ReportsPage.tsx` | Export PDF per tugas, Export PDF seluruh tugas, arsip PDF ke Google Drive, dan backup JSON database. |
| `activity-logs` | `/admin/logs` | `SUPER_ADMIN` | `src/features/admin/ActivityLogsPage.tsx` | Audit trail seluruh perubahan data oleh admin. |
| `admin-accounts` | `/admin/accounts` | `SUPER_ADMIN` (kelola semua) / `SECRETARY` (profil sendiri) | `src/features/admin/AdminAccountsPage.tsx` | Manajemen akun pengelola (tambah akun, ubah role, aktif/nonaktif, ubah password). |
| `workspace-setup` | `/workspace-setup` atau `/setup` | Public (saat belum aktif) / `SUPER_ADMIN` | `src/features/admin/GoogleWorkspaceSetupPage.tsx` | Diagnostik environment variables, status 5 sheet & Google Drive, `Test Connection`, dan `Initialize Database`. |

---

## 2. Status Fitur (Sebelum vs Sesudah Pengerjaan)

| No | Fitur | Status Sebelum | Status Sesudah | Catatan Teknis |
|---|---|---|---|---|
| 1 | Public Dashboard | Tersedia | Dipertahankan & Terverifikasi | Membaca data dari `/api/public/dashboard`; menampilkan status jujur `Not Configured` jika `.env` belum diisi. |
| 2 | Daftar Tugas & Filter/Pencarian | Tersedia | Dipertahankan & Terverifikasi | Filter status, mapel, dan pencarian global di `AppLayout` & `TasksPage`. |
| 3 | Detail Tugas | Tersedia | Dipertahankan & Terverifikasi | Menampilkan detail tugas, link sumber, lampiran Drive, dan daftar 26 siswa. |
| 4 | Create New Task | Tersedia | Dipertahankan & Terverifikasi | Validasi terhadap `MASTER_DATA` di frontend & backend; membuat 26 baris `TaskStatus` awal otomatis. |
| 5 | Edit Task | Tersedia | Dipertahankan & Terverifikasi | Menggunakan optimistic locking (`expectedUpdatedAt`) di `TaskService.gs`. |
| 6 | Archive / Restore / Delete Task | Tersedia | Dipertahankan & Terverifikasi | Memindahkan status ke `Archived`/`Active`, atau hapus permanen beserta lampiran Drive & `TaskStatus`. |
| 7 | Checklist Penyelesaian 26 Siswa | Tersedia | Dipertahankan & Terverifikasi | Toggle per siswa dan bulk update seluruh 26 siswa melalui `/api/admin/tasks/:taskId/status`. |
| 8 | Rekap Seluruh Siswa & Per Siswa | Tersedia | Dipertahankan & Terverifikasi | Dihitung berdasarkan 26 siswa resmi di `src/config/masterData.ts`. |
| 9 | Export PDF per Tugas & Seluruh Tugas | Tersedia | Dipertahankan & Terverifikasi | Menggunakan `jspdf` + `jspdf-autotable` (`src/utils/pdfGenerator.ts`) dan dapat diarsipkan ke Google Drive. |
| 10 | Generate WhatsApp Announcement | Tersedia | Dipertahankan & Terverifikasi | `src/features/announcements/WhatsAppModal.tsx` membuat format pesan pengumuman tugas siap salin. |
| 11 | Admin Login & Bootstrap Super Admin | Tersedia | Dipertahankan & Terverifikasi | Hashing `scrypt` + token HMAC-SHA256 di memori (`httpClient.ts`), rate limiting login di `authService.ts`. |
| 12 | Role Super Admin & Sekretaris (RBAC) | Tersedia | Dipertahankan & Terverifikasi | Divalidasi di `backend/middleware/authMiddleware.ts` dan `adminRoutes.ts`. |
| 13 | Activity Log | Tersedia | Dipertahankan & Terverifikasi | Tercatat otomatis pada sheet `ActivityLogs` di setiap mutasi data melalui Apps Script. |
| 14 | Google Workspace Setup | Tersedia | Dipertahankan & Terverifikasi | Terhubung ke `/api/setup/status`, `/api/setup/test`, dan `/api/setup/initialize`. |
| 15 | Light Mode & Dark Mode | Tersedia | Dipertahankan & Terverifikasi | Menggunakan `useTheme.ts` dan warna resmi (`#D71920`, `#171717`, `#FFFFFF`, Dark `#111111`/`#222222`/`#EF4444`). |
| 16 | Responsive Design & Animasi | Tersedia | Dipertahankan & Terverifikasi | Sidebar collapsible desktop, mobile drawer, dan transisi `motion/react`. |
| 17 | Dependency & Build (`npm install`, `npm run build`) | Gagal (`ERESOLVE` `esbuild`) & belum ada `package-lock.json` | Diperbaiki & Siap | Konflik versi `esbuild` dengan `vite` diselesaikan, `package-lock.json` dibuat, `tsc` & `vite build` lulus. |
