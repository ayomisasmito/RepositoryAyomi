// Lapisan data: klien Supabase, status aplikasi, pemuat & pemeta data
import { KONFIG } from '../config.js';
import { jam5, today } from '../lib/format.js';
import { store } from '../lib/dom.js';

export const sb = window.supabase.createClient(KONFIG.url, KONFIG.kunci, { auth: { persistSession: true, autoRefreshToken: true } });

export const S = {
  dosenId: null, dosen: { nama: 'Ayomi Sasmito', prodi: '' },
  kelas: [], slot: [], aktivitas: [], berkas: [], pengumuman: [], kosong: [], nilaiKelas: [],
  profil: null, publikasi: [], pos: [], hibah: [],
  // khusus dosen
  isDosen: false, bimbingan: [], keaktifan: [], roster: [], akses: [], nilai: [], nilaiTugas: [], permintaanKode: [],   // nilaiTugas null = migrasi v8 belum dijalankan
  // mahasiswa yang masuk (NIM + kode)
  mhs: null, mhsData: { nilai: [], nilaiTugas: [], keaktifan: [], bimbingan: [] },
  loaded: false, err: null, migrasiV7: true
};

export const PALET = ['#2F6DB5', '#D6A85F', '#2F7D5B', '#8A5CB8', '#C0563F', '#1F8A8A', '#B7791F', '#5B6B8C', '#C2477A', '#4C8C2B'];
export const WARNA_BIMB = '#8A5CB8', WARNA_AKT = '#B7791F';
export const warnaKelas = k => (k && k.warna) || PALET[Math.max(0, S.kelas.indexOf(k)) % PALET.length];
export const kelasById = id => S.kelas.find(k => k.id === id);
export const namaKelas = id => { const k = kelasById(id); return k ? k.nama : 'Umum'; };
export const kelasAktif = () => S.kelas.filter(k => !k.arsip);

export const STATUS = {
  menunggu: ['Menunggu', 'warn'], disetujui: ['Disetujui', 'ok'], usul: ['Dijadwal ulang', 'info'],
  selesai: ['Selesai', ''], ditolak: ['Ditolak', 'bad'], dibatalkan: ['Dibatalkan', '']
};
export const JENIS_BERKAS = ['Materi', 'Slide', 'Modul', 'Latihan', 'Tugas', 'Rujukan', 'Template'];
export const POIN = { Hadir: 1, Bertanya: 0.5, Menjawab: 1, Diskusi: 1, Presentasi: 3 };

