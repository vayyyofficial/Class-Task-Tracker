# Panduan Koneksi Google Spreadsheet & Google Drive
## Class Task Tracker — X ICP TKJ SMK Telkom Malang

Ikuti langkah-langkah berurutan di bawah ini untuk menghubungkan website dengan akun Google Anda. Anda **tidak perlu** membuat Google Spreadsheet secara manual karena sistem sudah menyiapkan fungsi inisialisasi otomatis.

> **Penting (Keamanan):** Jangan pernah membagikan nilai `GAS_API_SECRET`, `SESSION_SECRET`, atau file `.env` ke publik/GitHub/chat.

---

## LANGKAH 1 — BUKA GOOGLE APPS SCRIPT

1. Buka browser dan masuk ke **[https://script.google.com](https://script.google.com)** menggunakan akun Google yang akan menjadi pemilik database kelas.
2. Klik tombol **New Project** (Project baru) di pojok kiri atas.
3. Klik judul project di bagian atas (biasanya `Untitled project`), lalu ubah namanya menjadi:
   `Class Task Tracker - X ICP TKJ`

---

## LANGKAH 2 — MASUKKAN SOURCE CODE (CUKUP 1 FILE!)

Agar praktis dan tidak rawan salah salin, seluruh kode Apps Script sudah digabungkan menjadi **1 file siap pakai**: `google-apps-script/Code.gs`.

1. Di editor Google Apps Script, file **`Code.gs`** sudah terbuka secara otomatis.
2. Hapus seluruh isi bawaan `Code.gs` (seperti `function myFunction() {}`).
3. Buka file `google-apps-script/Code.gs` dari folder project ini, salin seluruh isinya, lalu tempel (paste) ke `Code.gs` di editor Apps Script.
4. *(Opsional namun disarankan untuk zona waktu `Asia/Jakarta`)*:
   - Klik **Project Settings** (ikon roda gigi) di menu kiri → centang **Show "appsscript.json" manifest file in editor**.
   - Kembali ke **Editor** (`</>`), klik `appsscript.json`, lalu ganti isinya dengan isi dari `google-apps-script/appsscript.json`.
5. Tekan **Ctrl + S** (atau ikon Save) untuk menyimpan.

### Atur `API_SECRET` di Script Properties
1. Buka kembali **Project Settings** (ikon roda gigi).
2. Gulir ke bagian **Script Properties**, lalu klik **Add script property**.
3. Masukkan:
   - **Property**: `API_SECRET`
   - **Value**: buat password acak panjang minimal 32 karakter (contoh: kombinasi huruf besar, kecil, dan angka). **Catat nilai ini dengan aman** karena bersifat **RAHASIA** dan harus sama persis dengan `GAS_API_SECRET` di `.env` / Netlify nanti.
4. Klik **Save script properties**.

---

## LANGKAH 3 — HUBUNGKAN AKUN GOOGLE (OTORISASI)

Saat pertama kali menjalankan fungsi di Apps Script, Google akan meminta izin akses ke Spreadsheet dan Drive Anda:

1. Di menu **Editor** (file `Code.gs`), pada dropdown pilihan fungsi di toolbar atas, pilih **`initializeDatabase`**.
2. Klik tombol **Run**.
3. Akan muncul popup *Authorization required* → klik **Review permissions**.
4. Pilih akun Google Anda.
5. Jika muncul peringatan *"Google hasn't verified this app"*, klik **Advanced** → klik **Go to Class Task Tracker - X ICP TKJ (unsafe)**.
6. Klik **Allow** untuk memberikan izin:
   - Melihat, mengedit, membuat, dan menghapus file Google Drive.
   - Melihat, mengedit, membuat, dan menghapus Google Sheets Anda.

---

## LANGKAH 4 — BUAT DATABASE SPREADSHEET

Setelah Anda klik **Allow** pada Langkah 3, fungsi `initializeDatabase()` akan berjalan otomatis (jika belum, klik **Run** sekali lagi pada `initializeDatabase`).

Fungsi ini bersifat **idempotent** (aman dijalankan ulang tanpa membuat duplikat) dan akan otomatis:
1. Membuat Google Spreadsheet baru bernama **`CLASS TASK TRACKER - X ICP TKJ`**.
2. Membuat 5 sheet beserta header kolomnya:
   - `Tasks`
   - `TaskStatus`
   - `ActivityLogs`
   - `Admins`
   - `Settings`
3. Membuat folder di Google Drive bernama **`CLASS TASK TRACKER - X ICP TKJ`** beserta 2 subfolder di dalamnya:
   - `Lampiran Tugas`
   - `Laporan PDF`
4. Menyimpan `SPREADSHEET_ID`, `DRIVE_FOLDER_ID`, `ATTACHMENTS_FOLDER_ID`, dan `REPORTS_FOLDER_ID` secara otomatis ke **Script Properties** Apps Script.

Anda dapat mengecek Google Drive Anda untuk memastikan Spreadsheet dan folder tersebut sudah terbuat.

---

## LANGKAH 5 — DEPLOY GOOGLE APPS SCRIPT

Agar website dapat berkomunikasi dengan Apps Script melalui backend:

1. Di kanan atas editor Google Apps Script, klik **Deploy → New deployment**.
2. Pada bagian *Select type* (ikon roda gigi), pilih **Web app**.
3. Isi konfigurasi berikut:
   - **Description**: `Class Task Tracker API v1`
   - **Execute as**: `Me (akun Google Anda)`
   - **Who has access**: `Anyone` *(aman karena setiap request POST wajib menyertakan `API_SECRET` dari server backend)*
4. Klik **Deploy**.
5. Salin **Web app URL** yang muncul (berformat `https://script.google.com/macros/s/.../exec`). Nilai ini diperlukan untuk `GAS_WEB_APP_URL`.

---

## LANGKAH 6 — MASUKKAN CONFIGURATION

### A. Untuk Menjalankan di Komputer Lokal
1. Salin file `.env.example` menjadi `.env` di folder root project.
2. Buka file `.env` dan isi ketiga variabel berikut (semuanya bersifat **RAHASIA / server-side only**, jangan ditulis di `src/`):
   - **`GAS_WEB_APP_URL`**: tempel **Web app URL** dari Langkah 5.
   - **`GAS_API_SECRET`**: tempel nilai **`API_SECRET`** yang Anda buat di Langkah 2.
   - **`SESSION_SECRET`**: isi dengan string acak baru minimal 32 karakter untuk menandatangani token login admin.

### B. Untuk Production di Netlify
1. Buka **Netlify Dashboard → Site configuration → Environment variables**.
2. Tambahkan ketiga variabel yang sama persis (`GAS_WEB_APP_URL`, `GAS_API_SECRET`, `SESSION_SECRET`).
3. Lakukan **Trigger deploy → Deploy site** agar Netlify Functions memuat variabel baru.

---

## LANGKAH 7 — TEST CONNECTION

Lakukan pengujian menyeluruh untuk memastikan seluruh alur baca/tulis berjalan:

1. **Cek Koneksi & Schema**:
   - Jalankan `npm run dev` (atau buka URL Netlify Anda).
   - Buka halaman `/workspace-setup` (**Google Workspace Setup**).
   - Klik **Test Connection**. Pastikan status berubah menjadi **Connected** dan semua 5 sheet (`Tasks`, `TaskStatus`, `ActivityLogs`, `Admins`, `Settings`) serta **Google Drive** berstatus hijau/siap.
2. **Aktivasi Super Admin Pertama (Menulis ke Sheet `Admins`)**:
   - Buka `/admin/login`. Karena sheet `Admins` masih kosong, isi formulir **Aktivasi Super Admin Pertama** dan simpan.
   - Pastikan Anda berhasil masuk dan baris akun tercatat di sheet `Admins`.
3. **Uji Menulis & Membaca Tugas (Sheet `Tasks` & `TaskStatus`)**:
   - Buat satu tugas uji coba dari menu **Manajemen Tugas → Buat Tugas Baru**.
   - Buka detail tugas tersebut, centang beberapa siswa, lalu refresh halaman (F5). Pastikan data tugas dan checklist tetap tersimpan (dibaca ulang dari Google Spreadsheet).
4. **Uji Google Drive & Export PDF**:
   - Di menu **Laporan**, klik **Export PDF** pada tugas uji coba atau laporan seluruh tugas, dan uji simpan ke arsip Google Drive.
   - Buka folder `CLASS TASK TRACKER - X ICP TKJ / Laporan PDF` di Google Drive Anda untuk memastikan file PDF tersimpan.
   - Jika pengujian selesai, Anda boleh menghapus tugas uji coba melalui tombol Hapus Permanen agar data kelas kembali bersih.
