-- =====================================================================
-- MIGRASI v7 — Ayomi Academic Portal (sudah mencakup v6)
-- Aman dijalankan berulang dan TIDAK menghapus data.
-- Cukup jalankan berkas INI SAJA, baik v6 sudah pernah dijalankan maupun belum.
-- =====================================================================

-- ---------- Bagian A: isi migrasi v6 (idempoten) ----------
-- =====================================================================
-- MIGRASI v6 — Dashboard Ayomi  (aman dijalankan berulang, tidak menghapus data)
-- Jalankan seluruhnya di Supabase > SQL Editor.
-- =====================================================================

-- 1) Kolom baru ---------------------------------------------------------
alter table public.kelas add column if not exists warna text;
alter table public.kelas add column if not exists diarsipkan boolean not null default false;
alter table public.kelas add column if not exists perubahan jsonb not null default '[]'::jsonb;
alter table public.kelas add column if not exists uts_tanggal date;
alter table public.kelas add column if not exists uts_mulai time;
alter table public.kelas add column if not exists uts_selesai time;
alter table public.kelas add column if not exists uts_ruang text;
alter table public.kelas add column if not exists uas_tanggal date;
alter table public.kelas add column if not exists uas_mulai time;
alter table public.kelas add column if not exists uas_selesai time;
alter table public.kelas add column if not exists uas_ruang text;

alter table public.aktivitas add column if not exists warna text;
alter table public.aktivitas add column if not exists batal_tanggal date[] not null default '{}';
alter table public.aktivitas add column if not exists hari_list smallint[];

alter table public.pengumuman add column if not exists ganti_tanggal date;
alter table public.pengumuman add column if not exists ganti_mulai time;
alter table public.pengumuman add column if not exists ganti_selesai time;
alter table public.pengumuman add column if not exists ganti_ruang text;

-- kode kelas boleh sama antar semester (mis. MK101 semester ganjil & genap)
alter table public.kelas drop constraint if exists kelas_dosen_id_kode_key;

-- 2) Nilai akhir --------------------------------------------------------
create table if not exists public.nilai_akhir (
  id         uuid primary key default gen_random_uuid(),
  kelas_id   uuid not null references public.kelas(id) on delete cascade,
  nim        text not null,
  nama       text,
  nilai      numeric not null,
  huruf      text,
  rincian    jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  unique (kelas_id, nim)
);
alter table public.nilai_akhir enable row level security;
-- tabel TIDAK bisa dibaca anon; hanya dosen (login) yang boleh kelola langsung
drop policy if exists kelola on public.nilai_akhir;
create policy kelola on public.nilai_akhir for all to authenticated
  using (exists (select 1 from public.kelas k where k.id = kelas_id and k.dosen_id = auth.uid()))
  with check (exists (select 1 from public.kelas k where k.id = kelas_id and k.dosen_id = auth.uid()));

-- mahasiswa membaca lewat fungsi: kelas mana yang punya nilai, nilai milik sendiri (butuh NIM),
-- dan daftar nilai tanpa identitas untuk statistik kelas
create or replace function public.nilai_kelas()
returns table (kelas_id uuid, jumlah bigint)
language sql stable security definer set search_path = public as $$
  select n.kelas_id, count(*) from nilai_akhir n group by n.kelas_id;
$$;
create or replace function public.statistik_nilai(p_kelas uuid)
returns table (nilai numeric, huruf text)
language sql stable security definer set search_path = public as $$
  select n.nilai, n.huruf from nilai_akhir n where n.kelas_id = p_kelas order by n.nilai;
$$;
create or replace function public.nilai_saya(p_kelas uuid, p_nim text)
returns table (nim text, nama text, nilai numeric, huruf text, rincian jsonb)
language sql stable security definer set search_path = public as $$
  select n.nim, n.nama, n.nilai, n.huruf, n.rincian
  from nilai_akhir n where n.kelas_id = p_kelas and n.nim = trim(p_nim);
$$;
grant execute on function public.nilai_kelas()            to anon, authenticated;
grant execute on function public.statistik_nilai(uuid)    to anon, authenticated;
grant execute on function public.nilai_saya(uuid, text)   to anon, authenticated;

