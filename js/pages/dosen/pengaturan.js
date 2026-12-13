// Dosen: pengaturan (profil akademik, publikasi, akses mahasiswa, tampilan & keamanan)
import { S, sb } from '../../data/api.js';
import { KONFIG } from '../../config.js';
import { esc, safeUrl } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { today, fmtWaktu } from '../../lib/format.js';
import { empty, panel, toast, gagal, openForm, openDialog, confirmDialog, notice, fieldHTML } from '../../lib/ui.js';
import { pageHead, gantiTema, temaGelap } from '../../shell.js';
import { semuaNIM, resetAkses, tambahNIM, alamatPortal } from '../../components/akses.js';
import { unduhCSV, bacaSheet } from '../../lib/files.js';

let tab = 'profil', cari = '';
export async function pengaturan(el, ctx) {
  const qs = new URLSearchParams(location.hash.split('?')[1] || ''); if (qs.get('tab')) { tab = qs.get('tab'); history.replaceState(null, '', '#/dosen/pengaturan'); }
  el.innerHTML = pageHead('Pengaturan', 'Profil akademik publik, publikasi, penelitian, akses mahasiswa, dan keamanan.') +
    `<div class="tabs" role="tablist">${[['profil', 'Profil akademik'], ['publikasi', 'Publikasi', S.publikasi.length], ['hibah', 'Penelitian & pengabdian', (S.hibah || []).length], ['akses', 'Akses mahasiswa', (S.permintaanKode || []).filter(x => x.status === 'menunggu').length || S.akses.length], ['keamanan', 'Tampilan & keamanan']].map(([k, l, n]) => `<button role="tab" data-t="${k}" aria-selected="${tab === k}">${l}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div><div data-isi></div>`;
  const isi = el.querySelector('[data-isi]');
  const show = () => { el.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tab))); ({ profil, publikasi, hibah, akses, keamanan })[tab](isi, ctx); };
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; show(); });
  show();
}

/* ---------- profil akademik ---------- */
const arr = v => Array.isArray(v) ? v : [];
const rowPend = (x = {}) => `<div class="repeat-row" data-pend><div class="field"><label>Jenjang & bidang</label><input data-k="jenjang" value="${esc(x.jenjang || '')}" placeholder="M.Sc. Matematika"></div><div class="field"><label>Institusi</label><input data-k="institusi" value="${esc(x.institusi || '')}"></div><div class="field"><label>Tahun</label><input data-k="tahun" value="${esc(x.tahun || '')}" placeholder="2019–2022"></div><button type="button" class="iconbtn" data-rm aria-label="Hapus">${icon('trash')}</button></div>`;
const rowPro = (x = {}) => `<div class="repeat-row" data-pro style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr)) auto"><div class="field"><label>Judul proyek</label><input data-k="judul" value="${esc(x.judul || '')}"></div><div class="field"><label>Periode</label><input data-k="periode" value="${esc(x.periode || '')}" placeholder="2025–2026"></div><div class="field"><label>Peran</label><input data-k="peran" value="${esc(x.peran || '')}" placeholder="Ketua"></div><div class="field"><label>Tautan</label><input data-k="tautan" value="${esc(x.tautan || '')}" placeholder="https://"></div><div class="field" style="grid-column:1/-1"><label>Deskripsi</label><input data-k="deskripsi" value="${esc(x.deskripsi || '')}"></div><button type="button" class="iconbtn" data-rm aria-label="Hapus">${icon('trash')}</button></div>`;
function profil(isi, ctx) {
  const p = S.profil || {}, k = p.kontak || {};
  isi.innerHTML = `<form class="stack" novalidate>
    ${panel('Identitas', `<div class="form-grid">${fieldHTML({ name: 'nama', label: 'Nama lengkap dan gelar', value: S.dosen.nama, required: true })}${fieldHTML({ name: 'prodi', label: 'Program studi', value: S.dosen.prodi })}
      ${fieldHTML({ name: 'jabatan', label: 'Jabatan', value: p.jabatan || '', full: true })}${fieldHTML({ name: 'institusi', label: 'Institusi', value: p.institusi || '', full: true })}
      ${fieldHTML({ name: 'tentang', label: 'Tentang', type: 'textarea', rows: 5, value: p.tentang || '', full: true, hint: 'Pisahkan paragraf dengan baris kosong.' })}</div>`)}
    ${panel('Riset & pengajaran', `<div class="form-grid">${fieldHTML({ name: 'minat', label: 'Minat riset', type: 'textarea', rows: 5, value: arr(p.minat_riset).join('\n'), hint: 'Satu per baris.' })}${fieldHTML({ name: 'ajar', label: 'Mata kuliah yang diampu', type: 'textarea', rows: 5, value: arr(p.pengajaran).join('\n'), hint: 'Satu per baris.' })}
      ${fieldHTML({ name: 'kolaborasi', label: 'Kolaborasi akademik', type: 'textarea', rows: 3, value: p.kolaborasi || '', full: true, optional: true, placeholder: 'Bidang kerja sama yang terbuka, misalnya riset bersama atau pembimbingan.' })}</div>`)}
    ${panel('Pendidikan', `<div data-list-pend>${(arr(p.pendidikan).length ? arr(p.pendidikan) : [{}]).map(rowPend).join('')}</div><button type="button" class="btn ghost sm" data-add-pend>${icon('plus')}Tambah pendidikan</button>`)}
    ${panel('Proyek riset', `<div data-list-pro>${arr(p.proyek).map(rowPro).join('')}</div><button type="button" class="btn ghost sm" data-add-pro>${icon('plus')}Tambah proyek</button>`)}
    ${panel('Kontak & profil daring', `<div class="form-grid">${[['email', 'Email', 'email'], ['scholar', 'Google Scholar', 'url'], ['sinta', 'SINTA', 'url'], ['orcid', 'ORCID', 'url'], ['scopus', 'Scopus', 'url'], ['researchgate', 'ResearchGate', 'url'], ['linkedin', 'LinkedIn', 'url']].map(([n, l, t]) => fieldHTML({ name: 'k_' + n, label: l, type: t, value: k[n] || '', optional: true, placeholder: t === 'url' ? 'https://' : '' })).join('')}</div>`)}
    <div class="form-actions"><button class="btn" type="submit">Simpan profil</button><a class="btn ghost" href="#/" target="_blank" rel="noopener">${icon('external')}Lihat profil publik</a></div></form>`;
  const f = isi.querySelector('form');
  f.querySelector('[data-add-pend]').onclick = () => f.querySelector('[data-list-pend]').insertAdjacentHTML('beforeend', rowPend());
  f.querySelector('[data-add-pro]').onclick = () => f.querySelector('[data-list-pro]').insertAdjacentHTML('beforeend', rowPro());
  f.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) b.closest('.repeat-row').remove(); });
  f.onsubmit = async e => {
    e.preventDefault(); const v = n => (f.querySelector(`[name=${n}]`).value || '').trim(), lines = n => v(n).split('\n').map(x => x.trim()).filter(Boolean);
    const rows = sel => [...f.querySelectorAll(sel)].map(r => Object.fromEntries([...r.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.value.trim()])));
    if (!v('nama')) return toast('Isi nama lengkap.', 'bad');
    const kontak = {}; ['email', 'scholar', 'sinta', 'orcid', 'scopus', 'researchgate', 'linkedin'].forEach(n => { const x = v('k_' + n); if (x) kontak[n] = x; });
    const bad = Object.entries(kontak).find(([n, x]) => n !== 'email' && !safeUrl(x)); if (bad) return toast(`Tautan ${bad[0]} harus diawali https://`, 'bad');
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    const r1 = await sb.from('dosen').update({ nama: v('nama'), prodi: v('prodi') || null }).eq('id', S.dosenId).select();
    const r2 = await sb.from('profil_akademik').upsert({ dosen_id: S.dosenId, jabatan: v('jabatan') || null, institusi: v('institusi') || null, tentang: v('tentang') || null,
      minat_riset: lines('minat'), pengajaran: lines('ajar'), kolaborasi: v('kolaborasi') || null, kontak,
      pendidikan: rows('[data-pend]').filter(x => x.jenjang || x.institusi), proyek: rows('[data-pro]').filter(x => x.judul), diperbarui: new Date().toISOString() }).select();
    btn.disabled = false;
    if (r1.error || r2.error) return gagal(r1.error || r2.error, 'Profil gagal disimpan.');
    toast('Profil akademik disimpan.'); ctx.reload();
  };
}

