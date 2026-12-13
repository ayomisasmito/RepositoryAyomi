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

-- 4b) Daftar mandiri: mahasiswa membuat kode sendiri saat masuk pertama ------
--     Kode & kode pemulihan disimpan sebagai hash bcrypt (dosen pun tidak bisa
--     membacanya). Sesi masuk memakai token acak, bukan kode.
create extension if not exists pgcrypto;
alter table public.akses_mahasiswa alter column kode drop not null;
alter table public.akses_mahasiswa add column if not exists kode_hash  text;
alter table public.akses_mahasiswa add column if not exists pulih_hash text;
alter table public.akses_mahasiswa add column if not exists didaftar   timestamptz;
-- kode teks biasa (buatan dosen / versi lama) otomatis diubah menjadi hash
create or replace function public.akses_hash_kode() returns trigger
language plpgsql set search_path = public, extensions as $$
begin
  if new.kode is not null and trim(new.kode) <> '' then
    new.kode_hash := crypt(upper(trim(new.kode)), gen_salt('bf', 8));
    new.didaftar  := coalesce(new.didaftar, now());
  end if;
  new.kode := null;
  return new;
end $$;
drop trigger if exists akses_hash_kode on public.akses_mahasiswa;
create trigger akses_hash_kode before insert or update of kode on public.akses_mahasiswa
  for each row execute function public.akses_hash_kode();
update public.akses_mahasiswa set kode = kode where kode is not null;

create table if not exists public.sesi_mhs (
  token_hash text primary key,
  nim        text not null,
  dibuat     timestamptz not null default now(),
  kadaluarsa timestamptz not null);
create index if not exists sesi_mhs_nim on public.sesi_mhs (nim);
create table if not exists public.gagal_masuk (
  nim   text not null,
  waktu timestamptz not null default now());
create index if not exists gagal_masuk_nim on public.gagal_masuk (nim, waktu);
alter table public.sesi_mhs enable row level security;
alter table public.gagal_masuk enable row level security;
revoke all on public.sesi_mhs, public.gagal_masuk from anon, authenticated;

-- NIM yang boleh masuk: hanya yang ada di daftar akses (dikelola dosen)
create or replace function public.mhs_dikenal(p_nim text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from akses_mahasiswa where nim = trim(coalesce(p_nim,'')));
$$;
create or replace function public.mhs_nama(p_nim text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select nama from akses_mahasiswa where nim = p_nim),
    (select nama from mahasiswa where nim = p_nim limit 1),
    (select nama from nilai_akhir where nim = p_nim limit 1),
    (select nama from keaktifan where nim = p_nim order by tanggal desc limit 1),
    (select nama from bimbingan where nim = p_nim order by dibuat_pada desc limit 1),
    'Mahasiswa ' || p_nim);
$$;
-- maksimal 8 percobaan salah per NIM dalam 15 menit
create or replace function public.mhs_terkunci(p_nim text) returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from gagal_masuk where nim = p_nim and waktu > now() - interval '15 minutes') >= 8;
$$;
create or replace function public.mhs_buat_sesi(p_nim text, p_ingat boolean) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare t text := encode(gen_random_bytes(24), 'hex');
begin
  delete from sesi_mhs where kadaluarsa < now();
  insert into sesi_mhs (token_hash, nim, kadaluarsa)
  values (encode(digest(t, 'sha256'), 'hex'), p_nim,
          now() + case when coalesce(p_ingat,false) then interval '30 days' else interval '12 hours' end);
  return t;
end $$;
-- kode pemulihan: 12 karakter, ditampilkan sekali dalam bentuk XXXX-XXXX-XXXX
create or replace function public.mhs_kode_pulih() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea := gen_random_bytes(12); r text := ''; i int;
begin
  for i in 0..11 loop r := r || substr(a, (get_byte(b, i) % 32) + 1, 1); end loop;
  return substr(r,1,4) || '-' || substr(r,5,4) || '-' || substr(r,9,4);
