// Dosen: tulisan matematika & galeri depan profil
import { S, sb } from '../../data/api.js';
import { esc, safeUrl } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { fmtPY } from '../../lib/format.js';
import { empty, toast, gagal, openDialog, confirmDialog, notice, fieldHTML, readForm } from '../../lib/ui.js';
import { pageHead } from '../../shell.js';
import { JENIS, paramBawaan, gambarPos, visualHTML } from '../../components/galeri.js';
import { compile } from '../../lib/rumus.js';
import { texHTML, renderTex } from '../../lib/tulisan.js';
import { BLOK, blokBaru, blokDariIsi, teksDariBlok, isiArtikel, waktuBaca } from '../../components/artikel.js';

const urut = () => (S.pos || []).slice().sort((a, b) => a.urutan - b.urutan || String(b.dibuat).localeCompare(String(a.dibuat)));

export async function tulisan(el, ctx) {
  if (S.pos === null) {
    el.innerHTML = pageHead('Tulisan & galeri', 'Tulis catatan matematika dengan gambar yang dihitung otomatis.') +
      `<section class="panel"><div class="panel-body">${notice('Tabel tulisan belum ada. Jalankan <b>migrasi_v7.sql</b> terbaru di Supabase SQL Editor, lalu muat ulang halaman ini.', 'warn')}</div></section>`;
    return;
  }
  const l = urut(), depan = l.filter(p => p.terbit && p.depan);
  el.innerHTML = pageHead('Tulisan & galeri', 'Catatan matematika dengan gambar yang dihitung otomatis: model chaos, optimisasi, teori permainan, grafik fungsi, kontur, potret fase, atau gambar Anda sendiri.',
    `<a class="btn ghost" href="#/tulisan" target="_blank" rel="noopener">${icon('external')}Lihat halaman publik</a><button class="btn" data-baru>${icon('plus')}Tulis baru</button>`) +
    `${notice(`Galeri di profil depan menampilkan <b>${Math.min(depan.length, 8)} dari maksimal 8</b> tulisan yang terbit dan bertanda "Tampil di galeri depan", sesuai urutan di bawah. Semua tulisan yang terbit juga ada di halaman <a href="#/tulisan" target="_blank" rel="noopener">Tulisan</a>.`)}
    <section class="panel mt-16">${l.length ? `<div class="list">${l.map((p, i) => `<div class="row pos-row">
      <div class="pos-thumb">${visualHTML(p)}</div>
      <div class="main-col"><div class="title">${esc(p.judul)}</div>
        <div class="sub">${p.kategori ? `<span>${esc(p.kategori)}</span>` : ''}<span>${esc((JENIS[p.gambar] || {}).label || p.gambar)}</span>
          ${p.terbit ? '<span class="badge ok">Terbit</span>' : '<span class="badge plain">Draf</span>'}${p.terbit && p.depan ? '<span class="badge gold">Galeri depan</span>' : ''}
          ${p.diubah ? `<span>Diubah ${fmtPY(String(p.diubah).slice(0, 10))}</span>` : ''}</div></div>
      <div class="side"><button class="iconbtn" data-naik="${i}" aria-label="Naikkan ${esc(p.judul)}"${i ? '' : ' disabled'}>${icon('chevL')}</button><button class="iconbtn" data-turun="${i}" aria-label="Turunkan ${esc(p.judul)}"${i < l.length - 1 ? '' : ' disabled'}>${icon('chevL')}</button>
        <button class="btn subtle sm" data-depan="${esc(p.id)}">${p.depan ? 'Lepas dari galeri' : 'Tampilkan di galeri'}</button>
        <button class="btn subtle sm" data-edit="${esc(p.id)}">${icon('edit')}Ubah</button><button class="iconbtn" data-hapus="${esc(p.id)}" aria-label="Hapus ${esc(p.judul)}">${icon('trash')}</button></div></div>`).join('')}</div>`
      : empty({ ic: 'sigma', title: 'Belum ada tulisan', text: 'Mulai dengan satu catatan pendek dan satu gambar model.', action: '<button class="btn mt-16" data-baru>Tulis baru</button>' })}</section>`;
  el.querySelectorAll('.pos-thumb canvas').forEach(cv => { const p = l.find(x => (x.id || x.gambar) === cv.dataset.pos); if (p) gambarPos(cv, p); });
  el.querySelectorAll('[data-baru]').forEach(b => b.onclick = () => editor(ctx));
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editor(ctx, l.find(p => p.id === b.dataset.edit)));
  el.querySelectorAll('[data-hapus]').forEach(b => b.onclick = async () => { const p = l.find(x => x.id === b.dataset.hapus);
    if (!await confirmDialog(`Hapus tulisan "${p.judul}"?`, { ok: 'Hapus', danger: true, detail: 'Tulisan hilang dari profil dan halaman Tulisan. Tindakan ini tidak bisa dibatalkan.' })) return;
    const r = await sb.from('pos_matematika').delete().eq('id', p.id).select('id'); if (r.error) return gagal(r.error, 'Gagal menghapus.'); toast('Tulisan dihapus.'); ctx.reload(); });
  el.querySelectorAll('[data-depan]').forEach(b => b.onclick = async () => { const p = l.find(x => x.id === b.dataset.depan);
    const r = await sb.from('pos_matematika').update({ tampil_depan: !p.depan }).eq('id', p.id).select('id'); if (r.error) return gagal(r.error, 'Gagal menyimpan.'); ctx.reload(); });
  const geser = async (i, d) => { const a = l.slice(); [a[i], a[i + d]] = [a[i + d], a[i]];
    const ubah = a.map((p, k) => ({ p, k: k + 1 })).filter(({ p, k }) => p.urutan !== k);
    for (const { p, k } of ubah) { const r = await sb.from('pos_matematika').update({ urutan: k }).eq('id', p.id).select('id'); if (r.error) return gagal(r.error, 'Urutan gagal disimpan.'); }
    ctx.reload(); };
  el.querySelectorAll('[data-naik]').forEach(b => b.onclick = () => geser(+b.dataset.naik, -1));
  el.querySelectorAll('[data-turun]').forEach(b => b.onclick = () => geser(+b.dataset.turun, 1));
}

