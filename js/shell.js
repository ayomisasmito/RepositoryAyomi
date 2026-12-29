// Kerangka aplikasi: sidebar, topbar, tema, layar masuk dosen, kartu masuk mahasiswa
import { S, masukDosen, masukMhs, keluarDosen, keluarMhs, gantiKodeMhs, mintaKodeBaru, statusMhs, daftarMhs, pulihkanKode } from './data/api.js';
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
    ['nilai', 'Nilai', 'award'], ['periksa', 'Periksa AI', 'search'], ['keaktifan', 'Keaktifan', 'trophy'], ['laporan', 'Laporan', 'chart'], ['tulisan', 'Tulisan & galeri', 'sigma'], ['pengaturan', 'Pengaturan', 'settings']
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
  const nav = NAV[role].map(([k, l, ic]) => `<a href="${base}${k ? '/' + k : ''}"${k === key ? ' aria-current="page"' : ''}>${icon(ic)}<span>${l}</span>${k === 'bimbingan' && pending ? `<span class="badge-count" aria-label="${pending} menunggu">${pending}</span>` : ''}${k === 'pengaturan' && mintaKode ? `<span class="badge-count" aria-label="${mintaKode} permintaan reset akses">${mintaKode}</span>` : ''}</a>`).join('');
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
// Alur bertahap: NIM → (kode | buat kode baru | pulihkan) → simpan kode pemulihan.
const KODE_OK = /^[A-Z0-9]{6,20}$/;
const fld = (pre, name, label, { auto = 'off', kode = false, hint = '', value = '', mode = '' } = {}) =>
  `<div class="field" data-f="${name}"><label for="${pre}${name}">${label}</label><input id="${pre}${name}" name="${name}" autocomplete="${auto}"${mode ? ` inputmode="${mode}"` : ''} value="${esc(value)}"${kode ? ' class="kode-in" autocapitalize="characters" spellcheck="false"' : ''}>${hint ? `<div class="hint">${hint}</div>` : ''}<div class="err" hidden></div></div>`;
const salahDi = (root, name, teks) => { const e = root.querySelector(`[data-f=${name}] .err`); e.textContent = teks; e.hidden = false; root.querySelector(`[name=${name}]`).focus(); return false; };
const bersihkan = root => root.querySelectorAll('.err').forEach(e => { e.hidden = true; });