const kategoriDari = t => { const m = String(t || '').match(/^\[(Tugas Akhir|Umum)\]\s?/); return m ? [m[1], t.slice(m[0].length)] : [null, t || '']; };
export function mapBimbingan(x) {
  const [kat, topik] = kategoriDari(x.topik);
  return { id: x.id, nama: x.nama || (S.mhs && S.mhs.nama) || '', nim: x.nim || (S.mhs && S.mhs.nim) || '', tgl: x.tanggal, jam: jam5(x.jam_mulai),
    durasi: x.durasi_menit || 30, cara: x.cara, lokasi: x.lokasi || '', kelasId: x.kelas_id || '',
    kategori: x.kelas_id ? null : kat, topik, status: x.status, balasan: x.catatan_dosen || '', catatanSesi: x.catatan_sesi || '',
    tautan: x.tautan_dokumen || '', luar: !!x.di_luar_jadwal, kode: x.kode_akses || '', dibuat: x.dibuat_pada };
}
const mapKelas = x => ({
  id: x.id, kode: x.kode, nama: x.nama, jml: x.jumlah_mahasiswa, warna: x.warna || '', arsip: !!x.diarsipkan,
  perubahan: Array.isArray(x.perubahan) ? x.perubahan : [], mulai: x.tanggal_mulai, pekan: x.jumlah_pekan || 16,
  utsTgl: x.uts_tanggal || '', utsMulai: x.uts_mulai ? jam5(x.uts_mulai) : '', utsSelesai: x.uts_selesai ? jam5(x.uts_selesai) : '', utsRuang: x.uts_ruang || '',
  uasTgl: x.uas_tanggal || '', uasMulai: x.uas_mulai ? jam5(x.uas_mulai) : '', uasSelesai: x.uas_selesai ? jam5(x.uas_selesai) : '', uasRuang: x.uas_ruang || '',
  deskripsi: x.deskripsi || '', cpmk: x.cpmk || '', rps: x.rps_url || '', referensi: x.referensi || '',
  rencana: Array.isArray(x.rencana) ? x.rencana : [], tahun: x.tahun_akademik || '', semester: x.semester || '',
  nilaiTerbit: x.nilai_terbit !== false, papanPublik: x.papan_publik !== false,
  sesi: (x.kelas_sesi || []).sort((m, n) => m.hari - n.hari || String(m.jam_mulai).localeCompare(String(n.jam_mulai)))
    .map(s => ({ id: s.id, hari: s.hari, mulaiJam: jam5(s.jam_mulai), selesaiJam: jam5(s.jam_selesai), ruang: s.ruang || '' }))
});
const mapAkt = x => ({
  id: x.id, judul: x.judul, ulang: x.ulang, hari: x.hari ?? 1, tgl: x.tanggal_mulai || '', tglAkhir: x.tanggal_selesai || '',
  seharian: !!x.sepanjang_hari, mulai: jam5(x.jam_mulai || '00:00'), selesai: jam5(x.jam_selesai || '23:59'), lokasi: x.lokasi || '',
  warna: x.warna || '', batal: Array.isArray(x.batal_tanggal) ? x.batal_tanggal.map(String) : [],
  hariList: (Array.isArray(x.hari_list) && x.hari_list.length ? x.hari_list : [x.hari ?? 1]).map(Number),
  privat: !!x.privat
});
/* Mahasiswa & publik membaca view aktivitas_publik (aktivitas privat disamarkan). Bila view belum ada (migrasi belum dijalankan), jatuh ke tabel. */
async function ambilAktivitas() {
  if (S.isDosen) return aman(sb.from('aktivitas').select('*'));
  const v = await aman(sb.from('aktivitas_publik').select('*'));
  return v.error ? aman(sb.from('aktivitas').select('*')) : v;
}
const mapBerkas = x => ({ id: x.id, judul: x.judul, kelasId: x.kelas_id, jenis: x.jenis, tgl: x.tanggal, url: x.url || '',
  cat: x.catatan || '', pertemuan: x.pertemuan || null, tenggat: x.tenggat || null });
const mapPeng = x => ({ id: x.id, judul: x.judul, isi: x.isi, kelasId: x.kelas_id || '', tgl: x.tanggal, pin: !!x.disematkan,
  ganti: x.ganti_tanggal ? { tanggal: x.ganti_tanggal, mulai: jam5(x.ganti_mulai), selesai: jam5(x.ganti_selesai), ruang: x.ganti_ruang || '' } : null });

export const mapPos = x => ({ id: x.id, judul: x.judul, kategori: x.kategori || '', ringkas: x.ringkas || '', isi: x.isi || '', rumus: x.rumus || '',
  gambar: x.gambar || 'lorenz', param: x.param || {}, blok: Array.isArray(x.blok) ? x.blok : [], gambar_url: x.gambar_url || '', terbit: x.terbit !== false, depan: x.tampil_depan !== false,
  urutan: x.urutan || 0, dibuat: x.dibuat, diubah: x.diubah });
const aman = async (p, fallback = []) => { try { const r = await p; if (r.error) { return { data: fallback, error: r.error }; } return { data: r.data ?? fallback }; } catch (e) { return { data: fallback, error: e }; } };