/* ---------- editor ---------- */
// parameter model; awalan id agar bisa ada beberapa model dalam satu tulisan
const paramHTML = (jenis, nilai, pre = 'p') => {
  const j = JENIS[jenis]; if (!j) return '';
  if (jenis === 'gambar') return `<div class="form-grid">${fieldHTML({ name: 'file', label: 'Unggah gambar (PNG, JPG, SVG, maks. 3 MB)', type: 'file', accept: 'image/png,image/jpeg,image/svg+xml,image/webp', full: true, optional: true })}
    ${fieldHTML({ name: 'gambar_url', label: 'atau tautan gambar', value: nilai.__url || '', full: true, optional: true, placeholder: 'https://…' })}</div>`;
  const v = { ...paramBawaan(jenis), ...nilai };
  return `<div class="form-grid">${j.param.map(([k, lab, , t]) => t === 'cek'
    ? `<div class="full"><label class="check"><input type="checkbox" data-param="${k}" data-tipe="cek"${v[k] !== false && v[k] !== 'false' ? ' checked' : ''}> ${esc(lab)}</label></div>`
    : `<div class="field${t === 'teks' ? ' full' : ''}" data-f="${pre}_${k}"><label for="${pre}_${k}">${esc(lab)}</label><input id="${pre}_${k}" data-param="${k}" data-tipe="${t || 'angka'}" value="${esc(v[k] ?? '')}"${t === 'teks' ? ' class="kode-mat" spellcheck="false" autocomplete="off"' : ' inputmode="decimal"'}><div class="err" hidden></div></div>`).join('')}</div>
    ${['fungsi', 'kontur', 'fase'].includes(jenis) ? `<p class="small muted mt-8">Tulis rumus seperti di kalkulator: <code>x^2 + 3y</code>, <code>sin(2pi x)</code>, <code>exp(-x^2/2)</code>. Fungsi: sin, cos, tan, exp, ln, log, sqrt, abs, min, max. Konstanta: pi, e.</p>` : ''}`;
};
function bacaParam(root, jenis) {
  const o = {}, err = [];
  root.querySelectorAll('[data-param]').forEach(i => { const k = i.dataset.param, t = i.dataset.tipe;
    if (t === 'cek') o[k] = i.checked;
    else if (t === 'teks') o[k] = i.value.trim();
    else { const n = Number(String(i.value).replace(',', '.')); if (i.value.trim() === '' || !Number.isFinite(n)) err.push([k, 'Isi angka.']); else o[k] = n; } });
  const vars = jenis === 'fungsi' ? ['x'] : ['x', 'y'];
  (JENIS[jenis] || { param: [] }).param.filter(([, , , t]) => t === 'teks').forEach(([k]) => {
    if (jenis === 'replikator') return;
    if (!o[k]) { if (k !== 'f2' && k !== 'f3') err.push([k, 'Isi rumus.']); return; }
    const c = compile(o[k], vars); if (c.error) err.push([k, c.error]); });
  return { o, err };
}