end $$;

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
-- dosen hanya melihat kolom identitas, tidak melihat hash
revoke select on public.akses_mahasiswa from authenticated;
grant select (nim, nama, dibuat, didaftar) on public.akses_mahasiswa to authenticated;
grant insert, update, delete on public.akses_mahasiswa to authenticated;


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
-- p_kode boleh berisi kode pribadi atau token sesi (48 karakter)
create or replace function public.mhs_valid(p_nim text, p_kode text) returns boolean
language plpgsql volatile security definer set search_path = public, extensions as $$
declare n text := trim(coalesce(p_nim,'')); k text := trim(coalesce(p_kode,'')); h text;
begin
  if n = '' or k = '' then return false; end if;
  if length(k) >= 40 then
    return exists (select 1 from sesi_mhs s where s.nim = n and s.kadaluarsa > now()
                   and s.token_hash = encode(digest(k, 'sha256'), 'hex'));
  end if;
  if public.mhs_terkunci(n) then return false; end if;
  select a.kode_hash into h from akses_mahasiswa a where a.nim = n;
  if h is not null and h = crypt(upper(k), h) then return true; end if;
  insert into gagal_masuk (nim) values (n);
  return false;
end $$;
revoke execute on function public.mhs_valid(text,text) from public, anon, authenticated;

-- status NIM sebelum masuk: tidak_dikenal | baru (belum membuat kode) | aktif | terkunci
create or replace function public.mhs_status(p_nim text)
returns table (status text, sapaan text)
language plpgsql stable security definer set search_path = public as $$
declare n text := trim(coalesce(p_nim,'')); v text;
begin
  if n !~ '^[0-9A-Za-z.-]{4,20}$' or not public.mhs_dikenal(n) then
    return query select 'tidak_dikenal'::text, null::text; return; end if;
  v := split_part(public.mhs_nama(n), ' ', 1);
  if exists (select 1 from akses_mahasiswa a where a.nim = n and a.kode_hash is not null) then
    return query select (case when public.mhs_terkunci(n) then 'terkunci' else 'aktif' end)::text, v;
  else
    return query select 'baru'::text, v;
  end if;
end $$;

-- masuk pertama: buat kode sendiri, terima kode pemulihan + token sesi
create or replace function public.mhs_daftar(p_nim text, p_kode text, p_ingat boolean default false)
returns table (token text, pulih text)
language plpgsql security definer set search_path = public, extensions as $$
declare n text := trim(coalesce(p_nim,'')); k text := upper(trim(coalesce(p_kode,''))); r text; c int;
begin
  if not public.mhs_dikenal(n) then raise exception 'NIM belum ada di daftar mahasiswa. Hubungi dosen.'; end if;
  if k !~ '^[A-Z0-9]{6,20}$' then raise exception 'Kode 6–20 huruf atau angka, tanpa spasi.'; end if;
  r := public.mhs_kode_pulih();
  insert into akses_mahasiswa (nim, nama) values (n, public.mhs_nama(n)) on conflict (nim) do nothing;
  update akses_mahasiswa a set kode_hash = crypt(k, gen_salt('bf', 8)),
         pulih_hash = crypt(replace(r,'-',''), gen_salt('bf', 8)), didaftar = now()
   where a.nim = n and a.kode_hash is null;
  get diagnostics c = row_count;
  if c = 0 then raise exception 'NIM ini sudah punya kode. Gunakan "Lupa kode" bila tidak ingat.'; end if;
  return query select public.mhs_buat_sesi(n, p_ingat), r;
end $$;

drop function if exists public.mhs_masuk(text, text);
create or replace function public.mhs_masuk(p_nim text, p_kode text, p_ingat boolean default false)
returns table (nim text, nama text, kelas_ids uuid[], ta boolean, token text)
language plpgsql security definer set search_path = public as $$
declare n text := trim(coalesce(p_nim,'')); t text := trim(coalesce(p_kode,''));
begin
  if length(t) < 40 and public.mhs_terkunci(n) then
    raise exception 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.'; end if;
  if not public.mhs_valid(n, t) then return; end if;
  if length(t) < 40 then t := public.mhs_buat_sesi(n, p_ingat); end if;
  return query select a.nim, a.nama,
    coalesce((select array_agg(distinct x.kelas_id) from (
        select m.kelas_id from mahasiswa m where m.nim = a.nim
        union select k.kelas_id from keaktifan k where k.nim = a.nim
        union select v.kelas_id from nilai_akhir v where v.nim = a.nim) x
      where x.kelas_id is not null), '{}'::uuid[]),
    false, t
  from akses_mahasiswa a where a.nim = n;
