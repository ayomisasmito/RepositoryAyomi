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
js/pages/dosen/*.js        11 halaman dasbor dosen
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
- **Mahasiswa:** buka `…/RepositoryAyomi/#/mhs`, klik *Masuk*, isi NIM.
  - Masuk pertama: mahasiswa membuat kode pribadi sendiri (6–20 huruf/angka) dan menerima **kode pemulihan**
    (XXXX-XXXX-XXXX) yang hanya ditampilkan sekali. Bisa disalin atau diunduh sebagai .txt.
  - Lupa kode: *Lupa kode pribadi?* → isi kode pemulihan + kode baru. Mahasiswa menerima kode pemulihan baru.
  - Kode pemulihan juga hilang: mahasiswa mengirim permintaan. Dosen menekan *Reset akses* di
    Pengaturan → Akses mahasiswa, lalu mahasiswa membuat kode baru dari awal.
  - Yang boleh masuk: hanya NIM di **daftar akses** (Pengaturan → Akses mahasiswa). Dosen mengunggah daftar dari
    Excel/CSV/tempel, menambah satu per satu, mengedit NIM/nama (opsional ikut memperbarui data kelas, nilai,
    keaktifan, bimbingan), dan menghapus (satu atau banyak sekaligus). Menempel daftar kelas juga menambah ke daftar akses.
  - Saat migrasi pertama kali, mahasiswa yang sudah tercatat (kelas, nilai, keaktifan, bimbingan) dimasukkan ke
    daftar akses satu kali saja; yang kemudian dihapus dosen tidak muncul lagi walau migrasi diulang.

## Tulisan matematika & galeri

- Dasbor → **Tulisan & galeri**: tulis, ubah, terbitkan/draf, atur urutan, pilih yang tampil di galeri depan (maks. 8).
- Jenis gambar (dihitung di peramban): atraktor Lorenz, bifurkasi logistik, particle swarm, dinamika replikator,
  grafik f(x), kontur f(x, y) + gradient descent, potret fase dx/dt & dy/dt, atau gambar unggahan/tautan.
- Isi tulisan bergaya blog, tersusun dari blok: paragraf (tebal, miring, tautan, `$rumus$`), subjudul, rumus,
  gambar model (bisa beberapa dalam satu tulisan), foto/unggahan, kutipan, daftar, dan pemisah. Ada tab Pratinjau.
- Rumus ditulis seperti kalkulator (`x^2 + sin(2pi x)`) dan diurai tanpa `eval`. Rumus utama & isi memakai LaTeX
  (`$...$`, `$$...$$`) yang ditampilkan dengan KaTeX dari cdn.jsdelivr.net.
- Halaman publik: `#/tulisan` dan `#/tulisan/<id>`.

## Periksa AI

- Dasbor → **Periksa AI**: pilih banyak berkas (.docx, .pdf, .txt, .md) atau tempel teks. Tidak perlu migrasi database.
- Yang dicari: sisa balasan chatbot, tautan bertanda alat AI, sisa Markdown, sitasi yang tidak ada di daftar pustaka,
  DOI yang tidak terdaftar atau judulnya berbeda, dan waktu penyuntingan Word.
- **Skor pola AI (0–100%)** mengukur kemiripan gaya dengan teks AI (`js/lib/pola.js`), bukan peluang tugas dibuat AI, dan tidak
  mengubah kesimpulan. Khusus bahasa Indonesia, minimal 150 kata. Uji pada 152 tulisan manusia sebelum 2022 (abstrak jurnal,
  Wikipedia): 7% mendapat 35–59%, tidak ada yang mencapai 60%. Belum diuji pada tugas mahasiswa.
- Hasil adalah bahan bertanya, bukan bukti pelanggaran.
- Berkas dibaca di peramban dan tidak diunggah. Hasil hilang saat halaman dimuat ulang; gunakan Ekspor CSV.
  Bila pemeriksaan DOI aktif, hanya nomor DOI yang dikirim ke doi.org dan Crossref.
- Nama mahasiswa dikenali bila nama berkas memuat NIM.

## Publikasi, penelitian, pengabdian

- Isian awal diambil dari SINTA (Scopus, Garuda, Google Scholar, Penelitian, Pengabdian) dan Crossref, Desember 2026.
- Pengaturan → Publikasi: tambah manual, **Impor BibTeX** (Google Scholar → centang semua → Ekspor → BibTeX; judul yang
  sudah ada dilewati), dan **Metrik sitasi**.
- Pengaturan → Penelitian & pengabdian: nominal dana hanya tampil di profil bila dicentang per entri.

## Keamanan

- Halaman hanya memakai kunci **anon**. Semua perubahan data dijaga Row Level Security di database,
  bukan oleh tombol yang disembunyikan.
- Tabel privat (roster, keaktifan, akses, nilai, bimbingan) tidak bisa dibaca publik.
  Mahasiswa membuka data miliknya lewat fungsi SQL yang memeriksa **NIM + kode pribadi** atau token sesinya.
- Kode pribadi dan kode pemulihan disimpan sebagai hash bcrypt (pgcrypto). Dosen pun hanya melihat
  status "sudah/belum membuat kode". Kode lama buatan dosen otomatis di-hash saat migrasi dan tetap berlaku.
- Setelah masuk, browser hanya menyimpan token sesi acak (12 jam, atau 30 hari bila "Ingat saya"), bukan kode.
- 8 percobaan kode salah dalam 15 menit mengunci NIM itu sementara.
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
