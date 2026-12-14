# Kajenter Task — Pembaruan Apps Script Production

Panduan ini untuk project GAS dan Spreadsheet yang sudah berjalan. Jangan membuat project/Spreadsheet baru dan jangan menjalankan `initializeDatabase()` pada production.

## Sebelum mengubah source

1. Pastikan perubahan website/backend yang sedang Anda tinjau sudah disetujui. Simpan salinan source Apps Script saat ini sebagai backup lokal melalui editor. Sebelum migrasi schema, dari Google Drive gunakan **Make a copy** pada Spreadsheet production dan simpan copy sebagai backup; jangan mengubah `SPREADSHEET_ID` ke copy tersebut.
2. Di project folder ini jalankan `npm run build:gas`.
3. Buka `google-apps-script/Code.gs` dan salin seluruh isi file hasil bundle.
4. Buka [script.google.com](https://script.google.com), pilih project GAS yang URL `/exec`-nya saat ini dipakai website, lalu buka `Code.gs`.
5. Ganti seluruh isi `Code.gs` lama dengan bundle tersebut. Jangan menambah bundle sebagai file kedua dan jangan mengubah file `appsscript.json`.
6. Klik **Save**. Biarkan Script Properties yang sudah ada tetap persis seperti semula: `SPREADSHEET_ID`, `DRIVE_FOLDER_ID`, `ATTACHMENTS_FOLDER_ID`, `REPORTS_FOLDER_ID`, `TIMETABLE_FOLDER_ID` (jika ada), dan `API_SECRET`. Jangan menyalin nilainya ke chat/source.

## Otorisasi dan deployment versi baru

1. Di editor, pilih fungsi `doGet` tidak perlu dijalankan manual; endpoint health tidak memerlukan otorisasi interaktif baru jika deployment lama sudah berfungsi.
2. Buka **Deploy → Manage deployments**.
3. Pilih deployment Web App production yang sama, klik ikon edit, pilih **New version**, lalu klik **Deploy**. Jangan memilih **New deployment**. Pertahankan konfigurasi **Execute as: Me** dan akses yang sama dengan deployment sebelumnya.
4. Pertahankan URL `/exec` lama. Jangan mengganti `GAS_WEB_APP_URL`, `GAS_API_SECRET`, atau `SESSION_SECRET` pada backend.
5. Buka URL lama dengan akhiran `?action=health`. Harus keluar JSON berisi service `Kajenter Task GAS API`. Respons tidak boleh berisi secret atau ID.

Jika Google meminta otorisasi, tinjau izin melalui akun pemilik Spreadsheet/Drive dan setujui hanya pada halaman Google resmi. Jangan kirim kredensial melalui chat.

## Migrasi schema yang mempertahankan data

Setelah source GAS baru aktif, jalankan backend terbaru yang telah disetujui. Login sebagai Super Admin, buka **Pengaturan Sistem**, tekan **Test Connection**, lalu gunakan **Migrasi Schema Aman**. Endpoint ini memanggil `migrateExistingDatabase` dengan `SPREADSHEET_ID` yang sudah ada. Fungsi tersebut menolak berjalan jika ID tidak tersedia/tidak dapat dibuka, menambahkan sheet/header yang kurang, dan tidak membuat Spreadsheet atau folder root pengganti. Seed master data hanya masuk jika sheet terkait masih kosong; nomor WhatsApp tidak dibuat-buat. Jangan menjalankan `initializeDatabase()`.

Periksa hasil migrasi pada halaman Pengaturan Sistem: semua 10 sheet harus terdeteksi. Sheet lama dan baris tugas/status/log/admin dipertahankan.

## Migrasi akun Super Admin

1. Pastikan login lama masih berhasil sebelum migrasi.
2. Buka **Pengaturan Akun** dan tekan **Perbarui Identitas dengan Aman**.
3. Backend memverifikasi session Super Admin dan Apps Script memeriksa bahwa tepat satu Super Admin aktif sedang login, ID akun tetap sama, dan username `kajenter.35` belum dipakai akun lain.
4. Setelah sukses, keluar dan login kembali sebagai `kajenter.35` menggunakan password lama. Password hash tidak diubah dan email dikosongkan.
5. Jika migrasi gagal, hentikan langkah berikutnya dan simpan pesan error. Fungsi tidak menghapus akun atau membuat akun duplikat.

## Pemeriksaan yang perlu dikirim kembali

Kirim hanya hasil nonrahasia: apakah health menampilkan service yang benar, status koneksi/schema, dan apakah login ulang dengan username baru berhasil. Jangan kirim URL privat bila mengandung token, API secret, password, isi `.env`, atau screenshot Script Properties.

Pengujian tulis/baca fitur (misalnya membuat dan mengarsipkan data uji) dilakukan setelah migrasi schema berhasil. Aksi production ini menulis ke Spreadsheet nyata; pastikan backend yang disetujui sedang mengarah ke workspace production yang benar.