export async function muatPublik() {
  const [d, k, s, a, b, p, nk, jk, pr, pb, ps, hb] = await Promise.all([
    aman(sb.from('dosen').select('*').order('id').limit(1)),
    aman(sb.from('kelas').select('*, kelas_sesi(*)').order('kode')),
    aman(sb.from('slot_bimbingan').select('*')),
    ambilAktivitas(),
    aman(sb.from('berkas').select('*').order('tanggal', { ascending: false })),
    aman(sb.from('pengumuman').select('*').order('tanggal', { ascending: false })),
    aman(sb.rpc('nilai_kelas')),
    aman(sb.rpc('jam_kosong', { p_hari_ke_depan: 21 })),
    aman(sb.from('profil_akademik').select('*').limit(1)),
    aman(sb.from('publikasi').select('*').order('tahun', { ascending: false }).order('urutan')),
    aman(sb.from('pos_matematika').select('*').order('urutan').order('dibuat', { ascending: false })),
    S.isDosen ? aman(sb.from('hibah').select('*').order('tahun', { ascending: false }).order('urutan')) : aman(sb.from('hibah_publik').select('*').order('tahun', { ascending: false }).order('urutan'))
  ]);
  if (d.error && k.error) { S.err = d.error; }
  if (d.data[0]) { S.dosenId = d.data[0].id; S.dosen = { nama: d.data[0].nama, prodi: d.data[0].prodi || '' }; }
  S.kelas = k.data.map(mapKelas);
  S.slot = s.data.map(x => ({ id: x.id, ulang: x.ulang, hari: x.hari, tgl: x.tanggal || '', mulai: jam5(x.jam_mulai), selesai: jam5(x.jam_selesai),
    durasi: x.durasi_menit, cara: x.cara, lokasi: x.lokasi || '' }));
  S.aktivitas = a.data.map(mapAkt);
  S.berkas = b.data.map(mapBerkas);
  S.pengumuman = p.data.map(mapPeng);
  S.nilaiKelas = nk.data;
  S.kosong = jk.data.map(x => ({ iso: x.tanggal, jam: jam5(x.jam_mulai), akhir: jam5(x.jam_selesai), cara: x.cara, lokasi: x.lokasi || '' }));
  S.profil = pr.data[0] || null;
  S.publikasi = pb.data;
  S.pos = ps.error ? null : ps.data.map(mapPos);
  S.hibah = hb.data;
  S.migrasiV7 = !pr.error && !pb.error;
  S.loaded = true;
}

export async function muatDosen() {
  if (!S.isDosen) return;
  const [b, k, r, ak, n, av, pk, hb, ps, nt] = await Promise.all([
    aman(sb.from('bimbingan').select('*').order('tanggal').order('jam_mulai')),
    aman(sb.from('keaktifan').select('*').order('created_at', { ascending: false })),
    aman(sb.from('mahasiswa').select('*').order('nim')),
    aman(sb.from('akses_mahasiswa').select('nim,nama,dibuat,didaftar').order('nim')),
    aman(sb.from('nilai_akhir').select('*').order('nim')),
    aman(sb.from('aktivitas').select('*')),
    aman(sb.from('permintaan_kode').select('*').order('dibuat', { ascending: false })),
    aman(sb.from('hibah').select('*').order('tahun', { ascending: false }).order('urutan')),
    aman(sb.from('pos_matematika').select('*').order('urutan').order('dibuat', { ascending: false })),
    aman(sb.from('nilai_tugas').select('*').order('created_at', { ascending: false }))
  ]);
  S.nilaiTugas = !nt.error ? nt.data : /PGRST205|42P01/.test(nt.error.code || '') ? null : [];
  if (!hb.error) S.hibah = hb.data;
  if (!ps.error) S.pos = ps.data.map(mapPos);
  if (!av.error) S.aktivitas = av.data.map(mapAkt);
  S.permintaanKode = pk.data;
  S.bimbingan = b.data.map(mapBimbingan);
  S.keaktifan = k.data; S.roster = r.data; S.akses = ak.data; S.nilai = n.data;
  if (ak.error) S.migrasiV7 = false;
}

/* ---------- autentikasi dosen ---------- */
export async function cekSesiDosen() {
  try { const { data } = await sb.auth.getSession(); S.isDosen = !!(data && data.session); } catch { S.isDosen = false; }
  return S.isDosen;
}
export async function masukDosen(sandi) {
  const { error } = await sb.auth.signInWithPassword({ email: KONFIG.email, password: sandi });
  if (error) throw error; S.isDosen = true; await muatDosen();
}
export async function keluarDosen() { await sb.auth.signOut(); S.isDosen = false; S.bimbingan = []; S.keaktifan = []; S.roster = []; S.akses = []; S.nilai = []; S.nilaiTugas = []; S.permintaanKode = []; }

