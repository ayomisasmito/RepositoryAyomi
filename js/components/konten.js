// Daftar bersama: pengumuman, materi, tugas — tampilan mahasiswa & dosen
import { S, sb, kelasById, warnaKelas, kelasAktif } from '../data/api.js';
import { esc, safeUrl } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { fmtPY, relatif, fmtWaktu, today, diffDays, isoOf } from '../lib/format.js';
import { empty, toast, gagal } from '../lib/ui.js';
import { pratinjau, jenisIcon } from './views.js';
import { formBerkas, formPengumuman, hapusBaris } from './forms.js';

const kelasLabel = id => { const k = kelasById(id); return k ? `<span class="hstack" style="gap:6px"><span class="dot" style="background:${warnaKelas(k)}"></span>${esc(k.kode)}</span>` : '<span>Semua mahasiswa</span>'; };

/* ---------- pengumuman ---------- */
export function pengumumanHTML(list, role, { batas = 0, kosong = 'Belum ada pengumuman.' } = {}) {
  let l = list.slice().sort((a, b) => (b.pin - a.pin) || String(b.tgl).localeCompare(String(a.tgl)));
  if (batas) l = l.slice(0, batas);
  if (!l.length) return empty({ ic: 'megaphone', title: kosong });
  return `<div class="list">${l.map(p => `<article class="row" style="align-items:flex-start">
    <span class="bar" style="background:${p.pin ? 'var(--gold)' : 'var(--line)'}"></span>
    <div class="main-col"><div class="hstack">${p.pin ? `<span class="badge gold plain">${icon('star', 'i14')} Disematkan</span>` : ''}<span class="title">${esc(p.judul)}</span></div>
      <p class="mt-8" style="white-space:pre-line;max-width:72ch">${esc(p.isi)}</p>
      <div class="sub mt-8">${kelasLabel(p.kelasId)}<span>${fmtPY(p.tgl)}</span></div></div>
    ${role === 'dosen' ? `<div class="side"><button class="btn subtle sm" data-p-pin="${p.id}">${p.pin ? 'Lepas sematan' : 'Sematkan'}</button><button class="iconbtn" data-p-edit="${p.id}" aria-label="Ubah">${icon('edit')}</button><button class="iconbtn" data-p-del="${p.id}" aria-label="Hapus">${icon('trash')}</button></div>` : ''}
  </article>`).join('')}</div>`;
}
export function ikatPengumuman(root, ctx) {
  root.querySelectorAll('[data-p-edit]').forEach(b => b.onclick = () => formPengumuman(ctx, S.pengumuman.find(p => p.id === b.dataset.pEdit)));
  root.querySelectorAll('[data-p-del]').forEach(b => b.onclick = () => hapusBaris('pengumuman', b.dataset.pDel, ctx, 'Hapus pengumuman ini?', 'Pengumuman dihapus.'));
  root.querySelectorAll('[data-p-pin]').forEach(b => b.onclick = async () => { const p = S.pengumuman.find(x => x.id === b.dataset.pPin);
    const r = await sb.from('pengumuman').update({ disematkan: !p.pin }).eq('id', p.id).select(); if (r.error) return gagal(r.error, 'Gagal menyimpan.'); ctx.reload(); });
}