end $$;

create or replace function public.mhs_keluar(p_nim text, p_token text) returns boolean
language sql security definer set search_path = public, extensions as $$
  delete from sesi_mhs where nim = trim(p_nim) and token_hash = encode(digest(trim(coalesce(p_token,'')), 'sha256'), 'hex');
  select true;
$$;

-- lupa kode: pakai kode pemulihan, buat kode baru, terima kode pemulihan baru
create or replace function public.mhs_pulihkan(p_nim text, p_pulih text, p_kode_baru text)
returns table (token text, pulih text)
language plpgsql security definer set search_path = public, extensions as $$
declare n text := trim(coalesce(p_nim,'')); k text := upper(trim(coalesce(p_kode_baru,'')));
        q text := upper(regexp_replace(coalesce(p_pulih,''), '[^A-Za-z0-9]', '', 'g')); h text; r text;
begin
  if public.mhs_terkunci(n) then raise exception 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.'; end if;
  if k !~ '^[A-Z0-9]{6,20}$' then raise exception 'Kode baru 6–20 huruf atau angka, tanpa spasi.'; end if;
  select a.pulih_hash into h from akses_mahasiswa a where a.nim = n;
  if h is null or h <> crypt(q, h) then
    insert into gagal_masuk (nim) values (n);
    raise exception 'Kode pemulihan salah.'; end if;
  r := public.mhs_kode_pulih();
  update akses_mahasiswa a set kode_hash = crypt(k, gen_salt('bf', 8)),
         pulih_hash = crypt(replace(r,'-',''), gen_salt('bf', 8)), didaftar = now() where a.nim = n;
  delete from sesi_mhs where sesi_mhs.nim = n;
  delete from gagal_masuk where gagal_masuk.nim = n;
  return query select public.mhs_buat_sesi(n, false), r;
end $$;

-- dosen: hapus kode seorang mahasiswa agar ia bisa membuat kode baru dari awal
create or replace function public.reset_akses_mhs(p_nim text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_dosen() then raise exception 'Hanya dosen.'; end if;
  update akses_mahasiswa set kode_hash = null, pulih_hash = null, didaftar = null where nim = trim(p_nim);
  delete from sesi_mhs where nim = trim(p_nim);
  delete from gagal_masuk where nim = trim(p_nim);
  return true;
end $$;
revoke execute on function public.reset_akses_mhs(text) from public, anon;
grant execute on function public.reset_akses_mhs(text) to authenticated;
grant execute on function public.mhs_status(text) to anon, authenticated;
grant execute on function public.mhs_daftar(text,text,boolean) to anon, authenticated;
grant execute on function public.mhs_keluar(text,text) to anon, authenticated;
grant execute on function public.mhs_pulihkan(text,text,text) to anon, authenticated;
revoke execute on function public.mhs_buat_sesi(text,boolean), public.mhs_kode_pulih(),
  public.mhs_dikenal(text), public.mhs_nama(text), public.mhs_terkunci(text) from public, anon, authenticated;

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
  if public.mhs_valid(p_nim, p_kode) then
    select a.nama into v_nama from akses_mahasiswa a where a.nim = trim(p_nim); end if;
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
  if public.mhs_valid(p_nim, p_kode) then
    select a.nama into v_nama from akses_mahasiswa a where a.nim = trim(p_nim); end if;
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
grant execute on function public.mhs_masuk(text,text,boolean)        to anon, authenticated;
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

-- mahasiswa yang sudah masuk boleh mengganti kodenya sendiri (sesi lain ikut keluar)
drop function if exists public.mhs_ganti_kode(text, text, text);
create or replace function public.mhs_ganti_kode(p_nim text, p_kode_lama text, p_kode_baru text, p_token text default null)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare v text := upper(trim(coalesce(p_kode_baru,'')));
begin
  if length(trim(coalesce(p_kode_lama,''))) >= 40 or not public.mhs_valid(p_nim, p_kode_lama) then
    raise exception 'Kode lama salah.'; end if;
  if v !~ '^[A-Z0-9]{6,20}$' then raise exception 'Kode baru 6–20 huruf atau angka, tanpa spasi.'; end if;
  update akses_mahasiswa set kode_hash = crypt(v, gen_salt('bf', 8)), didaftar = now() where nim = trim(p_nim);
  delete from sesi_mhs where nim = trim(p_nim)
    and token_hash <> encode(digest(trim(coalesce(p_token,'')), 'sha256'), 'hex');
  return true;
end $$;
grant execute on function public.mhs_ganti_kode(text,text,text,text) to anon, authenticated;

-- 12) Tulisan matematika, hibah, metrik, data dari SINTA/Crossref ----------
--     Isian awal hanya ditambahkan bila belum ada (dicocokkan dari judul),
--     jadi perubahan yang Anda buat di dasbor tidak pernah ditimpa.
alter table public.publikasi add column if not exists indeks text;
alter table public.publikasi add column if not exists sitasi int;
alter table public.profil_akademik add column if not exists metrik jsonb;

