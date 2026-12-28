# Cara mencatat perkembangan PWS

Repository backend memakai nama `0115_LabGear_PWS`. Android berada di `0115_LabGear`. Simpan ZIP hasil ekstraksi sebagai bahan kerja di luar folder Git. Mulailah dari folder Git kosong. Pindahkan bagian yang sudah kamu pelajari dan uji secara bertahap. Jangan push seluruh contoh sekaligus.

## Tahap pertama untuk hari ini

1. Pelajari ERD, bedakan pengguna peminjam dan laboran pemeriksa. Pastikan nama tabel sama dengan migrasi SQL. Tulis keputusan desainmu di README.
2. Siapkan repository GitHub kosong tanpa README otomatis. Buat folder khusus repo di PowerShell. Ubah lokasi bila drive D berbeda.

```powershell
Set-Location "D:\SEMESTER 5\PWS"
New-Item -ItemType Directory -Path "0115_LabGear_PWS"
Set-Location ".\0115_LabGear_PWS"
git init -b main
```

3. Salin hanya README.md, .gitignore dan dua diagram PNG ke folder docs di repo. Isi log README sesuai hasil pemeriksaan. Tinjau lalu simpan tahap rancangan ini.

```powershell
git add .gitignore README.md docs/ERD_LabGear.png docs/Use_Case_LabGear.png
git diff --cached --name-only
git commit -m "docs: rancang relasi LabGear dan hak akses pengguna"
git log -1 --oneline
```

4. Salin URL repo milikmu dari GitHub. Perintah ini meminta URL dan menyimpan remote sekali saja.

```powershell
$repoUrl = Read-Host "URL HTTPS repository yang baru dibuat"
git remote add origin $repoUrl
git push -u origin main
```

5. Untuk tahap yang dapat dijalankan, salin package.json, package-lock.json, .env.example, scripts/setup.js, scripts/init.js, config, models, dan migrations. Jalankan instalasi hingga db:init seperti di README. Jangan salin .env, uploads atau node_modules ke Git. Catat hasil uji. Berikutnya integrasikan layanan Express serta modul yang sudah kamu pahami. File index.js pada contoh lengkap memuat semua router sehingga baru bisa dijalankan setelah semua impor tersedia. Kamu bisa menguji paket lengkap di luar repo sejak hari pertama.

## Daftar pekerjaan dan bukti

Ini contoh urutan pekerjaan. Pilih ukuran commit berdasarkan perubahan yang benar-benar kamu buat dan verifikasi. PWS meminta minimal 25 commit bertahap, progres mingguan di README dan tidak push sekaligus. Jangan membuat tanggal atau hash rekaan.

| Tahap | Pekerjaan terpisah yang dapat diuji | Bukti |
|---|---|---|
| A | ERD dan use case, konfigurasi proyek, inisialisasi lokal, skema dan relasi, seed demo | Diagram dan jumlah tabel dari pgAdmin |
| B | Health check, validasi, registrasi, login, rotasi refresh token, logout, kontrol peran | Registrasi 201, login nonaktif 403, token lama 401 |
| C | Akun, kategori, alat, filter stok, tiket, konflik stok, catatan pemeriksaan | Uji tambah, baca, ubah, hapus dan cari per modul |
| D | Lookup QR, serah terima, pengembalian, isolasi bukti foto, API key, pencabutan key, chat, riwayat | Stok sebelum dan sesudah, uji 403 dan 409 |
| E | Validasi OpenAPI, tes integrasi, penyimpanan privat cloud, Supabase, Vercel, pengujian ulang online | Tautan API, Swagger, ERD dan use case dalam Google Docs |

Setiap minggu jalankan `git log --since="7 days ago" --oneline`. Catat hash hasil kerja di README dan push perubahan README. Jangan tampilkan password, API key atau JWT di screenshot. Saat mengumpulkan, cantumkan link repo, Vercel, ERD dan use case sesuai ketentuan. Link cloud harus diuji sesudah deployment.
