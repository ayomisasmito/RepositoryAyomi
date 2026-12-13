// Profil akademik publik (Fase 8) — hanya menampilkan data yang diisi pemilik di dasbor
import { S, kelasAktif, warnaKelas } from '../../data/api.js';
import { kontur, terapkanTema, gantiTema, temaGelap } from '../../shell.js';
import { esc, safeUrl } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { galeriHTML, gambarGaleri, GALERI_BAWAAN } from '../../components/galeri.js';

const IC = [[/operas|operation/i, 'network'], [/metaheur|heurist/i, 'route'], [/model/i, 'sigma'], [/kontrol|control/i, 'target'], [/komputa|comput/i, 'cpu'], [/optim/i, 'route']];
const icFor = t => (IC.find(([re]) => re.test(t)) || [0, 'wave'])[1];
const arr = v => Array.isArray(v) ? v : [];

export const pubNav = nama => `<header class="pub-nav">
    <a class="brand" href="#/"><span class="brand-mark">∂</span><span class="brand-text"><b>${esc(String(nama).split(',')[0])}</b><span>Matematika</span></span></a>
    <nav class="links" aria-label="Navigasi profil">
      <a class="navsec" href="#/" data-ke="riset">Riset</a><a class="navsec" href="#/" data-ke="publikasi">Publikasi</a><a href="#/tulisan">Tulisan</a>
      <a href="#/mhs">Portal mahasiswa</a>
      <a href="#/dosen">${S.isDosen ? 'Dasbor' : 'Masuk dosen'}</a>
      <button class="iconbtn" data-tema style="color:#fff" aria-label="Ganti tema">${icon(temaGelap() ? 'sun' : 'moon')}</button>
    </nav>
  </header>`;
/** pasang tombol tema & tautan bagian profil (dari halaman mana pun) */
export function ikatPubNav(app, ctx) {
  app.querySelector('.pub-nav [data-tema]').onclick = () => { gantiTema(); ctx.rerender(); };
  app.querySelectorAll('.pub-nav [data-ke]').forEach(a => a.onclick = e => { e.preventDefault(); const id = a.dataset.ke, t = document.getElementById(id);
    if (t) t.scrollIntoView({ behavior: 'smooth' }); else { sessionStorage.setItem('ayomi.ke', id); location.hash = '#/'; } });
}
const sorot = t => esc(t).replace(/(Ayomi Sasmito|A\. Sasmito|A Sasmito|Sasmito, A\.?)/g, '<b>$1</b>');
const rupiah = n => 'Rp' + Number(n).toLocaleString('id-ID');
function hibahHTML(l) {
  return `<div class="hibah">${l.map(x => `<article class="hb"><div class="hb-th">${esc(x.tahun || '')}</div><div>
    <h3>${esc(x.judul)}</h3>
    <p class="hb-m">${x.peran === 'Ketua' ? '<span class="tag gold">Ketua</span>' : '<span class="tag">Anggota</span>'}${x.skema ? `<span>${esc(x.skema)}</span>` : ''}${x.sumber && x.sumber !== 'Internal' ? `<span>${esc(x.sumber)}</span>` : ''}${x.dana ? `<span>${rupiah(x.dana)}</span>` : ''}</p>
    ${x.peran !== 'Ketua' && x.ketua ? `<p class="small muted mt-8">Ketua: ${esc(x.ketua)}</p>` : ''}</div></article>`).join('')}</div>`;
}
function metrikHTML(m, kontak) {
  if (!m) return '';
  const it = [['Sitasi', m.gs_sitasi, 'Google Scholar'], ['h-index', m.gs_h, 'Google Scholar'], ['Dokumen', m.scopus_dokumen, 'Scopus'], ['h-index', m.scopus_h, 'Scopus'], ['Skor', m.sinta_skor, 'SINTA']].filter(x => x[1] != null && x[1] !== '');
  if (!it.length) return '';
  const tautan = [['scholar', 'Google Scholar'], ['sinta', 'SINTA']].filter(([k]) => safeUrl(kontak[k])).map(([k, l]) => `<a href="${esc(safeUrl(kontak[k]))}" target="_blank" rel="noopener">${l}</a>`).join(' dan ');
  return `<div class="metrik">${it.map(([k, v, s]) => `<div><b>${esc(v)}</b><span>${k}</span><small>${s}</small></div>`).join('')}</div>
    <p class="small muted" style="margin:-6px 0 18px">${m.per ? `Per ${esc(m.per)}. ` : ''}Profil lengkap: ${tautan || 'SINTA dan Google Scholar'}.</p>`;
}

