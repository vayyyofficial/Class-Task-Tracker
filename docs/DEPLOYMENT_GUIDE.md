# Panduan Deployment Production (GitHub + Netlify)

Website ini dirancang agar **100% kompatibel** baik saat dijalankan lokal (`npm run dev` di port `3000`) maupun saat di-deploy ke **Netlify** melalui **GitHub**.

---

## 1. Konfigurasi Build & Functions (`netlify.toml`)

File `netlify.toml` sudah terkonfigurasi dengan pengaturan berikut:
- **Build command**: `npm run build`
- **Publish directory**: `dist`
- **Functions directory**: `netlify/functions` (Node 22, bundler `esbuild`)
- **API Redirect**: `/api/*` → `/.netlify/functions/api/:splat` (status `200`)
- **SPA Fallback**: `/*` → `/index.html` (status `200`)

---

## 2. Environment Variables Wajib di Netlify

Sebelum atau sesudah deploy pertama ke Netlify, buka:
**Netlify Dashboard → Site configuration → Environment variables**, lalu tambahkan:

| Key | Contoh / Nilai | Catatan |
|---|---|---|
| `GAS_WEB_APP_URL` | `https://script.google.com/macros/s/.../exec` | URL Web App dari Google Apps Script Anda |
| `GAS_API_SECRET` | `rahasia-panjang-anda` | Harus sama persis dengan `API_SECRET` di Script Properties GAS |
| `SESSION_SECRET` | `kunci-hmac-minimal-32-karakter` | Kunci penandatanganan token login pengelola |

> **Penting:** Setelah mengubah Environment Variables di Netlify, lakukan **Trigger deploy → Deploy site** agar Netlify Functions memuat nilai terbaru.

---

## 3. Verifikasi Pasca-Deploy

1. Cek endpoint kesehatan API: `https://domain-anda.netlify.app/api/health` → harus mengembalikan JSON `ok: true`.
2. Buka `https://domain-anda.netlify.app/workspace-setup` → cek indikator seluruh Environment Variables dan status 5 sheet Google Spreadsheet.
3. Buka `https://domain-anda.netlify.app/admin/login` → buat akun Super Admin pertama jika baru pertama kali diinisialisasi.
