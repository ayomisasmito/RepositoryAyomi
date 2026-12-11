// Kerangka aplikasi: sidebar, topbar, tema, layar masuk dosen, kartu masuk mahasiswa
import { S, masukDosen, masukMhs, keluarDosen, keluarMhs, gantiKodeMhs, mintaKodeBaru } from './data/api.js';
import { esc, inisial, store } from './lib/dom.js';
import { icon } from './lib/icons.js';
import { toast, gagal, openDialog, openForm, notice } from './lib/ui.js';

export const NAV = {
  mhs: [
    ['', 'Ringkasan', 'home'], ['kursus', 'Mata kuliah', 'book'], ['jadwal', 'Jadwal', 'calendar'],
    ['pengumuman', 'Pengumuman', 'megaphone'], ['materi', 'Materi', 'folder'], ['tugas', 'Tugas', 'clipboard'],
    ['nilai', 'Nilai', 'award'], ['bimbingan', 'Bimbingan', 'users'], ['keaktifan', 'Keaktifan', 'trophy']
  ],
  dosen: [
    ['', 'Ringkasan', 'home'], ['bimbingan', 'Bimbingan', 'users'], ['kalender', 'Kalender & jadwal', 'calendar'],
    ['kursus', 'Mata kuliah', 'book'], ['pengumuman', 'Pengumuman', 'megaphone'], ['materi', 'Materi', 'folder'],
    ['nilai', 'Nilai', 'award'], ['keaktifan', 'Keaktifan', 'trophy'], ['laporan', 'Laporan', 'chart'], ['pengaturan', 'Pengaturan', 'settings']
  ]
};

/* ---------- tema ---------- */
export function terapkanTema(t = store.get('ayomi.tema')) {
  if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
}
export const temaGelap = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
export function gantiTema() { const t = temaGelap() ? 'light' : 'dark'; store.set('ayomi.tema', t); terapkanTema(t); }
const temaBtn = () => `<button class="iconbtn" data-tema aria-label="${temaGelap() ? 'Mode terang' : 'Mode gelap'}" title="${temaGelap() ? 'Mode terang' : 'Mode gelap'}">${icon(temaGelap() ? 'sun' : 'moon')}</button>`;

/**
 * Bangun kerangka dan kembalikan elemen konten.
 * role: 'mhs' | 'dosen'; key: kunci nav aktif; crumbs: [[label, href]]
 */