create table if not exists public.pos_matematika (
  id           uuid primary key default gen_random_uuid(),
  judul        text not null,
  kategori     text,
  ringkas      text,
  isi          text,
  rumus        text,
  gambar       text not null default 'lorenz',
  param        jsonb not null default '{}'::jsonb,
  gambar_url   text,
  terbit       boolean not null default true,
  tampil_depan boolean not null default true,
  urutan       int not null default 0,
  dibuat       timestamptz not null default now(),
  diubah       timestamptz not null default now());
create table if not exists public.hibah (
  id      uuid primary key default gen_random_uuid(),
  jenis   text not null default 'Penelitian' check (jenis in ('Penelitian','Pengabdian')),
  judul   text not null,
  skema   text,
  sumber  text,
  ketua   text,
  anggota text,
  peran   text not null default 'Anggota' check (peran in ('Ketua','Anggota')),
  tahun   int check (tahun between 1990 and 2100),
  dana    bigint,
  tampil_dana boolean not null default false,
  urutan  int not null default 0,
  dibuat  timestamptz not null default now());
alter table public.pos_matematika enable row level security;
alter table public.hibah enable row level security;
drop policy if exists baca_umum on public.pos_matematika;
drop policy if exists kelola    on public.pos_matematika;
drop policy if exists baca_umum on public.hibah;
drop policy if exists kelola    on public.hibah;
create policy baca_umum on public.pos_matematika for select to anon, authenticated using (terbit);
create policy kelola    on public.pos_matematika for all to authenticated using (public.is_dosen()) with check (public.is_dosen());
create policy kelola    on public.hibah for all to authenticated using (public.is_dosen()) with check (public.is_dosen());
grant select on public.pos_matematika, public.hibah to anon, authenticated;
grant all on public.pos_matematika, public.hibah to authenticated;
-- tabel hibah hanya untuk dosen; publik membaca lewat view (nominal dana hanya bila dicentang)
revoke select on public.hibah from anon;
create or replace view public.hibah_publik as
  select id, jenis, judul, skema, sumber, ketua, anggota, peran, tahun, urutan,
         case when tampil_dana then dana end as dana
  from public.hibah;
grant select on public.hibah_publik to anon, authenticated;

