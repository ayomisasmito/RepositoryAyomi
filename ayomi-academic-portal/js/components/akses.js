// Kode akses pribadi mahasiswa & roster kelas
import { S, sb, kelasById } from '../data/api.js';
import { esc } from '../lib/dom.js';
import { toast, gagal, openForm } from '../lib/ui.js';
import { unduhCSV } from '../lib/files.js';

const ABJAD = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function kodeAcak(n = 6) {
  const a = new Uint32Array(n); crypto.getRandomValues(a);
  return [...a].map(x => ABJAD[x % ABJAD.length]).join('');
}
// NIM yang dikenal sistem dari mana pun (roster, keaktifan, nilai, bimbingan, TA)
export function semuaNIM() {
  const m = new Map();
  const add = (nim, nama, src) => { nim = String(nim || '').trim(); if (!nim) return; const o = m.get(nim) || { nim, nama: '', sumber: new Set() }; if (!o.nama && nama) o.nama = String(nama).trim(); o.sumber.add(src); m.set(nim, o); };
  S.roster.forEach(r => add(r.nim, r.nama, 'Roster')); S.ta.forEach(r => add(r.nim, r.nama, 'Tugas akhir'));
  S.nilai.forEach(r => add(r.nim, r.nama, 'Nilai')); S.keaktifan.forEach(r => add(r.nim, r.nama, 'Keaktifan')); S.bimbingan.forEach(r => add(r.nim, r.nama, 'Bimbingan'));
  S.akses.forEach(r => add(r.nim, r.nama, 'Kode'));
  return [...m.values()].sort((a, b) => a.nim.localeCompare(b.nim));
}
export async function buatKode(daftar, ctx, { timpa = false } = {}) {
  const ada = new Set(S.akses.map(a => a.nim));
  const baris = daftar.filter(x => x.nim && (timpa || !ada.has(x.nim))).map(x => ({ nim: x.nim, nama: x.nama || x.nim, kode: kodeAcak() }));
  if (!baris.length) { toast('Semua mahasiswa di daftar ini sudah punya kode.', 'info'); return 0; }
  const r = await sb.from('akses_mahasiswa').upsert(baris, { onConflict: 'nim' }).select();
  if (r.error) { gagal(r.error, 'Kode gagal dibuat.'); return 0; }
  toast(`${baris.length} kode pribadi dibuat.`); await ctx.reload(); return baris.length;
}
export function unduhKode(daftar, nama = 'kode-akses-mahasiswa') {
  const kode = new Map(S.akses.map(a => [a.nim, a.kode]));
  unduhCSV(['NIM', 'Nama', 'Kode pribadi', 'Alamat portal'], daftar.map(x => [x.nim, x.nama, kode.get(x.nim) || '', location.origin + location.pathname + '#/mhs']), nama);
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
    fields: [{ name: 'teks', label: 'Daftar mahasiswa', type: 'textarea', rows: 10, full: true, placeholder: '23102310004\tAngela Barbarra\n23102410033\tShanice Indira Vanessa' },
      { name: 'kode', label: 'Langsung buatkan kode pribadi untuk yang belum punya', type: 'checkbox', value: true, full: true }],
    onMount: d => { const t = d.el.querySelector('[name=teks]'), h = document.createElement('p'); h.className = 'small muted mt-8'; t.after(h);
      t.oninput = () => { const r = uraiRoster(t.value); h.textContent = r.rows.length ? `${r.rows.length} mahasiswa terbaca${r.dup.length ? `, ${r.dup.length} NIM ganda diabaikan` : ''}.` : ''; }; },
    validate: v => ({ teks: !uraiRoster(v.teks).rows.length && 'Tidak ada baris yang terbaca. Format: NIM lalu nama.' }),
    onSubmit: async v => {
      const { rows } = uraiRoster(v.teks), ada = new Set(S.roster.filter(r => r.kelas_id === kelasId).map(r => r.nim));
      const baru = rows.filter(r => !ada.has(r.nim)).map(r => ({ kelas_id: kelasId, nim: r.nim, nama: r.nama }));
      if (baru.length) { const r = await sb.from('mahasiswa').insert(baru).select(); if (r.error) { gagal(r.error, 'Daftar gagal disimpan.'); return false; } }
      toast(`${baru.length} mahasiswa ditambahkan${rows.length - baru.length ? `, ${rows.length - baru.length} sudah ada` : ''}.`);
      if (v.kode) await buatKode(rows, ctx); else await ctx.reload();
    }
  });
}
export const kodeChip = nim => { const a = S.akses.find(x => x.nim === nim); return a ? `<code style="font:600 13px var(--f-stat);letter-spacing:.1em">${esc(a.kode)}</code>` : '<span class="badge warn">Belum ada</span>'; };
