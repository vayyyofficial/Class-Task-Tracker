# Kajenter Task — Struktur Database Spreadsheet

Google Spreadsheet tetap menjadi database utama. Frontend mengakses backend; backend mengirim aksi terautentikasi ke Apps Script. Apps Script membaca/menulis sheet dan file Drive.

## Sheet

| Sheet | Kunci | Tujuan |
| --- | --- | --- |
| `Tasks` | `taskId` | Tugas, tenggat, guru/mapel, status, dan `periodId`. |
| `TaskStatus` | `taskId` + `studentId` | Status Completed/Pending setiap siswa untuk tugas. |
| `ActivityLogs` | `logId` | Jejak perubahan akun dan data. |
| `Admins` | `adminId` | Username, role, hash password, dan status; hanya backend/GAS yang mengaksesnya. |
| `Settings` | `key` | Nilai konfigurasi aplikasi nonsecret. |
| `Teachers` | `teacherId` | Nama, WhatsApp opsional, status aktif, dan penanda peran personal. |
| `Subjects` | `subjectId` | Kode, nama, dan status aktif mata pelajaran. |
| `TeacherSubjects` | `subjectId` + `teacherId` | Relasi pengajar ke mapel. |
| `Timetable` | `timetableId` | Metadata jadwal; file gambar tetap di Drive privat. |
| `AcademicPeriods` | `periodId` | Tahun ajaran, semester, tanggal, nama, status, dan catatan. |

Migrasi `migrateExistingDatabase` menambahkan sheet/header yang kurang pada Spreadsheet ID yang sudah terkonfigurasi. Header baru hanya ditambahkan di ujung bila header lama cocok sebagai prefix; header yang tidak cocok menyebabkan migrasi berhenti. Seed guru/mapel/periode hanya dilakukan bila sheet masing-masing kosong. Baris tugas dan status lama tidak dipindahkan atau direset.

`TaskStatus` tidak dipreseed untuk semua 26 siswa pada pembuatan tugas oleh schema saat ini; tampilan menghitung status yang belum tersimpan sebagai Pending. ID siswa tetap stabil dari master roster di `src/config/masterData.ts`.

## Data sensitif

Jangan membagikan Spreadsheet langsung ke sekretaris. Hash password, `API_SECRET`, session signing secret, Spreadsheet ID, dan Drive folder IDs tidak dikirim ke frontend. Rahasia koneksi GAS hanya berada pada environment backend dan Script Properties.

Detail header kanonis juga tercantum di `google-apps-script/Config.gs` dan `database/schema/sheets.schema.json`.