-- empat tulisan awal (sama dengan galeri sebelumnya), hanya bila belum ada tulisan sama sekali
insert into public.pos_matematika (judul, kategori, ringkas, isi, rumus, gambar, param, urutan)
select * from (values
 ('Atraktor Lorenz', 'Sistem chaos',
  'Tiga persamaan sederhana, tetapi lintasannya tidak pernah berulang dan sangat peka terhadap kondisi awal.',
  E'Edward Lorenz menurunkan sistem ini dari model konveksi atmosfer pada 1963. Untuk sigma = 10, rho = 28, dan beta = 8/3, lintasan berputar mengelilingi dua titik keseimbangan tak stabil tanpa pernah mengulang jalurnya.\n\nDua titik awal yang hampir sama akan berpisah secara eksponensial. Inilah yang membuat cuaca sulit diramalkan jauh ke depan.',
  '\dot x = \sigma (y - x),\quad \dot y = x(\rho - z) - y,\quad \dot z = xy - \beta z', 'lorenz', '{"sigma":10,"rho":28,"beta":2.6667}'::jsonb, 1),
 ('Peta logistik', 'Bifurkasi',
  'Saat laju pertumbuhan r naik, populasi berubah dari stabil, berosilasi, lalu menjadi chaos.',
  E'Peta logistik adalah model populasi diskrit paling sederhana. Untuk r < 3 populasi menuju satu nilai tetap. Di r = 3 muncul osilasi periode 2, lalu periode 4, 8, dan seterusnya, hingga chaos di sekitar r = 3,57.\n\nRasio jarak antartitik bifurkasi menuju konstanta Feigenbaum, sekitar 4,669.',
  'x_{n+1} = r\,x_n\,(1 - x_n)', 'logistik', '{"rmin":2.6,"rmax":4}'::jsonb, 2),
 ('Particle swarm pada fungsi Rastrigin', 'Optimisasi metaheuristik',
  'Kawanan partikel saling berbagi posisi terbaik untuk menemukan minimum global di antara banyak minimum lokal.',
  E'Fungsi Rastrigin punya ratusan minimum lokal, sehingga metode gradien mudah terjebak. Particle swarm optimization menggerakkan banyak kandidat sekaligus. Setiap partikel tertarik ke posisi terbaiknya sendiri dan posisi terbaik kawanan.\n\nGaris tipis pada gambar adalah jejak partikel. Lingkaran emas menandai solusi terbaik yang ditemukan.',
  'f(x,y) = 20 + x^2 + y^2 - 10\left(\cos 2\pi x + \cos 2\pi y\right)', 'pso', '{"partikel":16,"iterasi":50,"seed":7}'::jsonb, 3),
 ('Dinamika replikator', 'Teori permainan evolusioner',
  'Tiga strategi saling mengalahkan seperti batu, gunting, kertas. Proporsinya berputar menuju keseimbangan Nash.',
  E'Dinamika replikator menggambarkan bagaimana proporsi strategi dalam populasi berubah: strategi yang hasilnya di atas rata-rata akan bertambah.\n\nKarena hadiah menang (1,4) lebih besar daripada kerugian kalah (1), lintasan berputar ke dalam menuju keseimbangan Nash di tengah segitiga.',
  '\dot x_i = x_i\left[(Ax)_i - x^{\top}Ax\right]', 'replikator', '{"menang":1.4,"kalah":1,"label":["Batu","Kertas","Gunting"]}'::jsonb, 4)
) v(judul, kategori, ringkas, isi, rumus, gambar, param, urutan)
where not exists (select 1 from public.pos_matematika);

