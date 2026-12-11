# Class Task Tracker — X ICP TKJ SMK Telkom Malang

Sistem monitoring tugas kelas dan ketuntasan siswa untuk **X ICP TKJ — SMK Telkom Malang (Semester Gasal 2026/2027)** dengan arsitektur modern berbasis **Supabase** (PostgreSQL, Authentication, Row Level Security, Storage, dan Realtime).

## Fitur Utama

- **Public Dashboard & Daftar Tugas**: Monitoring statistik ketuntasan kelas (26 siswa, 15 guru personal + 2 peran pengajar, 18 mata pelajaran), pencarian, filter, dan pengurutan dengan pembaruan sinkron secara *realtime*.
- **Detail Tugas & Checklist Siswa**: Pelacakan status pengerjaan seluruh 26 siswa, *bulk update* status (Selesai / Belum Selesai), serta unggah & pratinjau lampiran gambar/dokumen pada Supabase Storage.
- **Rekap Siswa & Pengumuman WhatsApp**: Rekap ketuntasan per siswa dan generator teks pengumuman siswa yang masih berstatus *Pending*.
- **Ekspor PDF Client-Side & Arsip Storage**: Pembuatan laporan PDF ukuran A4 per tugas maupun rekap seluruh tugas langsung di browser menggunakan `jsPDF`, lengkap dengan riwayat arsip laporan di bucket privat Supabase Storage (`task-reports` via *Signed URL*).
- **Autentikasi & Role-Based Access Control (RBAC)**: Login email & kata sandi menggunakan **Supabase Auth** dengan peran **Super Admin** dan **Sekretaris**, didukung kebijakan **Row Level Security (RLS)** di tingkat database, unggah foto profil (`profile-avatars`), dan cadangan data JSON terstruktur.
- **Supabase Connection & Activity Log**: Halaman diagnostik live untuk memverifikasi konektivitas database, autentikasi, master data, kesiapan PDF, serta uji baca/tulis Storage, beserta pencatatan log seluruh aktivitas admin.
- **Light Mode & Dark Mode**: Identitas warna resmi Merah (`#D71920`), Hitam (`#171717`), dan Putih (`#FFFFFF`) serta responsif untuk desktop, tablet, dan mobile.

## Struktur Folder

```text
├── src/
│   ├── components/    # Modal tugas, WhatsApp, upload avatar, status badge, toast
│   ├── config/        # Master data resmi siswa, guru, dan mata pelajaran
│   ├── hooks/         # Hook tema, notifikasi toast, data & realtime subscription
│   ├── layouts/       # Kerangka tata letak sidebar, topbar, dan navigasi mobile
│   ├── lib/           # Inisialisasi terpusat Supabase client & formatter error
│   ├── pages/         # Seluruh halaman aplikasi (Dashboard, Tugas, Rekap, Admin, dll)
│   ├── services/      # Lapisan layanan auth, task CRUD, storage, log, & health check
│   ├── types/         # Definisi tipe TypeScript aplikasi & database
│   └── utils/         # Validasi input, generator PDF A4, dan helper format
├── supabase/
│   └── migrations/    # Skrip SQL idempoten (skema tabel, seed, RLS, & Storage buckets)
├── netlify.toml       # Konfigurasi build & SPA redirect Netlify
├── server.ts          # Server dev preview AI Studio / lokal
└── .env.example       # Template variabel environment Supabase
```

## Konfigurasi Database & Storage (Supabase)

1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** lalu jalankan file migrasi berikut secara berurutan:
   - `supabase/migrations/202612110001_schema_and_master_data.sql`
   - `supabase/migrations/202612110002_rls_functions_and_storage.sql`
3. Salin **Project URL** dan **anon public key** dari **Project Settings -> API**.

## Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env
# Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY pada file .env
npm run dev
```

## Build & Verifikasi

```bash
npm run lint
npm run build
```

## Deployment ke Netlify via GitHub

1. Push source code ke repository GitHub (pastikan `.env` tidak ikut terunggah karena sudah berada di `.gitignore`).
2. Di Netlify, pilih **Add new project -> Import an existing project** lalu hubungkan repository GitHub Anda.
3. Konfigurasi otomatis terbaca dari `netlify.toml`:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. Tambahkan Environment Variables pada **Site configuration -> Environment variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Klik **Deploy site**. Setelah live, daftarkan URL domain Netlify Anda pada **Authentication -> URL Configuration -> Site URL & Redirect URLs** di dashboard Supabase.