export function alurMasuk(wadah, ctx, { pre = 'm_', selesai } = {}) {
  let nim = '', sapaan = '';
  const tampil = (html, ikat) => { wadah.innerHTML = `<form novalidate>${html}</form>`; const f = wadah.querySelector('form'); ikat(f);
    const i = f.querySelector('input:not([type=checkbox])'); if (i && wadah.closest('.dialog, [data-login-card]') && document.activeElement !== document.body) i.focus(); };
  const kepala = () => `<div class="alur-nim"><span>${sapaan ? `Halo, <b>${esc(sapaan)}</b>` : 'NIM'} <span class="muted">${esc(nim)}</span></span><button type="button" class="linkbtn" data-ganti-nim>Bukan kamu?</button></div>`;
  const ingatHTML = `<label class="check mt-12"><input type="checkbox" name="ingat"> Ingat saya di perangkat ini</label>`;
  const tombol = (teks, ic = 'login') => `<div class="form-actions"><button class="btn" type="submit">${icon(ic)}${teks}</button></div>`;
  const kirim = (f, fn) => { f.onsubmit = async e => { e.preventDefault(); bersihkan(f); const b = f.querySelector('button[type=submit]'); b.disabled = true; try { await fn(f); } finally { if (b.isConnected) b.disabled = false; } }; };
  const ikatNim = f => { const g = f.querySelector('[data-ganti-nim]'); if (g) g.onclick = langkahNim; };
  const selesaiMasuk = () => { toast(`Halo, ${S.mhs.nama.split(' ')[0]}!`); selesai ? selesai() : ctx.rerender(); };

  function langkahNim() {
    tampil(fld(pre, 'nim', 'NIM', { auto: 'username', mode: 'numeric', value: nim }) + tombol('Lanjut', 'arrowRight'), f => kirim(f, async f => {
      const v = f.nim.value.trim(); if (!/^[0-9A-Za-z.-]{4,20}$/.test(v)) return salahDi(f, 'nim', 'Isi NIM-mu.');
      let st; try { st = await statusMhs(v); } catch (x) { return gagal(x, 'Gagal memeriksa NIM.'); }
      nim = v; sapaan = st.sapaan || '';
      if (st.status === 'tidak_dikenal') { salahDi(f, 'nim', 'NIM ini belum ada di daftar mahasiswa.');
        f.querySelector('[data-f=nim] .err').insertAdjacentHTML('beforeend', ' <button type="button" class="linkbtn" data-minta>Minta akses ke dosen</button>');
        f.querySelector('[data-minta]').onclick = () => dialogMintaReset(v, 'akses'); return; }
      if (st.status === 'terkunci') return salahDi(f, 'nim', 'Terlalu banyak percobaan kode yang salah. Coba lagi 15 menit lagi.');
      st.status === 'baru' ? langkahBuat() : langkahKode();
    }));
  }
  function langkahKode() {
    tampil(kepala() + fld(pre, 'kode', 'Kode pribadi', { auto: 'current-password', kode: true }) + ingatHTML +
      `<p class="small mt-8"><button type="button" class="linkbtn" data-lupa>Lupa kode pribadi?</button></p>` + tombol('Masuk'), f => {
      ikatNim(f); f.querySelector('[data-lupa]').onclick = langkahPulih;
      kirim(f, async f => {
        const k = f.kode.value.trim(); if (!k) return salahDi(f, 'kode', 'Isi kode pribadimu.');
        try { if (!await masukMhs(nim, k, f.ingat.checked)) return salahDi(f, 'kode', 'Kode pribadi tidak cocok.'); }
        catch (x) { return /Terlalu banyak/.test(x.message || '') ? salahDi(f, 'kode', x.message) : gagal(x, 'Gagal masuk.'); }
        selesaiMasuk();
      });
    });
  }
  function langkahBuat() {
    tampil(kepala() + `<p class="small muted mt-12">Ini pertama kalinya kamu masuk. Buat kode pribadi yang mudah kamu ingat tetapi sulit ditebak teman.</p>
      <div class="form-grid mt-12">${fld(pre, 'kode', 'Buat kode pribadi', { auto: 'new-password', kode: true, hint: '6–20 huruf atau angka, tanpa spasi' })}${fld(pre, 'ulang', 'Ketik ulang', { auto: 'new-password', kode: true })}</div>` + ingatHTML + tombol('Buat kode dan masuk', 'key'), f => {
      ikatNim(f);
      kirim(f, async f => {
        const k = f.kode.value.trim().toUpperCase();
        if (!KODE_OK.test(k)) return salahDi(f, 'kode', 'Gunakan 6–20 huruf atau angka, tanpa spasi.');
        if (k !== f.ulang.value.trim().toUpperCase()) return salahDi(f, 'ulang', 'Kedua kode belum sama.');
        let pulih; try { pulih = await daftarMhs(nim, k, f.ingat.checked); } catch (x) { return gagal(x, 'Kode belum dibuat.'); }
        langkahSimpan(pulih, 'Kode pribadimu sudah dibuat.');
      });
    });
  }
  function langkahPulih() {
    tampil(kepala() + `<p class="small muted mt-12">Masukkan kode pemulihan yang kamu simpan saat pertama kali masuk, lalu buat kode pribadi baru.</p>
      ${fld(pre, 'pulih', 'Kode pemulihan', { kode: true, hint: 'Contoh: K7QM-2XPA-9RTD' })}
      <div class="form-grid">${fld(pre, 'kode', 'Kode pribadi baru', { auto: 'new-password', kode: true })}${fld(pre, 'ulang', 'Ketik ulang', { auto: 'new-password', kode: true })}</div>
      <p class="small mt-8"><button type="button" class="linkbtn" data-hilang>Kode pemulihan juga hilang?</button></p>` + tombol('Atur ulang kode', 'refresh'), f => {
      ikatNim(f); f.querySelector('[data-hilang]').onclick = () => dialogMintaReset(nim, 'reset');
      kirim(f, async f => {
        const q = f.pulih.value.replace(/[^A-Za-z0-9]/g, ''), k = f.kode.value.trim().toUpperCase();
        if (q.length !== 12) return salahDi(f, 'pulih', 'Kode pemulihan terdiri dari 12 huruf atau angka.');
        if (!KODE_OK.test(k)) return salahDi(f, 'kode', 'Gunakan 6–20 huruf atau angka, tanpa spasi.');
        if (k !== f.ulang.value.trim().toUpperCase()) return salahDi(f, 'ulang', 'Kedua kode belum sama.');
        let pulih; try { pulih = await pulihkanKode(nim, q, k); }
        catch (x) { return /pemulihan salah|Terlalu banyak/.test(x.message || '') ? salahDi(f, 'pulih', x.message) : gagal(x, 'Kode belum diatur ulang.'); }
        langkahSimpan(pulih, 'Kode pribadimu sudah diganti.');
      });
    });
  }
  function langkahSimpan(pulih, judul) {
    tampil(`${notice(`<b>${judul}</b> Simpan kode pemulihan di bawah ini. Kode ini hanya ditampilkan sekali dan dipakai jika kamu lupa kode pribadi.`, 'ok')}
      <div class="pulih-box mt-16"><code data-pulih>${esc(pulih)}</code>
        <div class="hstack"><button type="button" class="btn ghost sm" data-salin>${icon('copy')}Salin</button><button type="button" class="btn ghost sm" data-unduh>${icon('download')}Unduh .txt</button></div></div>
      <label class="check mt-16"><input type="checkbox" name="simpan"> Saya sudah menyimpan kode pemulihan</label>` + tombol('Lanjut', 'arrowRight'), f => {
      const b = f.querySelector('button[type=submit]'); b.disabled = true; f.simpan.onchange = () => { b.disabled = !f.simpan.checked; };
      f.querySelector('[data-salin]').onclick = async () => { try { await navigator.clipboard.writeText(pulih); toast('Kode pemulihan disalin.'); } catch { toast('Salin manual kode di atas.', 'info'); } };
      f.querySelector('[data-unduh]').onclick = () => { const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([`Kode pemulihan portal Ayomi Academic\nNIM: ${nim}\nKode pemulihan: ${pulih}\n\nSimpan baik-baik. Dipakai jika lupa kode pribadi.\n`], { type: 'text/plain' }));
        a.download = `kode-pemulihan-${nim}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
      f.onsubmit = e => { e.preventDefault(); if (f.simpan.checked) selesaiMasuk(); };
    });
  }
  langkahNim();
}
export function dialogMasukMhs(ctx) {
  let masuk = false;
  const d = openDialog({ title: 'Masuk mahasiswa', body: '<div data-alur></div>', onClose: () => { if (S.mhs && !masuk) ctx.rerender(); } });
  alurMasuk(d.el.querySelector('[data-alur]'), ctx, { pre: 'd_', selesai: () => { masuk = true; d.close(); ctx.rerender(); } });
}
export function kartuMasukMhs(judul = 'Masuk untuk melihat data pribadimu', teks = 'Masukkan NIM-mu. Saat pertama masuk, kamu membuat kode pribadi sendiri.') {
  return `<section class="panel" data-login-card><div class="panel-body" style="max-width:560px">
    <h3>${esc(judul)}</h3><p class="muted mt-8">${esc(teks)}</p><div class="mt-16" data-alur></div></div></section>`;
}
export function ikatKartuMasuk(root, ctx) {
  root.querySelectorAll('[data-login-card] [data-alur]').forEach((w, i) => alurMasuk(w, ctx, { pre: 'c' + (i || '') + '_' }));
}

/* ---------- minta bantuan dosen & ganti kode ---------- */
export function dialogMintaReset(nim = '', jenis = 'reset') {
  openForm({
    title: jenis === 'akses' ? 'Minta akses portal' : 'Minta reset kode', submit: 'Kirim permintaan', drawer: false,
    intro: jenis === 'akses' ? 'NIM-mu belum ada di daftar mahasiswa. Dosen akan memeriksa lalu menambahkan NIM-mu, kemudian kamu bisa masuk dan membuat kode sendiri.'
      : 'Dosen akan mereset aksesmu. Setelah itu, masuk dengan NIM dan buat kode pribadi baru.',
    fields: [{ name: 'nim', label: 'NIM', value: nim, required: true },
      { name: 'nama', label: 'Nama lengkap', required: true },
      { name: 'kontak', label: 'Nomor WhatsApp atau email', full: true, required: true, placeholder: '08xxxxxxxxxx atau nama@student.pmbs.ac.id', hint: 'Dipakai dosen untuk memberi kabar. Tidak ditampilkan kepada siapa pun.' }],
    validate: v => ({ nim: !/^[0-9A-Za-z.-]{4,20}$/.test(v.nim || '') && 'Isi NIM yang valid.', nama: (v.nama || '').length < 3 && 'Isi nama lengkap.',
      kontak: !(v.kontak || '').trim() ? 'Isi nomor WhatsApp atau email.' : !/^(\+?\d[\d\s-]{7,18}|[^@\s]+@[^@\s]+\.[^@\s]+)$/.test(v.kontak.trim()) && 'Tulis nomor WhatsApp atau email yang valid.' }),
    onSubmit: async v => {
      try { await mintaKodeBaru(v.nim, v.nama, v.kontak.trim()); }
      catch (x) { gagal(x, 'Permintaan belum terkirim.'); return false; }
      openDialog({ title: 'Permintaan terkirim', body: notice('Dosen akan memeriksa permintaanmu dan mengabari lewat kontak yang kamu tulis, biasanya dalam 1–2 hari kerja.', 'ok'),
        foot: '<button class="btn" data-close>Mengerti</button>' });
    }
  });
}
function dialogGantiKode() {
  if (!S.mhs) return;
  openForm({
    title: 'Ganti kode pribadi', submit: 'Simpan kode baru', drawer: false,
    intro: 'Pilih kode yang mudah kamu ingat tetapi sulit ditebak teman. 6–20 karakter huruf dan angka, tanpa spasi. Perangkat lain yang masih masuk akan otomatis keluar.',
    fields: [{ name: 'lama', label: 'Kode pribadi sekarang', required: true, full: true, auto: 'current-password' }, { name: 'baru', label: 'Kode baru', required: true, full: true, auto: 'new-password' }, { name: 'ulang', label: 'Ketik ulang kode baru', required: true, full: true, auto: 'new-password' }],
    validate: v => { const b = (v.baru || '').trim().toUpperCase(); return {
      lama: !(v.lama || '').trim() && 'Isi kode pribadimu sekarang.',
      baru: !/^[A-Z0-9]{6,20}$/.test(b) && 'Gunakan 6–20 huruf atau angka, tanpa spasi.',
      ulang: b !== (v.ulang || '').trim().toUpperCase() && 'Kedua kode belum sama.' }; },
    onSubmit: async v => {
      try { await gantiKodeMhs(v.lama, v.baru.trim().toUpperCase()); }
      catch (x) { gagal(x, 'Kode belum berubah.'); return false; }
      toast('Kode pribadi diganti. Pakai kode baru saat masuk berikutnya.');
    }
  });
}