const ALAT = [['b', '<b>B</b>', 'Tebal', '**', '**'], ['i', '<i>I</i>', 'Miring', '*', '*'], ['a', 'Tautan', 'Tautan', '[', '](https://)'], ['m', '∑ rumus', 'Rumus sebaris', '$', '$']];
function blokHTML(b, i, n) {
  const kepala = `<div class="blok-kepala"><span class="blok-label">${icon(BLOK[b.t].ic)}${BLOK[b.t].label}</span>
    <span class="blok-aksi"><button type="button" class="iconbtn" data-bnaik="${i}" aria-label="Naikkan blok"${i ? '' : ' disabled'}>${icon('chevL')}</button><button type="button" class="iconbtn" data-bturun="${i}" aria-label="Turunkan blok"${i < n - 1 ? '' : ' disabled'}>${icon('chevL')}</button><button type="button" class="iconbtn" data-bhapus="${i}" aria-label="Hapus blok">${icon('trash')}</button></span></div>`;
  const ta = (k, rows, ph) => `<textarea data-k="${k}" rows="${rows}" placeholder="${esc(ph)}" class="blok-ta">${esc(b[k] || '')}</textarea>`;
  let isi = '';
  if (b.t === 'paragraf') isi = `<div class="blok-alat">${ALAT.map(([k, l, t]) => `<button type="button" data-alat="${k}" title="${t}" aria-label="${t}">${l}</button>`).join('')}</div>${ta('teks', 4, 'Tulis paragraf…')}`;
  else if (b.t === 'subjudul') isi = `<input data-k="teks" class="blok-sub" value="${esc(b.teks || '')}" placeholder="Subjudul">`;
  else if (b.t === 'rumus') isi = `<input data-k="tex" class="kode-mat" value="${esc(b.tex || '')}" placeholder="\\int_0^1 x^2\\,dx = \\tfrac13" spellcheck="false"><div class="blok-tex">${b.tex ? texHTML(b.tex, true) : ''}</div>`;
  else if (b.t === 'kutipan') isi = ta('teks', 3, 'Kutipan atau catatan penting');
  else if (b.t === 'daftar') isi = `${ta('teks', 4, 'Satu butir per baris')}<label class="check mt-8"><input type="checkbox" data-k="urut"${b.urut ? ' checked' : ''}> Bernomor</label>`;
  else if (b.t === 'pemisah') isi = '<p class="small muted">Garis pemisah antarbagian.</p>';
  else if (b.t === 'foto') isi = `<div class="form-grid"><div class="field full"><label>Unggah gambar (maks. 3 MB)</label><input type="file" data-foto accept="image/png,image/jpeg,image/svg+xml,image/webp"></div>
    <div class="field full"><label>atau tautan gambar</label><input data-k="url" value="${esc(b.url || '')}" placeholder="https://…"></div>
    <div class="field full"><label>Keterangan <span class="muted">(opsional)</span></label><input data-k="ket" value="${esc(b.ket || '')}"></div></div>${safeUrl(b.url) || b._pratinjau ? `<img class="blok-img" src="${esc(b._pratinjau || safeUrl(b.url))}" alt="">` : ''}`;
  else if (b.t === 'model') isi = `<div class="blok-model"><div><div class="field"><label>Jenis</label><select data-k="gambar">${Object.entries(JENIS).filter(([k]) => k !== 'gambar').map(([k, j]) => `<option value="${k}"${k === b.gambar ? ' selected' : ''}>${esc(j.label)}</option>`).join('')}</select></div>
    <div class="mt-12" data-mparam>${paramHTML(b.gambar, b.param || {}, 'b' + i)}</div>
    <div class="field mt-12"><label>Keterangan <span class="muted">(opsional)</span></label><input data-k="ket" value="${esc(b.ket || '')}"></div></div>
    <div class="gcanvas"><canvas data-bprev="${i}"></canvas></div></div>`;
  return `<div class="blok" data-i="${i}">${kepala}<div class="blok-isi">${isi}</div></div>`;
}

