# Antigravity Handoff Guide — Class Task Tracker

Dokumen ini disiapkan khusus agar ketika folder project ini dibuka di **Antigravity**, AI developer maupun pemilik project dapat langsung memahami kondisi terkini, arsitektur, file penting, serta langkah lanjutan yang harus dilakukan.

---

## 1. Status Project Saat Ini

- **Frontend, Backend Express, Netlify Functions, Schema Database, dan Google Apps Script sudah selesai disiapkan secara penuh.**
- Seluruh sisa kode **Supabase** (`@supabase/supabase-js`, SQL migrations, helper lama) sudah **dihapus total**.
- **Belum ada Google Spreadsheet atau URL Apps Script yang dihubungkan** (sesuai permintaan pemilik). Saat dijalankan tanpa `.env`, aplikasi menampilkan status jujur `Not Configured` dengan pesan `"Google Spreadsheet belum dikonfigurasi."`.
- Master data resmi di `src/config/masterData.ts` (**26 siswa, 15 guru personal + 2 peran pengajar, 18 mapel**) sudah akurat dan **tidak boleh diubah atau dipecah**.

---

## 2. Peta Cepat File Penting

| Area | Lokasi File | Fungsi |
|---|---|---|
| Master Data Resmi | `src/config/masterData.ts` | Daftar tetap siswa, guru, mapel, dan relasi guru-mapel |
| Database Abstraction (FE) | `src/services/database/spreadsheetRepository.ts` | Seluruh operasi data UI melalui endpoint `/api/*` |
| API HTTP Client (FE) | `src/services/api/httpClient.ts` | Mengelola Bearer token di memori & header `X-Requested-With` |
| Backend API Core | `backend/app.ts`, `backend/routes/*` | Route public, auth (`scrypt` + HMAC), admin CRUD, & setup |
| Google Apps Script Client | `backend/services/gasClient.ts` | Penghubung aman server-side ke `GAS_WEB_APP_URL` |
| Netlify Adapter | `netlify/functions/api.ts`, `netlify.toml` | Menjalankan backend Express yang sama di Netlify Functions |
| Google Apps Script Code | `google-apps-script/*.gs` | Script lengkap siap salin ke `script.google.com` |
| Schema Spreadsheet | `database/schema/index.ts`, `database/spreadsheet-structure.json` | Kontrak resmi 5 sheet (`Tasks`, `TaskStatus`, `ActivityLogs`, `Admins`, `Settings`) |
| Setup Diagnostics UI | `src/features/admin/GoogleWorkspaceSetupPage.tsx` | Halaman `/workspace-setup` untuk test koneksi & `Initialize Database` |

---

## 3. Tugas Antigravity Berikutnya (Saat Melanjutkan Integrasi Google)

Ketika pemilik project sudah siap membuat atau menghubungkan akun Google miliknya di Antigravity, ikuti urutan berikut:

1. **Verifikasi Lokal Awal**:
   - Jalankan `npm install`
   - Jalankan `npm run check:config`
   - Jalankan `npm run lint` dan `npm run build`
2. **Deploy Google Apps Script**:
   - Ikuti panduan lengkap pada `docs/GOOGLE_SPREADSHEET_SETUP.md` (Langkah 1–7) atau ringkasan `docs/GOOGLE_SETUP.md` untuk menyalin folder `google-apps-script/` ke project Apps Script baru.
   - Set `API_SECRET` pada Script Properties Apps Script.
   - Jalankan `initializeDatabase()` sekali di Apps Script (atau via UI `/workspace-setup` setelah Web App dideploy).
   - Deploy Apps Script sebagai Web App (`Execute as: Me`, `Who has access: Anyone`).
3. **Konfigurasi Environment Variables**:
   - Buat `.env` dari `.env.example` lalu isi `GAS_WEB_APP_URL`, `GAS_API_SECRET`, dan `SESSION_SECRET` (wajib 32+ karakter acak).
   - **Jangan** menambahkan awalan `VITE_` pada ketiga variabel tersebut.
4. **Uji End-to-End**:
   - Jalankan `npm run dev` dan buka `/workspace-setup`.
   - Klik **Test Connection** dan pastikan semua 5 sheet + Google Drive folder terdeteksi `Siap`.
   - Buka `/admin/login`, daftarkan **Super Admin Pertama** (bootstrap otomatis aktif saat sheet `Admins` masih kosong).
   - Uji Create Task, upload lampiran Google Drive, checklist 26 siswa, Export PDF (tersimpan ke Drive), dan Activity Log.
5. **Deploy ke Production (GitHub + Netlify)**:
   - Push ke GitHub, hubungkan ke Netlify, dan set 3 environment variables yang sama di Dashboard Netlify (`Site configuration → Environment variables`).
   - Pastikan tidak menimpa `netlify.toml` (sudah mengatur redirect `/api/*` → `/.netlify/functions/api/:splat`).

---

## 4. Aturan Penting Untuk Developer / AI Berikutnya

- Jangan membuat koneksi langsung dari browser ke Google Apps Script (harus selalu lewat `/api/*`).
- Jangan menambahkan database SQL/NoSQL baru (semua data transaksional disimpan di 5 sheet Google Spreadsheet).
- Jangan membuat fitur edit/tambah/hapus siswa, guru, atau mata pelajaran di UI (harus selalu membaca `src/config/masterData.ts`).
- Jangan menaruh secret/URL GAS ke `.env.example` atau file yang ikut ter-commit ke GitHub.
