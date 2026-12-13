// Dosen: tulisan matematika & galeri depan profil
import { S, sb } from '../../data/api.js';
import { esc, safeUrl } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { fmtPY } from '../../lib/format.js';
import { empty, toast, gagal, openDialog, confirmDialog, notice, fieldHTML, readForm } from '../../lib/ui.js';
import { pageHead } from '../../shell.js';
import { JENIS, paramBawaan, gambarPos, visualHTML } from '../../components/galeri.js';
import { compile } from '../../lib/rumus.js';
import { texHTML, renderTex, isiHTML } from '../../lib/tulisan.js';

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
const paramHTML = (jenis, nilai) => {
  const j = JENIS[jenis]; if (!j) return '';
  if (jenis === 'gambar') return `<div class="form-grid">${fieldHTML({ name: 'file', label: 'Unggah gambar (PNG, JPG, SVG, maks. 3 MB)', type: 'file', accept: 'image/png,image/jpeg,image/svg+xml,image/webp', full: true, optional: true })}
    ${fieldHTML({ name: 'gambar_url', label: 'atau tautan gambar', value: nilai.__url || '', full: true, optional: true, placeholder: 'https://…' })}</div>`;
  const v = { ...paramBawaan(jenis), ...nilai };
  return `<div class="form-grid">${j.param.map(([k, lab, , t]) => t === 'cek'
    ? `<div class="full"><label class="check"><input type="checkbox" data-param="${k}" data-tipe="cek"${v[k] !== false && v[k] !== 'false' ? ' checked' : ''}> ${esc(lab)}</label></div>`
    : `<div class="field${t === 'teks' ? ' full' : ''}" data-f="p_${k}"><label for="p_${k}">${esc(lab)}</label><input id="p_${k}" data-param="${k}" data-tipe="${t || 'angka'}" value="${esc(v[k] ?? '')}"${t === 'teks' ? ' class="kode-mat" spellcheck="false" autocomplete="off"' : ' inputmode="decimal"'}><div class="err" hidden></div></div>`).join('')}</div>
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
    if (jenis === 'replikator' || !o[k]) { if (jenis !== 'replikator' && k !== 'f2' && k !== 'f3') err.push([k, 'Isi rumus.']); return; }
    const c = compile(o[k], vars); if (c.error) err.push([k, c.error]); });
  return { o, err };
}

function editor(ctx, p = null) {
  const kat = [...new Set([...(S.pos || []).map(x => x.kategori).filter(Boolean), 'Sistem chaos', 'Optimisasi', 'Teori permainan', 'Persamaan diferensial', 'Kalkulus', 'Aljabar linear'])];
  let jenis = p ? p.gambar : 'fungsi';
  const awalParam = p ? { ...p.param, __url: p.gambar_url } : {};
  const d = openDialog({ title: p ? 'Ubah tulisan' : 'Tulis baru', wide: true, drawer: true,
    body: `<form novalidate class="pos-editor"><div class="pos-kiri">
      <div class="form-grid">
        ${fieldHTML({ name: 'judul', label: 'Judul', value: p?.judul, required: true, full: true })}
        <div class="field" data-f="kategori"><label for="f_kategori">Kategori <span class="muted">(opsional)</span></label><input id="f_kategori" name="kategori" list="dl_kat" value="${esc(p?.kategori || '')}"><datalist id="dl_kat">${kat.map(k => `<option value="${esc(k)}">`).join('')}</datalist></div>
        ${fieldHTML({ name: 'urutan', label: 'Urutan', type: 'number', value: p ? p.urutan : (Math.max(0, ...(S.pos || []).map(x => x.urutan)) + 1), min: 0 })}
        ${fieldHTML({ name: 'ringkas', label: 'Ringkasan (1–2 kalimat, tampil di kartu galeri)', type: 'textarea', rows: 2, value: p?.ringkas, full: true, optional: true })}
        ${fieldHTML({ name: 'rumus', label: 'Rumus utama (LaTeX)', value: p?.rumus, full: true, optional: true, placeholder: '\\dot x = \\sigma (y - x)', hint: 'Contoh: x_{n+1} = r x_n (1 - x_n), \\int_0^1 f(x)\\,dx, \\frac{a}{b}' })}
      </div>
      <h3 class="pos-sub">Gambar</h3>
      <div class="field"><label for="f_gambar">Jenis gambar</label><select id="f_gambar" name="gambar">${Object.entries(JENIS).map(([k, j]) => `<option value="${k}"${k === jenis ? ' selected' : ''}>${esc(j.label)}</option>`).join('')}</select></div>
      <div data-params class="mt-12">${paramHTML(jenis, awalParam)}</div>
      <h3 class="pos-sub">Isi tulisan</h3>
      ${fieldHTML({ name: 'isi', label: 'Isi', type: 'textarea', rows: 10, value: p?.isi, full: true, optional: true, hint: 'Pisahkan paragraf dengan baris kosong. Rumus sebaris: $a^2+b^2=c^2$. Rumus sendiri satu baris: $$...$$. Subjudul: ## Judul. Tebal: **teks**. Daftar: baris diawali "- ".' })}
      <div class="hstack mt-16" style="gap:20px;flex-wrap:wrap"><label class="check"><input type="checkbox" name="terbit"${!p || p.terbit ? ' checked' : ''}> Terbitkan</label>
        <label class="check"><input type="checkbox" name="depan"${!p || p.depan ? ' checked' : ''}> Tampil di galeri depan profil</label></div>
    </div>
    <aside class="pos-kanan" aria-label="Pratinjau"><div class="small muted" style="margin-bottom:8px">Pratinjau kartu galeri</div>
      <figure class="gfig" data-pratinjau></figure>
      <details class="mt-12"><summary class="small">Pratinjau isi</summary><div class="prose small mt-8" data-pr-isi></div></details></aside>
    <button type="submit" hidden></button></form>`,
    foot: `<button class="btn ghost" type="button" data-close>Batal</button><button class="btn" type="button" data-simpan>${p ? 'Simpan perubahan' : 'Simpan tulisan'}</button>` });
  const f = d.el.querySelector('form'), wadahP = f.querySelector('[data-params]'), prev = f.querySelector('[data-pratinjau]'), prIsi = f.querySelector('[data-pr-isi]');
  let objUrl = '', t;
  const kini = () => { const v = readForm(f), { o } = bacaParam(wadahP, jenis);
    const url = jenis === 'gambar' ? (objUrl || v.gambar_url || (p && p.gambar === 'gambar' ? p.gambar_url : '')) : '';
    return { id: 'pratinjau', judul: v.judul || 'Judul tulisan', kategori: v.kategori, ringkas: v.ringkas, rumus: v.rumus, isi: v.isi, gambar: jenis, param: o, gambar_url: url }; };
  const gambarUlang = () => { clearTimeout(t); t = setTimeout(() => { const q = kini();
    prev.innerHTML = `${visualHTML(q)}<figcaption>${q.kategori ? `<span class="gk">${esc(q.kategori)}</span>` : ''}<b>${esc(q.judul)}</b>${q.ringkas ? `<p>${esc(q.ringkas)}</p>` : ''}${q.rumus ? `<span class="gr">${texHTML(q.rumus)}</span>` : ''}</figcaption>`;
    const cv = prev.querySelector('canvas'); if (cv) gambarPos(cv, q); renderTex(prev);
    prIsi.innerHTML = isiHTML(q.isi) || '<p class="muted">Belum ada isi.</p>'; renderTex(prIsi); }, 220); };
  f.gambar.onchange = () => { const lama = bacaParam(wadahP, jenis).o; jenis = f.gambar.value; wadahP.innerHTML = paramHTML(jenis, jenis === (p && p.gambar) ? awalParam : {}); void lama; gambarUlang(); };
  f.addEventListener('input', e => { if (e.target.name === 'file') return; gambarUlang(); });
  f.addEventListener('change', e => { if (e.target.name === 'file') { const fl = e.target.files[0]; if (objUrl) URL.revokeObjectURL(objUrl); objUrl = fl ? URL.createObjectURL(fl) : ''; gambarUlang(); } });
  gambarUlang();
  const simpan = async e => {
    e && e.preventDefault();
    f.querySelectorAll('.err').forEach(x => { x.hidden = true; }); f.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    const v = readForm(f), { o, err } = bacaParam(wadahP, jenis);
    const salah = (sel, m) => { const fd = f.querySelector(`[data-f="${sel}"]`); if (fd) { const e2 = fd.querySelector('.err'); e2.textContent = m; e2.hidden = false; const i = fd.querySelector('input,textarea,select'); i && i.setAttribute('aria-invalid', 'true'); } };
    if (!v.judul) salah('judul', 'Isi judul.');
    err.forEach(([k, m]) => salah('p_' + k, m));
    const fl = f.querySelector('[name=file]') && f.querySelector('[name=file]').files[0];
    if (fl && fl.size > 3 * 1024 * 1024) salah('file', 'Ukuran gambar maksimal 3 MB.');
    let url = jenis === 'gambar' ? (v.gambar_url || (p && p.gambar === 'gambar' ? p.gambar_url : '')) : null;
    if (jenis === 'gambar' && !fl && !safeUrl(url)) salah('gambar_url', 'Unggah gambar atau isi tautan https://.');
    const pertama = f.querySelector('[aria-invalid="true"]'); if (pertama) { pertama.focus(); return; }
    const b = d.el.querySelector('[data-simpan]'); b.disabled = true; b.textContent = 'Menyimpan…';
    try {
      if (jenis === 'gambar' && fl) {
        const path = `pos/${Date.now()}-${fl.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').slice(-60)}`;
        const up = await sb.storage.from('berkas').upload(path, fl, { upsert: false, contentType: fl.type });
        if (up.error) return gagal(up.error, 'Gambar gagal diunggah.');
        url = sb.storage.from('berkas').getPublicUrl(path).data.publicUrl;
      }
      const isi = { judul: v.judul, kategori: v.kategori || null, ringkas: v.ringkas || null, rumus: v.rumus || null, isi: v.isi || null, gambar: jenis,
        param: jenis === 'gambar' ? {} : o, gambar_url: jenis === 'gambar' ? url : null, terbit: !!v.terbit, tampil_depan: !!v.depan, urutan: +v.urutan || 0, diubah: new Date().toISOString() };
      const r = p ? await sb.from('pos_matematika').update(isi).eq('id', p.id).select('id') : await sb.from('pos_matematika').insert(isi).select('id');
      if (r.error) return gagal(r.error, 'Tulisan gagal disimpan.');
      toast(p ? 'Perubahan disimpan.' : (isi.terbit ? 'Tulisan diterbitkan.' : 'Draf disimpan.')); d.close(); if (objUrl) URL.revokeObjectURL(objUrl); ctx.reload();
    } finally { if (b.isConnected) { b.disabled = false; b.textContent = p ? 'Simpan perubahan' : 'Simpan tulisan'; } }
  };
  f.addEventListener('submit', simpan); d.el.querySelector('[data-simpan]').onclick = simpan;
}