-- publikasi dari SINTA (Scopus, Garuda, Google Scholar) dan Crossref, Desember 2026
insert into public.publikasi (judul, penulis, venue, tahun, jenis, doi, indeks, sitasi, urutan)
select v.* from (values
 ('Revisiting Attention Modules for Still-Image Human Action Recognition: A Multi-Seed Evaluation on Stanford-40', 'Rokhmat Febrianto, Ayomi Sasmito', 'International Journal of Engineering, Science and Information Technology 6(4), 200–211', 2026, 'Jurnal', '10.52088/ijesty.v6i4.1989', null, null, 0),
 ('Fast Random Opposition-based Learning Coati Optimization Algorithm: An Application for Vehicle Routing Problem', 'Ayomi Sasmito, Richard Daniel, Obadiah T. Hermawan', 'International Journal of Intelligent Engineering and Systems 18(2), 190–203', 2025, 'Jurnal', '10.22266/ijies2025.0331.15', 'Scopus Q2', 1, 0),
 ('A Scale-Free Interbank Connection Network for Banking Systemic Risk Modeling', 'Yeftanus Antonio, Moch. Fandi Ansori, Shan Shavera, Natasha Avrila, Ayomi Sasmito, Hoirun Nisa', '2025 International Conference on Computer and Applications (ICCA), 1–6', 2025, 'Konferensi', '10.1109/icca66035.2025.11431049', null, 1, 1),
 ('Comparison of Genetic Algorithm (GA) and Particle Swarm Optimization (PSO) for Estimating the Susceptible-Exposed-Infected-Recovered (SEIR) Model Parameter Values', 'Aminatus Sa''adah, Ayomi Sasmito, Asysta Amalia Pasaribu', 'Journal of Information Systems Engineering and Business Intelligence 10(2), 290–301', 2024, 'Jurnal', '10.20473/jisebi.10.2.290-301', 'Scopus Q3, SINTA 2', 10, 0),
 ('Modified Snow Avalanches Algorithm untuk Vehicle Routing Problem', 'Ayomi Sasmito, Jovanka Cathrynn, Michelle Tanaka, Maria Zefanya Sampe', 'Limits: Journal of Mathematics and Its Applications 21(3), 429–446', 2024, 'Jurnal', '10.12962/limits.v21i3.21862', 'SINTA 2', 1, 1),
 ('Design and Development of a Hybrid Tricopter Fixed-Wing UAV for Precision Agriculture', 'Rokhmat Febrianto, Jessie Charydon Yeoh, I Gede Arinata Kusuma Putra, Ayomi Sasmito, Agung Alfiansyah', 'The Indonesian Journal of Computer Science 13(6)', 2024, 'Jurnal', '10.33022/ijcs.v13i6.4489', 'SINTA 5', 3, 2),
 ('Adaptive Chaotic Rat Swarm Optimizer for the Quadratic Assignment Problem', 'Ayomi Sasmito', 'AIP Conference Proceedings 3231, 050002', 2024, 'Konferensi', '10.1063/5.0230596', 'Scopus', 1, 3),
 ('Two Hybrid Variants of Chaotic Honey Badger and Group Teaching Optimization Algorithms in Uncapacitated Facility Location Problem', 'Ayomi Sasmito, Asri Bekti Pratiwi', 'AIP Conference Proceedings 2977, 060002', 2023, 'Konferensi', '10.1063/5.0181141', 'Scopus', 4, 0),
 ('Time-Varying Model Predictive Control for Train Regulation and Passenger Flow in Metro Lines with Sinusoidal Disturbance', 'Ayomi Sasmito, dkk.', 'IAENG International Journal of Computer Science', 2022, 'Jurnal', null, 'Scopus Q3', 1, 0),
 ('Chaotic Student Psychology based Optimization Algorithm for Bi-Objective Permutation Flowshop Scheduling Problem', 'Ayomi Sasmito, Asri Bekti Pratiwi', 'International Journal of Intelligent Engineering and Systems 14(3), 109–118', 2021, 'Jurnal', '10.22266/ijies2021.0630.10', 'Scopus Q2', 11, 0),
 ('Stochastic Fractal Search Algorithm in Permutation Flowshop Scheduling Problem', 'Ayomi Sasmito, Asri Bekti Pratiwi', 'AIP Conference Proceedings 2329, 050003', 2021, 'Konferensi', '10.1063/5.0042196', 'Scopus', 4, 1),
 ('Metaheuristic Algorithms for Solving Multiple-Trips Vehicle Routing Problem with Time Windows (MTVRPTW)', 'Asri Bekti Pratiwi, Ayomi Sasmito, Q. S. Istiqomah, M. R. Kurniawan, Herry Suprajitno', 'Journal of Physics: Conference Series 1306, 012021', 2019, 'Konferensi', '10.1088/1742-6596/1306/1/012021', 'Scopus', 2, 0)
) v(judul, penulis, venue, tahun, jenis, doi, indeks, sitasi, urutan)
where not exists (select 1 from public.publikasi p where lower(regexp_replace(p.judul,'[^a-zA-Z0-9]','','g')) = lower(regexp_replace(v.judul,'[^a-zA-Z0-9]','','g')));

