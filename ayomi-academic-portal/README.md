# Ayomi Academic Portal

Portal akademik statis (GitHub Pages + Supabase): profil akademik publik, portal mahasiswa, dan dasbor dosen.

## Struktur

```
index.html                 kerangka halaman (memuat supabase-js 2.45.4 dan js/main.js)
css/app.css                design system "Modern Academic Excellence" (terang & gelap)
js/config.js               URL Supabase + kunci anon (publik) + email dosen
js/main.js                 router berbasis hash (#/, #/mhs/..., #/dosen/...)
js/shell.js                sidebar, topbar, tema, layar masuk dosen, masuk mahasiswa
js/data/api.js             klien Supabase, status, pemuat & pemeta data
js/data/agenda.js          mesin agenda (UTS/UAS otomatis, ganti/batal pertemuan, aktivitas)
js/lib/                    utilitas: dom, format tanggal, ikon, komponen UI, berkas (.ics/CSV/Excel)
js/components/             komponen bersama: agenda, kalender, kursus, formulir, kode akses
js/pages/publik/profil.js  profil akademik publik
js/pages/mhs/index.js      9 halaman portal mahasiswa
js/pages/dosen/*.js        10 halaman dasbor dosen
sql/migrasi_v7.sql         migrasi database (sudah mencakup v6)
```

Tanpa proses build. Semua modul dimuat langsung oleh peramban (ES modules).

## Deploy

1. **Database dulu.** Buka Supabase → SQL Editor → New query, tempel seluruh `sql/migrasi_v7.sql`, klik Run.
   Aman diulang dan tidak menghapus data. Jangan menjalankan ulang skema awal (yang berisi `DROP TABLE`).
2. **Unggah situs.** Di repositori GitHub `RepositoryAyomi`: Add file → Upload files, seret `index.html`,
   folder `css`, dan folder `js` sekaligus (timpa `index.html` lama). Commit.
3. Tunggu 1–2 menit, buka situs, lalu masuk dosen lewat `#/dosen`.
4. **Supabase → Authentication → Sign In / Providers:** matikan *Allow new users to sign up*.
5. **Kode akses mahasiswa:** Dasbor → Mata kuliah → (pilih kelas) → Mahasiswa → tempel daftar NIM + nama.
   Kode pribadi dibuat otomatis; unduh CSV untuk dibagikan secara pribadi.

Langkah 1 dan 2 sebaiknya dilakukan berdekatan: setelah migrasi, situs lama tidak lagi bisa membaca
tabel keaktifan dan nilai secara langsung (memang disengaja demi privasi).

## Cara masuk

- **Dosen:** buka `…/RepositoryAyomi/#/dosen` (atau klik *Masuk dosen* di profil), isi kata sandi akun
  Supabase `ayomisasmito@gmail.com`. Lupa sandi: Supabase → Authentication → Users → titik tiga → Send password recovery.
- **Mahasiswa:** buka `…/RepositoryAyomi/#/mhs`, klik *Masuk*, isi NIM + kode pribadi.
  - Lupa kode: tautan *Lupa kode pribadi?* di form masuk → permintaan muncul di Pengaturan → Akses mahasiswa
    (dan sebagai lencana di menu). Dosen menekan *Buat kode baru*, lalu kirim lewat WhatsApp/email dari dialognya.
  - Setelah masuk, mahasiswa bisa memilih kode sendiri lewat *Ganti kode pribadi* di menu samping.

## Keamanan

- Halaman hanya memakai kunci **anon**. Semua perubahan data dijaga Row Level Security di database,
  bukan oleh tombol yang disembunyikan.
- Tabel privat (roster, keaktifan, kode akses, nilai, bimbingan) tidak bisa dibaca publik.
  Mahasiswa membuka data miliknya lewat fungsi SQL yang memeriksa **NIM + kode pribadi**.
- Papan keaktifan publik hanya menampilkan nama yang disingkat, tanpa NIM.
- Mahasiswa hanya bisa memberi poin tetap (Bertanya 0,5, Menjawab 1) dan hanya menghapus catatan miliknya.
- Unggah/ubah/hapus berkas di Storage hanya untuk dosen.
- Aktivitas dosen dibaca publik lewat view `aktivitas_publik`. Aktivitas bertanda *privat* tampil sebagai
  "Dosen tidak tersedia" tanpa nama dan tempat. Tabel `aktivitas` sendiri hanya bisa dibaca dosen.
- Pengajuan bimbingan yang bentrok dengan kuliah, ujian, atau aktivitas dosen ditolak oleh database.
- Permintaan kode baru tidak memberi tahu apakah NIM terdaftar, dan dibatasi satu permintaan aktif per NIM.

## Menjalankan secara lokal

```
python3 -m http.server 8000
```
Lalu buka `http://localhost:8000`. (Membuka `index.html` langsung dari disk tidak bisa karena ES modules.)