-- 3) jam_terpakai: ikut aturan baru ---------------------------------------
--    aktivitas mingguan berbatas + tanggal batal, kuliah pekan 8/16 = UTS/UAS,
--    pertemuan diganti/dibatalkan, kuliah pengganti, kelas yang diarsipkan
create or replace function public.jam_terpakai(p_dosen uuid, p_tanggal date, p_mulai time, p_selesai time)
returns boolean language sql stable set search_path = public as $$
  select exists (
    select 1 from aktivitas a
    where a.dosen_id = p_dosen
      and not (p_tanggal = any (coalesce(a.batal_tanggal, '{}')))
      and (case a.ulang
             when 'mingguan' then (extract(dow from p_tanggal)::int = any (coalesce(a.hari_list, array[a.hari])))
                  and (a.tanggal_mulai  is null or p_tanggal >= a.tanggal_mulai)
                  and (a.tanggal_selesai is null or p_tanggal <= a.tanggal_selesai)
             when 'rentang'  then p_tanggal between a.tanggal_mulai
                                  and coalesce(a.tanggal_selesai, a.tanggal_mulai)
             else a.tanggal_mulai = p_tanggal end)
      and (a.sepanjang_hari or (p_mulai < a.jam_selesai and a.jam_mulai < p_selesai)))
  or exists (   -- kuliah reguler (bukan pekan UTS/UAS, bukan yang diganti/dibatalkan)
    select 1 from kelas_sesi s join kelas k on k.id = s.kelas_id
    where k.dosen_id = p_dosen and not coalesce(k.diarsipkan, false)
      and s.hari = extract(dow from p_tanggal)::int
      and p_tanggal >= k.tanggal_mulai
      and ((p_tanggal - (k.tanggal_mulai - extract(dow from k.tanggal_mulai)::int)) / 7 + 1) between 1 and k.jumlah_pekan
      and ((p_tanggal - (k.tanggal_mulai - extract(dow from k.tanggal_mulai)::int)) / 7 + 1)
          not in (8, case when k.jumlah_pekan >= 16 then 16 when k.jumlah_pekan > 8 then k.jumlah_pekan else 0 end)
      and not exists (select 1 from jsonb_array_elements(k.perubahan) pr
                      where pr->>'asal' = p_tanggal::text
                        and (coalesce(pr->>'asalJam','') = '' or (pr->>'asalJam')::time = s.jam_mulai))
      and p_mulai < s.jam_selesai and s.jam_mulai < p_selesai)
  or exists (   -- kuliah pengganti
    select 1 from kelas k, jsonb_array_elements(k.perubahan) pr
    where k.dosen_id = p_dosen and not coalesce(k.diarsipkan, false)
      and pr->>'jenis' = 'ganti' and pr->>'tgl' = p_tanggal::text
      and p_mulai < coalesce(nullif(pr->>'selesai','')::time, '23:59'::time)
      and coalesce(nullif(pr->>'mulai','')::time, '00:00'::time) < p_selesai)
  or exists (   -- UTS & UAS
    select 1 from kelas k
    cross join lateral (select s.hari, s.jam_mulai, s.jam_selesai from kelas_sesi s
                        where s.kelas_id = k.id order by s.hari, s.jam_mulai limit 1) f
    cross join lateral (values
        (8, k.uts_tanggal, k.uts_mulai, k.uts_selesai),
        (case when k.jumlah_pekan >= 16 then 16 when k.jumlah_pekan > 8 then k.jumlah_pekan else 0 end,
         k.uas_tanggal, k.uas_mulai, k.uas_selesai)) u(w, tg, m1, m2)
    where k.dosen_id = p_dosen and not coalesce(k.diarsipkan, false)
      and (u.tg is not null or (u.w > 0 and u.w <= k.jumlah_pekan))
      and coalesce(u.tg, (k.tanggal_mulai - extract(dow from k.tanggal_mulai)::int) + 7 * (u.w - 1) + f.hari) = p_tanggal
      and p_mulai < coalesce(u.m2, f.jam_selesai) and coalesce(u.m1, f.jam_mulai) < p_selesai)
  or exists (
    select 1 from bimbingan b
    where b.dosen_id = p_dosen and b.tanggal = p_tanggal and b.status <> 'selesai'
      and b.rentang && tsrange(p_tanggal + p_mulai, p_tanggal + p_selesai));
$$;



-- ---------- Bagian B: migrasi v7 ----------
-- 0) Penanda dosen -------------------------------------------------------
create or replace function public.is_dosen() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from dosen where id = auth.uid());
$$;
grant execute on function public.is_dosen() to anon, authenticated;

-- 1) Nilai enum baru (tidak dipakai di skrip ini, jadi aman satu transaksi)
alter type status_bimbingan add value if not exists 'ditolak';
alter type status_bimbingan add value if not exists 'dibatalkan';
alter type jenis_berkas     add value if not exists 'Slide';
alter type jenis_berkas     add value if not exists 'Modul';
alter type jenis_berkas     add value if not exists 'Latihan';