/* ---------- publikasi ---------- */
function formPub(ctx, p = null) {
  openForm({ title: p ? 'Ubah publikasi' : 'Tambah publikasi', submit: 'Simpan', wide: true,
    intro: 'Hanya isi publikasi yang benar-benar terbit atau diterima. Data ini tampil di profil publik.',
    fields: [{ name: 'judul', label: 'Judul', value: p ? p.judul : '', required: true, full: true }, { name: 'penulis', label: 'Penulis', value: p ? p.penulis : '', required: true, full: true, placeholder: 'A. Sasmito, B. Contoh' },
      { name: 'venue', label: 'Jurnal atau konferensi', value: p ? p.venue || '' : '', full: true, optional: true }, { name: 'tahun', label: 'Tahun', type: 'number', value: p ? p.tahun || '' : new Date().getFullYear(), min: 1950, max: 2100 },
      { name: 'jenis', label: 'Jenis', type: 'select', value: p ? p.jenis : 'Jurnal', options: [['Jurnal', 'Jurnal'], ['Konferensi', 'Konferensi'], ['Buku', 'Buku'], ['Bab buku', 'Bab buku'], ['Lainnya', 'Lainnya']] },
      { name: 'indeks', label: 'Indeks', value: p ? p.indeks || '' : '', optional: true, placeholder: 'Scopus Q2, SINTA 2' }, { name: 'sitasi', label: 'Jumlah sitasi', type: 'number', value: p ? p.sitasi ?? '' : '', optional: true, min: 0 },
      { name: 'doi', label: 'DOI', value: p ? p.doi || '' : '', optional: true, placeholder: '10.xxxx/xxxxx' }, { name: 'tautan', label: 'Tautan publikasi', type: 'url', value: p ? p.tautan || '' : '', optional: true },
      { name: 'abstrak', label: 'Abstrak', type: 'textarea', rows: 5, value: p ? p.abstrak || '' : '', full: true, optional: true }, { name: 'urutan', label: 'Urutan dalam tahun yang sama', type: 'number', value: p ? p.urutan : 0, optional: true }],
    validate: v => ({ judul: !v.judul && 'Isi judul.', penulis: !v.penulis && 'Isi penulis.', tahun: v.tahun && (+v.tahun < 1950 || +v.tahun > 2100) && 'Tahun tidak wajar.', tautan: v.tautan && !/^https?:\/\//i.test(v.tautan) && 'Tautan harus diawali https://', doi: v.doi && !/^(https?:\/\/(dx\.)?doi\.org\/)?10\.\d{4,}\/\S+$/i.test(v.doi) && 'Format DOI: 10.xxxx/…' }),
    onSubmit: async v => { const isi = { judul: v.judul, penulis: v.penulis, venue: v.venue || null, tahun: v.tahun ? +v.tahun : null, jenis: v.jenis, doi: v.doi || null, tautan: v.tautan || null, abstrak: v.abstrak || null, urutan: +v.urutan || 0, indeks: v.indeks || null, sitasi: v.sitasi === '' ? null : +v.sitasi };
      const r = p ? await sb.from('publikasi').update(isi).eq('id', p.id).select() : await sb.from('publikasi').insert(isi).select();
      if (r.error) { gagal(r.error, 'Publikasi gagal disimpan.'); return false; } toast('Publikasi disimpan.'); ctx.reload(); } });
}
function publikasi(isi, ctx) {
  const l = S.publikasi.slice().sort((a, b) => (b.tahun || 0) - (a.tahun || 0) || a.urutan - b.urutan);
  isi.innerHTML = `<div class="toolbar"><button class="btn" data-add>${icon('plus')}Tambah publikasi</button><button class="btn ghost" data-bib>${icon('upload')}Impor BibTeX</button><button class="btn ghost" data-metrik>${icon('chart')}Metrik sitasi</button>
    ${['scholar', 'sinta'].filter(k => S.profil && S.profil.kontak && safeUrl(S.profil.kontak[k])).map(k => `<a class="btn subtle" href="${esc(safeUrl(S.profil.kontak[k]))}" target="_blank" rel="noopener">${icon('external')}${k === 'scholar' ? 'Google Scholar' : 'SINTA'}</a>`).join('')}</div><section class="panel">${l.length ? `<div class="list">${l.map(p => `<div class="row"><div class="datebox"><b style="font-size:15px">${esc(p.tahun || '—')}</b><span>${esc(p.jenis)}</span></div><div class="main-col"><div class="title">${esc(p.judul)}</div><div class="sub"><span>${esc(p.penulis)}</span>${p.venue ? `<span><i>${esc(p.venue)}</i></span>` : ''}${p.doi ? `<span>DOI ${esc(p.doi)}</span>` : ''}${p.indeks ? `<span class="tag gold">${esc(p.indeks)}</span>` : ''}${p.sitasi ? `<span>${p.sitasi} sitasi</span>` : ''}</div></div>
    <div class="side"><button class="iconbtn" data-e="${p.id}" aria-label="Ubah">${icon('edit')}</button><button class="iconbtn" data-d="${p.id}" aria-label="Hapus">${icon('trash')}</button></div></div>`).join('')}</div>`
    : empty({ ic: 'book', title: 'Belum ada publikasi', text: 'Profil publik menampilkan "daftar publikasi sedang disusun" sampai Anda menambahkannya.' })}</section>`;
  isi.querySelector('[data-add]').onclick = () => formPub(ctx);
  isi.querySelector('[data-bib]').onclick = () => imporBib(ctx);
  isi.querySelector('[data-metrik]').onclick = () => formMetrik(ctx);
  isi.querySelectorAll('[data-e]').forEach(b => b.onclick = () => formPub(ctx, S.publikasi.find(p => p.id === b.dataset.e)));
  isi.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (!await confirmDialog('Hapus publikasi ini dari profil?', { ok: 'Hapus', danger: true })) return;
    const r = await sb.from('publikasi').delete().eq('id', b.dataset.d).select(); if (r.error) return gagal(r.error, 'Gagal menghapus.'); toast('Publikasi dihapus.'); ctx.reload(); });
}