-- penelitian & pengabdian dari SINTA
insert into public.hibah (jenis, judul, skema, sumber, ketua, anggota, peran, tahun, dana)
select v.* from (values
 ('Penelitian', 'Manajemen Risiko Banjir Berbasis Pembelajaran Mesin dari Penginderaan Jauh dan Pendekatan Aktuaria', 'Penelitian Dosen Pemula (PDP)', 'Penelitian Kompetitif Nasional (BIMA)', 'Yeftanus Antonio', 'Erica Grace Simanjuntak, Safriyana, Ayomi Sasmito', 'Anggota', 2026, 46860000::bigint),
 ('Penelitian', 'Robust MPC-Based Stock Portfolio Optimization without Loan via Weighted Ensemble Return Prediction', 'Hibah Universitas Prasetiya Mulya (IG-UNI)', 'Internal', 'Ayomi Sasmito', 'Asysta Amalia Pasaribu, Yeftanus Antonio, Muhammad Nanda Setiawan', 'Ketua', 2026, 12000000),
 ('Penelitian', 'Pengembangan Model Matematika Risiko Sistemik Sistem Perbankan dan Analisa Kebijakan Mikroprudensial', 'Hibah Universitas Prasetiya Mulya (IG-UNI)', 'Internal', 'Yeftanus Antonio', 'Moch. Fandi Ansori, Ayomi Sasmito, Hoirun Nisa', 'Anggota', 2025, 14950000),
 ('Penelitian', 'Optimalisasi Kegiatan Usaha Food and Beverage pada UMKM di Kecamatan CIKAL (Ciledug, Karang Tengah, dan Larangan)', 'Hibah Internal PKM', 'Internal', 'Tania Adiarini', 'Ayomi Sasmito, Yeftanus Antonio, Salsabila Ramadita, Aussielia Amzulian', 'Anggota', 2024, 17000000),
 ('Penelitian', 'Meningkatkan Precision Agriculture melalui Rancang Bangun UAV Hybrid Tricopter Fixed-Wing sebagai Sarana Efektivitas Pemetaan dan Manajemen Lahan Pertanian', 'Penelitian Dosen Pemula (PDP)', 'Penelitian Kompetitif Nasional (BIMA)', 'Rokhmat Febrianto', 'Agung Alfiansyah, Ayomi Sasmito', 'Anggota', 2024, 31650000),
 ('Penelitian', 'Prediksi Emisi Karbon dalam Berbagai Sektor di Indonesia dan Analisa Kebijakan Masa Depan', 'Internal Grants STEM (IG-STEM)', 'Internal', 'Ayomi Sasmito', 'Mey Lista Tauryawati, Yeftanus Antonio', 'Ketua', 2023, 10000000),
 ('Pengabdian', 'Pendampingan Strategi Bisnis Mosaik Kopi sebagai Kafe Inklusif Komunitas Sindrom Down', 'Hibah Internal', 'Internal', 'Yeftanus Antonio', 'Ayomi Sasmito, Angelica Natasha', 'Anggota', 2026, 15000000),
 ('Pengabdian', 'Program Pendampingan Mitra UMKM Silvia Rahmi – Arkandhiya Cake', 'Community Development (Comdev)', 'Internal', 'Ayomi Sasmito', null, 'Ketua', 2024, 2800000),
 ('Pengabdian', 'Program Pendampingan Mitra UMKM Zuliana Fatmawati – Zulie Bakpao', 'Community Development (Comdev)', 'Internal', 'Ayomi Sasmito', null, 'Ketua', 2024, 2800000),
 ('Pengabdian', 'Program Pendampingan Mitra UMKM Restu Aulia Kresnanti – Bakso Malang Barokah', 'Community Development (Comdev)', 'Internal', 'Ayomi Sasmito', null, 'Ketua', 2024, 2800000),
 ('Pengabdian', 'Pendidikan Pemanfaatan Ikan Lele sebagai Bahan Dasar Makanan, Penerapan Pemasaran Digital, dan Pengelolaan Keuangannya bagi Kelompok Budidaya Lele Berkah Desa Purwadana, Karawang', 'PKM Insidental', 'Internal', 'Ayomi Sasmito', null, 'Ketua', 2023, 20000000)
) v(jenis, judul, skema, sumber, ketua, anggota, peran, tahun, dana)
where not exists (select 1 from public.hibah h where lower(regexp_replace(h.judul,'[^a-zA-Z0-9]','','g')) = lower(regexp_replace(v.judul,'[^a-zA-Z0-9]','','g')));

-- metrik & tautan profil (hanya mengisi yang masih kosong)
update public.profil_akademik set metrik = '{"sinta_skor":274,"sinta_skor_3th":158,"scopus_dokumen":8,"scopus_sitasi":34,"scopus_h":4,"gs_dokumen":14,"gs_sitasi":54,"gs_h":5,"gs_i10":2,"per":"Desember 2026","sumber":"SINTA"}'::jsonb
 where metrik is null;
update public.profil_akademik set kontak = jsonb_build_object(
   'scholar', 'https://scholar.google.com/citations?user=lTPkI9AAAAAJ&hl=id',
   'sinta',   'https://sinta.kemdiktisaintek.go.id/authors/profile/6875521') || coalesce(kontak, '{}'::jsonb);

