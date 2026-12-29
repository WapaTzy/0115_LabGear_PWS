# Deployment LabGear

Patch ini mempertahankan koneksi lokal dan menyediakan koneksi Supabase serta penyimpanan foto cloud. Gunakan untuk database cloud baru khusus LabGear. Data akun, tiket dan foto dari pgAdmin sebelumnya tidak dipindahkan otomatis. Jangan gunakan data mahasiswa sungguhan untuk demo.

## 1. Persiapan

Salin file dari ZIP sesuai subfolder sumber ke folder backend. Jangan timpa README atau .env. Pastikan git status tidak menunjukkan file rahasia. Instal SDK:

```powershell
npm.cmd install @supabase/supabase-js
```

Perubahan versi lokal bisa diuji dengan tetap menggunakan DB_HOST=127.0.0.1, DB_PORT=5432, DB_SSL=false dan STORAGE_DRIVER=local.

```powershell
npm.cmd test
npm.cmd run check
```

Lakukan tes lokal sebelum mengganti konfigurasi ke cloud. Tes integrasi hanya untuk database lokal. Patch membatasi foto ke 4 MB agar satu permintaan beserta multipart masih di bawah batas standar Vercel 4,5 MB. Perbarui spesifikasi SRS dan validasi/kompresi Android sesuai perubahan ini.

## 2. Buat project Supabase

1. Masuk https://supabase.com/dashboard, buat project LabGear yang baru.
2. Catat password database secara privat. Pilih region yang dekat.
3. Klik Connect → Session pooler. Salin host, user, port 5432 dan database postgres sesuai layar.
4. Buka pengaturan database dan unduh Server root certificate. Gunakan isinya sebagai DB_CA_CERT jika koneksi TLS membutuhkan CA Supabase. Verifikasi TLS tetap aktif.
5. Hentikan backend lokal. Buat salinan konfigurasi privat dengan `Copy-Item .env .env.local-backup` (file backup diabaikan oleh .gitignore).
6. Edit .env mengikuti contoh docs/supabase.env.example. Gunakan password admin khusus cloud dan email yang kamu miliki. Isi DB_SSL=true. Buat JWT_SECRET baru melalui `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` dan simpan hasilnya di .env saja. Jangan mengirimkannya dalam screenshot.
7. Sertifikat PEM dapat disalin menjadi satu baris memakai perintah berikut. Ganti path dengan lokasi sertifikat dari dashboard. Tempel hasil clipboard sebagai nilai DB_CA_CERT di dalam tanda kutip ganda.

```powershell
(Get-Content "C:\path\prod-supabase.cer" -Raw).Replace("`r","").Replace("`n",'\n') | Set-Clipboard
```

## 3. Inisialisasi schema cloud

```powershell
node scripts/cloud-init.js
```

Skrip memigrasikan delapan tabel, mengaktifkan RLS dan menutup akses tabel langsung dari role anon/authenticated. Server Express memakai kredensial PostgreSQL sendiri. Skrip membuat akun laboran dengan CLOUD_ADMIN_EMAIL dan CLOUD_ADMIN_PASSWORD serta enam kategori dan dua belas alat katalog. Akun yang sudah ada tidak direset. Jangan jalankan npm run db:init pada cloud. Periksa delapan tabel pada Table Editor. Setelah sukses, hapus CLOUD_ADMIN_PASSWORD dari env jika sudah disimpan dengan aman di password manager.

Jika project Supabase sudah pernah diinisialisasi oleh versi LabGear sebelumnya, jalankan isi `migrations/003_umy_fields.sql` sekali melalui Supabase SQL Editor sebelum deploy versi terbaru. Migrasi ini menambahkan kolom fakultas dan program studi secara idempoten; tanpa kolom tersebut, pembacaan akun akan gagal.

## 4. Penyimpanan foto cloud

Di Supabase → Storage → New bucket, buat bucket private bernama return-proofs. Atur maksimal 4 MB dan MIME image/jpeg serta image/png. Jangan tambahkan policy publik. Di Settings → API Keys ambil secret key server-side (atau legacy service_role key jika masih tersedia). Isi SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_BUCKET=return-proofs dan STORAGE_DRIVER=supabase dalam .env.

Jalankan npm.cmd start. Buka http://127.0.0.1:5000/api/health lalu Swagger /api-docs/. Login memakai laboran cloud, uji registrasi mahasiswa, aktivasi, pengajuan hingga pengembalian. Periksa file bukti dalam bucket Supabase dan uji apakah pengguna lain menerima 404. Gunakan gambar simulasi.

## 5. Vercel

1. Setelah backend teruji pada Supabase, push perubahan yang benar-benar selesai ke repository 0115_LabGear_PWS. Di https://vercel.com/new, pilih Import Git Repository.
2. Pilih repository tersebut, framework Express bila tersedia. Root Directory adalah folder package.json. Vercel mendeteksi Express dari index.js yang mengekspor app. Tidak perlu membuat vercel.json untuk alur deteksi Express ini.
3. Di Supabase Connect → Transaction pooler, ambil parameter port 6543. Gunakan parameter tersebut pada Vercel, sedangkan pengujian dari laptop boleh tetap menggunakan Session pooler 5432.
4. Isi environment variables di Vercel sebelum Deploy:

| Variabel | Nilai |
|---|---|
| DB_HOST, DB_USER, DB_NAME, DB_PORT, DB_PASSWORD | Data Transaction pooler (DB_NAME postgres, DB_PORT 6543) |
| DB_SSL | true |
| DB_CA_CERT | Isi PEM sertifikat jika diperlukan |
| JWT_SECRET | Secret kuat khusus deployment |
| STORAGE_DRIVER | supabase |
| SUPABASE_URL | URL project |
| SUPABASE_SECRET_KEY | Secret key server-side |
| SUPABASE_BUCKET | return-proofs |
| OPENROUTER_API_KEY, OPENROUTER_MODEL | Opsional untuk fitur AI |

Tidak perlu CLOUD_ADMIN_PASSWORD, DEMO_PASSWORD, PORT atau kredensial demo lokal pada deployment. Jangan masukkan env ke repo publik.

5. Klik Deploy. Setelah selesai, buka URL yang benar-benar diberikan Vercel lalu tambahkan /api/health dan /api-docs/. Login dan lakukan seluruh alur uji ulang. Uji unggah foto, download dengan autentikasi dan penolakan akses. Rate limiter bawaan merupakan pembatas lokal per proses dan belum menjamin kuota global pada serverless. Untuk data nyata, gunakan role database khusus aplikasi, pembatasan permintaan persisten dan audit.

## 6. Commit setelah pekerjaan teruji

- Koneksi cloud: config/database.js dan docs/supabase.env.example.
- Migrasi: scripts/cloud-init.js dan migrations/002_cloud_security.sql.
- Foto cloud: services/storage.js, controller/loans.js, routes/api.js, package.json, package-lock.json plus docs/openapi.json yang mencatat limit foto.
- Persiapan Express di Vercel: index.js, docs/index.html, docs/DEPLOYMENT.md.
- Bukti online: tambahkan URL deployment nyata dan catatan hasil tes ke README.

## Referensi resmi

- https://supabase.com/docs/guides/database/connecting-to-postgres
- https://supabase.com/docs/guides/database/psql
- https://supabase.com/docs/guides/storage/quickstart
- https://vercel.com/docs/frameworks/backend/express
- https://vercel.com/docs/functions/limitations