function editor(ctx, p = null) {
  const kat = [...new Set([...(S.pos || []).map(x => x.kategori).filter(Boolean), 'Sistem chaos', 'Optimisasi', 'Teori permainan', 'Persamaan diferensial', 'Kalkulus', 'Aljabar linear'])];
  let jenis = p ? p.gambar : 'fungsi', mode = 'tulis';
  let blok = p ? (p.blok && p.blok.length ? JSON.parse(JSON.stringify(p.blok)) : blokDariIsi(p.isi)) : [blokBaru('paragraf')];
  const foto = new Map(); // indeks blok → File (diunggah saat simpan)
  let terhapus = null;
  const awalParam = p ? { ...p.param, __url: p.gambar_url } : {};
  const d = openDialog({ title: p ? 'Ubah tulisan' : 'Tulis baru', wide: true, drawer: true,
    body: `<div class="tabs" role="tablist" style="margin-bottom:16px"><button type="button" role="tab" data-mode="tulis" aria-selected="true">Tulis</button><button type="button" role="tab" data-mode="pratinjau" aria-selected="false">Pratinjau</button></div>
    <form novalidate class="pos-editor" data-tulis>
      <div class="form-grid">
        ${fieldHTML({ name: 'judul', label: 'Judul', value: p?.judul, required: true, full: true })}
        <div class="field" data-f="kategori"><label for="f_kategori">Kategori <span class="muted">(opsional)</span></label><input id="f_kategori" name="kategori" list="dl_kat" value="${esc(p?.kategori || '')}"><datalist id="dl_kat">${kat.map(k => `<option value="${esc(k)}">`).join('')}</datalist></div>
        ${fieldHTML({ name: 'urutan', label: 'Urutan', type: 'number', value: p ? p.urutan : (Math.max(0, ...(S.pos || []).map(x => x.urutan)) + 1), min: 0 })}
        ${fieldHTML({ name: 'ringkas', label: 'Ringkasan (1–2 kalimat, tampil di kartu galeri dan di bawah judul)', type: 'textarea', rows: 2, value: p?.ringkas, full: true, optional: true })}
        ${fieldHTML({ name: 'rumus', label: 'Rumus utama (LaTeX)', value: p?.rumus, full: true, optional: true, placeholder: '\\dot x = \\sigma (y - x)' })}
      </div>
      <details class="pos-sampul mt-16"${p ? '' : ' open'}><summary><b>Gambar sampul</b> <span class="small muted" data-sampul-label>${esc((JENIS[jenis] || {}).label || '')}</span></summary>
        <div class="field mt-12"><label for="f_gambar">Jenis gambar</label><select id="f_gambar" name="gambar">${Object.entries(JENIS).map(([k, j]) => `<option value="${k}"${k === jenis ? ' selected' : ''}>${esc(j.label)}</option>`).join('')}</select></div>
        <div class="sampul-grid"><div data-params class="mt-12">${paramHTML(jenis, awalParam)}</div><figure class="gfig" data-pratinjau></figure></div></details>
      <h3 class="pos-sub">Isi tulisan</h3>
      <p class="small muted" style="margin:-4px 0 12px">Susun tulisan dari blok. Di paragraf: <b>**tebal**</b>, <i>*miring*</i>, <code>$rumus$</code>, <code>[teks](https://tautan)</code>.</p>
      <div data-blok-list class="blok-list"></div>
      <div class="blok-tambah" role="group" aria-label="Tambah blok"><span class="small muted">Tambah:</span>${Object.entries(BLOK).map(([k, b]) => `<button type="button" class="btn subtle sm" data-tambah-blok="${k}">${icon(b.ic)}${b.label}</button>`).join('')}</div>
      <div class="hstack mt-24" style="gap:20px;flex-wrap:wrap"><label class="check"><input type="checkbox" name="terbit"${!p || p.terbit ? ' checked' : ''}> Terbitkan</label>
        <label class="check"><input type="checkbox" name="depan"${!p || p.depan ? ' checked' : ''}> Tampil di galeri depan profil</label></div>
      <button type="submit" hidden></button></form>
    <div data-pratinjau-artikel hidden class="pratinjau-artikel"></div>`,
    foot: `<button class="btn ghost" type="button" data-close>Batal</button><button class="btn" type="button" data-simpan>${p ? 'Simpan perubahan' : 'Simpan tulisan'}</button>` });
  const f = d.el.querySelector('form'), wadahP = f.querySelector('[data-params]'), prev = f.querySelector('[data-pratinjau]'), list = f.querySelector('[data-blok-list]'), prA = d.el.querySelector('[data-pratinjau-artikel]');
  let objUrl = '', t;
  const sampul = () => { const v = readForm(f), { o } = bacaParam(wadahP, jenis);
    const url = jenis === 'gambar' ? (objUrl || v.gambar_url || (p && p.gambar === 'gambar' ? p.gambar_url : '')) : '';
    return { id: 'pratinjau', judul: v.judul || 'Judul tulisan', kategori: v.kategori, ringkas: v.ringkas, rumus: v.rumus, gambar: jenis, param: o, gambar_url: url }; };
  const gambarSampul = () => { clearTimeout(t); t = setTimeout(() => { const q = sampul();
    prev.innerHTML = `${visualHTML(q)}<figcaption>${q.kategori ? `<span class="gk">${esc(q.kategori)}</span>` : ''}<b>${esc(q.judul)}</b>${q.ringkas ? `<p>${esc(q.ringkas)}</p>` : ''}${q.rumus ? `<span class="gr">${texHTML(q.rumus)}</span>` : ''}</figcaption>`;
    const cv = prev.querySelector('canvas'); if (cv) gambarPos(cv, q); renderTex(prev); }, 220); };
  // --- blok ---
  const gambarBlok = i => { const b = blok[i], cv = list.querySelector(`[data-bprev="${i}"]`); if (b && cv) gambarPos(cv, { gambar: b.gambar, param: b.param }); };
  const renderBlok = (fokus = -1) => {
    list.innerHTML = blok.length ? blok.map((b, i) => blokHTML(b, i, blok.length)).join('') : '<p class="small muted blok-kosong">Belum ada isi. Tambahkan paragraf atau blok lain di bawah.</p>';
    blok.forEach((b, i) => { if (b.t === 'model') gambarBlok(i); });
    renderTex(list);
    list.querySelectorAll('.blok-ta').forEach(tumbuh);
    if (fokus >= 0) { const el = list.querySelector(`[data-i="${fokus}"] textarea, [data-i="${fokus}"] input:not([type=checkbox]):not([type=file]), [data-i="${fokus}"] select`); el && el.focus(); }
  };
  const tumbuh = ta => { ta.style.height = 'auto'; ta.style.height = Math.min(600, ta.scrollHeight + 2) + 'px'; };
  const bi = el => +el.closest('.blok').dataset.i;
  list.addEventListener('input', e => { const el = e.target, k = el.dataset.k; if (!el.closest('.blok')) return; const i = bi(el), b = blok[i];
    if (el.matches('.blok-ta')) tumbuh(el);
    if (k && k !== 'gambar') { b[k] = el.type === 'checkbox' ? el.checked : el.value;
      if (k === 'tex') { const w = el.parentElement.querySelector('.blok-tex'); w.innerHTML = el.value ? texHTML(el.value, true) : ''; renderTex(w); }
      if (k === 'url' && b.t === 'foto') { foto.delete(i); delete b._pratinjau; } }
    if (el.dataset.param) { b.param = bacaParam(el.closest('[data-mparam]'), b.gambar).o; clearTimeout(b._t); b._t = setTimeout(() => gambarBlok(i), 250); } });
  list.addEventListener('change', e => { const el = e.target; if (!el.closest('.blok')) return; const i = bi(el), b = blok[i];
    if (el.dataset.k === 'urut') b.urut = el.checked;
    if (el.dataset.k === 'gambar') { b.gambar = el.value; b.param = paramBawaan(el.value); renderBlok(); }
    if (el.dataset.param && el.dataset.tipe === 'cek') { b.param = bacaParam(el.closest('[data-mparam]'), b.gambar).o; gambarBlok(i); }
    if (el.matches('[data-foto]')) { const fl = el.files[0]; if (!fl) return; if (fl.size > 3 * 1024 * 1024) { toast('Ukuran gambar maksimal 3 MB.', 'bad'); el.value = ''; return; }
      foto.set(i, fl); b._pratinjau = URL.createObjectURL(fl); renderBlok(); } });
  list.addEventListener('click', e => { const bt = e.target.closest('button'); if (!bt) return;
    const geser = (i, dd) => { [blok[i], blok[i + dd]] = [blok[i + dd], blok[i]]; const fa = foto.get(i), fb = foto.get(i + dd); foto.delete(i); foto.delete(i + dd); if (fa) foto.set(i + dd, fa); if (fb) foto.set(i, fb); renderBlok(i + dd); };
    if (bt.dataset.bnaik) geser(+bt.dataset.bnaik, -1);
    else if (bt.dataset.bturun) geser(+bt.dataset.bturun, 1);
    else if (bt.dataset.bhapus) { const i = +bt.dataset.bhapus, b = blok[i];
      const fi = foto.get(i); terhapus = { i, b, fi };
      blok.splice(i, 1); const baru = new Map(); foto.forEach((v, k) => { if (k < i) baru.set(k, v); else if (k > i) baru.set(k - 1, v); }); foto.clear(); baru.forEach((v, k) => foto.set(k, v)); renderBlok();
      if (!(b.t === 'paragraf' && !b.teks)) list.insertAdjacentHTML('afterbegin', `<div class="blok-urung" role="status">Blok ${BLOK[b.t].label.toLowerCase()} dihapus. <button type="button" class="linkbtn" data-urung>Urungkan</button></div>`); }
    else if (bt.dataset.urung !== undefined && terhapus) { const { i, b, fi } = terhapus; terhapus = null; blok.splice(i, 0, b);
      const baru = new Map(); foto.forEach((v, k) => baru.set(k >= i ? k + 1 : k, v)); foto.clear(); baru.forEach((v, k) => foto.set(k, v)); if (fi) foto.set(i, fi); renderBlok(i); }
    else if (bt.dataset.alat) { const ta = bt.closest('.blok').querySelector('textarea'), [, , , a, z] = ALAT.find(x => x[0] === bt.dataset.alat);
      const s0 = ta.selectionStart, s1 = ta.selectionEnd, pilih = ta.value.slice(s0, s1) || (bt.dataset.alat === 'a' ? 'teks tautan' : bt.dataset.alat === 'm' ? 'x^2' : 'teks');
      ta.setRangeText(a + pilih + z, s0, s1, 'end'); if (bt.dataset.alat !== 'a') ta.setSelectionRange(s0 + a.length, s0 + a.length + pilih.length); else ta.setSelectionRange(s0 + a.length + pilih.length + 2, s0 + a.length + pilih.length + 10);
      ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true })); } });
  f.querySelectorAll('[data-tambah-blok]').forEach(b => b.onclick = () => { blok.push(blokBaru(b.dataset.tambahBlok)); renderBlok(blok.length - 1); });
  renderBlok();
  // --- sampul ---
  f.gambar.onchange = () => { jenis = f.gambar.value; wadahP.innerHTML = paramHTML(jenis, jenis === (p && p.gambar) ? awalParam : {}); f.querySelector('[data-sampul-label]').textContent = JENIS[jenis].label; gambarSampul(); };
  f.querySelector('.pos-sampul').addEventListener('input', e => { if (e.target.name === 'file') return; gambarSampul(); });
  ['judul', 'kategori', 'ringkas', 'rumus'].forEach(n => f.querySelector(`[name=${n}]`).addEventListener('input', gambarSampul));
  f.querySelector('.pos-sampul').addEventListener('change', e => { if (e.target.name === 'file') { const fl = e.target.files[0]; if (objUrl) URL.revokeObjectURL(objUrl); objUrl = fl ? URL.createObjectURL(fl) : ''; gambarSampul(); } });
  gambarSampul();
  // --- pratinjau artikel ---
  const pratinjau = () => { const q = { ...sampul(), blok: blok.map(b => ({ ...b, url: b._pratinjau || b.url })) }, v = readForm(f), isi = isiArtikel(q, 'pra');
    prA.innerHTML = `<article class="baca"><header class="baca-head">${q.kategori ? `<span class="gk">${esc(q.kategori)}</span>` : ''}<h1>${esc(q.judul)}</h1>${q.ringkas ? `<p class="lead">${esc(q.ringkas)}</p>` : ''}
      <div class="baca-meta"><span>${esc(S.dosen.nama)}</span><span>${waktuBaca(q)} menit baca</span>${v.terbit ? '' : '<span class="badge plain">Draf</span>'}</div></header>
      <figure class="baca-fig">${visualHTML(q, 'besar').replace('<canvas ', '<canvas data-rasio="0.56" ')}</figure>
      ${q.rumus ? `<div class="tex-wadah">${texHTML(q.rumus, true)}</div>` : ''}<div class="prose baca-isi">${isi.html || '<p class="muted">Belum ada isi.</p>'}</div></article>`;
    const cv = prA.querySelector('.baca-fig canvas'); if (cv) gambarPos(cv, q);
    isi.gambar.forEach(g => { const c = prA.querySelector(`canvas[data-pos="${g.id}"]`); if (c) gambarPos(c, g); }); renderTex(prA); };
  d.el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; d.el.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    f.hidden = mode !== 'tulis'; prA.hidden = mode === 'tulis'; if (mode !== 'tulis') pratinjau(); });

  const simpan = async e => {
    e && e.preventDefault();
    if (mode !== 'tulis') d.el.querySelector('[data-mode=tulis]').click();
    f.querySelectorAll('.err').forEach(x => { x.hidden = true; }); f.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    const v = readForm(f), { o, err } = bacaParam(wadahP, jenis);
    const salah = (sel, m, root = f) => { const fd = root.querySelector(`[data-f="${sel}"]`); if (fd) { const e2 = fd.querySelector('.err'); e2.textContent = m; e2.hidden = false; const i = fd.querySelector('input,textarea,select'); i && i.setAttribute('aria-invalid', 'true'); } };
    if (!v.judul) salah('judul', 'Isi judul.');
    if (err.length) { f.querySelector('.pos-sampul').open = true; err.forEach(([k, m]) => salah('p_' + k, m)); }
    const fl = f.querySelector('[name=file]') && f.querySelector('[name=file]').files[0];
    if (fl && fl.size > 3 * 1024 * 1024) salah('file', 'Ukuran gambar maksimal 3 MB.');
    let url = jenis === 'gambar' ? (v.gambar_url || (p && p.gambar === 'gambar' ? p.gambar_url : '')) : null;
    if (jenis === 'gambar' && !fl && !safeUrl(url)) { f.querySelector('.pos-sampul').open = true; salah('gambar_url', 'Unggah gambar atau isi tautan https://.'); }
    blok.forEach((b, i) => { const el = list.querySelector(`[data-i="${i}"]`);
      if (b.t === 'model') bacaParam(el.querySelector('[data-mparam]'), b.gambar).err.forEach(([k, m]) => salah(`b${i}_${k}`, m, el));
      if (b.t === 'foto' && !foto.get(i) && b.url && !safeUrl(b.url)) { const u = el.querySelector('[data-k=url]'); u.setAttribute('aria-invalid', 'true'); toast('Tautan gambar harus diawali https://', 'bad'); } });
    const pertama = f.querySelector('[aria-invalid="true"]'); if (pertama) { pertama.focus(); pertama.scrollIntoView({ block: 'center' }); return; }
    const b = d.el.querySelector('[data-simpan]'); b.disabled = true; b.textContent = 'Menyimpan…';
    try {
      const unggah = async file => { const path = `pos/${Date.now()}-${file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').slice(-60)}`;
        const up = await sb.storage.from('berkas').upload(path, file, { upsert: false, contentType: file.type }); if (up.error) throw up.error;
        return sb.storage.from('berkas').getPublicUrl(path).data.publicUrl; };
      try { if (jenis === 'gambar' && fl) url = await unggah(fl); for (const [i, file] of foto) blok[i].url = await unggah(file); }
      catch (x) { return gagal(x, 'Gambar gagal diunggah.'); }
      const bersih = blok.map(x => { const { _pratinjau, _t, ...r } = x; return r; }).filter(x => x.t === 'pemisah' || x.t === 'model' || x.teks || x.tex || x.url);
      const isi = { judul: v.judul, kategori: v.kategori || null, ringkas: v.ringkas || null, rumus: v.rumus || null, blok: bersih, isi: teksDariBlok(bersih) || null, gambar: jenis,
        param: jenis === 'gambar' ? {} : o, gambar_url: jenis === 'gambar' ? url : null, terbit: !!v.terbit, tampil_depan: !!v.depan, urutan: +v.urutan || 0, diubah: new Date().toISOString() };
      let r = p ? await sb.from('pos_matematika').update(isi).eq('id', p.id).select('id') : await sb.from('pos_matematika').insert(isi).select('id');
      if (r.error && /blok/.test(r.error.message || '')) { delete isi.blok; r = p ? await sb.from('pos_matematika').update(isi).eq('id', p.id).select('id') : await sb.from('pos_matematika').insert(isi).select('id'); }
      if (r.error) return gagal(r.error, 'Tulisan gagal disimpan.');
      toast(p ? 'Perubahan disimpan.' : (isi.terbit ? 'Tulisan diterbitkan.' : 'Draf disimpan.')); d.close(); if (objUrl) URL.revokeObjectURL(objUrl); ctx.reload();
    } finally { if (b.isConnected) { b.disabled = false; b.textContent = p ? 'Simpan perubahan' : 'Simpan tulisan'; } }
  };
  f.addEventListener('submit', simpan); d.el.querySelector('[data-simpan]').onclick = simpan;
}
