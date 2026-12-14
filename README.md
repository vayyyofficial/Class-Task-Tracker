# Class Task Tracker — X ICP TKJ SMK Telkom Malang

Sistem monitoring tugas kelas, checklist ketuntasan 26 siswa resmi, rekap individu, ekspor laporan PDF, arsip Google Drive, dan pengumuman WhatsApp otomatis untuk **X ICP TKJ — SMK Telkom Malang**.

Project ini telah direstrukturisasi penuh menjadi arsitektur modular yang siap dikembangkan lebih lanjut dan dihubungkan ke **Google Spreadsheet** melalui **Google Apps Script** bersama **Antigravity**.

---

## Arsitektur Utama

```text
React + TypeScript (Frontend SPA)
        │
        ▼  (/api/*)
Express Server (Dev/Node) / Netlify Functions (Production)
        │  [Menyisipkan GAS_API_SECRET di sisi server]
        ▼  (HTTPS POST JSON)
Google Apps Script Web App (google-apps-script/)
        │
        ├──▶ Google Spreadsheet ("CLASS TASK TRACKER - X ICP TKJ")
        │       ├── Tasks
        │       ├── TaskStatus
        │       ├── ActivityLogs
        │       ├── Admins
        │       └── Settings
        │
        └──▶ Google Drive ("CLASS TASK TRACKER - X ICP TKJ")
                ├── Lampiran Tugas
                └── Laporan PDF
```

---

## Struktur Folder Utama

```text
.
├── backend/                     # Backend API modular (Express)
│   ├── config/env.ts            # Validasi environment variables server
│   ├── middleware/              # Autentikasi Bearer HMAC & otorisasi role
│   ├── routes/                  # Route public, auth, admin, setup, health
│   ├── services/                # gasClient.ts & authService.ts (scrypt + HMAC)
│   └── app.ts                   # Express app factory (dipakai server.ts & Netlify)
├── database/                    # Definisi skema resmi 10 sheet Google Spreadsheet
│   ├── schema/                  # TypeScript schema & sheets.schema.json
│   ├── spreadsheet-structure.json
│   └── README.md
├── docs/                        # Dokumentasi lengkap arsitektur & handoff Antigravity
│   ├── ANTIGRAVITY_HANDOFF.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_GUIDE.md
│   ├── DEPLOYMENT_GUIDE.md
│   └── GOOGLE_SETUP.md
├── google-apps-script/          # Kode siap salin ke script.google.com
│   ├── Api.gs
│   ├── ActivityLogService.gs
│   ├── AuthService.gs
│   ├── Config.gs
│   ├── DriveService.gs
│   ├── Setup.gs                 # Inisialisasi awal & migrasi schema aman
│   ├── SpreadsheetService.gs
│   ├── TaskService.gs
│   ├── MasterDataService.gs
│   ├── AcademicService.gs
│   └── TimetableService.gs
│   └── appsscript.json
├── netlify/functions/api.ts     # Adapter Netlify Functions (serverless-http)
├── public/                      # Aset statis publik & favicon.svg
├── scripts/verify-config.mjs    # Verifikasi struktur file & environment lokal
├── src/
│   ├── app/                     # App root & route parser
│   ├── components/              # Komponen UI umum & layout (AppLayout)
│   ├── config/masterData.ts     # Master data resmi 26 siswa, guru, & 18 mapel
│   ├── features/                # Halaman per fitur (dashboard, tasks, students, admin, dll)
│   ├── hooks/                   # React hooks (useTaskTrackerData, useTheme, useToasts)
│   ├── services/                # API httpClient & Database Repository abstraction
│   ├── styles/index.css         # Tailwind CSS v4 + tema terang/gelap resmi
│   ├── types/index.ts           # Kontrak TypeScript aplikasi
│   └── utils/                   # Format tanggal WIB, validasi, generator PDF jsPDF
├── .env.example                 # Template environment variables (tanpa kredensial)
├── netlify.toml                 # Konfigurasi build & redirect API Netlify
└── server.ts                    # Entry point server dev & Node production
```

---

## Menjalankan Secara Lokal

1. Pastikan Node.js 20+ (disarankan Node 22) sudah terpasang.
2. Instal dependensi:
   ```bash
   npm install
   ```
3. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   *(Selama Google Spreadsheet belum dihubungkan, nilai di `.env` boleh dikosongkan. Aplikasi akan menampilkan status `Not Configured` dengan pesan `"Google Spreadsheet belum dikonfigurasi."` secara jujur.)*
4. Verifikasi struktur & konfigurasi:
   ```bash
   npm run check:config
   ```
5. Jalankan server pengembangan (port `3000`):
   ```bash
   npm run dev
   ```
6. Uji build & TypeScript:
   ```bash
   npm run lint
   npm run build
   npm run build:gas
   ```

---

## Dokumentasi Lanjutan

- Panduan handoff untuk Antigravity: `docs/ANTIGRAVITY_HANDOFF.md`
- Panduan setup Google Spreadsheet & Apps Script: `docs/GOOGLE_SETUP.md`
- Panduan update GAS production: `docs/GOOGLE_APPS_SCRIPT_FINAL_SETUP.md`
- Arsitektur teknis & keamanan: `docs/ARCHITECTURE.md`
- Skema database 10 sheet: `docs/DATABASE_SCHEMA.md`
- Panduan deploy ke GitHub & Netlify: `docs/DEPLOYMENT_GUIDE.md`