-- 2) Kolom baru pada tabel lama ------------------------------------------
alter table public.kelas add column if not exists deskripsi text;
alter table public.kelas add column if not exists cpmk text;
alter table public.kelas add column if not exists rps_url text;
alter table public.kelas add column if not exists referensi text;
alter table public.kelas add column if not exists rencana jsonb not null default '[]'::jsonb;
alter table public.kelas add column if not exists tahun_akademik text;
alter table public.kelas add column if not exists semester text;
alter table public.kelas add column if not exists nilai_terbit boolean not null default true;
alter table public.kelas add column if not exists papan_publik boolean not null default true;

alter table public.berkas add column if not exists pertemuan int;
alter table public.berkas add column if not exists tenggat timestamptz;

alter table public.bimbingan add column if not exists catatan_sesi text;
alter table public.bimbingan add column if not exists tautan_dokumen text;

-- 3) Roster & keaktifan: pastikan ada, lalu KUNCI ------------------------
create table if not exists public.mahasiswa (
  id uuid primary key default gen_random_uuid(),
  kelas_id uuid references public.kelas(id) on delete cascade,
  nim text not null, nama text not null, created_at timestamptz default now());
create table if not exists public.keaktifan (
  id uuid primary key default gen_random_uuid(),
  kelas_id uuid references public.kelas(id) on delete cascade,
  nim text not null, nama text not null,
  pertemuan int default 1, jenis text, poin numeric default 1,
  catatan text, tanggal date default current_date, created_at timestamptz default now());
alter table public.keaktifan alter column poin type numeric;
alter table public.keaktifan add column if not exists dicatat_oleh text not null default 'dosen';
alter table public.mahasiswa enable row level security;
alter table public.keaktifan enable row level security;

-- hapus SEMUA kebijakan lama di dua tabel ini (termasuk yang membuka akses publik)
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename in ('mahasiswa','keaktifan') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop; end $$;
create policy kelola on public.mahasiswa for all to authenticated
  using (public.is_dosen()) with check (public.is_dosen());
create policy kelola on public.keaktifan for all to authenticated
  using (public.is_dosen()) with check (public.is_dosen());
revoke all on public.mahasiswa, public.keaktifan from anon;

-- 4) Kode akses mahasiswa -----------------------------------------------
create table if not exists public.akses_mahasiswa (
  nim    text primary key,
  nama   text not null,
  kode   text not null,
  dibuat timestamptz not null default now());
alter table public.akses_mahasiswa enable row level security;
drop policy if exists kelola on public.akses_mahasiswa;
create policy kelola on public.akses_mahasiswa for all to authenticated
  using (public.is_dosen()) with check (public.is_dosen());
revoke all on public.akses_mahasiswa from anon;

-- 5) Profil akademik & publikasi (publik baca, dosen kelola) --------------
create table if not exists public.profil_akademik (
  dosen_id    uuid primary key references public.dosen(id) on delete cascade,
  jabatan     text,
  institusi   text,
  foto_url    text,
  tentang     text,
  pendidikan  jsonb not null default '[]'::jsonb,
  pengajaran  jsonb not null default '[]'::jsonb,
  minat_riset jsonb not null default '[]'::jsonb,
  proyek      jsonb not null default '[]'::jsonb,
  kolaborasi  text,
  kontak      jsonb not null default '{}'::jsonb,
  diperbarui  timestamptz not null default now());
create table if not exists public.publikasi (
  id      uuid primary key default gen_random_uuid(),
  judul   text not null,
  penulis text not null,
  venue   text,
  tahun   int check (tahun between 1950 and 2100),
  jenis   text not null default 'Jurnal',
  doi     text,
  abstrak text,
  tautan  text,
  urutan  int not null default 0,
  dibuat  timestamptz not null default now());
alter table public.profil_akademik enable row level security;
alter table public.publikasi       enable row level security;
drop policy if exists baca_umum on public.profil_akademik;
drop policy if exists kelola    on public.profil_akademik;
drop policy if exists baca_umum on public.publikasi;
drop policy if exists kelola    on public.publikasi;
create policy baca_umum on public.profil_akademik for select to anon, authenticated using (true);
create policy kelola    on public.profil_akademik for all to authenticated
  using (public.is_dosen()) with check (public.is_dosen());