/* ---------- materi ---------- */
export function materiHTML(list, role, { kosong = 'Belum ada materi.', tampilKelas = true } = {}) {
  if (!list.length) return empty({ ic: 'folder', title: kosong, text: role === 'dosen' ? 'Tambahkan tautan atau unggah berkas agar mahasiswa bisa membukanya.' : '' });
  return `<div class="list">${list.map(b => { const url = safeUrl(b.url);
    return `<div class="row"><span class="ico" style="width:38px;height:38px;border-radius:10px;display:grid;place-items:center;background:var(--blue-soft);color:var(--blue);flex:none">${icon(jenisIcon(b.jenis))}</span>
      <div class="main-col"><div class="title">${esc(b.judul)}</div>
        <div class="sub">${tampilKelas ? kelasLabel(b.kelasId) : ''}<span>${esc(b.jenis)}</span>${b.pertemuan ? `<span>Pertemuan ${b.pertemuan}</span>` : ''}<span>${fmtPY(b.tgl)}</span>${b.tenggat ? `<span>${tenggatBadge(b.tenggat)}</span>` : ''}</div>
        ${b.cat ? `<p class="small muted mt-8">${esc(b.cat)}</p>` : ''}</div>
      <div class="side">${url ? `<button class="btn subtle sm" data-b-prev="${b.id}">${icon('eye')}Pratinjau</button><a class="btn ghost sm" href="${esc(url)}" target="_blank" rel="noopener">Buka</a>` : '<span class="small muted">Tanpa tautan</span>'}
        ${role === 'dosen' ? `<button class="iconbtn" data-b-edit="${b.id}" aria-label="Ubah">${icon('edit')}</button><button class="iconbtn" data-b-del="${b.id}" aria-label="Hapus">${icon('trash')}</button>` : ''}</div></div>`; }).join('')}</div>`;
}
export function ikatMateri(root, ctx) {
  root.querySelectorAll('[data-b-prev]').forEach(b => b.onclick = () => { const x = S.berkas.find(z => z.id === b.dataset.bPrev); pratinjau(x.url, x.judul); });
  root.querySelectorAll('[data-b-edit]').forEach(b => b.onclick = () => formBerkas(ctx, S.berkas.find(z => z.id === b.dataset.bEdit)));
  root.querySelectorAll('[data-b-del]').forEach(b => b.onclick = () => hapusBaris('berkas', b.dataset.bDel, ctx, 'Hapus materi ini? Berkas di Storage tidak ikut terhapus.', 'Materi dihapus.'));
}
export function tenggatBadge(ts) {
  const d = new Date(ts), iso = isoOf(d), n = diffDays(today(), iso), lewat = d < new Date();
  const jam = `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
  if (lewat) return `<span class="badge plain">Ditutup ${fmtPY(iso)}</span>`;
  return `<span class="badge ${n <= 1 ? 'bad' : n <= 3 ? 'warn' : 'info'}">Tenggat ${relatif(iso)}, ${jam}</span>`;
}

/* ---------- filter materi ---------- */
export function filterMateriHTML(kelas, { jenis = true, tugas = false } = {}) {
  return `<div class="toolbar"><div class="search grow">${icon('search')}<input class="input" type="search" data-q placeholder="Cari judul atau catatan" aria-label="Cari materi"></div>
    <select class="input" data-fk style="width:auto;min-width:180px" aria-label="Mata kuliah"><option value="">Semua mata kuliah</option>${kelas.map(k => `<option value="${k.id}">${esc(k.kode)} ${esc(k.nama)}</option>`).join('')}</select>
    ${jenis ? `<select class="input" data-fj style="width:auto" aria-label="Jenis"><option value="">Semua jenis</option>${['Materi', 'Slide', 'Modul', 'Latihan', ...(tugas ? ['Tugas'] : []), 'Rujukan', 'Template'].map(j => `<option>${j}</option>`).join('')}</select>` : ''}
    <select class="input" data-fs style="width:auto" aria-label="Semester"><option value="">Semua semester</option>${[...new Set(kelas.filter(k => k.tahun || k.semester).map(k => `${k.semester} ${k.tahun}`.trim()))].map(s => `<option>${esc(s)}</option>`).join('')}</select></div>`;
}
export function ikatFilter(root, sumber, render) {
  const q = root.querySelector('[data-q]'), fk = root.querySelector('[data-fk]'), fj = root.querySelector('[data-fj]'), fs = root.querySelector('[data-fs]');
  const go = () => {
    const t = (q.value || '').toLowerCase();
    render(sumber().filter(b => (!fk.value || b.kelasId === fk.value) && (!fj || !fj.value || b.jenis === fj.value)
      && (!fs.value || (() => { const k = kelasById(b.kelasId); return k && `${k.semester} ${k.tahun}`.trim() === fs.value; })())
      && (!t || (b.judul + ' ' + (b.cat || '')).toLowerCase().includes(t))));
  };
  [q, fk, fj, fs].filter(Boolean).forEach(x => x.addEventListener('input', go)); go();
}