-- 13) Tulisan bergaya blog (blok isi) & daftar akses yang dikelola dosen ----
alter table public.pos_matematika add column if not exists blok jsonb not null default '[]'::jsonb;

-- penanda langkah satu kali (agar mahasiswa yang dihapus dosen tidak muncul lagi saat migrasi diulang)
create table if not exists public.migrasi_tanda (kunci text primary key, waktu timestamptz not null default now());
alter table public.migrasi_tanda enable row level security;
revoke all on public.migrasi_tanda from anon, authenticated;
do $$ begin
  if not exists (select 1 from public.migrasi_tanda where kunci = 'akses_dari_data_lama') then
    insert into public.akses_mahasiswa (nim, nama)
    select distinct on (nim) nim, nama from (
      select trim(nim) nim, nama, 1 p from public.mahasiswa
      union all select trim(nim), nama, 2 from public.nilai_akhir
      union all select trim(nim), nama, 3 from public.keaktifan
      union all select trim(nim), nama, 4 from public.bimbingan) x
    where nim is not null and nim <> '' and nama is not null and nama <> ''
    order by nim, p
    on conflict (nim) do nothing;
    insert into public.migrasi_tanda (kunci) values ('akses_dari_data_lama');
  end if;
end $$;


-- dosen: ubah NIM/nama (opsional ikut memperbarui data kelas, nilai, keaktifan, bimbingan)
create or replace function public.ubah_akses_mhs(p_lama text, p_nim text, p_nama text, p_semua boolean default true)
returns boolean language plpgsql security definer set search_path = public as $$
declare l text := trim(coalesce(p_lama,'')); n text := trim(coalesce(p_nim,'')); m text := trim(coalesce(p_nama,''));
begin
  if not public.is_dosen() then raise exception 'Hanya dosen.'; end if;
  if n !~ '^[0-9A-Za-z.-]{4,20}$' then raise exception 'NIM tidak valid.'; end if;
  if length(m) < 2 then raise exception 'Isi nama.'; end if;
  if not exists (select 1 from akses_mahasiswa where nim = l) then raise exception 'Mahasiswa tidak ditemukan.'; end if;
  if n <> l and exists (select 1 from akses_mahasiswa where nim = n) then raise exception 'NIM % sudah ada di daftar.', n; end if;
  update akses_mahasiswa set nim = n, nama = m where nim = l;
  if n <> l then
    update sesi_mhs set nim = n where nim = l;
    update gagal_masuk set nim = n where nim = l;
    update permintaan_kode set nim = n where nim = l;
  end if;
  if p_semua then
    update mahasiswa   set nim = n, nama = m where nim = l;
    update nilai_akhir set nim = n, nama = m where nim = l;
    update keaktifan   set nim = n, nama = m where nim = l;
    update bimbingan   set nim = n, nama = m where nim = l;
  end if;
  return true;
end $$;
-- dosen: hapus dari daftar akses (opsional juga dari daftar kelas). Nilai & riwayat bimbingan tetap tersimpan.
create or replace function public.hapus_akses_mhs(p_nim text, p_roster boolean default false)
returns boolean language plpgsql security definer set search_path = public as $$
declare n text := trim(coalesce(p_nim,''));
begin
  if not public.is_dosen() then raise exception 'Hanya dosen.'; end if;
  delete from sesi_mhs where nim = n;
  delete from gagal_masuk where nim = n;
  delete from akses_mahasiswa where nim = n;
  if p_roster then delete from mahasiswa where nim = n; end if;
  return true;
end $$;
revoke execute on function public.ubah_akses_mhs(text,text,text,boolean), public.hapus_akses_mhs(text,boolean) from public, anon;
grant execute on function public.ubah_akses_mhs(text,text,text,boolean), public.hapus_akses_mhs(text,boolean) to authenticated;

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------
-- OPSIONAL: bila Anda sempat menjalankan versi awal v7 yang memuat tracker
-- tugas akhir, dua tabel di bawah ini tidak lagi dipakai. Tabel tidak dihapus
-- otomatis agar tidak ada data yang hilang. Untuk membersihkannya, hapus tanda
-- komentar lalu jalankan dua baris ini secara terpisah:
-- drop table if exists public.progres_ta;
-- drop table if exists public.ta_mahasiswa;
