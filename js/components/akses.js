// Kode akses pribadi mahasiswa & roster kelas
import { S, sb, kelasById } from '../data/api.js';
import { esc } from '../lib/dom.js';
import { toast, gagal, openForm, confirmDialog } from '../lib/ui.js';
import { unduhCSV } from '../lib/files.js';

// NIM yang dikenal sistem dari mana pun (roster, keaktifan, nilai, bimbingan, TA)
export function semuaNIM() {
  const m = new Map();
  const add = (nim, nama, src) => { nim = String(nim || '').trim(); if (!nim) return; const o = m.get(nim) || { nim, nama: '', sumber: new Set() }; if (!o.nama && nama) o.nama = String(nama).trim(); o.sumber.add(src); m.set(nim, o); };
  S.roster.forEach(r => add(r.nim, r.nama, 'Roster'));
  S.nilai.forEach(r => add(r.nim, r.nama, 'Nilai')); S.keaktifan.forEach(r => add(r.nim, r.nama, 'Keaktifan')); S.bimbingan.forEach(r => add(r.nim, r.nama, 'Bimbingan'));
  S.akses.forEach(r => add(r.nim, r.nama, 'Kode'));
  return [...m.values()].sort((a, b) => a.nim.localeCompare(b.nim));
}
// Status akses: mahasiswa membuat kode sendiri saat masuk pertama. Dosen hanya melihat sudah/belum.
export const sudahDaftar = nim => { const a = S.akses.find(x => x.nim === nim); return !!(a && a.didaftar); };
export const diDaftar = nim => S.akses.some(x => x.nim === nim);
export const aksesChip = nim => !diDaftar(nim) ? '<span class="badge warn">Belum di daftar akses</span>' : sudahDaftar(nim) ? '<span class="badge ok">Sudah membuat kode</span>' : '<span class="badge plain">Belum masuk</span>';
export async function resetAkses(nim, ctx, { tanya = true } = {}) {
  if (tanya && !await confirmDialog(`Reset akses ${nim}?`, { ok: 'Reset akses', detail: 'Kode pribadi dan kode pemulihannya dihapus, dan semua sesi masuknya berakhir. Mahasiswa lalu membuat kode baru dengan memasukkan NIM. Nilai, keaktifan, dan bimbingan tidak terhapus.' })) return false;
  const r = await sb.rpc('reset_akses_mhs', { p_nim: nim });
  if (r.error) { gagal(r.error, 'Reset gagal.'); return false; }
  if (tanya) { toast('Akses direset. Mahasiswa bisa membuat kode baru.'); ctx.reload(); }
  return true;
}
/** izinkan NIM di luar daftar kelas (mis. mahasiswa bimbingan TA) untuk membuat kode */
export async function tambahNIM(daftar, ctx) {
  const r = await sb.from('akses_mahasiswa').upsert(daftar.map(x => ({ nim: x.nim, nama: x.nama || x.nim })), { onConflict: 'nim', ignoreDuplicates: true }).select('nim');
  if (r.error) { gagal(r.error, 'NIM gagal ditambahkan.'); return false; }
  toast('NIM ditambahkan. Mahasiswa bisa masuk dan membuat kode sendiri.'); await ctx.reload(); return true;
}
export const alamatPortal = () => location.origin + location.pathname + '#/mhs';
export function unduhStatus(daftar, nama = 'status-akses-mahasiswa') {
  unduhCSV(['NIM', 'Nama', 'Status', 'Alamat portal'], daftar.map(x => [x.nim, x.nama, sudahDaftar(x.nim) ? 'Sudah membuat kode' : 'Belum masuk', alamatPortal()]), nama);
}
// baca teks tempel: "NIM<tab/koma/titik koma/spasi>Nama"
export function uraiRoster(teks) {
  const out = [], seen = new Set(), dup = [];
  String(teks || '').split(/\r?\n/).forEach(l => {
    l = l.trim(); if (!l) return;
    const m = l.match(/^([A-Za-z0-9.\-/]{4,20})[\t,;|\s]+(.+)$/); if (!m) return;
    const nim = m[1].trim(), nama = m[2].replace(/[\t,;|]+/g, ' ').trim();
    if (/^nim$/i.test(nim)) return;
    if (seen.has(nim)) { dup.push(nim); return; } seen.add(nim); out.push({ nim, nama });
  });
  return { rows: out, dup };
}
export function formRoster(ctx, kelasId) {
  const k = kelasById(kelasId);
  openForm({
    title: `Daftar mahasiswa ${k.kode}`, submit: 'Simpan daftar', wide: true,
    intro: 'Tempel dari Excel atau SIAKAD: satu mahasiswa per baris, NIM lalu nama. Mahasiswa yang sudah ada tidak digandakan.',
    fields: [{ name: 'teks', label: 'Daftar mahasiswa', type: 'textarea', rows: 10, full: true, placeholder: '23102310004\tAngela Barbarra\n23102410033\tShanice Indira Vanessa',
      hint: 'Mahasiswa di daftar ini otomatis masuk daftar akses, jadi bisa langsung masuk portal dengan NIM.' }],
    onMount: d => { const t = d.el.querySelector('[name=teks]'), h = document.createElement('p'); h.className = 'small muted mt-8'; t.after(h);
      t.oninput = () => { const r = uraiRoster(t.value); h.textContent = r.rows.length ? `${r.rows.length} mahasiswa terbaca${r.dup.length ? `, ${r.dup.length} NIM ganda diabaikan` : ''}.` : ''; }; },
    validate: v => ({ teks: !uraiRoster(v.teks).rows.length && 'Tidak ada baris yang terbaca. Format: NIM lalu nama.' }),
    onSubmit: async v => {
      const { rows } = uraiRoster(v.teks), ada = new Set(S.roster.filter(r => r.kelas_id === kelasId).map(r => r.nim));
      const baru = rows.filter(r => !ada.has(r.nim)).map(r => ({ kelas_id: kelasId, nim: r.nim, nama: r.nama }));
      if (baru.length) { const r = await sb.from('mahasiswa').insert(baru).select(); if (r.error) { gagal(r.error, 'Daftar gagal disimpan.'); return false; } }
      const aksesBaru = rows.filter(r => !S.akses.some(a => a.nim === r.nim));
      if (aksesBaru.length) { const r = await sb.from('akses_mahasiswa').upsert(aksesBaru.map(x => ({ nim: x.nim, nama: x.nama })), { onConflict: 'nim', ignoreDuplicates: true }).select('nim'); if (r.error) { gagal(r.error, 'Daftar akses gagal diperbarui.'); return false; } }
      toast(`${baru.length} mahasiswa ditambahkan${rows.length - baru.length ? `, ${rows.length - baru.length} sudah ada` : ''}.`);
      await ctx.reload();
    }
  });
}
