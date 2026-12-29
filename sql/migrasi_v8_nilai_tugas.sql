-- =====================================================================
-- Migrasi v8: nilai tugas. Jalankan sekali di Supabase → SQL Editor.
-- Aman diulang dan tidak mengubah tabel nilai akhir. Butuh migrasi_v7.sql.
-- Yang disimpan hanya angka nilai. Dokumen tugas dan catatan kesalahan tetap di laptop dosen.
-- =====================================================================
create table if not exists public.nilai_tugas (
  id         uuid primary key default gen_random_uuid(),
  kelas_id   uuid not null references public.kelas(id) on delete cascade,
  judul      text not null check (length(trim(judul)) between 1 and 120),
  nim        text not null,
  nama       text,
  nilai      numeric not null check (nilai between 0 and 100),
  created_at timestamptz not null default now(),
  unique (kelas_id, judul, nim)
);
alter table public.nilai_tugas enable row level security;
revoke all on public.nilai_tugas from anon;
grant select, insert, update, delete on public.nilai_tugas to authenticated;
drop policy if exists kelola on public.nilai_tugas;
create policy kelola on public.nilai_tugas for all to authenticated
  using (exists (select 1 from public.kelas k where k.id = kelas_id and k.dosen_id = auth.uid()))
  with check (exists (select 1 from public.kelas k where k.id = kelas_id and k.dosen_id = auth.uid()));

-- mahasiswa hanya membaca nilainya sendiri (NIM + kode pribadi atau token sesi)
create or replace function public.mhs_nilai_tugas(p_nim text, p_kode text)
returns table (kelas_id uuid, judul text, nilai numeric, tanggal date)
language sql volatile security definer set search_path = public as $$
  select n.kelas_id, n.judul, n.nilai, n.created_at::date
  from nilai_tugas n
  where n.nim = trim(p_nim) and public.mhs_valid(p_nim, p_kode)
  order by n.created_at, n.judul;
$$;
revoke execute on function public.mhs_nilai_tugas(text, text) from public;
grant execute on function public.mhs_nilai_tugas(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
