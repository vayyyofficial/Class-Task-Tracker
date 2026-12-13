# Arsitektur Sistem — Class Task Tracker

## 1. Gambaran Umum

Class Task Tracker dirancang dengan pemisahan tanggung jawab yang tegas antara:
1. **Presentation Layer (`src/`)**: React 19 + TypeScript + Tailwind CSS v4.
2. **Backend Proxy & Auth Layer (`backend/`, `server.ts`, `netlify/functions/api.ts`)**: Express API yang dapat berjalan baik sebagai server Node lokal maupun Netlify Functions (`serverless-http`).
3. **Google Workspace Adapter (`google-apps-script/`)**: Endpoint `doGet`/`doPost` di Google Apps Script yang mengeksekusi operasi Spreadsheet & Google Drive.
4. **Master Data Statis (`src/config/masterData.ts`)**: Sumber kebenaran tunggal untuk daftar resmi **26 siswa**, **15 guru personal + 2 peran pengajar**, dan **18 mata pelajaran** kelas **X ICP TKJ SMK Telkom Malang**.

---

## 2. Alasan Menggunakan Backend Proxy (`/api/*`)

Frontend browser **tidak pernah** berkomunikasi langsung ke Google Apps Script Web App URL karena:
- `GAS_API_SECRET` dan `GAS_WEB_APP_URL` wajib tetap menjadi rahasia server (tidak boleh masuk bundle JS browser dengan awalan `VITE_`).
- Backend Express memvalidasi payload input terhadap `MASTER_DATA` sebelum meneruskannya ke Google Apps Script.
- Backend Express mengelola hashing password (`crypto.scryptSync` + salt acak 16-byte) dan penandatanganan token sesi (`HMAC-SHA256`).

---

## 3. Sistem Autentikasi & Hak Akses (RBAC)

| Role | Hak Akses |
|---|---|
| **Public (Tanpa Login)** | Melihat Dashboard, Daftar Tugas, Detail Tugas (hanya baca), Rekap Siswa, serta Google Workspace Setup hanya saat database belum aktif. |
| **SECRETARY (Sekretaris)** | Login pengelola, membuat/mengedit/mengarsipkan/menghapus tugas, mencentang status 26 siswa, mengunggah lampiran Drive, mencetak & mengarsipkan PDF, membuat pengumuman WhatsApp, dan mengubah profil/password pribadi. |
| **SUPER_ADMIN** | Seluruh akses Sekretaris ditambah akses `Activity Log`, manajemen akun admin (`Admins`), backup JSON ke Google Drive, dan halaman `Google Workspace Setup`. |

### Keamanan Sesi
- Token sesi disimpan **hanya di memori JS** (`src/services/api/httpClient.ts`), tidak ditulis ke `localStorage` maupun `sessionStorage`.
- Endpoint mutasi (`POST`, `PUT`, `PATCH`, `DELETE`) mewajibkan header `X-Requested-With: XMLHttpRequest` dan Bearer token yang diverifikasi ulang terhadap sheet `Admins` (memastikan akun nonaktif langsung ditolak).
- Login dilindungi rate limiter per IP & identifier.
- `backend/services/gasClient.ts` hanya mengizinkan domain HTTPS resmi Google Apps Script (`script.google.com` / `script.googleusercontent.com`).

---

## 4. Perilaku Saat Database Belum Dikonfigurasi

Jika `GAS_WEB_APP_URL` atau `GAS_API_SECRET` belum diisi:
- Backend tidak crash dan tidak mengembalikan data palsu/dummy.
- `GET /api/setup/status` mengembalikan `statusLabel: "Not Configured"` dan `configured: false`.
- `GET /api/public/dashboard` mengembalikan `tasks: []`, `statuses: []`, dan pesan `"Google Spreadsheet belum dikonfigurasi."`.
- Frontend menampilkan banner jujur dan tombol langsung menuju **Google Workspace Setup**.