create policy baca_umum on public.publikasi for select to anon, authenticated using (true);
create policy kelola    on public.publikasi for all to authenticated
  using (public.is_dosen()) with check (public.is_dosen());
grant select on public.profil_akademik, public.publikasi to anon, authenticated;
grant all on public.akses_mahasiswa, public.profil_akademik, public.publikasi,
             public.mahasiswa, public.keaktifan to authenticated;

-- isian awal profil (hanya bila belum ada; silakan ubah di Pengaturan > Profil)
insert into public.profil_akademik (dosen_id, jabatan, institusi, tentang, pendidikan, pengajaran, minat_riset, kontak)
select d.id,
  'Dosen Matematika, Program Studi Business Mathematics',
  'School of STEM, Universitas Prasetiya Mulya',
  'Dosen tetap Matematika di Program Studi Business Mathematics, School of STEM, Universitas Prasetiya Mulya sejak 2023.',
  '[{"jenjang":"M.Sc. Matematika","institusi":"Universitas Gadjah Mada","tahun":"2019–2022"},
    {"jenjang":"S.Si. Matematika","institusi":"Universitas Airlangga","tahun":"2014–2018"}]'::jsonb,
  '["Kalkulus","Kalkulus Multivariabel","Aljabar Linear","Matematika Diskrit","Persamaan Diferensial","Teori Optimisasi","Riset Operasi","Pemodelan Matematika"]'::jsonb,
  '["Riset Operasi","Optimisasi Metaheuristik","Pemodelan Matematika","Kontrol Optimal","Matematika Komputasi"]'::jsonb,
  '{"email":"ayomisasmito@gmail.com"}'::jsonb
from public.dosen d order by d.id limit 1
on conflict (dosen_id) do nothing;

-- 6) Fungsi untuk mahasiswa (semua memeriksa NIM + kode pribadi) --------
create or replace function public.mhs_valid(p_nim text, p_kode text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from akses_mahasiswa a
                 where a.nim = trim(coalesce(p_nim,'')) and a.kode = upper(trim(coalesce(p_kode,''))));
$$;

create or replace function public.mhs_masuk(p_nim text, p_kode text)
returns table (nim text, nama text, kelas_ids uuid[], ta boolean)
language sql stable security definer set search_path = public as $$
  select a.nim, a.nama,
    coalesce((select array_agg(distinct x.kelas_id) from (
        select m.kelas_id from mahasiswa m where m.nim = a.nim
        union select k.kelas_id from keaktifan k where k.nim = a.nim
        union select n.kelas_id from nilai_akhir n where n.nim = a.nim) x
      where x.kelas_id is not null), '{}'::uuid[]),
    false
  from akses_mahasiswa a
  where a.nim = trim(coalesce(p_nim,'')) and a.kode = upper(trim(coalesce(p_kode,'')));
$$;

-- nilai: hanya kelas yang nilainya sudah diterbitkan
create or replace function public.mhs_nilai(p_nim text, p_kode text)
returns table (kelas_id uuid, nilai numeric, huruf text, rincian jsonb)
language sql stable security definer set search_path = public as $$
  select n.kelas_id, n.nilai, n.huruf, n.rincian
  from nilai_akhir n join kelas k on k.id = n.kelas_id
  where k.nilai_terbit and n.nim = trim(p_nim) and public.mhs_valid(p_nim, p_kode);
$$;
create or replace function public.nilai_kelas()
returns table (kelas_id uuid, jumlah bigint)
language sql stable security definer set search_path = public as $$
  select n.kelas_id, count(*) from nilai_akhir n join kelas k on k.id = n.kelas_id
  where k.nilai_terbit group by n.kelas_id;
$$;
-- statistik tanpa identitas, hanya untuk kelas yang sudah terbit
create or replace function public.statistik_nilai(p_kelas uuid)
returns table (nilai numeric, huruf text)
language sql stable security definer set search_path = public as $$
  select n.nilai, n.huruf from nilai_akhir n join kelas k on k.id = n.kelas_id
  where n.kelas_id = p_kelas and k.nilai_terbit order by n.nilai;
$$;
-- fungsi lama yang cukup NIM saja: ditutup
do $$ begin
  revoke execute on function public.nilai_saya(uuid, text) from public, anon, authenticated;
exception when undefined_function then null; end $$;

