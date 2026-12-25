# LabGear · 0115_LabGear_PWS

Backend peminjaman alat Laboratorium Informatika UMY. Paket latihan lokal untuk M. Wafa Rozanu. Satu layanan REST akan dipakai aplikasi Android di repo terpisah, 0115_LabGear.

## 1. Mulai dari database

Gambar menunjukkan relasi data dan hak akses pengguna. Klik gambar untuk memperbesar. Kamus kolom, foreign key dan batas nilai ada di [SQL PostgreSQL](migrations/001_labgear.sql).

![Diagram relasi LabGear](docs/ERD_LabGear.png)

![Use case backend](docs/Use_Case_LabGear.png)

**Penyesuaian yang diusulkan terhadap SRS v1.0** — PostgreSQL menggantikan MySQL agar sejalan dengan PWS. Catatan inspeksi yang semula berupa satu kolom di loans menjadi tabel tersendiri agar setiap catatan bisa dicari, diedit dan dihapus saat verifikasi. API key, sesi dan riwayat chat memakai tabel pendukung. File lokal Android tetap terpisah. SRS asli belum diubah. Pastikan penyesuaian ini diterima sebelum pengumpulan.

## 2. Menjalankan contoh lengkap di Windows

1. Gunakan Node.js 22 atau lebih baru, PostgreSQL lokal dan pgAdmin. Ekstrak ZIP ke folder latihan. Buka folder yang berisi package.json di VS Code.
2. Di pgAdmin pilih server PostgreSQL lalu klik kanan **Databases → Create → Database**. Beri nama **db_labgear** dan tekan Save. Gunakan database baru khusus latihan.
3. Buka terminal PowerShell di VS Code. Jika muncul kesalahan npm.ps1, gunakan npm.cmd seperti di bawah.

```powershell
node --version
npm.cmd ci
npm.cmd run setup
```

4. Buka file .env hasil setup. Isi DB_PASSWORD di antara tanda kutip dengan password akun PostgreSQL milikmu. Sesuaikan DB_USER dan DB_PORT jika berbeda dari postgres dan 5432. JWT_SECRET dan DEMO_PASSWORD sudah dibuat otomatis. Dua variabel OpenRouter boleh kosong. Jangan unggah file ini.
5. Jalankan perintah berikut. Inisialisasi membuat delapan tabel, dua akun dan tiga alat simulasi. Menjalankan ulang tidak mereset password atau stok yang sudah tersimpan.

```powershell
npm.cmd run db:init
npm.cmd start
```