/* ---------- sesi mahasiswa (NIM + kode pribadi) ---------- */
const KEY = 'ayomi.mhs';
// Sesi mahasiswa: setelah masuk, yang disimpan di browser hanyalah token sesi acak (bukan kode pribadi).
function simpanSesi(row, token, ingat) {
  S.mhs = { nim: row.nim, nama: row.nama, kode: token, kelasIds: row.kelas_ids || [] };
  const sesi = { nim: row.nim, token };
  if (ingat) { store.sdel(KEY); store.set(KEY, sesi); } else { store.del(KEY); store.sset(KEY, sesi); }
}
/** status NIM sebelum masuk: {status: tidak_dikenal|baru|aktif|terkunci, sapaan} */
export async function statusMhs(nim) {
  const r = await sb.rpc('mhs_status', { p_nim: String(nim).trim() });
  if (r.error) throw r.error; return (r.data || [])[0] || { status: 'tidak_dikenal' };
}
export async function masukMhs(nim, kode, ingat) {
  const r = await sb.rpc('mhs_masuk', { p_nim: String(nim).trim(), p_kode: String(kode).trim(), p_ingat: !!ingat });
  if (r.error) throw r.error;
  const row = (r.data || [])[0]; if (!row) return false;
  simpanSesi(row, row.token, ingat); await muatMhs(); return true;
}
/** masuk pertama: buat kode sendiri. Mengembalikan kode pemulihan (tampilkan sekali). */
export async function daftarMhs(nim, kode, ingat) {
  const r = await sb.rpc('mhs_daftar', { p_nim: String(nim).trim(), p_kode: String(kode).trim(), p_ingat: !!ingat });
  if (r.error) throw r.error;
  const d = (r.data || [])[0]; await masukDenganToken(String(nim).trim(), d.token, ingat); return d.pulih;
}
/** lupa kode: kode pemulihan + kode baru. Mengembalikan kode pemulihan baru. */
export async function pulihkanKode(nim, pulih, baru) {
  const r = await sb.rpc('mhs_pulihkan', { p_nim: String(nim).trim(), p_pulih: pulih, p_kode_baru: String(baru).trim() });
  if (r.error) throw r.error;
  const d = (r.data || [])[0]; await masukDenganToken(String(nim).trim(), d.token, false); return d.pulih;
}
async function masukDenganToken(nim, token, ingat) {
  const r = await sb.rpc('mhs_masuk', { p_nim: nim, p_kode: token });
  const row = (r.data || [])[0]; if (!row) throw new Error('Sesi tidak valid. Silakan masuk lagi.');
  simpanSesi(row, token, ingat); await muatMhs();
}
export async function pulihkanMhs() {
  const ingat = !!store.get(KEY), s = store.get(KEY) || store.sget(KEY); if (!s) return false;
  try { const r = await sb.rpc('mhs_masuk', { p_nim: s.nim, p_kode: s.token || s.kode, p_ingat: ingat }); const row = (r.data || [])[0];
    if (!row) { keluarMhs(); return false; }
    simpanSesi(row, row.token || s.token || s.kode, ingat); await muatMhs(); return true;
  } catch { return false; }
}
export async function gantiKodeMhs(lama, baru) {
  const r = await sb.rpc('mhs_ganti_kode', { p_nim: S.mhs.nim, p_kode_lama: String(lama).trim(), p_kode_baru: String(baru).trim(), p_token: S.mhs.kode });
  if (r.error) throw r.error;
}
export async function mintaKodeBaru(nim, nama, kontak) {
  const r = await sb.rpc('minta_kode_baru', { p_nim: nim, p_nama: nama, p_kontak: kontak || null });
  if (r.error) throw r.error; return true;
}
export function keluarMhs() {
  if (S.mhs && S.mhs.kode && S.mhs.kode.length >= 40) sb.rpc('mhs_keluar', { p_nim: S.mhs.nim, p_token: S.mhs.kode }).then(() => {}, () => {});
  S.mhs = null; S.mhsData = { nilai: [], nilaiTugas: [], keaktifan: [], bimbingan: [] }; store.del(KEY); store.sdel(KEY);
}
export const argMhs = () => ({ p_nim: S.mhs.nim, p_kode: S.mhs.kode });
export async function muatMhs() {
  if (!S.mhs) return;
  const [n, k, b, t] = await Promise.all([
    aman(sb.rpc('mhs_nilai', argMhs())), aman(sb.rpc('mhs_keaktifan', argMhs())),
    aman(sb.rpc('mhs_bimbingan', argMhs())), aman(sb.rpc('mhs_nilai_tugas', argMhs()))
  ]);
  S.mhsData = { nilai: n.data, nilaiTugas: t.data, keaktifan: k.data, bimbingan: b.data.map(mapBimbingan) };
}
export const kelasSaya = () => {
  const akt = kelasAktif();
  if (!S.mhs || !S.mhs.kelasIds.length) return akt;
  const mine = akt.filter(k => S.mhs.kelasIds.includes(k.id));
  return mine.length ? mine : akt;
};
export const isHariIni = iso => iso === today();
