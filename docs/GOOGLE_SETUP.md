# Panduan Setup Google Spreadsheet, Google Apps Script & Google Drive

Untuk instalasi baru, ikuti langkah-langkah di bawah. Untuk Kajenter Task yang sudah terhubung ke production, ikuti **Pembaruan Existing Deployment** terlebih dahulu; jangan membuat project baru atau menjalankan inisialisasi database.

## Pembaruan Existing Deployment

1. Periksa susunan file `.gs` di project production. Jika project hanya memakai satu `Code.gs`, jalankan `npm run build:gas` di repo lalu salin seluruh isi `google-apps-script/Code.gs` ke file `Code.gs` yang sama. Bundel ini memuat aksi `bootstrapAdmin` serta `migratePrimarySuperAdmin`.
2. Jika project production memakai file modular terpisah, **jangan** menambahkan bundel ke samping file-file tersebut. Perbarui isi `Config.gs`, `Api.gs`, `AuthService.gs`, `DriveService.gs`, dan `Setup.gs` dari file dengan nama yang sama di `google-apps-script/`; biarkan modul lain tetap ada.
3. Simpan. Jangan mengganti `appsscript.json`, jangan membuat project baru, dan jangan mengubah Script Properties.
4. Buka **Deploy → Manage deployments**, edit Web App yang saat ini dipakai backend, pilih **New version**, lalu deploy. Pertahankan konfigurasi eksekusi/akses yang ada dan URL `/exec` deployment tersebut.
5. Jangan klik **New deployment**, jangan jalankan `initializeDatabase()`, dan jangan menyalin nilai ID atau secret ke source. Spreadsheet ID, Folder ID, `API_SECRET`, data sheet, dan password hash tetap berada di project/Spreadsheet lama.
6. Verifikasi URL Web App yang sama dengan `?action=health`; respons harus menampilkan `Kajenter Task GAS API`.
7. Jika migrasi Super Admin kemudian gagal karena jumlah Super Admin lebih dari satu atau username sudah digunakan, jangan menghapus akun. Pesan API akan menghentikan migrasi tanpa perubahan; tinjau akun terkait terlebih dahulu.

Untuk migrasi akun, jalankan backend terbaru, masuk dengan akun Super Admin lama, buka **Pengaturan Akun**, lalu pilih **Perbarui Identitas dengan Aman**. Migrasi mempertahankan ID akun dan password hash. Setelah berhasil, keluar lalu masuk dengan `kajenter.35` dan password yang sama.

---

## Langkah 1 — Siapkan Project Google Apps Script

1. Buka [https://script.google.com](https://script.google.com) menggunakan akun Google pengelola.
2. Klik **New Project** dan beri nama `Class Task Tracker — X ICP TKJ Backend`.
3. Di editor Apps Script, aktifkan tampilan `appsscript.json` melalui **Project Settings → Show "appsscript.json" manifest file in editor**.
4. Salin isi dari setiap file berikut di folder `google-apps-script/` ke editor Apps Script:
   - `appsscript.json` (timpa isi manifest yang ada)
   - `Config.gs`
   - `Setup.gs`
   - `SpreadsheetService.gs`
   - `DriveService.gs`
   - `ActivityLogService.gs`
   - `AuthService.gs`
   - `TaskService.gs`
   - `Api.gs`

---

## Langkah 2 — Atur Script Properties

Buka **Project Settings → Script Properties → Edit script properties**, lalu tambahkan:

| Property Key | Wajib | Keterangan |
|---|---|---|
| `API_SECRET` | Ya | String acak panjang (misalnya 32+ karakter). Nilai ini harus **persis sama** dengan `GAS_API_SECRET` di `.env` / Netlify. |
| `SPREADSHEET_ID` | Opsional | Kosongkan jika ingin fungsi `initializeDatabase()` membuat Spreadsheet baru otomatis bernama `CLASS TASK TRACKER - X ICP TKJ`. Isi jika ingin memakai Spreadsheet kosong yang sudah dibuat sebelumnya. |
| `DRIVE_FOLDER_ID` | Opsional | Kosongkan agar dibuatkan otomatis folder root `CLASS TASK TRACKER - X ICP TKJ` beserta subfolder `Lampiran Tugas` dan `Laporan PDF`. |

---

## Langkah 3 — Jalankan Inisialisasi Database (Idempotent)

Anda bisa menjalankan inisialisasi dari **salah satu** cara berikut:

### Cara A: Langsung di Editor Google Apps Script
1. Pilih file `Setup.gs`.
2. Pada dropdown fungsi di toolbar atas, pilih `initializeDatabase`.
3. Klik **Run** dan setujui izin akses Google Sheets & Google Drive saat diminta pertama kali.
4. Pastikan log eksekusi selesai tanpa error. Cek Google Drive Anda: akan tersedia Spreadsheet `CLASS TASK TRACKER - X ICP TKJ` berisi 5 sheet (`Tasks`, `TaskStatus`, `ActivityLogs`, `Admins`, `Settings`) serta folder Drive `CLASS TASK TRACKER - X ICP TKJ`.

### Cara B: Melalui Halaman Google Workspace Setup di Website
Setelah Step 4 (Deploy Web App) dan Step 5 (Env Vars) selesai, buka menu **Google Workspace Setup** di website dan klik **Initialize Database**.

---

## Langkah 4 — Deploy Apps Script sebagai Web App

1. Di editor Apps Script, klik **Deploy → New deployment**.
2. Pilih tipe **Web app**.
3. Isi konfigurasi berikut:
   - **Description**: `Class Task Tracker API v1`
   - **Execute as**: `Me (akun Google Anda)`
   - **Who has access**: `Anyone` *(keamanan tetap dijaga oleh `API_SECRET` yang hanya diketahui server)*
4. Klik **Deploy**, lalu salin **Web app URL** (`https://script.google.com/macros/s/.../exec`).

---

## Langkah 5 — Masukkan Environment Variables ke Website

Isi file `.env` (untuk lokal) dan Environment Variables di Netlify (untuk production):

```env
GAS_WEB_APP_URL=https://script.google.com/macros/s/PASTE_URL_ANDA/exec
GAS_API_SECRET=PASTE_API_SECRET_YANG_SAMA_DENGAN_SCRIPT_PROPERTIES
SESSION_SECRET=STRING_ACAK_MINIMAL_32_KARAKTER_UNTUK_TOKEN_SESI
```

---

## Langkah 6 — Verifikasi & Aktivasi Super Admin Pertama

1. Jalankan website (`npm run dev` atau buka domain Netlify).
2. Buka `/workspace-setup` → klik **Test Connection** → pastikan seluruh indikator (5 sheet + Google Drive) berstatus hijau/siap.
3. Buka `/admin/login`. Karena sheet `Admins` masih kosong, website otomatis menampilkan formulir **Aktivasi Super Admin Pertama**.
4. Buat akun Super Admin pertama Anda, lalu masuk ke panel pengelolaan tugas.