export function shell(role, key, crumbs, ctx) {
  const app = document.getElementById('app');
  const pending = role === 'dosen' ? S.bimbingan.filter(b => b.status === 'menunggu').length : 0;
  const mintaKode = role === 'dosen' ? (S.permintaanKode || []).filter(x => x.status === 'menunggu').length : 0;
  const base = role === 'dosen' ? '#/dosen' : '#/mhs';
  const nav = NAV[role].map(([k, l, ic]) => `<a href="${base}${k ? '/' + k : ''}"${k === key ? ' aria-current="page"' : ''}>${icon(ic)}<span>${l}</span>${k === 'bimbingan' && pending ? `<span class="badge-count" aria-label="${pending} menunggu">${pending}</span>` : ''}${k === 'pengaturan' && mintaKode ? `<span class="badge-count" aria-label="${mintaKode} permintaan kode">${mintaKode}</span>` : ''}</a>`).join('');
  const who = role === 'dosen'
    ? `<div class="who"><span class="avatar">${esc(inisial(S.dosen.nama))}</span><div class="who-text"><b>${esc(S.dosen.nama)}</b><span>Dosen</span></div></div>
       <a class="side-link" href="#/mhs">${icon('eye')}Lihat sebagai mahasiswa</a>
       <a class="side-link" href="#/">${icon('globe')}Profil publik</a>
       <button class="side-link" data-keluar-dosen>${icon('logout')}Keluar</button>`
    : (S.mhs
      ? `<div class="who"><span class="avatar">${esc(inisial(S.mhs.nama))}</span><div class="who-text"><b>${esc(S.mhs.nama)}</b><span>${esc(S.mhs.nim)}</span></div></div>
         <button class="side-link" data-ganti-kode>${icon('key')}Ganti kode pribadi</button>
         <a class="side-link" href="#/">${icon('globe')}Profil dosen</a>
         <button class="side-link" data-keluar-mhs>${icon('logout')}Keluar</button>`
      : `<button class="side-link" data-masuk-mhs>${icon('login')}Masuk mahasiswa</button>
         <a class="side-link" href="#/">${icon('globe')}Profil dosen</a>
         ${S.isDosen ? `<a class="side-link" href="#/dosen">${icon('settings')}Kembali ke dasbor dosen</a>` : `<a class="side-link" href="#/dosen">${icon('key')}Masuk dosen</a>`}`);
  app.className = '';
  app.innerHTML = `<div class="app" id="appShell">
    <aside class="sidebar" id="sidebar" aria-label="Navigasi utama">
      <a class="brand" href="${base}"><span class="brand-mark">∂</span><span class="brand-text"><b>Ayomi Academic</b><span>${role === 'dosen' ? 'Dasbor dosen' : 'Portal mahasiswa'}</span></span></a>
      <nav class="nav">${nav}</nav>
      <div class="sidebar-foot">${who}</div>
    </aside>
    <div class="main">
      <header class="topbar">
        <button class="iconbtn menu-btn" data-menu aria-label="Buka menu" aria-controls="sidebar" aria-expanded="false">${icon('menu')}</button>
        <nav class="crumbs" aria-label="Jejak halaman">${crumbs.map(([l, h], i) => h && i < crumbs.length - 1 ? `<a href="${h}">${esc(l)}</a><span aria-hidden="true">/</span>` : `<span>${esc(l)}</span>`).join('')}</nav>
        <div class="topbar-actions">${temaBtn()}${role === 'mhs' && !S.mhs ? `<button class="btn sm" data-masuk-mhs>${icon('login')}Masuk</button>` : ''}</div>
      </header>
      <main class="content" id="content" tabindex="-1"></main>
    </div></div>`;
  const shellEl = app.querySelector('#appShell');
  const tutupNav = () => { shellEl.classList.remove('nav-open'); app.querySelector('.scrim')?.remove(); app.querySelector('[data-menu]').setAttribute('aria-expanded', 'false'); };
  app.querySelector('[data-menu]').onclick = () => {
    shellEl.classList.add('nav-open'); app.querySelector('[data-menu]').setAttribute('aria-expanded', 'true');
    const sc = document.createElement('div'); sc.className = 'scrim'; sc.onclick = tutupNav; shellEl.appendChild(sc);
    app.querySelector('.nav a')?.focus();
  };
  app.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', tutupNav));
  app.querySelector('[data-tema]').onclick = () => { gantiTema(); ctx.rerender(); };
  app.querySelectorAll('[data-masuk-mhs]').forEach(b => b.onclick = () => dialogMasukMhs(ctx));
  const gk = app.querySelector('[data-ganti-kode]'); if (gk) gk.onclick = () => { tutupNav(); dialogGantiKode(); };
  const km = app.querySelector('[data-keluar-mhs]'); if (km) km.onclick = () => { keluarMhs(); toast('Kamu sudah keluar.', 'info'); ctx.rerender(); };
  const kd = app.querySelector('[data-keluar-dosen]'); if (kd) kd.onclick = async () => { await keluarDosen(); toast('Anda sudah keluar.', 'info'); location.hash = '#/'; };
  return app.querySelector('#content');
}

