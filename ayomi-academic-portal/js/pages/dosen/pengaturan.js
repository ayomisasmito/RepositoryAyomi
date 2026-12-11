// Dosen: pengaturan (profil akademik, publikasi, akses mahasiswa, tampilan & keamanan)
import { S, sb } from '../../data/api.js';
import { KONFIG } from '../../config.js';
import { esc, safeUrl } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { today, fmtWaktu } from '../../lib/format.js';
import { empty, panel, toast, gagal, openForm, openDialog, confirmDialog, notice, fieldHTML } from '../../lib/ui.js';
import { pageHead, gantiTema, temaGelap } from '../../shell.js';
import { semuaNIM, buatKode, unduhKode, kodeAcak } from '../../components/akses.js';

let tab = 'profil', cari = '';
export async function pengaturan(el, ctx) {
  const qs = new URLSearchParams(location.hash.split('?')[1] || ''); if (qs.get('tab')) { tab = qs.get('tab'); history.replaceState(null, '', '#/dosen/pengaturan'); }
  el.innerHTML = pageHead('Pengaturan', 'Profil akademik publik, publikasi, kode akses mahasiswa, dan keamanan.') +
    `<div class="tabs" role="tablist">${[['profil', 'Profil akademik'], ['publikasi', 'Publikasi', S.publikasi.length], ['akses', 'Akses mahasiswa', (S.permintaanKode || []).filter(x => x.status === 'menunggu').length || S.akses.length], ['keamanan', 'Tampilan & keamanan']].map(([k, l, n]) => `<button role="tab" data-t="${k}" aria-selected="${tab === k}">${l}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div><div data-isi></div>`;
  const isi = el.querySelector('[data-isi]');
  const show = () => { el.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tab))); ({ profil, publikasi, akses, keamanan })[tab](isi, ctx); };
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
      { name: 'doi', label: 'DOI', value: p ? p.doi || '' : '', optional: true, placeholder: '10.xxxx/xxxxx' }, { name: 'tautan', label: 'Tautan publikasi', type: 'url', value: p ? p.tautan || '' : '', optional: true },
      { name: 'abstrak', label: 'Abstrak', type: 'textarea', rows: 5, value: p ? p.abstrak || '' : '', full: true, optional: true }, { name: 'urutan', label: 'Urutan dalam tahun yang sama', type: 'number', value: p ? p.urutan : 0, optional: true }],
    validate: v => ({ judul: !v.judul && 'Isi judul.', penulis: !v.penulis && 'Isi penulis.', tahun: v.tahun && (+v.tahun < 1950 || +v.tahun > 2100) && 'Tahun tidak wajar.', tautan: v.tautan && !/^https?:\/\//i.test(v.tautan) && 'Tautan harus diawali https://', doi: v.doi && !/^(https?:\/\/(dx\.)?doi\.org\/)?10\.\d{4,}\/\S+$/i.test(v.doi) && 'Format DOI: 10.xxxx/…' }),
    onSubmit: async v => { const isi = { judul: v.judul, penulis: v.penulis, venue: v.venue || null, tahun: v.tahun ? +v.tahun : null, jenis: v.jenis, doi: v.doi || null, tautan: v.tautan || null, abstrak: v.abstrak || null, urutan: +v.urutan || 0 };
      const r = p ? await sb.from('publikasi').update(isi).eq('id', p.id).select() : await sb.from('publikasi').insert(isi).select();
      if (r.error) { gagal(r.error, 'Publikasi gagal disimpan.'); return false; } toast('Publikasi disimpan.'); ctx.reload(); } });
}
function publikasi(isi, ctx) {
  const l = S.publikasi.slice().sort((a, b) => (b.tahun || 0) - (a.tahun || 0) || a.urutan - b.urutan);
  isi.innerHTML = `<div class="toolbar"><button class="btn" data-add>${icon('plus')}Tambah publikasi</button></div><section class="panel">${l.length ? `<div class="list">${l.map(p => `<div class="row"><div class="datebox"><b style="font-size:15px">${esc(p.tahun || '—')}</b><span>${esc(p.jenis)}</span></div><div class="main-col"><div class="title">${esc(p.judul)}</div><div class="sub"><span>${esc(p.penulis)}</span>${p.venue ? `<span><i>${esc(p.venue)}</i></span>` : ''}${p.doi ? `<span>DOI ${esc(p.doi)}</span>` : ''}</div></div>
    <div class="side"><button class="iconbtn" data-e="${p.id}" aria-label="Ubah">${icon('edit')}</button><button class="iconbtn" data-d="${p.id}" aria-label="Hapus">${icon('trash')}</button></div></div>`).join('')}</div>`
    : empty({ ic: 'book', title: 'Belum ada publikasi', text: 'Profil publik menampilkan "daftar publikasi sedang disusun" sampai Anda menambahkannya.' })}</section>`;
  isi.querySelector('[data-add]').onclick = () => formPub(ctx);
  isi.querySelectorAll('[data-e]').forEach(b => b.onclick = () => formPub(ctx, S.publikasi.find(p => p.id === b.dataset.e)));
  isi.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (!await confirmDialog('Hapus publikasi ini dari profil?', { ok: 'Hapus', danger: true })) return;
    const r = await sb.from('publikasi').delete().eq('id', b.dataset.d).select(); if (r.error) return gagal(r.error, 'Gagal menghapus.'); toast('Publikasi dihapus.'); ctx.reload(); });
}

/* ---------- akses mahasiswa ---------- */
function akses(isi, ctx) {
  const semua = semuaNIM(), kode = new Map(S.akses.map(a => [a.nim, a])), belum = semua.filter(x => !kode.has(x.nim));
  const q = cari.toLowerCase(), l = semua.filter(x => !q || (x.nim + ' ' + x.nama).toLowerCase().includes(q));
  const minta = (S.permintaanKode || []).filter(x => x.status === 'menunggu');
  isi.innerHTML = `${minta.length ? panel(`Permintaan kode baru (${minta.length})`, `<div class="list">${minta.map(m => { const dikenal = semua.find(x => x.nim === m.nim);
      return `<div class="row"><div class="main-col"><div class="title">${esc(m.nama)} <span class="muted">${esc(m.nim)}</span></div>
        <div class="sub"><span>${esc(m.kontak || 'Tanpa kontak')}</span><span>${fmtWaktu(m.dibuat)}</span>${dikenal ? `<span>Terdaftar${dikenal.nama && dikenal.nama.toLowerCase() !== String(m.nama).toLowerCase() ? ` sebagai ${esc(dikenal.nama)}` : ''}</span>` : '<span class="badge warn">NIM belum dikenal</span>'}</div></div>
        <div class="side"><button class="btn sm" data-kirim="${esc(m.id)}">${icon('key')}Buat kode baru</button><button class="btn ghost sm" data-abaikan="${esc(m.id)}">Abaikan</button></div></div>`; }).join('')}</div>
      <p class="small muted mt-12">Periksa nama dan NIM sebelum membuat kode. Kode lama otomatis tidak berlaku.</p>`, { flush: false }) + '<div style="height:18px"></div>' : ''}
    ${notice('Mahasiswa masuk ke portal dengan <b>NIM + kode pribadi</b>. Kode hanya bisa dilihat dosen. Bagikan secara pribadi (misalnya lewat pesan langsung), bukan di grup kelas.')}
    <div class="toolbar mt-16"><button class="btn" data-semua ${belum.length ? '' : 'disabled'}>${icon('key')}Buat kode untuk ${belum.length} mahasiswa</button>
      <button class="btn ghost" data-tambah>${icon('plus')}Tambah manual</button><button class="btn ghost" data-unduh ${S.akses.length ? '' : 'disabled'}>${icon('download')}Unduh CSV</button>
      <button class="btn ghost no-print" data-cetak ${S.akses.length ? '' : 'disabled'}>${icon('printer')}Cetak</button>
      <div class="search grow">${icon('search')}<input class="input" type="search" data-q value="${esc(cari)}" placeholder="Cari NIM atau nama" aria-label="Cari"></div></div>
    <section class="panel">${l.length ? `<div class="table-wrap"><table class="data stack-sm"><thead><tr><th>NIM</th><th>Nama</th><th>Tercatat di</th><th>Kode pribadi</th><th></th></tr></thead><tbody>
      ${l.map(x => { const a = kode.get(x.nim); return `<tr><td data-l="NIM">${esc(x.nim)}</td><td data-l="Nama">${esc(x.nama || '—')}</td><td data-l="Tercatat di" class="small muted">${[...x.sumber].filter(s => s !== 'Kode').join(', ') || 'Manual'}</td>
        <td data-l="Kode">${a ? `<code style="font:700 14px var(--f-stat);letter-spacing:.12em">${esc(a.kode)}</code>` : '<span class="badge warn">Belum ada</span>'}</td>
        <td class="no-print" style="text-align:right;white-space:nowrap">${a ? `<button class="btn subtle sm" data-ganti="${esc(x.nim)}">Ganti kode</button><button class="iconbtn" data-cabut="${esc(x.nim)}" aria-label="Cabut akses">${icon('trash')}</button>` : `<button class="btn subtle sm" data-satu="${esc(x.nim)}">Buat kode</button>`}</td></tr>`; }).join('')}</tbody></table></div>`
      : empty({ ic: 'key', title: cari ? 'Tidak ada yang cocok' : 'Belum ada mahasiswa', text: 'Mahasiswa muncul di sini setelah ada di daftar kelas, keaktifan, nilai, atau bimbingan.' })}</section>`;
  const inp = isi.querySelector('[data-q]'); inp.oninput = () => { cari = inp.value; const p = inp.selectionStart; akses(isi, ctx); const n = isi.querySelector('[data-q]'); n.focus(); n.setSelectionRange(p, p); };
  isi.querySelector('[data-semua]').onclick = () => buatKode(belum, ctx);
  isi.querySelector('[data-unduh]').onclick = () => unduhKode(semua.filter(x => kode.has(x.nim)));
  isi.querySelector('[data-cetak]').onclick = () => window.print();
  isi.querySelectorAll('[data-satu]').forEach(b => b.onclick = () => buatKode([semua.find(x => x.nim === b.dataset.satu)], ctx));
  isi.querySelectorAll('[data-ganti]').forEach(b => b.onclick = async () => { if (!await confirmDialog(`Ganti kode ${b.dataset.ganti}?`, { ok: 'Ganti kode', detail: 'Kode lama langsung tidak berlaku. Mahasiswa perlu masuk ulang dengan kode baru.' })) return;
    const r = await sb.from('akses_mahasiswa').update({ kode: kodeAcak(), dibuat: new Date().toISOString() }).eq('nim', b.dataset.ganti).select(); if (r.error) return gagal(r.error, 'Gagal mengganti kode.'); toast('Kode baru dibuat.'); ctx.reload(); });
  isi.querySelectorAll('[data-cabut]').forEach(b => b.onclick = async () => { if (!await confirmDialog(`Cabut akses ${b.dataset.cabut}?`, { ok: 'Cabut akses', danger: true, detail: 'Mahasiswa ini tidak bisa lagi membuka data pribadinya sampai dibuatkan kode baru. Data nilai dan bimbingan tidak terhapus.' })) return;
    const r = await sb.from('akses_mahasiswa').delete().eq('nim', b.dataset.cabut).select(); if (r.error) return gagal(r.error, 'Gagal mencabut akses.'); toast('Akses dicabut.'); ctx.reload(); });
  isi.querySelectorAll('[data-kirim]').forEach(b => b.onclick = () => prosesPermintaan(minta.find(m => m.id === b.dataset.kirim), semua, ctx));
  isi.querySelectorAll('[data-abaikan]').forEach(b => b.onclick = async () => {
    if (!await confirmDialog('Abaikan permintaan ini?', { ok: 'Abaikan', detail: 'Gunakan bila NIM atau nama tidak sesuai. Kode lama mahasiswa tidak berubah.' })) return;
    const r = await sb.from('permintaan_kode').update({ status: 'diabaikan', diproses: new Date().toISOString() }).eq('id', b.dataset.abaikan).select();
    if (r.error) return gagal(r.error, 'Gagal menyimpan.'); toast('Permintaan diabaikan.', 'info'); ctx.reload(); });
  isi.querySelector('[data-tambah]').onclick = () => openForm({ title: 'Tambah akses mahasiswa', submit: 'Buat kode', drawer: false,
    fields: [{ name: 'nim', label: 'NIM', required: true }, { name: 'nama', label: 'Nama', required: true }],
    validate: v => ({ nim: !v.nim && 'Isi NIM.', nama: !v.nama && 'Isi nama.' }),
    onSubmit: async v => { await buatKode([{ nim: v.nim, nama: v.nama }], ctx, { timpa: false }); } });
}

async function prosesPermintaan(m, semua, ctx) {
  if (!m) return;
  const dikenal = semua.find(x => x.nim === m.nim), nama = (dikenal && dikenal.nama) || m.nama;
  if (!dikenal && !await confirmDialog(`NIM ${m.nim} belum tercatat di kelas mana pun.`, { ok: 'Tetap buat kode', detail: 'Pastikan pengirim memang mahasiswa Anda sebelum membuat kode.' })) return;
  const kode = kodeAcak();
  const r = await sb.from('akses_mahasiswa').upsert({ nim: m.nim, nama, kode, dibuat: new Date().toISOString() }, { onConflict: 'nim' }).select();
  if (r.error) return gagal(r.error, 'Kode gagal dibuat.');
  await sb.from('permintaan_kode').update({ status: 'selesai', diproses: new Date().toISOString() }).eq('id', m.id);
  const url = location.origin + location.pathname + '#/mhs';
  const pesan = `Halo ${nama.split(' ')[0]}, ini kode pribadi baru Anda untuk portal Ayomi Academic: ${kode}\nMasuk di ${url} dengan NIM ${m.nim}. Setelah masuk, Anda bisa mengganti kode lewat menu "Ganti kode pribadi". Jangan bagikan kode ini.`;
  const k = String(m.kontak || '').trim(), telp = k.replace(/[^\d+]/g, ''), email = /@/.test(k);
  const wa = !email && telp.length >= 9 ? 'https://wa.me/' + telp.replace(/^\+/, '').replace(/^0/, '62') + '?text=' + encodeURIComponent(pesan) : '';
  const d = openDialog({ title: 'Kode baru dibuat',
    body: `<p>Kode untuk <b>${esc(nama)}</b> (${esc(m.nim)}):</p><p class="mt-8"><code style="font:700 22px var(--f-stat);letter-spacing:.16em">${esc(kode)}</code></p>
      <div class="field mt-16"><label for="pesanKode">Pesan siap kirim</label><textarea id="pesanKode" rows="5" readonly>${esc(pesan)}</textarea></div>`,
    foot: `<button class="btn ghost" data-salin>${icon('copy')}Salin pesan</button>${wa ? `<a class="btn" href="${wa}" target="_blank" rel="noopener">Kirim lewat WhatsApp</a>` : email ? `<a class="btn" href="mailto:${encodeURIComponent(k)}?subject=${encodeURIComponent('Kode pribadi portal Ayomi Academic')}&body=${encodeURIComponent(pesan)}">Kirim lewat email</a>` : ''}<button class="btn ghost" data-close>Selesai</button>`,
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
