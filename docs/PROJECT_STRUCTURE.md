# Struktur Project — Class Task Tracker (X ICP TKJ SMK Telkom Malang)

Dokumen ini menjelaskan fungsi setiap folder dan file penting di dalam repository agar mudah dipahami oleh developer maupun AI coding tools.

---

## Pohon Struktur Folder

```text
class-task-tracker/
├── backend/                          # Backend API Express (dipakai lokal & Netlify Functions)
│   ├── config/
│   │   └── env.ts                    # Pembaca & validator environment variables server-side
│   ├── middleware/
│   │   └── authMiddleware.ts         # Validasi header AJAX, Bearer token HMAC, dan role RBAC
│   ├── routes/
│   │   ├── adminRoutes.ts            # Endpoint CRUD tugas, checklist, Drive, PDF, log, akun, backup
│   │   ├── authRoutes.ts             # Endpoint login, bootstrap Super Admin, session, ganti password
│   │   ├── healthRoutes.ts           # Endpoint GET /api/health
│   │   ├── publicRoutes.ts           # Endpoint baca publik dashboard & detail tugas
│   │   └── setupRoutes.ts            # Endpoint status, test koneksi, dan initialize database
│   ├── services/
│   │   ├── authService.ts            # Hashing password scrypt, HMAC token, rate limiter login
│   │   └── gasClient.ts              # HTTP client aman dari backend ke Google Apps Script
│   └── app.ts                        # Factory Express app (/api/*)
│
├── database/                         # Definisi kontrak skema 5 sheet Google Spreadsheet
│   ├── schema/
│   │   ├── index.ts                  # Definisi TypeScript kolom & tipe data 5 sheet
│   │   └── sheets.schema.json        # Representasi JSON skema sheet
│   ├── spreadsheet-structure.json    # Ringkasan nama Spreadsheet, folder Drive, & header kolom
│   └── README.md                     # Penjelasan aturan skema database
│
├── docs/                             # Dokumentasi teknis, setup, dan handoff
│   ├── ANTIGRAVITY_HANDOFF.md        # Panduan lengkap handoff untuk developer / AI
│   ├── ARCHITECTURE.md               # Penjelasan arsitektur proxy, keamanan, & RBAC
│   ├── DATABASE_GUIDE.md             # Panduan detail struktur 5 sheet Spreadsheet
│   ├── DEPLOYMENT_GUIDE.md           # Panduan deploy ke GitHub & Netlify
│   ├── FEATURE_INVENTORY.md          # Daftar seluruh fitur & status sebelum/sesudah
│   ├── GOOGLE_SETUP.md               # Ringkasan setup Google Apps Script
│   ├── GOOGLE_SPREADSHEET_SETUP.md   # Panduan langkah demi langkah (Langkah 1–7) koneksi Google
│   └── PROJECT_STRUCTURE.md          # Dokumen ini
│
├── google-apps-script/               # Source code Google Apps Script (disalin ke script.google.com)
│   ├── ActivityLogService.gs         # Pencatatan dan pembacaan sheet ActivityLogs
│   ├── Api.gs                        # Router doGet / doPost & verifikasi API_SECRET
│   ├── AuthService.gs                # Manajemen sheet Admins
│   ├── Config.gs                     # Konstanta nama sheet, header, folder, & Script Properties
│   ├── DriveService.gs               # Pembuatan folder Drive, upload lampiran, arsip PDF
│   ├── Setup.gs                      # Fungsi initializeDatabase() idempotent & diagnostik
│   ├── SpreadsheetService.gs         # Operasi baca/tulis Spreadsheet thread-safe (LockService)
│   ├── TaskService.gs                # Operasi CRUD Tasks dan TaskStatus
│   └── appsscript.json               # Manifest project Google Apps Script
│
├── netlify/
│   └── functions/
│       └── api.ts                    # Adapter serverless-http untuk menjalankan backend/app.ts di Netlify
│
├── public/
│   ├── assets/.gitkeep               # Placeholder folder aset publik
│   └── favicon.svg                   # Ikon aplikasi
│
├── scripts/
│   └── verify-config.mjs             # Script CLI untuk memverifikasi kelengkapan file & .env
│
├── src/                              # Frontend React 19 + TypeScript + Tailwind CSS v4
│   ├── app/
│   │   ├── App.tsx                   # Root aplikasi, state routing, modal, dan toast
│   │   └── routes.ts                 # Parser URL & pemetaan judul halaman
│   ├── components/
│   │   ├── common/                   # ConfirmDialog, StatusBadge, ToastContainer
│   │   ├── layout/                   # AppLayout (sidebar, topbar, search, theme toggle)
│   │   └── ui/                       # Komponen UI dasar (EmptyState)
│   ├── config/
│   │   └── masterData.ts             # Master data resmi 26 siswa, 15 guru + 2 peran, 18 mapel
│   ├── features/
│   │   ├── admin/                    # ActivityLogsPage, AdminAccountsPage, GoogleWorkspaceSetupPage
│   │   ├── announcements/            # WhatsAppModal
│   │   ├── authentication/           # AdminLoginPage
│   │   ├── dashboard/                # DashboardPage
│   │   ├── reports/                  # ReportsPage
│   │   ├── students/                 # StudentRecapPage
│   │   └── tasks/                    # TasksPage, TaskDetailPage, TaskFormModal
│   ├── hooks/
│   │   ├── useTaskTrackerData.ts     # Hook utama pemuat data tugas, status, & sesi admin
│   │   ├── useTheme.ts               # Hook Light/Dark mode
│   │   └── useToasts.ts              # Hook notifikasi toast
│   ├── services/
│   │   ├── api/
│   │   │   └── httpClient.ts         # Fetch wrapper (/api/*), Bearer token di memori, AJAX header
│   │   └── database/
│   │       ├── database.types.ts     # Interface repository & input payload
│   │       ├── index.ts              # Ekspor terpusat repository
│   │       └── spreadsheetRepository.ts # Implementasi repository memanggil backend API
│   ├── styles/
│   │   └── index.css                 # Konfigurasi Tailwind CSS v4 & variabel tema
│   ├── types/
│   │   └── index.ts                  # Tipe data domain aplikasi
│   ├── utils/
│   │   ├── format.ts                 # Pemformat tanggal WIB, sanitasi URL, download Blob
│   │   ├── pdfGenerator.ts           # Generator PDF jsPDF + AutoTable (per tugas & semua tugas)
│   │   └── validation.ts             # Validasi form tugas & ukuran/ekstensi lampiran
│   └── main.tsx                      # Entry point React DOM
│
├── .env.example                      # Template environment variables server-side (tanpa rahasia)
├── .gitignore                        # Daftar file/folder yang dikecualikan dari Git
├── index.html                        # HTML root SPA
├── netlify.toml                      # Konfigurasi build, functions, dan redirect Netlify
├── package.json                      # Daftar dependensi & npm scripts
├── package-lock.json                 # Lockfile resmi npm untuk build deterministik
├── README.md                         # Ringkasan project & cara menjalankan lokal
├── server.ts                         # Entry point server Node/Express (dev Vite + prod static)
├── tsconfig.json                     # Konfigurasi TypeScript
└── vite.config.ts                    # Konfigurasi bundler Vite & Tailwind
```
