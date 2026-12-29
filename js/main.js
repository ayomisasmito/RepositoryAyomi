// Titik masuk: router berbasis hash
import { S, muatPublik, muatDosen, cekSesiDosen, pulihkanMhs, muatMhs, sb } from './data/api.js';
import { shell, gateDosen, terapkanTema } from './shell.js';
import { notice } from './lib/ui.js';
import { icon } from './lib/icons.js';

import profil from './pages/publik/profil.js';
import * as T from './pages/publik/tulisan.js';
import * as M from './pages/mhs/index.js';
import * as Dz from './pages/dosen/index.js';

const ROUTES = [
  // [pola, peran, kunci nav, judul, modul]
  [/^$/, 'publik', '', 'Profil', profil],
  [/^tulisan$/, 'publik', '', 'Tulisan', T.daftar],
  [/^tulisan\/([\w-]+)$/, 'publik', '', 'Tulisan', T.baca],
  [/^mhs$/, 'mhs', '', 'Ringkasan', M.ringkasan],
  [/^mhs\/kursus$/, 'mhs', 'kursus', 'Mata kuliah', M.kursus],
  [/^mhs\/kursus\/([\w-]+)$/, 'mhs', 'kursus', 'Mata kuliah', M.kursusDetail],
  [/^mhs\/jadwal$/, 'mhs', 'jadwal', 'Jadwal', M.jadwal],
  [/^mhs\/pengumuman$/, 'mhs', 'pengumuman', 'Pengumuman', M.pengumuman],
  [/^mhs\/materi$/, 'mhs', 'materi', 'Materi', M.materi],
  [/^mhs\/tugas$/, 'mhs', 'tugas', 'Tugas', M.tugas],
  [/^mhs\/nilai$/, 'mhs', 'nilai', 'Nilai', M.nilai],
  [/^mhs\/bimbingan$/, 'mhs', 'bimbingan', 'Bimbingan', M.bimbingan],
  [/^mhs\/keaktifan$/, 'mhs', 'keaktifan', 'Keaktifan', M.keaktifan],
  [/^dosen$/, 'dosen', '', 'Ringkasan', Dz.ringkasan],
  [/^dosen\/bimbingan$/, 'dosen', 'bimbingan', 'Bimbingan', Dz.bimbingan],
  [/^dosen\/kalender$/, 'dosen', 'kalender', 'Kalender & jadwal', Dz.kalender],
  [/^dosen\/kursus$/, 'dosen', 'kursus', 'Mata kuliah', Dz.kursus],
  [/^dosen\/kursus\/([\w-]+)$/, 'dosen', 'kursus', 'Mata kuliah', Dz.kursusDetail],
  [/^dosen\/pengumuman$/, 'dosen', 'pengumuman', 'Pengumuman', Dz.pengumuman],
  [/^dosen\/materi$/, 'dosen', 'materi', 'Materi', Dz.materi],
  [/^dosen\/nilai$/, 'dosen', 'nilai', 'Nilai', Dz.nilai],
  [/^dosen\/periksa$/, 'dosen', 'periksa', 'Periksa AI', Dz.periksa],
  [/^dosen\/keaktifan$/, 'dosen', 'keaktifan', 'Keaktifan', Dz.keaktifan],
  [/^dosen\/laporan$/, 'dosen', 'laporan', 'Laporan', Dz.laporan],
  [/^dosen\/tulisan$/, 'dosen', 'tulisan', 'Tulisan & galeri', Dz.tulisan],
  [/^dosen\/pengaturan$/, 'dosen', 'pengaturan', 'Pengaturan', Dz.pengaturan]
];

let renderId = 0, lastPath = null;
const ctx = {
  rerender: () => route(true),
  async reload() { await muatPublik(); if (S.isDosen) await muatDosen(); if (S.mhs) await muatMhs(); route(true); },
  set judul(t) { document.title = t ? `${t} | Ayomi Academic` : 'Ayomi Sasmito | Portal Akademik'; }
};

async function route(keepScroll = false) {
  const my = ++renderId;
  const path = location.hash.replace(/^#\/?/, '').replace(/\/$/, '').split('?')[0];
  const hit = ROUTES.find(r => r[0].test(path));
  if (!hit) { location.hash = '#/'; return; }
  const [re, role, key, judul, mod] = hit, params = path.match(re).slice(1);
  const pindah = path !== lastPath; lastPath = path;
  ctx.judul = role === 'publik' ? '' : judul; ctx.role = role;
  if (role === 'dosen' && !S.isDosen) { gateDosen(ctx); return; }
  try {
    if (role === 'publik') { await mod(document.getElementById('app'), ctx, params); }
    else {
      const crumbs = [[role === 'dosen' ? 'Dasbor dosen' : 'Portal mahasiswa', role === 'dosen' ? '#/dosen' : '#/mhs']];
      if (key) crumbs.push([judul, `#/${role}/${key}`]);
      const el = shell(role, key, crumbs, ctx);
      if (!S.migrasiV7 && role === 'dosen') el.insertAdjacentHTML('afterbegin', `<div style="margin-bottom:16px">${notice('Struktur database belum diperbarui. Jalankan <b>migrasi_v7.sql</b> di Supabase SQL Editor agar semua fitur aktif.', 'warn')}</div>`);
      await mod(el, ctx, params);
      if (my !== renderId) return;
    }
    if (pindah && !keepScroll) { window.scrollTo(0, 0); const c = document.getElementById('content'); c && c.focus({ preventScroll: true }); }
  } catch (e) {
    console.error(e);
    const c = document.getElementById('content') || document.getElementById('app');
    c.innerHTML = `<div class="panel" style="margin:24px"><div class="panel-body">${notice('Halaman gagal dimuat. Muat ulang halaman; bila masih terjadi, periksa koneksi internet.', 'bad')}</div></div>`;
  }
}

async function boot() {
  terapkanTema();
  const app = document.getElementById('app');
  app.innerHTML = `<div class="boot" role="status" aria-live="polite"><span class="brand-mark">∂</span><span>Memuat portal…</span></div>`;
  await cekSesiDosen();
  await Promise.all([muatPublik(), pulihkanMhs()]);
  if (S.isDosen) await muatDosen();
  if (!S.loaded || (S.err && !S.kelas.length)) {
    app.innerHTML = `<div style="max-width:560px;margin:15vh auto;padding:0 16px">${notice('Data portal tidak bisa dimuat. Periksa koneksi internet, lalu muat ulang halaman.', 'bad')}</div>`;
  }
  document.querySelector('[data-skip]')?.addEventListener('click', e => { e.preventDefault(); const c = document.getElementById('content') || document.querySelector('.pub-body,.gate-form'); if (c) { c.setAttribute('tabindex', '-1'); c.focus(); } });
  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' && S.isDosen) { S.isDosen = false; route(); } });
  window.addEventListener('hashchange', () => route());
  route();
}
boot();
