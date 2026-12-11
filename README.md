# Class Task Tracker — X ICP TKJ SMK Telkom Malang

Sistem monitoring tugas kelas dan ketuntasan siswa untuk **X ICP TKJ — SMK Telkom Malang (Semester Gasal 2026/2027)**, terintegrasi langsung dengan **Google Sheets**, **Google Apps Script**, dan **Google Drive**.

## Fitur Utama

- **Public Dashboard & Daftar Tugas**: Monitoring statistik ketuntasan kelas (26 siswa, 15 guru personal + 2 peran pengajar, 18 mata pelajaran), pencarian, filter, dan pengurutan.
- **Detail Tugas & Checklist Siswa**: Pelacakan status pengerjaan seluruh 26 siswa, bulk update, dan tautan sumber/lampiran tervalidasi.
- **Rekap Siswa & Pengumuman WhatsApp**: Rekap ketuntasan per siswa dan generator teks pengumuman siswa yang masih berstatus *Pending*.
- **Ekspor PDF Otomatis ke Google Drive**: Pembuatan laporan PDF ukuran A4 per tugas maupun rekap seluruh tugas yang tersimpan langsung ke Google Drive.
- **Autentikasi & Role-Based Access Control (RBAC)**: Peran **Super Admin** dan **Sekretaris** dengan hashing password `scrypt`, sesi HMAC-SHA256 (`Authorization: Bearer` + cookie `HttpOnly`), dan pembatasan percobaan login.
- **Google Connection & Activity Log**: Pemeriksaan koneksi aktual ke Google Apps Script, Google Sheets, Google Drive, baca/tulis database, dan kesiapan PDF, serta pencatatan seluruh aktivitas admin.
- **Light Mode & Dark Mode**: Identitas warna resmi Merah (`#D71920`), Hitam (`#171717`), dan Putih (`#FFFFFF`) serta responsif untuk desktop, tablet, dan mobile.

## Master Data Resmi

Seluruh master data siswa, guru, mata pelajaran, dan relasi guru–mapel dikelola terpusat pada `src/config/masterData.ts` (tidak dapat diubah melalui UI untuk menjaga konsistensi ID Google Sheets).

## Arsitektur & Kompatibilitas Deployment

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 (`npm run build` -> `dist/`)
- **Backend (Server Lokal / Preview)**: Express (`server.ts`) menggunakan router API pada `server/routes.ts`
- **Backend (Netlify Production)**: Netlify Function serverless (`netlify/functions/api.ts`) yang membungkus router `server/routes.ts` yang sama dengan redirect `/api/* -> /.netlify/functions/api/:splat` melalui `netlify.toml`
- **Database & Penyimpanan**: Google Sheets + Google Apps Script (`gas/Code.gs`) + Google Drive

## Environment Variables (Server-Side Only)

| Variable | Fungsi | Lokasi |
|---|---|---|
| `GAS_WEB_APP_URL` | Endpoint Web App Google Apps Script | Server / Netlify Env |
| `GAS_SHARED_SECRET` | Validasi shared secret antara backend dan Apps Script | Server / Netlify Env |
| `SESSION_SECRET` | Kunci penandatangan token sesi admin agar konsisten lintas instance serverless | Server / Netlify Env (Direkomendasikan di Production) |

> **Catatan Keamanan:** `SPREADSHEET_ID`, `DRIVE_FOLDER_ID`, dan `SHARED_SECRET` disimpan aman di **Script Properties** Google Apps Script (`script.google.com`). Tidak ada secret atau kredensial Google di frontend (`VITE_*`).

## Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env
# Isi GAS_WEB_APP_URL dan GAS_SHARED_SECRET di file .env
npm run dev
```

## Build & Verifikasi Production

```bash
npm run lint
npm run build
```

## Deployment ke Netlify via GitHub

1. Push source code ke repository GitHub (pastikan `.env` tidak ikut terunggah karena sudah masuk `.gitignore`).
2. Di Netlify, pilih **Add new project -> Import an existing project** lalu pilih repository GitHub Anda.
3. Konfigurasi otomatis terbaca dari `netlify.toml`:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Functions directory:** `netlify/functions`
4. Tambahkan Environment Variables di **Site configuration -> Environment variables**:
   - `GAS_WEB_APP_URL`
   - `GAS_SHARED_SECRET`
   - `SESSION_SECRET` (string acak minimal 32 karakter agar sesi login admin stabil di lingkungan serverless)
5. Klik **Deploy site**.