/* ---------- impor BibTeX (Google Scholar → Ekspor → BibTeX) ---------- */
const normJudul = t => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function uraiBib(teks) {
  const out = []; const s = String(teks || ''); let i = 0;
  while ((i = s.indexOf('@', i)) >= 0) {
    const m = s.slice(i).match(/^@(\w+)\s*\{\s*([^,]*),/); if (!m) { i++; continue; }
    let j = i + m[0].length, dalam = 1; const awal = j;
    while (j < s.length && dalam > 0) { if (s[j] === '{') dalam++; else if (s[j] === '}') dalam--; j++; }
    const badan = s.slice(awal, j - 1), f = {}; let k = 0;
    while (k < badan.length) {
      const mm = badan.slice(k).match(/^\s*,?\s*([A-Za-z_-]+)\s*=\s*/); if (!mm) break; k += mm[0].length; const nama = mm[1].toLowerCase(); let v = '';
      if (badan[k] === '{') { let d = 0, a = k; do { if (badan[k] === '{') d++; else if (badan[k] === '}') d--; k++; } while (k < badan.length && d > 0); v = badan.slice(a + 1, k - 1); }
      else if (badan[k] === '"') { const e = badan.indexOf('"', k + 1); v = badan.slice(k + 1, e); k = e + 1; }
      else { const e = badan.slice(k).search(/[,}]|$/); v = badan.slice(k, k + e); k += e; }
      f[nama] = v.replace(/[{}]/g, '').replace(/\\&/g, '&').replace(/\s+/g, ' ').trim();
    }
    const tipe = m[1].toLowerCase(); i = j;
    if (!f.title || tipe === 'comment' || tipe === 'string') continue;
    const penulis = (f.author || '').split(/\s+and\s+/i).map(a => a.includes(',') ? a.split(',').map(x => x.trim()).reverse().join(' ') : a.trim()).filter(Boolean).join(', ');
    const wadah = f.journal || f.booktitle || f.publisher || f.school || '';
    const vol = f.volume ? ` ${f.volume}${f.number ? `(${f.number})` : ''}` : '', hal = f.pages ? `, ${f.pages.replace(/--?/, '–')}` : '';
    out.push({ judul: f.title, penulis: penulis || 'Tidak tercantum', venue: (wadah + vol + hal).trim() || null, tahun: /^\d{4}$/.test(f.year || '') ? +f.year : null,
      jenis: { article: 'Jurnal', inproceedings: 'Konferensi', conference: 'Konferensi', proceedings: 'Konferensi', book: 'Buku', incollection: 'Bab buku', inbook: 'Bab buku' }[tipe] || 'Lainnya',
      doi: f.doi ? f.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '') : null, tautan: /^https?:\/\//.test(f.url || '') ? f.url : null });
  }
  return out;
}
function imporBib(ctx) {
  openForm({ title: 'Impor publikasi dari BibTeX', submit: 'Impor', wide: true,
    intro: 'Di Google Scholar: buka profil Anda, centang semua artikel, klik <b>Ekspor</b> → <b>BibTeX</b>, lalu salin semua teksnya ke sini. Publikasi yang judulnya sudah ada dilewati, jadi aman diimpor berulang.',
    fields: [{ name: 'bib', label: 'Teks BibTeX', type: 'textarea', rows: 12, full: true, placeholder: '@article{sasmito2025fast,\n  title={Fast Random Opposition-based Learning ...},\n  author={Sasmito, Ayomi and Daniel, Richard},\n  ...\n}' }],
    onMount: d => { const t = d.el.querySelector('[name=bib]'), h = document.createElement('p'); h.className = 'small muted mt-8'; t.after(h);
      t.oninput = () => { const l = uraiBib(t.value), ada = new Set(S.publikasi.map(p => normJudul(p.judul))), baru = l.filter(x => !ada.has(normJudul(x.judul)));
        h.textContent = l.length ? `${l.length} entri terbaca: ${baru.length} baru, ${l.length - baru.length} sudah ada.` : ''; }; },
    validate: v => ({ bib: !uraiBib(v.bib).length && 'Tidak ada entri BibTeX yang terbaca.' }),
    onSubmit: async v => {
      const ada = new Set(S.publikasi.map(p => normJudul(p.judul))), seen = new Set();
      const baru = uraiBib(v.bib).filter(x => { const n = normJudul(x.judul); if (ada.has(n) || seen.has(n)) return false; seen.add(n); return true; });
      if (!baru.length) { toast('Semua publikasi sudah ada.', 'info'); return; }
      const r = await sb.from('publikasi').insert(baru).select('id'); if (r.error) { gagal(r.error, 'Impor gagal.'); return false; }
      toast(`${baru.length} publikasi ditambahkan. Lengkapi indeks dan sitasi bila perlu.`); ctx.reload(); } });
}
function formMetrik(ctx) {
  const m = (S.profil && S.profil.metrik) || {};
  const F = [['gs_sitasi', 'Sitasi Google Scholar'], ['gs_h', 'h-index Google Scholar'], ['gs_i10', 'i10-index Google Scholar'], ['scopus_dokumen', 'Dokumen Scopus'], ['scopus_sitasi', 'Sitasi Scopus'], ['scopus_h', 'h-index Scopus'], ['sinta_skor', 'Skor SINTA (overall)'], ['sinta_skor_3th', 'Skor SINTA 3 tahun']];
  openForm({ title: 'Metrik sitasi', submit: 'Simpan metrik', wide: true,
    intro: 'Angka ini tampil di bagian Publikasi pada profil. Salin dari halaman SINTA atau Google Scholar Anda, lalu perbarui tanggalnya. Kosongkan yang tidak ingin ditampilkan.',
    fields: [...F.map(([k, l]) => ({ name: k, label: l, type: 'number', value: m[k] ?? '', min: 0, optional: true })), { name: 'per', label: 'Data per', value: m.per || '', placeholder: 'Desember 2026', optional: true }],
    onSubmit: async v => { const o = { sumber: 'SINTA' }; F.forEach(([k]) => { if (v[k] !== '') o[k] = +v[k]; }); if (v.per) o.per = v.per;
      const r = await sb.from('profil_akademik').update({ metrik: o }).eq('dosen_id', S.dosenId).select('dosen_id'); if (r.error) { gagal(r.error, 'Metrik gagal disimpan.'); return false; }
      toast('Metrik disimpan.'); ctx.reload(); } });
}

/* ---------- penelitian & pengabdian ---------- */
const rupiah = n => 'Rp' + Number(n).toLocaleString('id-ID');
function hibah(isi, ctx) {
  const l = (S.hibah || []).slice().sort((a, b) => (b.tahun || 0) - (a.tahun || 0) || a.urutan - b.urutan);
  const grup = j => l.filter(x => x.jenis === j);
  const daftar = (j, judul) => panel(`${judul} (${grup(j).length})`, grup(j).length ? `<div class="list">${grup(j).map(x => `<div class="row"><div class="datebox"><b style="font-size:15px">${esc(x.tahun || '—')}</b><span>${esc(x.peran)}</span></div>
      <div class="main-col"><div class="title">${esc(x.judul)}</div><div class="sub">${x.skema ? `<span>${esc(x.skema)}</span>` : ''}${x.ketua ? `<span>Ketua: ${esc(x.ketua)}</span>` : ''}${x.dana ? `<span>${rupiah(x.dana)}${x.tampil_dana ? '' : ' (tidak tampil di profil)'}</span>` : ''}</div></div>
      <div class="side"><button class="iconbtn" data-he="${x.id}" aria-label="Ubah">${icon('edit')}</button><button class="iconbtn" data-hd="${x.id}" aria-label="Hapus">${icon('trash')}</button></div></div>`).join('')}</div>`
      : empty({ ic: 'book', title: `Belum ada ${judul.toLowerCase()}` }), { flush: true });
  isi.innerHTML = `<div class="toolbar"><button class="btn" data-add>${icon('plus')}Tambah</button>${S.profil && S.profil.kontak && safeUrl(S.profil.kontak.sinta) ? `<a class="btn subtle" href="${esc(safeUrl(S.profil.kontak.sinta))}?view=researches" target="_blank" rel="noopener">${icon('external')}Buka SINTA</a>` : ''}</div>
    ${notice('Nominal dana tidak tampil di profil publik kecuali Anda mencentang "Tampilkan nominal dana" pada entri tersebut.')}
    <div class="stack mt-16">${daftar('Penelitian', 'Penelitian & hibah')}${daftar('Pengabdian', 'Pengabdian kepada masyarakat')}</div>`;
  isi.querySelector('[data-add]').onclick = () => formHibah(ctx);
  isi.querySelectorAll('[data-he]').forEach(b => b.onclick = () => formHibah(ctx, l.find(x => x.id === b.dataset.he)));
  isi.querySelectorAll('[data-hd]').forEach(b => b.onclick = async () => { if (!await confirmDialog('Hapus entri ini dari profil?', { ok: 'Hapus', danger: true })) return;
    const r = await sb.from('hibah').delete().eq('id', b.dataset.hd).select('id'); if (r.error) return gagal(r.error, 'Gagal menghapus.'); toast('Entri dihapus.'); ctx.reload(); });
}
function formHibah(ctx, x = null) {
  openForm({ title: x ? 'Ubah penelitian/pengabdian' : 'Tambah penelitian/pengabdian', submit: 'Simpan', wide: true,
    fields: [{ name: 'jenis', label: 'Jenis', type: 'select', value: x ? x.jenis : 'Penelitian', options: [['Penelitian', 'Penelitian / hibah'], ['Pengabdian', 'Pengabdian kepada masyarakat']] },
      { name: 'peran', label: 'Peran Anda', type: 'select', value: x ? x.peran : 'Ketua', options: [['Ketua', 'Ketua'], ['Anggota', 'Anggota']] },
      { name: 'judul', label: 'Judul', value: x ? x.judul : '', required: true, full: true },
      { name: 'ketua', label: 'Ketua', value: x ? x.ketua || '' : 'Ayomi Sasmito', optional: true }, { name: 'tahun', label: 'Tahun', type: 'number', value: x ? x.tahun || '' : new Date().getFullYear(), min: 1990, max: 2100 },
      { name: 'anggota', label: 'Anggota', value: x ? x.anggota || '' : '', full: true, optional: true, placeholder: 'Pisahkan dengan koma' },
      { name: 'skema', label: 'Skema', value: x ? x.skema || '' : '', optional: true, placeholder: 'Penelitian Dosen Pemula (PDP)' }, { name: 'sumber', label: 'Sumber dana', value: x ? x.sumber || '' : '', optional: true, placeholder: 'Internal, BIMA, LPDP' },
      { name: 'dana', label: 'Dana (Rp)', type: 'number', value: x ? x.dana ?? '' : '', min: 0, optional: true }, { name: 'urutan', label: 'Urutan dalam tahun yang sama', type: 'number', value: x ? x.urutan : 0, optional: true },
      { name: 'tampil_dana', label: 'Tampilkan nominal dana di profil publik', type: 'checkbox', value: x ? x.tampil_dana : false, full: true }],
    validate: v => ({ judul: !v.judul && 'Isi judul.', tahun: v.tahun && (+v.tahun < 1990 || +v.tahun > 2100) && 'Tahun tidak wajar.' }),
    onSubmit: async v => { const o = { jenis: v.jenis, peran: v.peran, judul: v.judul, ketua: v.ketua || null, anggota: v.anggota || null, skema: v.skema || null, sumber: v.sumber || null,
        tahun: v.tahun ? +v.tahun : null, dana: v.dana === '' ? null : +v.dana, urutan: +v.urutan || 0, tampil_dana: !!v.tampil_dana };
      const r = x ? await sb.from('hibah').update(o).eq('id', x.id).select('id') : await sb.from('hibah').insert(o).select('id');
      if (r.error) { gagal(r.error, 'Gagal menyimpan.'); return false; } toast('Tersimpan.'); ctx.reload(); } });
}

/* ---------- akses mahasiswa ---------- */
let pilih = new Set();
function akses(isi, ctx) {
  const lain = new Map(semuaNIM().map(x => [x.nim, x]));
  const daftar = S.akses.map(a => ({ nim: a.nim, nama: a.nama, didaftar: a.didaftar, sumber: [...((lain.get(a.nim) || {}).sumber || [])].filter(s => s !== 'Kode') }))
    .sort((a, b) => a.nim.localeCompare(b.nim));
  const adaNim = new Set(daftar.map(x => x.nim)), belumIzin = [...lain.values()].filter(x => !adaNim.has(x.nim));
  pilih = new Set([...pilih].filter(n => adaNim.has(n)));
  const sudah = daftar.filter(x => x.didaftar).length;
  const q = cari.toLowerCase(), l = daftar.filter(x => !q || (x.nim + ' ' + x.nama).toLowerCase().includes(q));
  const minta = (S.permintaanKode || []).filter(x => x.status === 'menunggu');
  isi.innerHTML = `${minta.length ? panel(`Permintaan bantuan akses (${minta.length})`, `<div class="list">${minta.map(m => { const dikenal = daftar.find(x => x.nim === m.nim);
      return `<div class="row"><div class="main-col"><div class="title">${esc(m.nama)} <span class="muted">${esc(m.nim)}</span></div>
        <div class="sub"><span>${esc(m.kontak || 'Tanpa kontak')}</span><span>${fmtWaktu(m.dibuat)}</span>${dikenal ? `<span>Ada di daftar${dikenal.nama.toLowerCase() !== String(m.nama).toLowerCase() ? ` sebagai ${esc(dikenal.nama)}` : ''}</span>` : '<span class="badge warn">Belum ada di daftar</span>'}</div></div>
        <div class="side"><button class="btn sm" data-kirim="${esc(m.id)}">${icon('refresh')}${dikenal ? 'Reset akses' : 'Izinkan'}</button><button class="btn ghost sm" data-abaikan="${esc(m.id)}">Abaikan</button></div></div>`; }).join('')}</div>
      <p class="small muted mt-12">Periksa nama dan NIM. "Reset akses" menghapus kode lama agar mahasiswa bisa membuat kode baru. "Izinkan" menambahkan NIM ke daftar.</p>`) + '<div style="height:18px"></div>' : ''}
    ${notice('Hanya mahasiswa di daftar ini yang bisa masuk portal. Mereka masuk dengan <b>NIM</b>, lalu membuat kode pribadi sendiri saat pertama masuk. Kode tersimpan terenkripsi, jadi dosen pun tidak bisa melihatnya.')}
    <div class="toolbar mt-16"><button class="btn" data-unggah>${icon('upload')}Unggah daftar</button><button class="btn ghost" data-tambah>${icon('plus')}Tambah satu</button>
      <button class="btn ghost" data-unduh ${daftar.length ? '' : 'disabled'}>${icon('download')}Unduh</button>
      <div class="search grow">${icon('search')}<input class="input" type="search" data-q value="${esc(cari)}" placeholder="Cari NIM atau nama" aria-label="Cari"></div></div>
    <div class="between small muted" style="margin:4px 2px 10px"><span>${daftar.length} mahasiswa di daftar, ${sudah} sudah membuat kode</span>
      <span data-aksi-pilih ${pilih.size ? '' : 'hidden'}><b data-n-pilih>${pilih.size}</b> dipilih <button class="btn subtle sm" data-hapus-pilih>${icon('trash')}Hapus yang dipilih</button></span></div>
    <section class="panel">${l.length ? `<div class="table-wrap"><table class="data stack-sm"><thead><tr><th style="width:36px"><input type="checkbox" data-semua aria-label="Pilih semua"${l.length && l.every(x => pilih.has(x.nim)) ? ' checked' : ''}></th><th>NIM</th><th>Nama</th><th>Tercatat di</th><th>Akses portal</th><th></th></tr></thead><tbody>
      ${l.map(x => `<tr><td><input type="checkbox" data-pilih="${esc(x.nim)}" aria-label="Pilih ${esc(x.nama)}"${pilih.has(x.nim) ? ' checked' : ''}></td><td data-l="NIM">${esc(x.nim)}</td><td data-l="Nama">${esc(x.nama || '—')}</td>
        <td data-l="Tercatat di" class="small muted">${x.sumber.join(', ') || '—'}</td><td data-l="Akses">${x.didaftar ? '<span class="badge ok">Sudah membuat kode</span>' : '<span class="badge plain">Belum masuk</span>'}</td>
        <td class="no-print" style="text-align:right;white-space:nowrap"><button class="iconbtn" data-ubah="${esc(x.nim)}" aria-label="Ubah ${esc(x.nama)}">${icon('edit')}</button>${x.didaftar ? `<button class="btn subtle sm" data-reset="${esc(x.nim)}">Reset kode</button>` : ''}<button class="iconbtn" data-hapus="${esc(x.nim)}" aria-label="Hapus ${esc(x.nama)}">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>`
      : empty({ ic: 'users', title: cari ? 'Tidak ada yang cocok' : 'Daftar mahasiswa masih kosong', text: cari ? '' : 'Unggah daftar NIM dan nama dari Excel atau SIAKAD. Mahasiswa di daftar ini bisa langsung masuk portal.', action: cari ? '' : '<button class="btn mt-16" data-unggah>Unggah daftar</button>' })}</section>
    ${belumIzin.length ? `<details class="mt-16"><summary class="small" style="cursor:pointer">${belumIzin.length} NIM tercatat di kelas, nilai, keaktifan, atau bimbingan tetapi belum ada di daftar akses</summary>
      <div class="panel mt-12"><div class="panel-body"><p class="small muted">${belumIzin.slice(0, 40).map(x => `${esc(x.nim)} ${esc(x.nama || '')}`).join(', ')}${belumIzin.length > 40 ? ', …' : ''}</p>
      <button class="btn ghost sm mt-12" data-izin-semua>${icon('plus')}Masukkan semuanya ke daftar</button></div></div></details>` : ''}`;
  const inp = isi.querySelector('[data-q]'); inp.oninput = () => { cari = inp.value; const p = inp.selectionStart; akses(isi, ctx); const n = isi.querySelector('[data-q]'); n.focus(); n.setSelectionRange(p, p); };
  const segar = () => { const ap = isi.querySelector('[data-aksi-pilih]'); ap.hidden = !pilih.size; isi.querySelector('[data-n-pilih]').textContent = pilih.size;
    const sm = isi.querySelector('[data-semua]'); if (sm) sm.checked = l.length > 0 && l.every(x => pilih.has(x.nim)); };
  isi.querySelectorAll('[data-pilih]').forEach(c => c.onchange = () => { c.checked ? pilih.add(c.dataset.pilih) : pilih.delete(c.dataset.pilih); segar(); });
  const sm = isi.querySelector('[data-semua]'); if (sm) sm.onchange = () => { l.forEach(x => sm.checked ? pilih.add(x.nim) : pilih.delete(x.nim)); isi.querySelectorAll('[data-pilih]').forEach(c => { c.checked = sm.checked; }); segar(); };
  isi.querySelectorAll('[data-unggah]').forEach(b => b.onclick = () => unggahDaftar(ctx));
  isi.querySelector('[data-tambah]').onclick = () => formMhs(ctx);
  isi.querySelector('[data-unduh]').onclick = () => unduhCSV(['NIM', 'Nama', 'Status', 'Alamat portal'], daftar.map(x => [x.nim, x.nama, x.didaftar ? 'Sudah membuat kode' : 'Belum masuk', alamatPortal()]), 'daftar-akses-mahasiswa');
  isi.querySelectorAll('[data-ubah]').forEach(b => b.onclick = () => formMhs(ctx, daftar.find(x => x.nim === b.dataset.ubah)));
  isi.querySelectorAll('[data-reset]').forEach(b => b.onclick = () => resetAkses(b.dataset.reset, ctx));
  isi.querySelectorAll('[data-hapus]').forEach(b => b.onclick = () => hapusMhs([daftar.find(x => x.nim === b.dataset.hapus)], ctx));
  isi.querySelector('[data-hapus-pilih]').onclick = () => hapusMhs(daftar.filter(x => pilih.has(x.nim)), ctx);
  const iz = isi.querySelector('[data-izin-semua]'); if (iz) iz.onclick = () => tambahNIM(belumIzin.filter(x => x.nama).map(x => ({ nim: x.nim, nama: x.nama })), ctx);
  isi.querySelectorAll('[data-kirim]').forEach(b => b.onclick = () => prosesPermintaan(minta.find(m => m.id === b.dataset.kirim), daftar, ctx));
  isi.querySelectorAll('[data-abaikan]').forEach(b => b.onclick = async () => {
    if (!await confirmDialog('Abaikan permintaan ini?', { ok: 'Abaikan', detail: 'Gunakan bila NIM atau nama tidak sesuai. Kode mahasiswa tidak berubah.' })) return;
    const r = await sb.from('permintaan_kode').update({ status: 'diabaikan', diproses: new Date().toISOString() }).eq('id', b.dataset.abaikan).select();
    if (r.error) return gagal(r.error, 'Gagal menyimpan.'); toast('Permintaan diabaikan.', 'info'); ctx.reload(); });
}

const NIM_OK = /^[0-9A-Za-z.\-]{4,20}$/;
/** baris lembar kerja/teks → [{nim, nama}], dengan deteksi kolom NIM & Nama dari judul kolom */
export function uraiDaftar(rows) {
  const sel = v => typeof v === 'number' ? (Number.isInteger(v) ? String(v) : String(v)) : String(v ?? '').trim();
  let iN = 0, iM = 1, mulai = 0;
  const h = rows.findIndex(r => r.some(c => /^(nim|npm|nomor induk|no\.? induk)/i.test(sel(c))));
  if (h >= 0 && h < 10) { const r = rows[h].map(sel); iN = r.findIndex(c => /^(nim|npm|nomor induk|no\.? induk)/i.test(c)); const m = r.findIndex(c => /nama/i.test(c)); iM = m >= 0 ? m : iN + 1; mulai = h + 1; }
  const ok = [], salah = [], seen = new Set(), ganda = [];
  rows.slice(mulai).forEach((r, i) => {
    const nim = sel(r[iN]).replace(/\s+/g, ''), nama = sel(r[iM]).replace(/\s+/g, ' ');
    if (!nim && !nama) return;
    if (!NIM_OK.test(nim) || nama.length < 2) { salah.push({ baris: mulai + i + 1, nim, nama }); return; }
    if (seen.has(nim)) { ganda.push(nim); return; } seen.add(nim); ok.push({ nim, nama });
  });
  return { ok, salah, ganda };
}
const teksKeBaris = t => String(t || '').split(/\r?\n/).filter(l => l.trim()).map(l => { const m = l.trim().match(/^([0-9A-Za-z.\-]+)[\t,;|]+\s*(.+)$/) || l.trim().match(/^([0-9A-Za-z.\-]+)\s+(.+)$/); return m ? [m[1], m[2].replace(/[\t,;|]+/g, ' ')] : [l]; });

function unggahDaftar(ctx) {
  let hasil = null;
  const d = openForm({ title: 'Unggah daftar mahasiswa', submit: 'Simpan ke daftar', wide: true,
    intro: 'Unggah berkas Excel/CSV dengan kolom <b>NIM</b> dan <b>Nama</b>, atau tempel dari SIAKAD (satu mahasiswa per baris: NIM lalu nama). NIM yang sudah ada tidak digandakan.',
    fields: [{ name: 'file', label: 'Berkas Excel atau CSV', type: 'file', accept: '.xlsx,.xls,.csv', full: true, optional: true },
      { name: 'teks', label: 'atau tempel daftar', type: 'textarea', rows: 8, full: true, optional: true, placeholder: 'NIM\tNama\n23102310004\tAngela Barbarra\n23102410033\tShanice Indira Vanessa' },
      { name: 'perbarui', label: 'Perbarui nama bila NIM sudah ada tetapi namanya berbeda', type: 'checkbox', value: true, full: true },
      { name: 'kelas', label: 'Masukkan juga ke daftar kelas', type: 'select', value: '', options: [['', 'Tidak'], ...S.kelas.filter(k => !k.arsip).map(k => [k.id, `${k.kode} ${k.nama}`])], full: true }],
    onMount: dd => {
      const f = dd.el.querySelector('form'), info = document.createElement('div'); info.className = 'mt-12'; info.dataset.ringkas = ''; f.querySelector('[data-f=teks]').after(info);
      const tampil = () => { if (!hasil) { info.innerHTML = ''; return; }
        const ada = new Map(S.akses.map(a => [a.nim, a.nama])), baru = hasil.ok.filter(x => !ada.has(x.nim)), beda = hasil.ok.filter(x => ada.has(x.nim) && ada.get(x.nim) !== x.nama);
        info.innerHTML = notice(`<b>${hasil.ok.length} mahasiswa terbaca:</b> ${baru.length} baru, ${beda.length} beda nama, ${hasil.ok.length - baru.length - beda.length} sudah sama.${hasil.ganda.length ? ` ${hasil.ganda.length} NIM ganda diabaikan.` : ''}${hasil.salah.length ? `<br>${hasil.salah.length} baris dilewati karena NIM/nama tidak valid (baris ${hasil.salah.slice(0, 6).map(x => x.baris).join(', ')}${hasil.salah.length > 6 ? ', …' : ''}).` : ''}`, hasil.salah.length ? 'warn' : 'ok')
          + (hasil.ok.length ? `<div class="table-wrap mt-12" style="max-height:220px;overflow:auto"><table class="data"><thead><tr><th>NIM</th><th>Nama</th><th></th></tr></thead><tbody>${hasil.ok.slice(0, 200).map(x => `<tr><td>${esc(x.nim)}</td><td>${esc(x.nama)}</td><td class="small muted">${!ada.has(x.nim) ? 'baru' : ada.get(x.nim) !== x.nama ? `sebelumnya: ${esc(ada.get(x.nim))}` : 'sama'}</td></tr>`).join('')}</tbody></table></div>` : ''); };
      f.querySelector('[name=teks]').oninput = e => { hasil = e.target.value.trim() ? uraiDaftar(teksKeBaris(e.target.value)) : null; tampil(); };
      f.querySelector('[name=file]').onchange = async e => { const fl = e.target.files[0]; if (!fl) return;
        try { hasil = uraiDaftar(await bacaSheet(fl)); } catch (x) { hasil = null; gagal(x, 'Berkas tidak terbaca.'); } tampil(); };
    },
    validate: () => ({ teks: (!hasil || !hasil.ok.length) && 'Belum ada mahasiswa yang terbaca. Unggah berkas atau tempel daftar.' }),
    onSubmit: async v => {
      const ada = new Map(S.akses.map(a => [a.nim, a.nama])), baru = hasil.ok.filter(x => !ada.has(x.nim)), beda = v.perbarui ? hasil.ok.filter(x => ada.has(x.nim) && ada.get(x.nim) !== x.nama) : [];
      if (baru.length) { const r = await sb.from('akses_mahasiswa').insert(baru).select('nim'); if (r.error) { gagal(r.error, 'Daftar gagal disimpan.'); return false; } }
      for (const x of beda) { const r = await sb.from('akses_mahasiswa').update({ nama: x.nama }).eq('nim', x.nim).select('nim'); if (r.error) { gagal(r.error, 'Nama gagal diperbarui.'); return false; } }
      let masukKelas = 0;
      if (v.kelas) { const sudahDi = new Set(S.roster.filter(r => r.kelas_id === v.kelas).map(r => r.nim)), rs = hasil.ok.filter(x => !sudahDi.has(x.nim)).map(x => ({ kelas_id: v.kelas, nim: x.nim, nama: x.nama }));
        if (rs.length) { const r = await sb.from('mahasiswa').insert(rs).select('id'); if (r.error) { gagal(r.error, 'Daftar kelas gagal diperbarui.'); return false; } masukKelas = rs.length; } }
      toast(`${baru.length} ditambahkan${beda.length ? `, ${beda.length} nama diperbarui` : ''}${masukKelas ? `, ${masukKelas} masuk ke daftar kelas` : ''}.`); ctx.reload();
    } });
  return d;
}
function formMhs(ctx, x = null) {
  openForm({ title: x ? 'Ubah data mahasiswa' : 'Tambah mahasiswa', submit: x ? 'Simpan perubahan' : 'Tambahkan', drawer: false,
    fields: [{ name: 'nim', label: 'NIM', value: x ? x.nim : '', required: true }, { name: 'nama', label: 'Nama lengkap', value: x ? x.nama : '', required: true },
      ...(x ? [{ name: 'semua', label: 'Perbarui juga NIM/nama ini di daftar kelas, nilai, keaktifan, dan bimbingan', type: 'checkbox', value: true, full: true }] : [])],
    validate: v => ({ nim: !NIM_OK.test(v.nim || '') && 'Isi NIM yang valid (4–20 huruf/angka).', nama: (v.nama || '').length < 2 && 'Isi nama.',
      _: !x && S.akses.some(a => a.nim === v.nim) ? `NIM ${v.nim} sudah ada di daftar.` : '' }),
    onSubmit: async v => {
      const r = x ? await sb.rpc('ubah_akses_mhs', { p_lama: x.nim, p_nim: v.nim, p_nama: v.nama, p_semua: !!v.semua })
        : await sb.from('akses_mahasiswa').insert({ nim: v.nim, nama: v.nama }).select('nim');
      if (r.error) { gagal(r.error, 'Gagal menyimpan.'); return false; }
      toast(x ? 'Data mahasiswa diperbarui.' : 'Mahasiswa ditambahkan.'); ctx.reload(); } });
}
async function hapusMhs(list, ctx) {
  list = list.filter(Boolean); if (!list.length) return;
  const satu = list.length === 1, d = openDialog({ title: satu ? `Hapus ${list[0].nama}?` : `Hapus ${list.length} mahasiswa?`,
    body: `<p>${satu ? `${esc(list[0].nim)} tidak akan bisa masuk portal lagi.` : 'Mahasiswa ini tidak akan bisa masuk portal lagi.'} Kode pribadinya ikut terhapus. Nilai dan riwayat bimbingan tetap tersimpan.</p>
      <label class="check mt-16"><input type="checkbox" name="roster"> Keluarkan juga dari semua daftar kelas</label>`,
    foot: `<button class="btn ghost" data-close>Batal</button><button class="btn danger" data-ya>Hapus</button>` });
  d.el.querySelector('[data-ya]').onclick = async () => { const b = d.el.querySelector('[data-ya]'), roster = d.el.querySelector('[name=roster]').checked; b.disabled = true;
    for (const x of list) { const r = await sb.rpc('hapus_akses_mhs', { p_nim: x.nim, p_roster: roster }); if (r.error) { b.disabled = false; return gagal(r.error, 'Gagal menghapus.'); } }
    pilih.clear(); d.close(); toast(`${list.length} mahasiswa dihapus dari daftar.`); ctx.reload(); };
}

async function prosesPermintaan(m, semua, ctx) {
  if (!m) return;
  const dikenal = semua.find(x => x.nim === m.nim), nama = (dikenal && dikenal.nama) || m.nama;
  if (!dikenal) {
    if (!await confirmDialog(`NIM ${m.nim} belum ada di daftar akses.`, { ok: 'Izinkan', detail: 'Pastikan pengirim memang mahasiswa Anda. NIM ini akan ditambahkan ke daftar dan bisa langsung masuk portal.' })) return;
    if (!await tambahNIM([{ nim: m.nim, nama: m.nama }], { reload: async () => {} })) return;
  } else
  if (!await resetAkses(m.nim, ctx, { tanya: false })) return;
  await sb.from('permintaan_kode').update({ status: 'selesai', diproses: new Date().toISOString() }).eq('id', m.id);
  const pesan = `Halo ${String(nama).split(' ')[0]}, akses portal Ayomi Academic Anda sudah ${dikenal ? 'direset' : 'dibuka'}.\nBuka ${alamatPortal()}, masukkan NIM ${m.nim}, lalu buat kode pribadi baru. Simpan kode pemulihan yang muncul agar lain kali bisa mengatur ulang kode sendiri.`;
  const k = String(m.kontak || '').trim(), telp = k.replace(/[^\d+]/g, ''), email = /@/.test(k);
  const wa = !email && telp.length >= 9 ? 'https://wa.me/' + telp.replace(/^\+/, '').replace(/^0/, '62') + '?text=' + encodeURIComponent(pesan) : '';
  const d = openDialog({ title: dikenal ? 'Akses direset' : 'NIM diizinkan',
    body: `<p><b>${esc(nama)}</b> (${esc(m.nim)}) sekarang bisa membuat kode baru. Beri tahu ia lewat pesan ini:</p>
      <div class="field mt-16"><label for="pesanKode">Pesan siap kirim</label><textarea id="pesanKode" rows="5" readonly>${esc(pesan)}</textarea></div>`,
    foot: `<button class="btn ghost" data-salin>${icon('copy')}Salin pesan</button>${wa ? `<a class="btn" href="${wa}" target="_blank" rel="noopener">Kirim lewat WhatsApp</a>` : email ? `<a class="btn" href="mailto:${encodeURIComponent(k)}?subject=${encodeURIComponent('Akses portal Ayomi Academic')}&body=${encodeURIComponent(pesan)}">Kirim lewat email</a>` : ''}<button class="btn ghost" data-close>Selesai</button>`,
    onClose: () => ctx.reload() });
  d.el.querySelector('[data-salin]').onclick = async () => { try { await navigator.clipboard.writeText(pesan); toast('Pesan disalin.'); } catch { d.el.querySelector('#pesanKode').select(); toast('Tekan Ctrl+C untuk menyalin.', 'info'); } };
}

/* ---------- tampilan & keamanan ---------- */
function keamanan(isi, ctx) {
  const v7 = S.migrasiV7;
  const cek = (ok, judul, teks) => `<div class="row" style="align-items:flex-start"><span style="color:${ok === true ? 'var(--ok)' : ok === false ? 'var(--bad)' : 'var(--warn)'}">${icon(ok === true ? 'ok' : ok === false ? 'bad' : 'alert')}</span><div class="main-col"><div class="title">${judul}</div><p class="small muted mt-8">${teks}</p></div></div>`;
  isi.innerHTML = `<div class="grid cols-2">
    ${panel('Tampilan', `<div class="between"><div><b>Mode ${temaGelap() ? 'gelap' : 'terang'}</b><p class="small muted mt-8">Pilihan disimpan di peramban ini saja.</p></div><button class="btn ghost" data-tema>${icon(temaGelap() ? 'sun' : 'moon')}Ganti ke mode ${temaGelap() ? 'terang' : 'gelap'}</button></div>`)}
    ${panel('Akun dosen', `<dl class="kv"><dt>Email masuk</dt><dd>${esc(KONFIG.email)}</dd><dt>Proyek Supabase</dt><dd>${esc(KONFIG.url.replace('https://', '').split('.')[0])}</dd></dl><p class="small muted mt-12">Ganti kata sandi lewat Supabase Dashboard → Authentication → Users.</p>`)}
  </div>
  ${panel('Pemeriksaan keamanan', `<div class="list" style="margin:-18px -20px">
    ${cek(v7, 'Struktur database v7', v7 ? 'Kebijakan akses (RLS) terbaru aktif: roster, keaktifan, kode akses, dan nilai hanya bisa diubah dosen.' : 'Belum diterapkan. Jalankan <b>migrasi_v7.sql</b> di SQL Editor.')}
    ${cek(true, 'Kunci di halaman', 'Situs hanya memakai kunci <b>anon</b> (publik). Tidak ada service-role key atau kata sandi di kode.')}
    ${cek(null, 'Pendaftaran akun baru', 'Matikan di Supabase Dashboard → Authentication → Sign In / Providers → <b>Allow new users to sign up</b>. Walau akun asing tetap tidak bisa mengubah data (sudah diuji), mematikannya menutup celah sepenuhnya.')}
    ${cek(null, 'Kode pribadi mahasiswa', `${S.akses.length} mahasiswa punya kode. Ganti kode bila ada yang bocor; kode lama langsung tidak berlaku.`)}
    ${cek(null, 'Berkas yang diunggah', 'Berkas di bucket <b>berkas</b> bisa dibuka siapa pun yang punya tautannya. Jangan unggah dokumen yang berisi data pribadi mahasiswa; nilai dimasukkan lewat menu Nilai, bukan sebagai berkas.')}
  </div>`)}`;
  isi.querySelector('[data-tema]').onclick = () => { gantiTema(); ctx.rerender(); };
}