-- keaktifan: papan publik (nama disingkat, tanpa NIM)
create or replace function public.papan_keaktifan(p_kelas uuid)
returns table (peringkat bigint, nama text, poin numeric, jumlah bigint)
language sql stable security definer set search_path = public as $$
  with g as (
    select k.nim, max(trim(k.nama)) as nm, sum(coalesce(k.poin,0)) as total, count(*) as n
    from keaktifan k join kelas c on c.id = k.kelas_id
    where k.kelas_id = p_kelas and c.papan_publik
    group by k.nim)
  select rank() over (order by g.total desc),
         split_part(g.nm,' ',1) ||
           case when split_part(g.nm,' ',2) <> '' then ' ' || left(split_part(g.nm,' ',2),1) || '.' else '' end,
         g.total, g.n
  from g order by g.total desc, g.nm;
$$;
create or replace function public.mhs_keaktifan(p_nim text, p_kode text)
returns table (id uuid, kelas_id uuid, pertemuan int, jenis text, poin numeric,
               catatan text, tanggal date, dicatat_oleh text)
language sql stable security definer set search_path = public as $$
  select k.id, k.kelas_id, k.pertemuan, k.jenis, k.poin, k.catatan, k.tanggal, k.dicatat_oleh
  from keaktifan k
  where k.nim = trim(p_nim) and public.mhs_valid(p_nim, p_kode)
  order by k.tanggal desc, k.created_at desc;
