// Tulisan matematika (publik): daftar & halaman baca
import { S } from '../../data/api.js';
import { esc } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { fmtPY } from '../../lib/format.js';
import { texHTML, renderTex } from '../../lib/tulisan.js';
import { visualHTML, gambarGaleri, GALERI_BAWAAN, JENIS, paramBawaan } from '../../components/galeri.js';
import { pubNav, ikatPubNav } from './profil.js';
import { isiArtikel, waktuBaca } from '../../components/artikel.js';
import { toast } from '../../lib/ui.js';

const terbit = () => S.pos === null ? GALERI_BAWAAN : (S.pos || []).filter(p => p.terbit);
const kaki = nama => `<footer class="pub-foot">${esc(nama)}${S.profil && S.profil.institusi ? `, ${esc(S.profil.institusi)}` : ''}</footer>`;

export async function daftar(app, ctx) {
  const l = terbit(), nama = S.dosen.nama, kat = [...new Set(l.map(p => p.kategori).filter(Boolean))];
  app.className = '';
  app.innerHTML = `<div class="pub">${pubNav(nama)}
    <main class="tulisan-wrap" id="content" tabindex="-1">
      <header class="tulisan-head"><h1>Tulisan matematika</h1><p>Catatan singkat tentang model, algoritma, dan ide matematika di balik riset dan perkuliahan. Gambar di setiap tulisan dihitung langsung di peramban Anda.</p>
        ${kat.length > 1 ? `<div class="seg mt-16" role="group" aria-label="Kategori">${['Semua', ...kat].map((k, i) => `<button data-k="${esc(k)}" aria-pressed="${!i}">${esc(k)}</button>`).join('')}</div>` : ''}</header>
      ${l.length ? `<div class="galeri-grid tulisan-grid">${l.map((p, i) => `<figure class="gfig${i === 0 ? ' sorotan' : ''}" data-kat="${esc(p.kategori)}">
        ${p.id ? `<a class="glink" href="#/tulisan/${esc(p.id)}" tabindex="-1" aria-hidden="true">` : ''}${visualHTML(p)}${p.id ? '</a>' : ''}
        <figcaption>${p.kategori ? `<span class="gk">${esc(p.kategori)}</span>` : ''}<b>${p.id ? `<a href="#/tulisan/${esc(p.id)}">${esc(p.judul)}</a>` : esc(p.judul)}</b>${p.ringkas ? `<p>${esc(p.ringkas)}</p>` : ''}<span class="small muted mt-8">${p.dibuat ? fmtPY(String(p.dibuat).slice(0, 10)) + ', ' : ''}${waktuBaca(p)} menit baca</span>${i === 0 && p.id ? `<a class="btn sm mt-12" href="#/tulisan/${esc(p.id)}" style="align-self:flex-start">Baca tulisan</a>` : ''}</figcaption></figure>`).join('')}</div>`
        : `<div class="panel"><div class="empty"><div class="em-ico">${icon('sigma')}</div><b>Belum ada tulisan</b><p>Tulisan akan tampil di sini setelah diterbitkan.</p></div></div>`}
    </main>${kaki(nama)}</div>`;
  ikatPubNav(app, ctx); gambarGaleri(app, l);
  app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    app.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    app.querySelectorAll('.tulisan-grid .gfig').forEach(f => f.hidden = b.dataset.k !== 'Semua' && f.dataset.kat !== b.dataset.k);
  });
  document.title = 'Tulisan matematika | ' + nama.split(',')[0];
}

export async function baca(app, ctx, [id]) {
  const l = terbit(), p = l.find(x => x.id === id) || (S.isDosen && (S.pos || []).find(x => x.id === id)), nama = S.dosen.nama;
  app.className = '';
  if (!p) { app.innerHTML = `<div class="pub">${pubNav(nama)}<main class="tulisan-wrap" id="content"><div class="panel"><div class="empty"><div class="em-ico">${icon('sigma')}</div><b>Tulisan tidak ditemukan</b><p>Mungkin sudah dihapus atau belum diterbitkan.</p><a class="btn mt-16" href="#/tulisan">Lihat semua tulisan</a></div></div></main>${kaki(nama)}</div>`; ikatPubNav(app, ctx); return; }
  const lain = l.filter(x => x.id && x.id !== p.id).slice(0, 3), isi = isiArtikel(p);
  const prm = JENIS[p.gambar] && p.gambar !== 'gambar' ? JENIS[p.gambar].param.map(([k, lab, , t]) => [lab, { ...paramBawaan(p.gambar), ...p.param }[k], t]).filter(([, v, t]) => t !== 'cek' && v !== '' && v != null) : [];
  app.innerHTML = `<div class="pub">${pubNav(nama)}
    <main class="tulisan-wrap baca" id="content" tabindex="-1">
      <a class="small" href="#/tulisan">← Semua tulisan</a>
      ${!p.terbit ? `<div class="mt-16">${'<div class="notice warn"><div>Draf: hanya Anda yang bisa melihat halaman ini.</div></div>'}</div>` : ''}
      <header class="baca-head">${p.kategori ? `<span class="gk">${esc(p.kategori)}</span>` : ''}<h1>${esc(p.judul)}</h1>${p.ringkas ? `<p class="lead">${esc(p.ringkas)}</p>` : ''}
        <div class="baca-meta"><span>${esc(nama)}</span>${p.dibuat ? `<span>${fmtPY(String(p.dibuat).slice(0, 10))}</span>` : ''}<span>${waktuBaca(p)} menit baca</span>
          <button class="linkbtn" data-salin-tautan>Salin tautan</button></div></header>
      <figure class="baca-fig">${visualHTML(p, 'besar').replace('<canvas ', '<canvas data-rasio="0.56" ')}
        ${prm.length ? `<figcaption class="small muted">${JENIS[p.gambar].label}. ${prm.map(([l2, v]) => `${esc(l2)}: ${esc(v)}`).join('; ')}.</figcaption>` : ''}</figure>
      ${p.rumus ? `<div class="tex-wadah">${texHTML(p.rumus, true)}</div>` : ''}
      <div class="prose baca-isi">${isi.html}</div>
      ${lain.length ? `<section class="baca-lain"><h2>Tulisan lain</h2><div class="list">${lain.map(x => `<a class="row" href="#/tulisan/${esc(x.id)}"><div class="main-col"><div class="title">${esc(x.judul)}</div><div class="sub">${x.kategori ? `<span>${esc(x.kategori)}</span>` : ''}</div></div></a>`).join('')}</div></section>` : ''}
    </main>${kaki(nama)}</div>`;
  ikatPubNav(app, ctx); gambarGaleri(app, [p, ...isi.gambar]); renderTex(app);
  app.querySelector('[data-salin-tautan]').onclick = async () => { try { await navigator.clipboard.writeText(location.href); toast('Tautan disalin.'); } catch { toast(location.href, 'info'); } };
  document.title = p.judul + ' | ' + nama.split(',')[0];
}