export const pageHead = (title, desc = '', actions = '') =>
  `<div class="page-head"><div><h1>${esc(title)}</h1>${desc ? `<p>${desc}</p>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>`;

/* ---------- seni kontur (dipakai di hero & layar masuk) ---------- */
export function kontur(cls = 'landscape', withPath = true) {
  // f(x,y) = lembah ganda; garis kontur dihitung dengan marching squares sederhana
  const W = 480, H = 410, nx = 60, ny = 52, f = (x, y) => {
    const a = (x - 0.62) ** 2 / 0.05 + (y - 0.42) ** 2 / 0.09, b = (x - 0.27) ** 2 / 0.025 + (y - 0.72) ** 2 / 0.02;
    return 0.9 * (1.2 * (x - 0.6) ** 2 + (y - 0.45) ** 2) - Math.exp(-a) - 0.5 * Math.exp(-b);
  };
  const g = []; for (let j = 0; j <= ny; j++) { g.push([]); for (let i = 0; i <= nx; i++) g[j].push(f(i / nx, j / ny)); }
  const all = g.flat().sort((p, q) => p - q), lv = [0.015, 0.04, 0.08, 0.14, 0.22, 0.32, 0.44, 0.57, 0.71, 0.86].map(q => all[Math.floor(q * (all.length - 1))]);
  let paths = '';
  lv.forEach((L, li) => {
    let d = '';
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const v = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]], p = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], pts = [];
      for (let e = 0; e < 4; e++) { const a = v[e], b = v[(e + 1) % 4]; if ((a - L) * (b - L) < 0) { const t = (L - a) / (b - a), A = p[e], B = p[(e + 1) % 4];
        pts.push([(A[0] + t * (B[0] - A[0])) / nx * W, (A[1] + t * (B[1] - A[1])) / ny * H]); } }
      if (pts.length >= 2) d += `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}L${pts[1][0].toFixed(1)} ${pts[1][1].toFixed(1)}`;
      if (pts.length === 4) d += `M${pts[2][0].toFixed(1)} ${pts[2][1].toFixed(1)}L${pts[3][0].toFixed(1)} ${pts[3][1].toFixed(1)}`;
    }
    paths += `<path class="iso${li < 3 ? ' hi' : ''}" d="${d}"/>`;
  });
  let path = '';
  if (withPath) { // jalur turun gradien (dengan sedikit momentum) menuju minimum global
    let x = 0.06, y = 0.08, vx = 0, vy = 0; const pts = [[x, y]], h = 1e-4;
    for (let s = 0; s < 160; s++) {
      const gx = (f(x + h, y) - f(x - h, y)) / (2 * h), gy = (f(x, y + h) - f(x, y - h)) / (2 * h);
      vx = 0.8 * vx - 0.0045 * gx; vy = 0.8 * vy - 0.0045 * gy; x += vx; y += vy; if (s % 3 === 0) pts.push([x, y]);
    }
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot((pts[i][0] - pts[i - 1][0]) * W, (pts[i][1] - pts[i - 1][1]) * H);
    const dd = pts.map((p, i) => (i ? 'L' : 'M') + (p[0] * W).toFixed(1) + ' ' + (p[1] * H).toFixed(1)).join('');
    const e = pts[pts.length - 1];
    path = `<path class="path" style="--len:${Math.ceil(len)}" d="${dd}"/><circle class="pt" cx="${(pts[0][0] * W).toFixed(1)}" cy="${(pts[0][1] * H).toFixed(1)}" r="4"/>
      <circle class="opt" cx="${(e[0] * W).toFixed(1)}" cy="${(e[1] * H).toFixed(1)}" r="7"/><text class="opt-label" x="${(e[0] * W + 14).toFixed(1)}" y="${(e[1] * H + 4).toFixed(1)}">x*</text>`;
  }
  return `<svg class="${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plot kontur fungsi dengan jalur optimisasi menuju titik minimum">${paths}${path}</svg>`;
}

/* ---------- layar masuk dosen ---------- */
export function gateDosen(ctx) {
  const app = document.getElementById('app'); app.className = '';
  app.innerHTML = `<div class="gate">
    <div class="gate-art">${kontur('landscape bg', false)}
      <a class="brand" href="#/" style="padding:0"><span class="brand-mark">∂</span><span class="brand-text"><b>Ayomi Academic</b><span>Dasbor dosen</span></span></a>
      <div><h2>Kelola bimbingan, kelas, dan nilai di satu tempat.</h2><p>Masuk dengan akun dosen yang terdaftar di Supabase. Mahasiswa tidak memerlukan halaman ini.</p></div>
      <span class="small" style="color:#8FA4BF">Data dilindungi Row Level Security.</span></div>
    <div class="gate-form"><form class="gate-card" novalidate>
      <h1>Masuk dosen</h1><p class="muted mt-8">${esc(S.dosen.nama)}</p>
      <div class="field mt-24" data-f="sandi"><label for="sandi">Kata sandi</label>
        <input id="sandi" name="sandi" type="password" autocomplete="current-password" required><div class="err" hidden></div></div>
      <div class="form-actions"><button class="btn" type="submit" style="flex:1">Masuk</button></div>
      <p class="small mt-16 hstack" style="gap:16px"><a href="#/mhs">Saya mahasiswa</a><a href="#/">Kembali ke profil</a></p>
    </form></div></div>`;
  const form = app.querySelector('form'), inp = form.querySelector('#sandi'), err = form.querySelector('.err'), btn = form.querySelector('button');
  setTimeout(() => inp.focus(), 30);
  form.onsubmit = async e => {
    e.preventDefault(); err.hidden = true;
    if (!inp.value) { err.textContent = 'Isi kata sandi.'; err.hidden = false; return; }
    btn.disabled = true; btn.textContent = 'Memeriksa…';
    try { await masukDosen(inp.value); toast('Selamat datang kembali.'); ctx.rerender(); }
    catch (x) { err.textContent = /Invalid login/i.test(x.message || '') ? 'Kata sandi salah.' : 'Gagal masuk: ' + (x.message || 'coba lagi.'); err.hidden = false; inp.select(); }
    finally { if (btn.isConnected) { btn.disabled = false; btn.textContent = 'Masuk'; } }
  };
}

/* ---------- masuk mahasiswa ---------- */
const formMhsHTML = (pre = '') => `
  <div class="form-grid">
    <div class="field" data-f="nim"><label for="${pre}nim">NIM</label><input id="${pre}nim" name="nim" inputmode="numeric" autocomplete="username" required><div class="err" hidden></div></div>
    <div class="field" data-f="kode"><label for="${pre}kode">Kode pribadi</label><input id="${pre}kode" name="kode" autocomplete="current-password" style="text-transform:uppercase;letter-spacing:.12em" required><div class="err" hidden></div></div>
  </div>
  <label class="check mt-12"><input type="checkbox" name="ingat"> Ingat saya di perangkat ini</label>
  <p class="small muted mt-8">Kode pribadi dibagikan dosen. Jangan berikan kodemu kepada teman. <button type="button" class="linkbtn" data-lupa>Lupa kode pribadi?</button></p>`;
async function prosesMasuk(root, ctx, after) {
  const nim = root.querySelector('[name=nim]').value.trim(), kode = root.querySelector('[name=kode]').value.trim(), ingat = root.querySelector('[name=ingat]').checked;
  const e1 = root.querySelector('[data-f=nim] .err'), e2 = root.querySelector('[data-f=kode] .err'); e1.hidden = e2.hidden = true;
  if (!nim) { e1.textContent = 'Isi NIM.'; e1.hidden = false; return false; }
  if (!kode) { e2.textContent = 'Isi kode pribadi.'; e2.hidden = false; return false; }
  try {
    const ok = await masukMhs(nim, kode, ingat);
    if (!ok) { e2.textContent = 'NIM atau kode pribadi tidak cocok.'; e2.hidden = false; return false; }
    toast(`Halo, ${S.mhs.nama.split(' ')[0]}!`); after && after(); ctx.rerender(); return true;
  } catch (x) { gagal(x, 'Gagal masuk.'); return false; }
}
export function dialogMasukMhs(ctx) {
  const d = openDialog({ title: 'Masuk mahasiswa', body: `<form novalidate>${formMhsHTML('d_')}<button hidden></button></form>`,
    foot: `<button class="btn ghost" data-close>Batal</button><button class="btn" data-go>Masuk</button>` });
  const go = async e => { e && e.preventDefault(); const b = d.el.querySelector('[data-go]'); b.disabled = true; const ok = await prosesMasuk(d.el, ctx, () => d.close()); if (!ok && b.isConnected) b.disabled = false; };
  d.el.querySelector('form').onsubmit = go; d.el.querySelector('[data-go]').onclick = go;
  d.el.querySelector('[data-lupa]').onclick = () => { const nim = d.el.querySelector('[name=nim]').value.trim(); d.close(); dialogLupaKode(nim); };
}
export function kartuMasukMhs(judul = 'Masuk untuk melihat data pribadimu', teks = 'Nilai, poin keaktifan, dan status bimbingan hanya bisa dibuka dengan NIM dan kode pribadi.') {
  return `<section class="panel" data-login-card><div class="panel-body" style="max-width:560px">
    <h3>${esc(judul)}</h3><p class="muted mt-8">${esc(teks)}</p>
    <form class="mt-16" novalidate>${formMhsHTML('c_')}<div class="form-actions"><button class="btn" type="submit">${icon('login')}Masuk</button></div></form></div></section>`;
}
export function ikatKartuMasuk(root, ctx) {
  root.querySelectorAll('[data-login-card] form').forEach(f => {
    f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('button[type=submit]'); b.disabled = true; const ok = await prosesMasuk(f, ctx); if (!ok && b.isConnected) b.disabled = false; };
    f.querySelector('[data-lupa]').onclick = () => dialogLupaKode(f.querySelector('[name=nim]').value.trim());
  });
}

/* ---------- lupa & ganti kode pribadi ---------- */
export function dialogLupaKode(nim = '') {
  openForm({
    title: 'Minta kode pribadi baru', submit: 'Kirim permintaan', drawer: false,
    intro: 'Dosen akan membuat kode baru dan mengirimkannya ke kontak yang kamu tulis. Kode lama otomatis tidak berlaku.',
    fields: [{ name: 'nim', label: 'NIM', value: nim, required: true },
      { name: 'nama', label: 'Nama lengkap', required: true },
      { name: 'kontak', label: 'Nomor WhatsApp atau email', full: true, required: true, placeholder: '08xxxxxxxxxx atau nama@student.pmbs.ac.id', hint: 'Dipakai dosen untuk mengirim kode baru. Tidak ditampilkan kepada siapa pun.' }],
    validate: v => ({ nim: !/^\d{5,20}$/.test(v.nim || '') && 'Isi NIM dengan angka saja.', nama: (v.nama || '').length < 3 && 'Isi nama lengkap.',
      kontak: !(v.kontak || '').trim() ? 'Isi nomor WhatsApp atau email.' : !/^(\+?\d[\d\s-]{7,18}|[^@\s]+@[^@\s]+\.[^@\s]+)$/.test(v.kontak.trim()) && 'Tulis nomor WhatsApp atau email yang valid.' }),
    onSubmit: async v => {
      try { await mintaKodeBaru(v.nim, v.nama, v.kontak.trim()); }
      catch (x) { gagal(x, 'Permintaan belum terkirim.'); return false; }
      openDialog({ title: 'Permintaan terkirim', body: notice('Jika NIM-mu terdaftar, dosen akan mengirim kode baru ke kontakmu. Biasanya dalam 1–2 hari kerja. Kalau mendesak, sebutkan NIM-mu saat menghubungi dosen.', 'ok'),
        foot: '<button class="btn" data-close>Mengerti</button>' });
    }
  });
}
function dialogGantiKode() {
  if (!S.mhs) return;
  openForm({
    title: 'Ganti kode pribadi', submit: 'Simpan kode baru', drawer: false,
    intro: 'Pilih kode yang mudah kamu ingat tetapi sulit ditebak teman. 6–20 karakter huruf dan angka, tanpa spasi.',
    fields: [{ name: 'baru', label: 'Kode baru', required: true, full: true, auto: 'new-password' }, { name: 'ulang', label: 'Ketik ulang kode baru', required: true, full: true, auto: 'new-password' }],
    validate: v => { const b = (v.baru || '').trim().toUpperCase(); return {
      baru: !/^[A-Z0-9]{6,20}$/.test(b) && 'Gunakan 6–20 huruf atau angka, tanpa spasi.',
      ulang: b !== (v.ulang || '').trim().toUpperCase() && 'Kedua kode belum sama.' }; },
    onSubmit: async v => {
      try { await gantiKodeMhs(v.baru.trim().toUpperCase()); }
      catch (x) { gagal(x, 'Kode belum berubah.'); return false; }
      toast('Kode pribadi diganti. Pakai kode baru saat masuk berikutnya.');
    }
  });
}