$$;
create or replace function public.mhs_catat_keaktifan(p_nim text, p_kode text, p_kelas uuid,
  p_pertemuan int, p_jenis text, p_catatan text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_nama text; v_id uuid; v_poin numeric;
begin
  select a.nama into v_nama from akses_mahasiswa a
   where a.nim = trim(p_nim) and a.kode = upper(trim(p_kode));
  if v_nama is null then raise exception 'NIM atau kode akses salah.'; end if;
  v_poin := case p_jenis when 'Bertanya' then 0.5 when 'Menjawab' then 1 else null end;
  if v_poin is null then raise exception 'Jenis keaktifan tidak dikenal.'; end if;
  if not exists (select 1 from kelas where id = p_kelas and not coalesce(diarsipkan,false)) then
    raise exception 'Kelas tidak ditemukan.'; end if;
  if p_pertemuan is null or p_pertemuan not between 1 and 52 then
    raise exception 'Nomor pertemuan tidak wajar.'; end if;
  insert into keaktifan (kelas_id, nim, nama, pertemuan, jenis, poin, catatan, tanggal, dicatat_oleh)
  values (p_kelas, trim(p_nim), v_nama, p_pertemuan, p_jenis, v_poin,
          nullif(left(trim(coalesce(p_catatan,'')),300),''),
          (now() at time zone 'Asia/Jakarta')::date, 'mahasiswa')
  returning id into v_id;
  return v_id;
end $$;
create or replace function public.mhs_hapus_keaktifan(p_nim text, p_kode text, p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.mhs_valid(p_nim, p_kode) then raise exception 'NIM atau kode akses salah.'; end if;
  delete from keaktifan where id = p_id and nim = trim(p_nim) and dicatat_oleh = 'mahasiswa';
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- bimbingan
create or replace function public.mhs_bimbingan(p_nim text, p_kode text)
returns table (id uuid, kelas_id uuid, tanggal date, jam_mulai time, durasi_menit int,
               cara cara_bimbingan, lokasi text, topik text, status text, catatan_dosen text,
               catatan_sesi text, tautan_dokumen text, di_luar_jadwal boolean, kode_akses text,
               dibuat_pada timestamptz)
language sql stable security definer set search_path = public as $$
  select b.id, b.kelas_id, b.tanggal, b.jam_mulai, b.durasi_menit, b.cara, b.lokasi, b.topik,
         b.status::text, b.catatan_dosen, b.catatan_sesi, b.tautan_dokumen, b.di_luar_jadwal,
         b.kode_akses, b.dibuat_pada
  from bimbingan b
  where b.nim = trim(p_nim) and public.mhs_valid(p_nim, p_kode)
  order by b.tanggal desc, b.jam_mulai desc;
$$;
create or replace function public.mhs_ajukan_bimbingan(p_nim text, p_kode text, p_tanggal date,
  p_jam time, p_durasi int, p_cara cara_bimbingan, p_lokasi text, p_kelas uuid, p_topik text,
  p_di_luar boolean, p_tautan text)
returns table (id uuid, kode_akses text)
language plpgsql security definer set search_path = public as $$
declare v_nama text; v_dosen uuid;
begin
  select a.nama into v_nama from akses_mahasiswa a
   where a.nim = trim(p_nim) and a.kode = upper(trim(p_kode));
  if v_nama is null then raise exception 'NIM atau kode akses salah.'; end if;
  select d.id into v_dosen from dosen d order by d.id limit 1;
  if length(trim(coalesce(p_topik,''))) = 0 then raise exception 'Topik wajib diisi.'; end if;
  if p_durasi not between 10 and 240 then raise exception 'Durasi tidak wajar.'; end if;
  if p_tanggal < (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal sudah lewat.'; end if;
  if p_tautan is not null and p_tautan <> '' and p_tautan !~* '^https?://' then
    raise exception 'Tautan dokumen harus diawali http:// atau https://'; end if;
  if public.jam_terpakai(v_dosen, p_tanggal, p_jam, (p_jam + make_interval(mins => p_durasi))::time) then
    raise exception 'Waktu itu bentrok dengan jadwal dosen. Pilih jam lain.'; end if;
  return query
    insert into bimbingan (dosen_id, nama, nim, tanggal, jam_mulai, durasi_menit, cara, lokasi,
                           kelas_id, topik, di_luar_jadwal, tautan_dokumen)
    values (v_dosen, v_nama, trim(p_nim), p_tanggal, p_jam, p_durasi, p_cara,
            nullif(trim(coalesce(p_lokasi,'')),''), p_kelas, left(trim(p_topik),2000), p_di_luar,
            nullif(trim(coalesce(p_tautan,'')),''))
    returning bimbingan.id, bimbingan.kode_akses;
end $$;
create or replace function public.mhs_batal_bimbingan(p_nim text, p_kode text, p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.mhs_valid(p_nim, p_kode) then raise exception 'NIM atau kode akses salah.'; end if;
  update bimbingan set status = 'dibatalkan'
   where id = p_id and nim = trim(p_nim) and status::text in ('menunggu','usul','disetujui');
  get diagnostics n = row_count;
  return n > 0;
end $$;
create or replace function public.mhs_terima_usulan(p_nim text, p_kode text, p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.mhs_valid(p_nim, p_kode) then raise exception 'NIM atau kode akses salah.'; end if;
  update bimbingan set status = 'disetujui'
   where id = p_id and nim = trim(p_nim) and status::text = 'usul';
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- tracker tugas akhir tidak dipakai: hapus fungsinya bila pernah dibuat
drop function if exists public.mhs_progres_ta(text, text);
drop function if exists public.mhs_kirim_bab(text, text, int, text, text);

-- hak eksekusi
grant execute on function public.mhs_valid(text,text)                 to anon, authenticated;
grant execute on function public.mhs_masuk(text,text)                 to anon, authenticated;
grant execute on function public.mhs_nilai(text,text)                 to anon, authenticated;
grant execute on function public.nilai_kelas()                        to anon, authenticated;
grant execute on function public.statistik_nilai(uuid)                to anon, authenticated;
grant execute on function public.papan_keaktifan(uuid)                to anon, authenticated;
grant execute on function public.mhs_keaktifan(text,text)             to anon, authenticated;
grant execute on function public.mhs_catat_keaktifan(text,text,uuid,int,text,text) to anon, authenticated;
grant execute on function public.mhs_hapus_keaktifan(text,text,uuid)  to anon, authenticated;
grant execute on function public.mhs_bimbingan(text,text)             to anon, authenticated;
grant execute on function public.mhs_ajukan_bimbingan(text,text,date,time,int,cara_bimbingan,text,uuid,text,boolean,text) to anon, authenticated;
grant execute on function public.mhs_batal_bimbingan(text,text,uuid)  to anon, authenticated;
grant execute on function public.mhs_terima_usulan(text,text,uuid)    to anon, authenticated;

-- 7) Jadwal kosong: bimbingan ditolak/dibatalkan tidak lagi menutup jam --
create or replace function public.jam_terpakai(p_dosen uuid, p_tanggal date, p_mulai time, p_selesai time)
returns boolean language sql stable set search_path = public as $$
  select exists (
    select 1 from aktivitas a
    where a.dosen_id = p_dosen
      and not (p_tanggal = any (coalesce(a.batal_tanggal, '{}')))
      and (case a.ulang
             when 'mingguan' then (extract(dow from p_tanggal)::int = any (coalesce(a.hari_list, array[a.hari])))
                  and (a.tanggal_mulai  is null or p_tanggal >= a.tanggal_mulai)
                  and (a.tanggal_selesai is null or p_tanggal <= a.tanggal_selesai)
             when 'rentang'  then p_tanggal between a.tanggal_mulai
                                  and coalesce(a.tanggal_selesai, a.tanggal_mulai)
             else a.tanggal_mulai = p_tanggal end)
      and (a.sepanjang_hari or (p_mulai < a.jam_selesai and a.jam_mulai < p_selesai)))
  or exists (   -- kuliah reguler (bukan pekan UTS/UAS, bukan yang diganti/dibatalkan)
    select 1 from kelas_sesi s join kelas k on k.id = s.kelas_id
    where k.dosen_id = p_dosen and not coalesce(k.diarsipkan, false)
      and s.hari = extract(dow from p_tanggal)::int
      and p_tanggal >= k.tanggal_mulai
      and ((p_tanggal - (k.tanggal_mulai - extract(dow from k.tanggal_mulai)::int)) / 7 + 1) between 1 and k.jumlah_pekan
      and ((p_tanggal - (k.tanggal_mulai - extract(dow from k.tanggal_mulai)::int)) / 7 + 1)
          not in (8, case when k.jumlah_pekan >= 16 then 16 when k.jumlah_pekan > 8 then k.jumlah_pekan else 0 end)
      and not exists (select 1 from jsonb_array_elements(k.perubahan) pr
                      where pr->>'asal' = p_tanggal::text
                        and (coalesce(pr->>'asalJam','') = '' or (pr->>'asalJam')::time = s.jam_mulai))
      and p_mulai < s.jam_selesai and s.jam_mulai < p_selesai)
  or exists (   -- kuliah pengganti
    select 1 from kelas k, jsonb_array_elements(k.perubahan) pr
    where k.dosen_id = p_dosen and not coalesce(k.diarsipkan, false)
      and pr->>'jenis' = 'ganti' and pr->>'tgl' = p_tanggal::text
      and p_mulai < coalesce(nullif(pr->>'selesai','')::time, '23:59'::time)
      and coalesce(nullif(pr->>'mulai','')::time, '00:00'::time) < p_selesai)
  or exists (   -- UTS & UAS
    select 1 from kelas k
    cross join lateral (select s.hari, s.jam_mulai, s.jam_selesai from kelas_sesi s
                        where s.kelas_id = k.id order by s.hari, s.jam_mulai limit 1) f
    cross join lateral (values
        (8, k.uts_tanggal, k.uts_mulai, k.uts_selesai),
        (case when k.jumlah_pekan >= 16 then 16 when k.jumlah_pekan > 8 then k.jumlah_pekan else 0 end,
         k.uas_tanggal, k.uas_mulai, k.uas_selesai)) u(w, tg, m1, m2)
    where k.dosen_id = p_dosen and not coalesce(k.diarsipkan, false)
      and (u.tg is not null or (u.w > 0 and u.w <= k.jumlah_pekan))
      and coalesce(u.tg, (k.tanggal_mulai - extract(dow from k.tanggal_mulai)::int) + 7 * (u.w - 1) + f.hari) = p_tanggal
      and p_mulai < coalesce(u.m2, f.jam_selesai) and coalesce(u.m1, f.jam_mulai) < p_selesai)
  or exists (
    select 1 from bimbingan b
    where b.dosen_id = p_dosen and b.tanggal = p_tanggal and b.status::text not in ('selesai','ditolak','dibatalkan')
      and b.rentang && tsrange(p_tanggal + p_mulai, p_tanggal + p_selesai));
$$;
-- 8) Storage: hanya dosen yang boleh mengunggah/mengubah/menghapus berkas -
insert into storage.buckets (id, name, public) values ('berkas', 'berkas', true)
on conflict (id) do update set public = true;
do $$ declare r record; begin
  for r in select policyname from pg_policies
           where schemaname = 'storage' and tablename = 'objects'
             and cmd in ('INSERT','UPDATE','DELETE','ALL')
             and (coalesce(qual,'') || coalesce(with_check,'')) ilike '%berkas%' loop
    begin execute format('drop policy %I on storage.objects', r.policyname);
    exception when others then raise notice 'Kebijakan % tidak bisa dihapus: %', r.policyname, sqlerrm; end;
  end loop; end $$;
do $$ begin
  create policy "berkas dosen tulis" on storage.objects for insert to authenticated
    with check (bucket_id = 'berkas' and public.is_dosen());
  create policy "berkas dosen ubah" on storage.objects for update to authenticated
    using (bucket_id = 'berkas' and public.is_dosen());
  create policy "berkas dosen hapus" on storage.objects for delete to authenticated
    using (bucket_id = 'berkas' and public.is_dosen());
exception when duplicate_object then null; end $$;

-- laporan: kebijakan tulis Storage yang masih terbuka untuk publik (seharusnya kosong)
do $$ declare r record; begin
  for r in select policyname, cmd from pg_policies
           where schemaname = 'storage' and tablename = 'objects'
             and cmd in ('INSERT','UPDATE','DELETE','ALL')
             and (roles @> array['anon']::name[] or roles @> array['public']::name[]) loop
    raise notice 'PERIKSA: kebijakan Storage "%" (%) masih terbuka untuk publik.', r.policyname, r.cmd;
  end loop; end $$;


-- 9) Aktivitas dosen tampil di jadwal mahasiswa ---------------------------
--    Mahasiswa membaca lewat view; aktivitas bertanda "privat" tampil sebagai
--    "Dosen tidak tersedia" tanpa tempat. Tabel aslinya hanya untuk dosen.
alter table public.aktivitas add column if not exists privat boolean not null default false;
create or replace view public.aktivitas_publik as
  select id, ulang, hari, hari_list, tanggal_mulai, tanggal_selesai, jam_mulai, jam_selesai,
         sepanjang_hari, batal_tanggal, privat,
         case when privat then 'Dosen tidak tersedia' else judul end as judul,
         case when privat then null else lokasi end as lokasi,
         case when privat then '#9AA6B6' else warna end as warna
  from public.aktivitas;
grant select on public.aktivitas_publik to anon, authenticated;
drop policy if exists baca_umum on public.aktivitas;
revoke select on public.aktivitas from anon;

-- 10) Lupa kode pribadi: permintaan kode baru --------------------------------
create table if not exists public.permintaan_kode (
  id       uuid primary key default gen_random_uuid(),
  nim      text not null,
  nama     text not null,
  kontak   text,
  status   text not null default 'menunggu' check (status in ('menunggu','selesai','diabaikan')),
  dibuat   timestamptz not null default now(),
  diproses timestamptz);
alter table public.permintaan_kode enable row level security;
drop policy if exists kelola on public.permintaan_kode;
create policy kelola on public.permintaan_kode for all to authenticated
  using (public.is_dosen()) with check (public.is_dosen());
revoke all on public.permintaan_kode from anon;
grant all on public.permintaan_kode to authenticated;

create or replace function public.minta_kode_baru(p_nim text, p_nama text, p_kontak text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if length(trim(coalesce(p_nim,''))) not between 4 and 20 then raise exception 'NIM tidak valid.'; end if;
  if length(trim(coalesce(p_nama,''))) not between 2 and 80 then raise exception 'Isi nama lengkap.'; end if;
  -- satu permintaan menunggu per NIM; maksimal 30 permintaan menunggu (cegah spam)
  if exists (select 1 from permintaan_kode where nim = trim(p_nim) and status = 'menunggu') then return true; end if;
  if (select count(*) from permintaan_kode where status = 'menunggu') >= 30 then
    raise exception 'Terlalu banyak permintaan. Hubungi dosen langsung.'; end if;
  insert into permintaan_kode (nim, nama, kontak)
  values (trim(p_nim), left(trim(p_nama),80), nullif(left(trim(coalesce(p_kontak,'')),80),''));
  return true;
end $$;
grant execute on function public.minta_kode_baru(text,text,text) to anon, authenticated;

-- mahasiswa yang sudah masuk boleh mengganti kodenya sendiri
create or replace function public.mhs_ganti_kode(p_nim text, p_kode_lama text, p_kode_baru text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v text := upper(trim(coalesce(p_kode_baru,'')));
begin
  if not public.mhs_valid(p_nim, p_kode_lama) then raise exception 'Kode lama salah.'; end if;
  if v !~ '^[A-Z0-9]{6,20}$' then raise exception 'Kode baru 6–20 huruf atau angka, tanpa spasi.'; end if;
  update akses_mahasiswa set kode = v, dibuat = now() where nim = trim(p_nim);
  return true;
end $$;
grant execute on function public.mhs_ganti_kode(text,text,text) to anon, authenticated;

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------
-- OPSIONAL: bila Anda sempat menjalankan versi awal v7 yang memuat tracker
-- tugas akhir, dua tabel di bawah ini tidak lagi dipakai. Tabel tidak dihapus
-- otomatis agar tidak ada data yang hilang. Untuk membersihkannya, hapus tanda
-- komentar lalu jalankan dua baris ini secara terpisah:
-- drop table if exists public.progres_ta;
-- drop table if exists public.ta_mahasiswa;