6. Buka [health](http://127.0.0.1:3000/api/health) untuk melihat `{"status":"ok","database":"connected"}`. Buka [Swagger UI](http://127.0.0.1:3000/api-docs/) dan [OpenAPI JSON](http://127.0.0.1:3000/openapi.json). Hentikan server dengan Ctrl+C.
7. Di pgAdmin, pilih db_labgear → Schemas → public → Tables → Refresh. Periksa tiga alat dengan Query Tool.

```sql
SELECT e.code, e.name, c.name AS kategori, e.available_stock, e.total_stock
FROM equipments e JOIN categories c ON c.id = e.category_id
ORDER BY e.code;
```

Jika koneksi gagal, periksa layanan PostgreSQL dan port di pgAdmin. Jika role atau password salah, periksa .env lalu jalankan ulang server. XAMPP tidak diperlukan.

## 3. Uji lewat Swagger atau Postman

Gunakan POST /api/auth/login. Klik Try it out, isi email dan ganti password contoh dengan DEMO_PASSWORD dari .env. Klik Execute. Salin hanya nilai access_token ke Authorize → JWT. Untuk berganti akun, hapus otorisasi sebelumnya lalu masukkan token lain. Gunakan dua browser/profil terpisah jika ingin menguji kedua peran bersamaan.

| Akun simulasi | Peran |
|---|---|
| mahasiswa@labgear.test | Melihat katalog, mengajukan tiket, melihat pinjaman pribadi dan mengunggah bukti |
| laboran@labgear.test | Mengaktifkan akun, mengelola inventaris, menyerahkan dan memverifikasi alat |

- **Katalog.** GET /api/equipments?search=Router untuk menemukan id alat. Semua ID pada contoh perlu disesuaikan. Daftar dibatasi 100 baris. Setiap modul utama mendukung POST, GET, PUT, DELETE dan GET dengan parameter search. String kosong ditolak pada bidang wajib.
- **Peminjaman.** Mahasiswa mengirim POST /api/loans dengan equipment_id dari katalog, quantity 2, loan_date saat ini, due_date setelahnya dan purpose. Gunakan tanggal ISO 8601 yang masih berlaku. Simpan id dan ticket_code dari respons. Hanya pengajuan MENUNGGU_PERSETUJUAN yang boleh diedit atau dibatalkan pemilik.
- **Serah terima.** Laboran mencari GET /api/loans/ticket/{code}, lalu PATCH /api/loans/{id}/approve dengan ticket_code di JSON. QR di Android nantinya mewakili kode tersebut. GET ulang katalog. Stok demo router berubah dari 3 menjadi 1. Ulangi approve untuk mengecek respons 409. Alternatif penolakan memakai PATCH /api/loans/{id}/reject.
- **Pengembalian.** Mahasiswa mengunggah JPG/PNG maksimal 5 MB melalui POST /api/loans/{id}/return-proof dengan form-data photo. Laboran memeriksa GET pada jalur yang sama, mengisi POST /api/inspections dengan loan_id dan note, lalu PATCH /api/loans/{id}/complete. Stok kembali 3. Setelah selesai, catatan terkunci.
- **Akun.** Registrasi mandiri selalu menghasilkan mahasiswa nonaktif. Laboran dapat mengaktifkan melalui PUT /api/users/{id} dengan `{"is_active":true}`. Perubahan password mengakhiri sesi. Access token berlaku 15 menit dan refresh token berlaku 7 hari. POST /api/auth/refresh merotasi kedua token.
- **API key.** POST /api/keys dengan `{"label":"Demo"}` menggunakan JWT. Salin api_key sekali saja ke Authorize → ApiKey. Coba GET /api/external/equipments. Akses terbatas pada katalog. DELETE /api/keys/{id} mencabut key. Uji ulang untuk memperoleh 401.
- **Asisten.** POST /api/chatbot/chat dengan `{"question":"Ada router?"}`, `{"question":"Pinjaman saya"}` atau `{"question":"Stok menipis"}`. Ringkasan stok menipis hanya untuk laboran. Riwayat hanya dapat diakses pemilik. Tanpa konfigurasi tambahan, jawaban memakai aturan lokal dan data PostgreSQL.
- **OpenRouter opsional.** Isi OPENROUTER_API_KEY serta OPENROUTER_MODEL di .env lalu restart. Jika nama alat tidak dikenali secara lokal, layanan menerima teks pertanyaan dan daftar nama alat untuk memilih satu indeks. Jumlah stok selalu disusun server. Gunakan data simulasi, hindari data pribadi, dan cek biaya model pilihanmu. Pertanyaan dan jawaban tersimpan di chat_histories. Mode ini belum diuji dengan akun online. [Dokumentasi OpenRouter](https://openrouter.ai/docs/quickstart).

## 4. Progress Mingguan (Weekly Progress)

Isi bagian ini dengan tanggal dan hasil kerja aktual. Lihat [panduan Git](docs/PROGRES.md). PWS mensyaratkan sedikitnya 25 commit bertahap dan pembaruan README setiap minggu.

### Minggu 1 — [tanggal awal hingga akhir]

- **[Fitur yang sudah dikerjakan]** (`<hash git>`) — [perubahan yang kamu buat dan hasil uji].
- **Bukti** — [tautan screenshot tanpa token atau password].
- **Kendala dan tindak lanjut** — [isi sesuai kondisi].

Salin format ini untuk minggu berikutnya. Bagian ini masih berupa template.

## 5. Status dan pengujian

| Bagian | Status paket latihan |
|---|---|
| Autentikasi, CRUDS, inspeksi, stok, bukti foto, API key dan chat lokal | Kode lokal tersedia |
| Swagger dan OpenAPI | 49 operasi lokal |
| OpenRouter | Integrasi opsional, belum diuji ke penyedia |
| Supabase, penyimpanan cloud dan Vercel | Belum dideploy |
| Android, kamera dan pemindai QR | Dikerjakan di repo PAM terpisah |

```powershell
npm.cmd test
npm.cmd run check
```

Tes kedua membutuhkan izin CREATE SCHEMA pada database latihan lokal. Tes membuat schema acak, memulai server sementara, mengirim 50 permintaan API dan membersihkan schema uji. Tidak menggunakan akun AI. Gunakan database lokal khusus latihan.

**Batas demo.** Server terikat ke loopback laptop. Foto berada di folder privat uploads pada komputer dan diverifikasi secara dasar dari header berkas. Paket ini belum siap untuk data nyata atau deployment. Sebelum Vercel, pindahkan foto ke bucket privat, verifikasi gambar secara penuh, siapkan koneksi TLS Supabase beserta pembatasan akses tabel dan migrasi tanpa seed demo, atur rahasia serta pembatasan permintaan untuk lingkungan cloud, lalu uji ulang URL API dan Swagger. Jangan membuka database latihan ke internet. Untuk emulator Android, gunakan alamat host emulator sesuai konfigurasi jaringan dan aktifkan HTTP hanya pada build debug.
