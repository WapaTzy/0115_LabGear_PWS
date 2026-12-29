# LabGear · 0115_LabGear_PWS

Backend peminjaman alat Laboratorium Informatika UMY. Paket latihan lokal untuk M. Wafa Rozanu. Satu layanan REST akan dipakai aplikasi Android di repo terpisah, 0115_LabGear.

## 1. Mulai dari database

Gambar menunjukkan relasi data dan hak akses pengguna. Klik gambar untuk memperbesar. Kamus kolom, foreign key dan batas nilai ada di [SQL PostgreSQL](migrations/001_labgear.sql).

![Diagram relasi LabGear](docs/ERD_LabGear.png)

![Use case backend](docs/Use_Case_LabGear.png)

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

6. Buka [health](http://127.0.0.1:5000/api/health) untuk melihat `{"status":"ok","database":"connected"}`. Buka [Swagger UI](http://127.0.0.1:5000/api-docs/) dan [OpenAPI JSON](http://127.0.0.1:5000/openapi.json). Hentikan server dengan Ctrl+C.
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

- **Aplikasi web.** Laboran dapat membuka tab Katalog Lab TI untuk menambah, mengedit, dan menghapus alat; tindakan inventaris hanya tersedia pada akun laboran. Pendaftaran publik hanya membuat akun mahasiswa nonaktif, yang perlu diaktifkan laboran.
- **Katalog.** GET /api/equipments?search=Router untuk menemukan id alat. Semua ID pada contoh perlu disesuaikan. Daftar dibatasi 100 baris. Setiap modul utama mendukung POST, GET, PUT, DELETE dan GET dengan parameter search. String kosong ditolak pada bidang wajib.
- **Peminjaman.** Mahasiswa mengirim POST /api/loans dengan equipment_id dari katalog, quantity 2, loan_date saat ini, due_date setelahnya dan purpose. Gunakan tanggal ISO 8601 yang masih berlaku. Simpan id dan ticket_code dari respons. Hanya pengajuan MENUNGGU_PERSETUJUAN yang boleh diedit atau dibatalkan pemilik.
- **Serah terima.** Laboran mencari GET /api/loans/ticket/{code}, lalu PATCH /api/loans/{id}/approve dengan ticket_code di JSON. QR di Android nantinya mewakili kode tersebut. GET ulang katalog. Stok demo router berubah dari 3 menjadi 1. Ulangi approve untuk mengecek respons 409. Alternatif penolakan memakai PATCH /api/loans/{id}/reject.
- **Pengembalian.** Mahasiswa mengunggah JPG/PNG maksimal 4 MB melalui POST /api/loans/{id}/return-proof dengan form-data photo. Laboran memeriksa GET pada jalur yang sama, mengisi POST /api/inspections dengan loan_id dan note, lalu PATCH /api/loans/{id}/complete. Stok kembali 3. Setelah selesai, catatan terkunci.
- **Akun.** Registrasi mandiri selalu menghasilkan mahasiswa nonaktif. Laboran dapat mengaktifkan melalui PUT /api/users/{id} dengan `{"is_active":true}`. Perubahan password mengakhiri sesi. Access token berlaku 15 menit dan refresh token berlaku 7 hari. POST /api/auth/refresh merotasi kedua token.
- **API key.** POST /api/keys dengan `{"label":"Demo"}` menggunakan JWT. Salin api_key sekali saja ke Authorize → ApiKey. Coba GET /api/external/equipments. Akses terbatas pada katalog. DELETE /api/keys/{id} mencabut key. Uji ulang untuk memperoleh 401.
- **Asisten.** POST /api/chatbot/chat dengan `{"question":"Ada router?"}`, `{"question":"Stok semua lab"}`, `{"question":"Pinjaman saya"}` atau `{"question":"Stok menipis"}`. Ringkasan stok menipis hanya untuk laboran. Riwayat hanya dapat diakses pemilik. Tanpa konfigurasi tambahan, jawaban memakai aturan lokal dan data PostgreSQL.
- **OpenRouter opsional.** Isi OPENROUTER_API_KEY serta OPENROUTER_MODEL di .env lalu restart. Jika nama alat tidak dikenali secara lokal, layanan menerima teks pertanyaan dan daftar nama alat untuk memilih satu indeks. Jumlah stok selalu disusun server. Gunakan data simulasi, hindari data pribadi, dan cek biaya model pilihanmu. Pertanyaan dan jawaban tersimpan di chat_histories. Mode ini belum diuji dengan akun online. [Dokumentasi OpenRouter](https://openrouter.ai/docs/quickstart).

## 4. Progress Mingguan (Weekly Progress)

Riwayat pengembangan berdasarkan commit Git yang tercatat.

### Minggu 1 - 2026-12-21

- **Inisialisasi proyek backend LabGear dan dokumentasi awal** ([0005e5f](https://github.com/WapaTzy/0115_LabGear_PWS/commit/0005e5f)) - 2026-12-25
- **Menambahkan rancangan ERD dan Use Case Diagram LabGear** ([e12f655](https://github.com/WapaTzy/0115_LabGear_PWS/commit/e12f655)) - 2026-12-25
- **Menambahkan dependensi Node.js dan Express untuk backend LabGear** ([1cfcfbb](https://github.com/WapaTzy/0115_LabGear_PWS/commit/1cfcfbb)) - 2026-12-25
- **Revise README for SRS adjustments and progress format** ([7e24630](https://github.com/WapaTzy/0115_LabGear_PWS/commit/7e24630)) - 2026-12-25
- **Update README to remove weekly progress instructions** ([e10821e](https://github.com/WapaTzy/0115_LabGear_PWS/commit/e10821e)) - 2026-12-25

### Minggu 2 - 2026-12-28

- **Menambahkan konfigurasi variabel lingkungan dan pengaturan awal aplikasi** ([bd97118](https://github.com/WapaTzy/0115_LabGear_PWS/commit/bd97118)) - 2026-12-28
- **Menghubungkan database PostgreSQL menggunakan Sequelize** ([aa7d996](https://github.com/WapaTzy/0115_LabGear_PWS/commit/aa7d996)) - 2026-12-28
- **Membuat struktur tabel dan batasan relasi database LabGear** ([1a87af3](https://github.com/WapaTzy/0115_LabGear_PWS/commit/1a87af3)) - 2026-12-28
- **Membuat model dan relasi antar tabel menggunakan Sequelize** ([5dd95bd](https://github.com/WapaTzy/0115_LabGear_PWS/commit/5dd95bd)) - 2026-12-28
- **Menambahkan data awal mahasiswa, laboran dan inventaris laboratorium** ([0f783e6](https://github.com/WapaTzy/0115_LabGear_PWS/commit/0f783e6)) - 2026-12-28
- **Menambahkan fungsi validasi data dan utilitas aplikasi** ([abf19b2](https://github.com/WapaTzy/0115_LabGear_PWS/commit/abf19b2)) - 2026-12-28
- **Menerapkan registrasi, login, logout dan pembaruan token pengguna** ([273a3d2](https://github.com/WapaTzy/0115_LabGear_PWS/commit/273a3d2)) - 2026-12-28
- **Menerapkan autentikasi JWT dan pembatasan hak akses berdasarkan peran** ([e1ad165](https://github.com/WapaTzy/0115_LabGear_PWS/commit/e1ad165)) - 2026-12-28
- **Menerapkan fitur CRUDS pengguna, kategori, peralatan, peminjaman dan inspeksi** ([a4d7654](https://github.com/WapaTzy/0115_LabGear_PWS/commit/a4d7654)) - 2026-12-28
- **Menerapkan validasi peminjaman, pengembalian dan perubahan stok peralatan** ([0f11873](https://github.com/WapaTzy/0115_LabGear_PWS/commit/0f11873)) - 2026-12-28
- **Mengembangkan chatbot LabGear untuk memberikan informasi inventaris dan peminjaman** ([86daf28](https://github.com/WapaTzy/0115_LabGear_PWS/commit/86daf28)) - 2026-12-28
- **Mengintegrasikan seluruh endpoint REST API dengan server Express** ([3170234](https://github.com/WapaTzy/0115_LabGear_PWS/commit/3170234)) - 2026-12-28
- **Menambahkan dokumentasi seluruh endpoint menggunakan OpenAPI** ([b4f0932](https://github.com/WapaTzy/0115_LabGear_PWS/commit/b4f0932)) - 2026-12-28
- **Mengintegrasikan Swagger UI untuk dokumentasi dan pengujian API** ([68cc3d5](https://github.com/WapaTzy/0115_LabGear_PWS/commit/68cc3d5)) - 2026-12-28
- **Menambahkan pengujian unit untuk fungsi validasi dan utilitas** ([9bc67b7](https://github.com/WapaTzy/0115_LabGear_PWS/commit/9bc67b7)) - 2026-12-28
- **Menambahkan pengujian integrasi seluruh fitur utama backend LabGear** ([72fdb0c](https://github.com/WapaTzy/0115_LabGear_PWS/commit/72fdb0c)) - 2026-12-28
- **Menambahkan panduan pengerjaan dan progres pengembangan LabGear** ([32f1360](https://github.com/WapaTzy/0115_LabGear_PWS/commit/32f1360)) - 2026-12-28
- **Menambahkan pengujian dokumentasi OpenAPI dan konfigurasi keamanan** ([3652207](https://github.com/WapaTzy/0115_LabGear_PWS/commit/3652207)) - 2026-12-28
- **Mengintegrasikan database cloud dan layanan Supabase pada backend LabGear** ([b02cc52](https://github.com/WapaTzy/0115_LabGear_PWS/commit/b02cc52)) - 2026-12-28
- **Menambahkan dokumentasi deployment backend LabGear** ([cd4ecf9](https://github.com/WapaTzy/0115_LabGear_PWS/commit/cd4ecf9)) - 2026-12-28
- **Memperbaiki pemuatan driver PostgreSQL pada deployment Vercel** ([a3bfe71](https://github.com/WapaTzy/0115_LabGear_PWS/commit/a3bfe71)) - 2026-12-28


### Progres Terbaru

- Migrasi delapan tabel database PostgreSQL ke Supabase.
- Konfigurasi koneksi SSL dan Row Level Security.
- Integrasi backend dengan Supabase Storage.
- Pengujian otomatis: 6 tes lulus dan 0 gagal.
- Perbaikan driver PostgreSQL untuk deployment Vercel.
- Deployment backend LabGear ke Vercel.
- Pengujian menyeluruh melalui API online menjadi tahap finalisasi.

### Link Proyek

- [Repository GitHub](https://github.com/WapaTzy/0115_LabGear_PWS)
- [Backend Vercel](https://0115-lab-gear-pws.vercel.app)
- [Swagger UI Online](https://0115-lab-gear-pws.vercel.app/api-docs/)
- [Health API](https://0115-lab-gear-pws.vercel.app/api/health)


## 5. Status dan pengujian

| Bagian | Status paket latihan |
|---|---|
| Autentikasi, CRUDS, inspeksi, stok, bukti foto, API key dan chat lokal | Kode lokal tersedia |
| Swagger dan OpenAPI | 49 operasi lokal |
| OpenRouter | Integrasi opsional, belum diuji ke penyedia |
| Supabase, penyimpanan cloud dan Vercel | Deployment Vercel berhasil; pengujian API online perlu dilengkapi |
| Android, kamera dan pemindai QR | Dikerjakan di repo PAM terpisah |

```powershell
npm.cmd test
npm.cmd run check
```

Tes kedua membutuhkan izin CREATE SCHEMA pada database latihan lokal. Tes membuat schema acak, memulai server sementara, mengirim 50 permintaan API dan membersihkan schema uji. Tidak menggunakan akun AI. Gunakan database lokal khusus latihan.

**Batas demo.** Server terikat ke loopback laptop. Foto berada di folder privat uploads pada komputer dan diverifikasi secara dasar dari header berkas. Paket ini belum siap untuk data nyata atau deployment. Sebelum Vercel, pindahkan foto ke bucket privat, verifikasi gambar secara penuh, siapkan koneksi TLS Supabase beserta pembatasan akses tabel dan migrasi tanpa seed demo, atur rahasia serta pembatasan permintaan untuk lingkungan cloud, lalu uji ulang URL API dan Swagger. Jangan membuka database latihan ke internet. Untuk emulator Android, gunakan alamat host emulator sesuai konfigurasi jaringan dan aktifkan HTTP hanya pada build debug.