export default async function profil(app, ctx) {
  const p = S.profil || {}, nama = S.dosen.nama, kontak = p.kontak || {};
  const minat = arr(p.minat_riset), pend = arr(p.pendidikan), ajar = arr(p.pengajaran), proyek = arr(p.proyek);
  const pubs = S.publikasi.slice().sort((a, b) => (b.tahun || 0) - (a.tahun || 0) || (a.urutan || 0) - (b.urutan || 0));
  const kursus = kelasAktif(), hb = S.hibah || [], penelitian = hb.filter(x => x.jenis === 'Penelitian'), pengabdian = hb.filter(x => x.jenis === 'Pengabdian');
  const galeri = S.pos === null ? GALERI_BAWAAN : (S.pos || []).filter(x => x.terbit && x.depan).slice(0, 8);
  const sec = [['tentang', 'Tentang', true], ['pendidikan', 'Pendidikan', pend.length], ['pengajaran', 'Pengajaran', ajar.length || kursus.length],
    ['riset', 'Minat riset', minat.length], ['publikasi', 'Publikasi', true], ['penelitian', 'Penelitian & hibah', penelitian.length], ['pengabdian', 'Pengabdian', pengabdian.length], ['proyek', 'Proyek riset', proyek.length],
    ['sumber', 'Sumber belajar', kursus.length], ['kolaborasi', 'Kolaborasi', !!p.kolaborasi], ['kontak', 'Kontak', true]].filter(x => x[2]);
  app.className = '';
  app.innerHTML = `<div class="pub">
  ${pubNav(nama)}
  <section class="hero"><div class="hero-inner">
    <div>
      <h1>${esc(nama)}</h1>
      <p class="role">${esc(p.jabatan || (S.dosen.prodi ? 'Dosen ' + S.dosen.prodi : 'Dosen Matematika'))}</p>
      ${p.institusi ? `<p class="inst">${esc(p.institusi)}</p>` : ''}
      ${minat.length ? `<div class="interests" aria-label="Minat riset">${minat.map(m => `<span>${esc(m)}</span>`).join('')}</div>` : ''}
      <div class="cta"><a class="btn gold" href="#/mhs">${icon('cap')}Portal mahasiswa</a><a class="btn ghost" href="#publikasi" data-scroll>${icon('book')}Publikasi</a></div>
    </div>
    <div>${kontur()}</div>
  </div></section>
  ${galeri.length ? galeriHTML(galeri) : ''}
  <div class="pub-body">
    <nav class="toc" aria-label="Isi halaman">${sec.map(([id, l]) => `<a href="#${id}" data-scroll data-toc="${id}">${l}</a>`).join('')}</nav>
    <div>
      <section class="sec" id="tentang"><h2>Tentang</h2>
        <div class="prose">${p.tentang ? p.tentang.split(/\n{2,}/).map(x => `<p>${esc(x)}</p>`).join('') : `<p>${esc(nama)} adalah dosen ${esc(S.dosen.prodi || 'matematika')}.</p>`}</div></section>
      ${pend.length ? `<section class="sec" id="pendidikan"><h2>Pendidikan</h2><div class="timeline">${pend.map(x => `<div class="ti"><b>${esc(x.jenjang || '')}</b><span>${esc(x.institusi || '')}${x.tahun ? `, ${esc(x.tahun)}` : ''}</span>${x.catatan ? `<span>${esc(x.catatan)}</span>` : ''}</div>`).join('')}</div></section>` : ''}
      ${ajar.length || kursus.length ? `<section class="sec" id="pengajaran"><h2>Pengajaran</h2>
        ${ajar.length ? `<p class="muted" style="margin-bottom:12px">Mata kuliah yang diampu</p><div class="pills">${ajar.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
        ${kursus.length ? `<p class="muted" style="margin:${ajar.length ? '22px' : '0'} 0 12px">Semester ini</p><div class="pills">${kursus.map(k => `<span><span class="dot" style="background:${warnaKelas(k)};margin-right:6px"></span>${esc(k.nama)}</span>`).join('')}</div>` : ''}</section>` : ''}
      ${minat.length ? `<section class="sec" id="riset"><h2>Minat riset</h2><div class="interest-grid">${minat.map(m => `<div class="panel interest"><span class="ic">${icon(icFor(m))}</span><b style="font-family:var(--f-head);font-size:15px;line-height:1.35">${esc(m)}</b></div>`).join('')}</div></section>` : ''}
      <section class="sec" id="publikasi"><div class="between" style="margin-bottom:18px"><h2>Publikasi</h2>${pubs.length > 4 ? `<div class="seg" role="group" aria-label="Filter jenis">${['Semua', ...new Set(pubs.map(x => x.jenis))].map((j, i) => `<button data-pj="${esc(j)}" aria-pressed="${!i}">${esc(j)}</button>`).join('')}</div>` : ''}</div>
        ${metrikHTML(p.metrik, kontak)}
        ${pubs.length ? `<div class="pubs">${pubs.map(x => { const doi = String(x.doi || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, ''), link = safeUrl(x.tautan);
          return `<article class="panel pubcard" data-jenis="${esc(x.jenis)}"><div class="yr">${esc(x.tahun || '')}</div><div>
            <h3>${esc(x.judul)}</h3><p class="au">${sorot(x.penulis)}</p>${x.venue ? `<p class="ve">${esc(x.venue)}</p>` : ''}
            ${x.abstrak ? `<details><summary>Abstrak</summary><p class="mt-8 prose">${esc(x.abstrak)}</p></details>` : ''}
            <div class="links">${doi ? `<a href="https://doi.org/${encodeURI(doi)}" target="_blank" rel="noopener">DOI ${esc(doi)}</a>` : ''}${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">Baca publikasi</a>` : ''}<span class="tag">${esc(x.jenis)}</span>${x.indeks ? `<span class="tag gold">${esc(x.indeks)}</span>` : ''}${x.sitasi ? `<span class="small muted">${x.sitasi} sitasi</span>` : ''}</div></div></article>`; }).join('')}</div>`
          : `<div class="panel">${`<div class="empty"><div class="em-ico">${icon('book')}</div><b>Daftar publikasi sedang disusun</b><p>Publikasi akan tampil di sini setelah diperbarui.</p></div>`}</div>`}</section>
      ${penelitian.length ? `<section class="sec" id="penelitian"><h2>Penelitian &amp; hibah</h2>${hibahHTML(penelitian)}</section>` : ''}
      ${pengabdian.length ? `<section class="sec" id="pengabdian"><h2>Pengabdian kepada masyarakat</h2>${hibahHTML(pengabdian)}</section>` : ''}
      ${proyek.length ? `<section class="sec" id="proyek"><h2>Proyek riset</h2><div class="grid auto">${proyek.map(x => `<div class="panel" style="padding:18px 20px"><h3>${esc(x.judul || '')}</h3>${x.periode ? `<p class="small muted mt-8">${esc(x.periode)}${x.peran ? `, ${esc(x.peran)}` : ''}</p>` : ''}${x.deskripsi ? `<p class="mt-8">${esc(x.deskripsi)}</p>` : ''}${safeUrl(x.tautan) ? `<a class="small mt-8" style="display:inline-block" href="${esc(safeUrl(x.tautan))}" target="_blank" rel="noopener">Selengkapnya</a>` : ''}</div>`).join('')}</div></section>` : ''}
      ${kursus.length ? `<section class="sec" id="sumber"><h2>Sumber belajar</h2><p class="muted" style="margin-bottom:16px;max-width:64ch">Materi, tugas, dan jadwal setiap mata kuliah tersedia di portal mahasiswa.</p>
        <div class="grid auto">${kursus.map(k => `<a class="panel course" href="#/mhs/kursus/${k.id}" style="--c:${warnaKelas(k)}"><span class="stripe"></span><div class="body"><span class="code">${esc(k.kode)}</span><h3>${esc(k.nama)}</h3></div><div class="foot"><span>${icon('folder')}${S.berkas.filter(b => b.kelasId === k.id).length} materi</span></div></a>`).join('')}</div></section>` : ''}
      ${p.kolaborasi ? `<section class="sec" id="kolaborasi"><h2>Kolaborasi</h2><div class="prose">${p.kolaborasi.split(/\n{2,}/).map(x => `<p>${esc(x)}</p>`).join('')}</div></section>` : ''}
      <section class="sec" id="kontak"><h2>Kontak</h2><div class="grid auto">
        ${kontak.email ? `<a class="panel interest" href="mailto:${esc(kontak.email)}" style="text-decoration:none;color:inherit"><span class="ic">${icon('mail')}</span><span><b>Email</b><br><span class="muted small">${esc(kontak.email)}</span></span></a>` : ''}
        ${[['scholar', 'Google Scholar'], ['sinta', 'SINTA'], ['orcid', 'ORCID'], ['scopus', 'Scopus'], ['linkedin', 'LinkedIn'], ['researchgate', 'ResearchGate']].filter(([k]) => safeUrl(kontak[k])).map(([k, l]) => `<a class="panel interest" href="${esc(safeUrl(kontak[k]))}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><span class="ic">${icon('external')}</span><span><b>${l}</b><br><span class="muted small">Buka profil</span></span></a>`).join('')}
        <a class="panel interest" href="#/mhs/bimbingan" style="text-decoration:none;color:inherit"><span class="ic">${icon('users')}</span><span><b>Bimbingan mahasiswa</b><br><span class="muted small">Ajukan lewat portal</span></span></a>
      </div></section>
    </div>
  </div>
  <footer class="pub-foot">${esc(nama)}${p.institusi ? `, ${esc(p.institusi)}` : ''}</footer></div>`;
  app.querySelectorAll('[data-scroll]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(a.getAttribute('href').slice(1)); t && t.scrollIntoView({ behavior: 'smooth' }); }));
  gambarGaleri(app, galeri);
  ikatPubNav(app, ctx);
  const ke = sessionStorage.getItem('ayomi.ke'); if (ke) { sessionStorage.removeItem('ayomi.ke'); const t = document.getElementById(ke); t && setTimeout(() => t.scrollIntoView(), 60); }
  app.querySelectorAll('[data-pj]').forEach(b => b.onclick = () => {
    app.querySelectorAll('[data-pj]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    app.querySelectorAll('.pubcard').forEach(c => c.hidden = b.dataset.pj !== 'Semua' && c.dataset.jenis !== b.dataset.pj);
  });
  // sorot isi halaman yang sedang dibaca
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) app.querySelectorAll('[data-toc]').forEach(a => a.classList.toggle('on', a.dataset.toc === e.target.id)); }), { rootMargin: '-40% 0px -55% 0px' });
    app.querySelectorAll('.sec').forEach(s => io.observe(s));
  }
}
