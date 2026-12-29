// Portal mahasiswa
import { S, sb, kelasSaya, kelasAktif, kelasById, warnaKelas, argMhs, muatMhs, namaKelas } from '../../data/api.js';
import { agenda, kelasEvents, urutEv } from '../../data/agenda.js';
import { esc, safeUrl } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { today, addDays, senin, fmt, fmtS, fmtP, fmtPY, sapaan, rentangJam, jamID, toMin, toHM, nf, HARI } from '../../lib/format.js';
import { empty, panel, stat, toast, gagal, openForm, openDialog, confirmDialog, notice, fieldHTML, skeleton } from '../../lib/ui.js';
import { unduhIcs, outlookURL, googleURL } from '../../lib/files.js';
import { pageHead, kartuMasukMhs, ikatKartuMasuk, dialogMasukMhs } from '../../shell.js';
import { agendaHTML, ikatAgenda, kalenderBulan, kartuKursus, badge, statNilai, histogramHTML, ringkasStatHTML, papanHTML, daftarPeringkatHTML, levelOf, LEVEL, bukaTiket, evBimbingan, kategoriLabel } from '../../components/views.js';
import { pengumumanHTML, materiHTML, ikatMateri, filterMateriHTML, ikatFilter, tenggatBadge, ikatDirektori, direktoriShellHTML } from '../../components/konten.js';
import { kursusDetail as detail } from '../../components/kursus.js';

const BASE = '#/mhs';
const idsSaya = () => kelasSaya().map(k => k.id);
const semesterTeks = () => { const s = [...new Set(kelasAktif().filter(k => k.semester || k.tahun).map(k => `${k.semester} ${k.tahun}`.trim()))]; return s.length ? 'Semester ' + s.join(', ') : 'Semester berjalan'; };
const tugasMendatang = () => S.berkas.filter(b => b.jenis === 'Tugas' && b.tenggat && new Date(b.tenggat) > new Date() && idsSaya().includes(b.kelasId)).sort((a, b) => a.tenggat.localeCompare(b.tenggat));

/* ---------- Ringkasan ---------- */
export async function ringkasan(el, ctx) {
  const nama = S.mhs ? S.mhs.nama.split(' ')[0] : '', ids = idsSaya(), T = today();
  const ev7 = agenda(T, addDays(T, 6), { bimb: S.mhs ? S.mhsData.bimbingan : [], kelasIds: ids });
  const evPekan = agenda(senin(), addDays(senin(), 6), { kelasIds: ids }).filter(e => e.tipe !== 'ujian' && !['batal', 'diganti'].includes(e.status));
  const tugas = tugasMendatang(), bm = S.mhsData.bimbingan;
  const aktifB = bm.filter(b => ['menunggu', 'usul', 'disetujui'].includes(b.status) && b.tgl >= T).sort((a, b) => (a.tgl + a.jam).localeCompare(b.tgl + b.jam));
  const peng = S.pengumuman.filter(p => !p.kelasId || ids.includes(p.kelasId));
  const mat = S.berkas.filter(b => b.jenis !== 'Tugas' && ids.includes(b.kelasId)).slice(0, 5);
  el.innerHTML = pageHead(`${sapaan()}${nama ? ', ' + nama : ''}`, `${semesterTeks()}. ${S.mhs ? 'Berikut ringkasan perkuliahan dan bimbinganmu.' : 'Masuk dengan NIM dan kode pribadi untuk melihat nilai, poin, dan bimbinganmu.'}`,
      S.mhs ? `<a class="btn" href="${BASE}/bimbingan?ajukan">${icon('plus')}Ajukan bimbingan</a>` : `<button class="btn" data-masuk>${icon('login')}Masuk</button>`) +
    `<div class="grid cols-4" style="margin-bottom:18px">
      ${stat(S.mhs ? 'Mata kuliah saya' : 'Mata kuliah aktif', kelasSaya().length, { ic: 'book', href: BASE + '/kursus' })}
      ${stat('Kuliah pekan ini', evPekan.length, { ic: 'calendar', href: BASE + '/jadwal' })}
      ${stat('Tugas mendatang', tugas.length, { ic: 'clipboard', href: BASE + '/tugas', d: tugas[0] ? 'Terdekat ' + fmtP(tugas[0].tenggat.slice(0, 10)) : '' })}
      ${stat('Bimbingan', S.mhs ? aktifB.length : '—', { ic: 'users', accent: true, href: BASE + '/bimbingan', d: S.mhs ? (aktifB[0] ? `${badgeTeks(aktifB[0].status)}, ${fmtP(aktifB[0].tgl)}` : 'Tidak ada yang terjadwal') : 'Masuk untuk melihat' })}
    </div>
    <div class="grid main-side"><div class="stack">
      ${panel('Jadwal 7 hari ke depan', `<div class="list">${agendaHTML(ev7, { kosong: 'Tidak ada kuliah atau bimbingan 7 hari ke depan.' })}</div>`, { flush: true, more: `<a class="more" href="${BASE}/jadwal">Semua jadwal</a>` })}
      ${panel('Pengumuman terbaru', pengumumanHTML(peng, 'mhs', { batas: 3 }), { flush: true, more: `<a class="more" href="${BASE}/pengumuman">Semua</a>` })}
      ${panel('Materi terbaru', materiHTML(mat, 'mhs'), { flush: true, more: `<a class="more" href="${BASE}/materi">Semua materi</a>` })}
    </div><div class="stack">
      ${S.mhs ? '' : kartuMasukMhs('Masuk portal', 'Masukkan NIM-mu. Saat pertama masuk, kamu membuat kode pribadi sendiri.')}
      ${panel('Tenggat tugas', tugas.length ? `<div class="list">${tugas.slice(0, 5).map(b => `<div class="row"><span class="bar" style="background:${warnaKelas(kelasById(b.kelasId))}"></span><div class="main-col"><div class="title">${esc(b.judul)}</div><div class="sub"><span>${esc(kelasById(b.kelasId)?.kode || '')}</span>${tenggatBadge(b.tenggat)}</div></div></div>`).join('')}</div>` : empty({ ic: 'clipboard', title: 'Tidak ada tenggat terdekat' }), { flush: true })}
      ${S.mhs ? panel('Bimbingan saya', aktifB.length ? `<div class="list">${aktifB.slice(0, 3).map(b => `<div class="row"><div class="datebox"><b>${new Date(b.tgl + 'T00:00').getDate()}</b><span>${fmtP(b.tgl).split(' ')[1]}</span></div><div class="main-col"><div class="title">${esc(b.topik)}</div><div class="sub"><span>${jamID(b.jam)}</span><span>${esc(b.cara)}</span></div></div>${badge(b.status)}</div>`).join('')}</div>`
        : empty({ ic: 'users', title: 'Belum ada bimbingan terjadwal', action: `<a class="btn ghost sm" href="${BASE}/bimbingan?ajukan">Ajukan bimbingan</a>` }), { flush: true, more: `<a class="more" href="${BASE}/bimbingan">Kelola</a>` }) : ''}
      ${panel('Akses cepat', `<div class="grid cols-2" style="gap:8px">${[['jadwal', 'Jadwal', 'calendar'], ['materi', 'Materi', 'folder'], ['nilai', 'Nilai', 'award'], ['keaktifan', 'Keaktifan', 'trophy']].map(([h, l, i]) => `<a class="btn ghost" href="${BASE}/${h}" style="justify-content:flex-start">${icon(i)}${l}</a>`).join('')}</div>`)}
    </div></div>`;
  ikatAgenda(el, ctx, 'mhs'); ikatMateri(el, ctx); ikatKartuMasuk(el, ctx);
  const m = el.querySelector('[data-masuk]'); if (m) m.onclick = () => dialogMasukMhs(ctx);
}
const badgeTeks = st => ({ menunggu: 'Menunggu', disetujui: 'Disetujui', usul: 'Dijadwal ulang' }[st] || st);

/* ---------- Mata kuliah ---------- */
export async function kursus(el, ctx) {
  const saya = kelasSaya(), semua = kelasAktif(), lain = semua.filter(k => !saya.includes(k));
  el.innerHTML = pageHead('Mata kuliah', semesterTeks()) +
    (saya.length ? `<div class="grid auto">${saya.map(k => kartuKursus(k, BASE)).join('')}</div>` : `<section class="panel">${empty({ ic: 'book', title: 'Belum ada mata kuliah aktif' })}</section>`) +
    (S.mhs && lain.length && saya.length !== semua.length ? `<h2 class="mt-24" style="font-size:17px;margin-bottom:12px">Mata kuliah lain dari dosen ini</h2><div class="grid auto">${lain.map(k => kartuKursus(k, BASE)).join('')}</div>` : '');
}
export const kursusDetail = (el, ctx, p) => detail(el, ctx, p, 'mhs');

/* ---------- Jadwal ---------- */
let modeJadwal = 'pekan', hanyaSaya = true, tampilDosen = true;
const ABU = '#9AA6B6';
/** Kegiatan dosen yang membuat dosen tidak bisa ditemui: aktivitas + kuliah/ujian di semua kelas. */
export function sibukDosen(a, b) {
  return agenda(a, b, { akt: true }).filter(e => e.status !== 'batal' && e.status !== 'diganti');
}
/** Daftar kegiatan dosen yang beririsan dengan rentang [m1, m2) menit pada tanggal iso */
export function bentrokDosen(iso, m1, m2) {
  return sibukDosen(iso, iso).filter(e => { const x = e.mulai ? toMin(e.mulai) : 0, y = e.mulai ? toMin(e.selesai || '23:59') : 1440; return m1 < y && x < m2; });
}
const labelSibuk = e => e.tipe === 'akt' ? e.judul : e.tipe === 'ujian' ? 'Dosen mengawas ujian' : 'Dosen mengajar';
function evJadwal(a, b) {
  const mine = S.mhs && hanyaSaya ? idsSaya() : null;
  let l = agenda(a, b, { akt: tampilDosen, bimb: S.mhs ? S.mhsData.bimbingan : [], kelasIds: mine });
  if (!tampilDosen) return l;
  l = l.map(e => e.tipe === 'akt' ? { ...e, jenis: 'Kegiatan dosen', warna: e.warna || ABU,
    info: e.status === 'batal' ? 'Kegiatan ini batal pada tanggal tersebut.' : 'Dosen tidak tersedia pada jam ini. Ajukan bimbingan di luar waktu ini.' } : e);
  if (mine) agenda(a, b).filter(e => e.kelasId && !mine.includes(e.kelasId) && e.status !== 'batal' && e.status !== 'diganti')
    .forEach(e => l.push({ ...e, tipe: 'sibuk', kelasId: null, kode: '', ruang: '', judul: labelSibuk(e), jenis: 'Kegiatan dosen', warna: ABU,
      info: 'Dosen mengajar kelas lain pada jam ini.', status: '', statusText: '' }));
  return l.sort(urutEv);
}
export async function jadwal(el, ctx) {
  const T = today();
  const getEv = evJadwal;
  const per = {}; S.kosong.forEach(s => (per[s.iso] = per[s.iso] || []).push(s));
  const perubahan = getEv(T, addDays(T, 21)).filter(e => e.tipe !== 'akt' && e.tipe !== 'sibuk').filter(e => ['batal', 'diganti', 'pengganti'].includes(e.status) || e.tipe === 'ujian').slice(0, 6);
  el.innerHTML = pageHead('Jadwal', 'Kuliah, ujian, bimbinganmu, dan kegiatan dosen. Ajukan bimbingan di luar jam kegiatan dosen.') +
    `<div class="toolbar"><div class="seg" role="group" aria-label="Tampilan">${[['pekan', 'Pekan ini'], ['depan', 'Pekan depan'], ['bulan', 'Bulan']].map(([k, l]) => `<button data-m="${k}" aria-pressed="${modeJadwal === k}">${l}</button>`).join('')}</div>
      <div class="hstack" style="margin-left:auto;gap:16px;flex-wrap:wrap">
        <label class="check"><input type="checkbox" data-dosen${tampilDosen ? ' checked' : ''}> Kegiatan dosen</label>
        ${S.mhs ? `<label class="check"><input type="checkbox" data-saya${hanyaSaya ? ' checked' : ''}> Hanya mata kuliah saya</label>` : ''}</div></div>
    <div class="grid main-side"><div data-view></div><div class="stack">
      ${panel('Perubahan & ujian 3 pekan ke depan', perubahan.length ? `<div class="list">${perubahan.map((e, i) => `<div class="row"><span class="bar" style="background:${e.warna}"></span><div class="main-col"><div class="title">${esc(e.judul)}</div><div class="sub"><span>${fmtS(e.iso)}</span><span>${rentangJam(e.mulai, e.selesai)}</span></div></div><span class="badge ${e.status === 'batal' ? 'bad' : e.tipe === 'ujian' ? 'gold' : 'warn'}">${esc(e.tipe === 'ujian' ? e.judul.split(' ')[0] : e.status === 'batal' ? 'Dibatalkan' : e.status === 'diganti' ? 'Dipindah' : 'Pengganti')}</span></div>`).join('')}</div>` : empty({ ic: 'calendar', title: 'Tidak ada perubahan jadwal' }), { flush: true })}
      ${panel('Jam bimbingan kosong', Object.keys(per).length ? `<div class="stack" style="gap:12px">${Object.keys(per).sort().slice(0, 5).map(iso => `<div><div class="small" style="font-weight:600;margin-bottom:6px">${fmtS(iso)}</div><div class="chipset">${per[iso].map(s => `<a class="chipsel" href="${BASE}/bimbingan?ajukan&slot=${iso}_${s.jam}_${toMin(s.akhir) - toMin(s.jam)}">${jamID(s.jam)}–${jamID(s.akhir)}</a>`).join('')}</div></div>`).join('')}</div>` : '<p class="muted small">Belum ada jam terbuka. Kamu tetap bisa mengusulkan waktu sendiri.</p>', { more: `<a class="more" href="${BASE}/bimbingan">Ajukan</a>` })}
    </div></div>`;
  const view = el.querySelector('[data-view]');
  const draw = () => {
    el.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === modeJadwal)));
    if (modeJadwal === 'bulan') { view.innerHTML = '<section class="panel"><div class="panel-body"></div></section>'; kalenderBulan(view.querySelector('.panel-body'), { getEv, ctx, role: 'mhs' }); return; }
    const a = modeJadwal === 'depan' ? addDays(senin(), 7) : senin(), b = addDays(a, 6);
    view.innerHTML = panel(`${fmtP(a)} – ${fmtPY(b)}`, `<div class="list">${agendaHTML(getEv(a, b), { from: a, to: b, tampilKosong: true })}</div>`, { flush: true });
    ikatAgenda(view, ctx, 'mhs');
  };
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { modeJadwal = b.dataset.m; draw(); });
  const cs = el.querySelector('[data-saya]'); if (cs) cs.onchange = () => { hanyaSaya = cs.checked; draw(); };
  const cd = el.querySelector('[data-dosen]'); cd.onchange = () => { tampilDosen = cd.checked; draw(); };
  draw();
}

/* ---------- Pengumuman ---------- */
export async function pengumuman(el, ctx) {
  const ks = kelasAktif();
  el.innerHTML = pageHead('Pengumuman', 'Kabar dari dosen untuk semua mahasiswa atau mata kuliah tertentu.') +
    `<div class="toolbar"><div class="search grow">${icon('search')}<input class="input" type="search" data-q placeholder="Cari pengumuman" aria-label="Cari pengumuman"></div>
      <select class="input" data-k style="width:auto;min-width:200px" aria-label="Mata kuliah"><option value="">Semua</option>${ks.map(k => `<option value="${k.id}">${esc(k.kode)} ${esc(k.nama)}</option>`).join('')}</select></div><section class="panel" data-list></section>`;
  const q = el.querySelector('[data-q]'), sk = el.querySelector('[data-k]'), list = el.querySelector('[data-list]');
  if (S.mhs && hanyaSaya && idsSaya().length === 1) sk.value = idsSaya()[0];
  const go = () => { const t = q.value.toLowerCase(); list.innerHTML = pengumumanHTML(S.pengumuman.filter(p => (!sk.value || p.kelasId === sk.value || !p.kelasId) && (!t || (p.judul + ' ' + p.isi).toLowerCase().includes(t))), 'mhs', { kosong: 'Tidak ada pengumuman yang cocok.' }); };
  q.oninput = sk.onchange = go; go();
}

/* ---------- Materi ---------- */
let modeMateri = 'kini', modeTugas = 'kini';
const segMode = (m, l2) => `<div class="seg" role="group" aria-label="Tampilan">${[['kini', 'Semester ini'], ['dir', l2]].map(([k, l]) => `<button data-mode="${k}" aria-pressed="${m === k}">${l}</button>`).join('')}</div>`;
// direktori: semua semester, termasuk kelas arsip; bila masuk, bisa dibatasi ke kelas yang diikuti
const kelasDiikuti = () => S.mhs && S.mhs.kelasIds.length ? S.mhs.kelasIds : null;
const sayaDir = b => !S.mhs || !hanyaSaya || !kelasDiikuti() || kelasDiikuti().includes(b.kelasId);
const cekSaya = () => S.mhs && kelasDiikuti() ? `<label class="check"><input type="checkbox" data-saya-dir${hanyaSaya ? ' checked' : ''}> Hanya mata kuliah yang saya ikuti</label>` : '';
export async function materi(el, ctx) {
  el.innerHTML = pageHead('Materi', modeMateri === 'dir' ? 'Materi dari semua semester, termasuk mata kuliah yang sudah diarsipkan. Dikelompokkan per semester, mata kuliah, dan pertemuan.' : 'Slide, modul, latihan, dan rujukan dari mata kuliah semester ini.') +
    `<div class="toolbar">${segMode(modeMateri, 'Direktori semua semester')}<span style="margin-left:auto">${modeMateri === 'dir' ? cekSaya() : ''}</span></div><div data-isi></div>`;
  el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { modeMateri = b.dataset.mode; ctx.rerender(); });
  const isi = el.querySelector('[data-isi]');
  if (modeMateri === 'dir') {
    isi.innerHTML = direktoriShellHTML();
    const c = el.querySelector('[data-saya-dir]'); if (c) c.onchange = () => { hanyaSaya = c.checked; ctx.rerender(); };
    return ikatDirektori(isi, () => S.berkas.filter(b => b.jenis !== 'Tugas' && kelasById(b.kelasId) && sayaDir(b)), 'mhs', ctx, { kosong: 'Belum ada materi.' });
  }
  isi.innerHTML = filterMateriHTML(kelasAktif()) + '<section class="panel" data-list></section>';
  const list = isi.querySelector('[data-list]');
  ikatFilter(isi, () => S.berkas.filter(b => b.jenis !== 'Tugas' && kelasById(b.kelasId) && !kelasById(b.kelasId).arsip), l => { list.innerHTML = materiHTML(l, 'mhs', { kosong: 'Tidak ada materi yang cocok.' }); ikatMateri(list, ctx); });
}

/* ---------- Tugas ---------- */
let tabTugas = 'datang';
export async function tugas(el, ctx) {
  if (modeTugas === 'dir') {
    el.innerHTML = pageHead('Tugas', 'Tugas dari semua semester, termasuk mata kuliah yang sudah diarsipkan. Dikelompokkan per semester, mata kuliah, dan pertemuan.') +
      `<div class="toolbar">${segMode(modeTugas, 'Direktori semua semester')}<span style="margin-left:auto">${cekSaya()}</span></div><div data-isi></div>`;
    el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { modeTugas = b.dataset.mode; ctx.rerender(); });
    const c = el.querySelector('[data-saya-dir]'); if (c) c.onchange = () => { hanyaSaya = c.checked; ctx.rerender(); };
    const isi = el.querySelector('[data-isi]'); isi.innerHTML = direktoriShellHTML('Cari judul tugas atau mata kuliah');
    return ikatDirektori(isi, () => S.berkas.filter(b => b.jenis === 'Tugas' && kelasById(b.kelasId) && sayaDir(b)), 'mhs', ctx, { kosong: 'Belum ada tugas.' });
  }
  const semua = S.berkas.filter(b => b.jenis === 'Tugas' && kelasById(b.kelasId) && !kelasById(b.kelasId).arsip && (!S.mhs || !hanyaSaya || idsSaya().includes(b.kelasId)));
  const now = new Date(), g = { datang: semua.filter(b => b.tenggat && new Date(b.tenggat) > now).sort((a, b) => a.tenggat.localeCompare(b.tenggat)),
    lewat: semua.filter(b => b.tenggat && new Date(b.tenggat) <= now).sort((a, b) => b.tenggat.localeCompare(a.tenggat)), tanpa: semua.filter(b => !b.tenggat) };
  el.innerHTML = pageHead('Tugas', 'Tugas dan tenggat pengumpulan dari mata kuliah semester ini.') +
    `<div class="toolbar">${segMode(modeTugas, 'Direktori semua semester')}</div>
    <div class="tabs" role="tablist">${[['datang', 'Mendatang'], ['lewat', 'Sudah ditutup'], ['tanpa', 'Tanpa tenggat']].map(([k, l]) => `<button role="tab" data-t="${k}" aria-selected="${tabTugas === k}">${l}<span class="n">${g[k].length}</span></button>`).join('')}</div><section class="panel" data-list></section>`;
  el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { modeTugas = b.dataset.mode; ctx.rerender(); });
  const list = el.querySelector('[data-list]');
  const go = () => { el.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tabTugas))); list.innerHTML = materiHTML(g[tabTugas], 'mhs', { kosong: tabTugas === 'datang' ? 'Tidak ada tugas dengan tenggat mendatang.' : 'Tidak ada tugas di sini.' }); ikatMateri(list, ctx); };
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tabTugas = b.dataset.t; go(); }); go();
}

/* ---------- Nilai ---------- */
export async function nilai(el, ctx) {
  el.innerHTML = pageHead('Nilai', 'Nilai tugas dan nilai akhir yang sudah diterbitkan dosen.');
  if (!S.mhs) { el.insertAdjacentHTML('beforeend', kartuMasukMhs('Masuk untuk melihat nilaimu', 'Nilai hanya bisa dibuka pemiliknya. Masukkan NIM, lalu kode pribadimu.')); ikatKartuMasuk(el, ctx); return; }
  const rows = S.mhsData.nilai, tugas = S.mhsData.nilaiTugas;
  if (tugas.length) el.insertAdjacentHTML('beforeend', `<section class="panel" style="margin-bottom:18px"><div class="panel-head"><h3>Nilai tugas</h3></div><div class="table-wrap"><table class="data stack-sm"><thead><tr><th>Tugas</th><th>Mata kuliah</th><th class="num">Nilai</th></tr></thead><tbody>${tugas.map(t => `<tr><td data-l="Tugas"><b>${esc(t.judul)}</b></td><td data-l="Mata kuliah">${esc(namaKelas(t.kelas_id))}</td><td data-l="Nilai" class="num"><b>${nf(+t.nilai)}</b></td></tr>`).join('')}</tbody></table></div></section>`);
  if (!rows.length && tugas.length) return;
  if (!rows.length) { el.insertAdjacentHTML('beforeend', `<section class="panel">${empty({ ic: 'award', title: 'Belum ada nilai yang diterbitkan', text: 'Nilai akan tampil di sini setelah dosen menerbitkannya.' })}</section>`); return; }
  el.insertAdjacentHTML('beforeend', `<div class="stack" data-cards>${rows.map(r => `<section class="panel" data-k="${r.kelas_id}">${skeleton(2)}</section>`).join('')}</div>`);
  for (const r of rows) {
    const k = kelasById(r.kelas_id), box = el.querySelector(`[data-k="${r.kelas_id}"]`);
    const st = await sb.rpc('statistik_nilai', { p_kelas: r.kelas_id }); const s = statNilai(st.data || []);
    const v = +r.nilai, rinci = r.rincian && typeof r.rincian === 'object' ? Object.entries(r.rincian) : [];
    const di = s ? s.v.filter(x => x < v).length : 0, pctl = s ? Math.round(di / s.n * 100) : 0;
    box.innerHTML = `<div class="panel-head"><h3><span class="dot" style="background:${warnaKelas(k)};margin-right:8px"></span>${esc(k ? k.nama : 'Mata kuliah')}</h3><span class="small muted">${esc(k ? k.kode : '')}</span></div>
      <div class="panel-body grid cols-2" style="align-items:start">
        <div><span class="small muted">Nilai akhir</span><div class="bignum mt-8">${nf(v)}${r.huruf ? `<small>${esc(r.huruf)}</small>` : ''}</div>
          ${s ? `<p class="mt-12">${pctl >= 50 ? `Nilaimu lebih tinggi dari ${pctl}% teman sekelas.` : `Nilaimu ${nf(Math.abs(v - s.mean))} poin ${v >= s.mean ? 'di atas' : 'di bawah'} rata-rata kelas.`}</p>` : ''}
          ${rinci.length ? `<table class="data mt-16"><thead><tr><th>Komponen</th><th class="num">Nilai</th></tr></thead><tbody>${rinci.map(([a, b]) => `<tr><td>${esc(a)}</td><td class="num">${nf(+b)}</td></tr>`).join('')}</tbody></table>` : ''}</div>
        <div>${s ? `<span class="small muted">Sebaran nilai kelas (${s.n} mahasiswa). Batang emas menunjukkan posisimu.</span><div class="mt-12">${histogramHTML(s, v)}</div><div class="mt-16">${ringkasStatHTML(s)}</div>` : ''}</div></div>`;
  }
}

/* ---------- Bimbingan ---------- */
export async function bimbingan(el, ctx) {
  const qs = new URLSearchParams(location.hash.split('?')[1] || '');
  el.innerHTML = pageHead('Bimbingan', 'Ajukan bimbingan, pantau statusnya, dan baca catatan hasil setiap sesi.', S.mhs ? `<button class="btn" data-ajukan>${icon('plus')}Ajukan bimbingan</button>` : '');
  if (!S.mhs) {
    el.insertAdjacentHTML('beforeend', `<div class="grid main-side">${kartuMasukMhs('Masuk untuk mengajukan bimbingan', 'Pengajuan memakai identitasmu, jadi dosen tahu siapa yang mengajukan.')}
      ${panel('Jam bimbingan kosong', jamKosongHTML(), {})}</div>`); ikatKartuMasuk(el, ctx); return;
  }
  const bm = S.mhsData.bimbingan.slice().sort((a, b) => (b.tgl + b.jam).localeCompare(a.tgl + a.jam)), T = today();
  el.insertAdjacentHTML('beforeend', `<div data-isi></div>`);
  const isi = el.querySelector('[data-isi]');
  const show = () => {
    const akan = bm.filter(b => b.tgl >= T && ['menunggu', 'usul', 'disetujui'].includes(b.status)).reverse(), riwayat = bm.filter(b => !akan.includes(b));
    const row = b => `<div class="row" style="align-items:flex-start"><div class="datebox"><b>${new Date(b.tgl + 'T00:00').getDate()}</b><span>${fmtP(b.tgl).split(' ')[1]}</span></div>
      <div class="main-col"><div class="hstack"><span class="title">${esc(b.topik)}</span>${badge(b.status)}</div>
        <div class="sub"><span>${fmtS(b.tgl)}, ${jamID(b.jam)}–${jamID(toHM(toMin(b.jam) + b.durasi))}</span><span>${esc(b.cara)}${b.lokasi ? ', ' + esc(b.lokasi) : ''}</span><span>${esc(kategoriLabel(b))}</span></div>
        ${b.status === 'usul' ? notice(`Dosen mengusulkan waktu baru: <b>${fmtS(b.tgl)}, ${jamID(b.jam)}</b>.${b.balasan ? ' ' + esc(b.balasan) : ''}`, 'warn').replace('class="notice', 'class="notice mt-8') : b.balasan ? `<p class="small mt-8"><b>Catatan dosen:</b> ${esc(b.balasan)}</p>` : ''}
        ${b.catatanSesi ? `<p class="small mt-8"><b>Hasil bimbingan:</b> ${esc(b.catatanSesi)}</p>` : ''}
        ${safeUrl(b.tautan) ? `<a class="small" href="${esc(safeUrl(b.tautan))}" target="_blank" rel="noopener">Dokumen terlampir</a>` : ''}</div>
      <div class="side">${b.status === 'usul' && b.tgl >= T ? `<button class="btn sm" data-terima="${b.id}">Terima waktu baru</button>` : ''}
        <button class="btn ghost sm" data-tiket="${b.id}">Tiket</button>
        ${['menunggu', 'usul', 'disetujui'].includes(b.status) && b.tgl >= T ? `<button class="btn subtle sm" data-batal="${b.id}">Batalkan</button>` : ''}</div></div>`;
    isi.innerHTML = `<div class="grid main-side"><div class="stack">
      ${panel('Akan datang', akan.length ? `<div class="list">${akan.map(row).join('')}</div>` : empty({ ic: 'users', title: 'Tidak ada bimbingan yang akan datang', action: `<button class="btn ghost sm" data-ajukan>Ajukan bimbingan</button>` }), { flush: true })}
      ${riwayat.length ? panel(`Riwayat bimbingan (${riwayat.length})`, `<div class="list">${riwayat.map(row).join('')}</div>`, { flush: true }) : ''}
    </div>${panel('Jam bimbingan kosong', jamKosongHTML(), {})}</div>`;
    isi.querySelectorAll('[data-tiket]').forEach(b => b.onclick = () => bukaTiket(S.mhsData.bimbingan.find(x => x.id === b.dataset.tiket)));
    isi.querySelectorAll('[data-batal]').forEach(b => b.onclick = async () => {
      if (!await confirmDialog('Batalkan pengajuan bimbingan ini?', { ok: 'Batalkan bimbingan', danger: true })) return;
      const r = await sb.rpc('mhs_batal_bimbingan', { ...argMhs(), p_id: b.dataset.batal }); if (r.error) return gagal(r.error, 'Gagal membatalkan.');
      toast('Bimbingan dibatalkan.'); ctx.reload(); });
    isi.querySelectorAll('[data-terima]').forEach(b => b.onclick = async () => {
      const r = await sb.rpc('mhs_terima_usulan', { ...argMhs(), p_id: b.dataset.terima }); if (r.error) return gagal(r.error, 'Gagal menyimpan.');
      toast('Waktu baru diterima. Bimbingan disetujui.'); ctx.reload(); });
    isi.querySelectorAll('[data-ajukan]').forEach(b => b.onclick = () => formAjukan(ctx));
    isi.querySelectorAll('[data-slot]').forEach(b => b.onclick = e => { e.preventDefault(); formAjukan(ctx, b.dataset.slot); });
  };
  el.querySelector('[data-ajukan]').onclick = () => formAjukan(ctx);
  show();
  if (qs.has('ajukan')) { history.replaceState(null, '', BASE + '/bimbingan'); formAjukan(ctx, qs.get('slot')); }
}
function jamKosongHTML() {
  const per = {}; S.kosong.forEach(s => (per[s.iso] = per[s.iso] || []).push(s));
  const ks = Object.keys(per).sort().slice(0, 6);
  return ks.length ? `<div class="stack" style="gap:12px">${ks.map(iso => `<div><div class="small" style="font-weight:600;margin-bottom:6px">${fmtS(iso)}</div><div class="chipset">${per[iso].map(s => `<a class="chipsel" href="#" data-slot="${iso}_${s.jam}_${toMin(s.akhir) - toMin(s.jam)}" title="${esc(s.cara)}${s.lokasi ? ', ' + esc(s.lokasi) : ''}">${jamID(s.jam)}</a>`).join('')}</div></div>`).join('')}</div>`
    : '<p class="muted small">Belum ada jam terbuka. Kamu tetap bisa mengusulkan waktu sendiri.</p>';
}
export function formAjukan(ctx, slotPre = null) {
  if (!S.mhs) return dialogMasukMhs(ctx);
  const per = {}; S.kosong.forEach(s => (per[s.iso] = per[s.iso] || []).push(s));
  const pre = slotPre ? slotPre.replace(/_/g, '|') : '';
  const opsiKat = [['Tugas Akhir', 'Tugas akhir'], ['Umum', 'Umum (akademik, karier, dll.)'], ...kelasSaya().map(k => ['k:' + k.id, `${k.kode} ${k.nama}`])];
  openForm({
    title: 'Ajukan bimbingan', submit: 'Kirim pengajuan', wide: true,
    body: `<div class="field full"><span class="label">Pilih waktu</span>
      ${Object.keys(per).length ? `<div class="stack" style="gap:12px;margin-top:4px">${Object.keys(per).sort().slice(0, 10).map(iso => `<div><div class="small muted" style="margin-bottom:6px">${fmtS(iso)}</div><div class="chipset">${per[iso].map(s => { const v = `${iso}|${s.jam}|${toMin(s.akhir) - toMin(s.jam)}`; return `<label class="chipsel"><input type="radio" name="slot" value="${v}"${v === pre ? ' checked' : ''}>${jamID(s.jam)}–${jamID(s.akhir)}</label>`; }).join('')}</div></div>`).join('')}</div>` : '<p class="small muted">Belum ada jam terbuka.</p>'}
      <label class="chipsel mt-12" style="width:max-content"><input type="radio" name="slot" value="lain"${!pre && !Object.keys(per).length ? ' checked' : ''}>Usulkan waktu lain</label></div>
      <div class="form-grid mt-16" data-lain hidden>
        ${fieldHTML({ name: 'tgl', label: 'Tanggal', type: 'date', value: addDays(today(), 1), min: today() })}${fieldHTML({ name: 'jam', label: 'Jam', type: 'time', value: '10:00' })}
        ${fieldHTML({ name: 'durasi', label: 'Perkiraan lama', type: 'select', value: 30, options: [[20, '20 menit'], [30, '30 menit'], [45, '45 menit'], [60, '60 menit'], [90, '90 menit']] })}
        ${fieldHTML({ name: 'cara', label: 'Cara', type: 'select', value: 'Daring', options: [['Daring', 'Daring'], ['Luring', 'Luring'], ['Daring/Luring', 'Daring/Luring']] })}</div>
      <div data-cek hidden class="mt-12" aria-live="polite"></div>
      <div class="form-grid mt-16">
        ${fieldHTML({ name: 'kat', label: 'Kategori', type: 'select', value: 'Umum', options: opsiKat, full: true })}
        ${fieldHTML({ name: 'topik', label: 'Yang ingin dibahas', type: 'textarea', required: true, full: true, rows: 4, placeholder: 'Contoh: diskusi metode pada bab 3 dan hasil simulasi awal' })}
        ${fieldHTML({ name: 'tautan', label: 'Tautan dokumen', type: 'url', full: true, optional: true, placeholder: 'https://drive.google.com/…', hint: 'Bagikan dokumen dengan akses lihat untuk dosen.' })}</div>`,
    onMount: d => {
      const f = d.el.querySelector('form'), cek = f.querySelector('[data-cek]');
      const t = () => {
        const v = (f.querySelector('[name=slot]:checked') || {}).value, lain = v === 'lain';
        f.querySelector('[data-lain]').hidden = !lain; cek.hidden = !lain; if (!lain) return;
        const iso = f.tgl.value, jam = f.jam.value, dur = +f.durasi.value || 30; if (!iso || !jam) { cek.innerHTML = ''; return; }
        const m1 = toMin(jam), hari = sibukDosen(iso, iso), kena = bentrokDosen(iso, m1, m1 + dur);
        const daftar = hari.length ? `<ul class="small" style="margin:6px 0 0 18px">${hari.map(e => `<li>${e.mulai ? rentangJam(e.mulai, e.selesai) : 'Sepanjang hari'}: ${esc(labelSibuk(e))}</li>`).join('')}</ul>` : '';
        cek.innerHTML = kena.length
          ? notice(`<strong>Bentrok dengan kegiatan dosen.</strong> Pilih jam lain pada ${fmtS(iso)}.${daftar}`, 'bad')
          : notice(hari.length ? `Jam ${jamID(jam)} tidak bentrok. Kegiatan dosen pada ${fmtS(iso)}:${daftar}` : `Tidak ada kegiatan dosen pada ${fmtS(iso)}.`, 'ok');
      };
      f.addEventListener('change', t); f.addEventListener('input', t); t();
    },
    collect: f => { const o = {}; f.querySelectorAll('[name]').forEach(e => { if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else o[e.name] = (e.value || '').trim(); }); return o; },
    validate: o => ({ topik: !o.topik && 'Tuliskan yang ingin dibahas.', tautan: o.tautan && !/^https?:\/\//i.test(o.tautan) && 'Tautan harus diawali https://', _: !o.slot ? 'Pilih salah satu jam atau usulkan waktu lain.' : o.slot === 'lain' && o.tgl < today() ? 'Tanggal sudah lewat.' : o.slot === 'lain' && bentrokDosen(o.tgl, toMin(o.jam), toMin(o.jam) + (+o.durasi || 30)).length ? 'Waktu itu bentrok dengan kegiatan dosen. Pilih jam lain.' : '' }),
    onSubmit: async o => {
      let tgl, jam, dur, cara, lokasi = '', luar = false;
      if (o.slot !== 'lain') { [tgl, jam, dur] = o.slot.split('|'); dur = +dur; const s = S.kosong.find(x => x.iso === tgl && x.jam === jam); if (!s) { toast('Jam itu baru saja terisi. Pilih jam lain.', 'bad'); await ctx.reload(); return false; } cara = s.cara; lokasi = s.lokasi; }
      else { tgl = o.tgl; jam = o.jam; dur = +o.durasi; cara = o.cara; luar = true; }
      const kelas = o.kat.startsWith('k:') ? o.kat.slice(2) : null, topik = kelas ? o.topik : `[${o.kat}] ${o.topik}`;
      const r = await sb.rpc('mhs_ajukan_bimbingan', { ...argMhs(), p_tanggal: tgl, p_jam: jam + ':00', p_durasi: dur, p_cara: cara, p_lokasi: lokasi, p_kelas: kelas, p_topik: topik, p_di_luar: luar, p_tautan: o.tautan || null });
      if (r.error) { gagal(r.error, 'Pengajuan gagal dikirim.'); return false; }
      await ctx.reload(); const b = S.mhsData.bimbingan.find(x => x.id === (r.data || [])[0]?.id);
      toast('Pengajuan terkirim. Dosen akan meninjaunya.'); if (b) bukaTiket(b);
    }
  });
}

/* ---------- Keaktifan ---------- */
let kelasKk = null;
export async function keaktifan(el, ctx) {
  const ks = kelasSaya().filter(k => k.papanPublik); if (!kelasKk || !ks.some(k => k.id === kelasKk)) kelasKk = (ks[0] || {}).id;
  el.innerHTML = pageHead('Keaktifan', 'Setiap pertanyaan dan jawaban di kelas menambah poinmu. Naikkan levelmu dari Pemula sampai Teladan.',
    S.mhs && ks.length ? `<button class="btn" data-catat>${icon('hand')}Catat keaktifanku</button>` : '');
  if (!ks.length) { el.insertAdjacentHTML('beforeend', `<section class="panel">${empty({ ic: 'trophy', title: 'Belum ada papan keaktifan' })}</section>`); return; }
  el.insertAdjacentHTML('beforeend', `<div class="toolbar"><label class="sr-only" for="kkSel">Mata kuliah</label><select id="kkSel" class="input" style="width:auto;min-width:240px">${ks.map(k => `<option value="${k.id}"${k.id === kelasKk ? ' selected' : ''}>${esc(k.kode)} ${esc(k.nama)}</option>`).join('')}</select></div><div data-papan>${skeleton(3)}</div>`);
  el.querySelector('#kkSel').onchange = e => { kelasKk = e.target.value; ctx.rerender(); };
  const c = el.querySelector('[data-catat]'); if (c) c.onclick = () => formCatat(ctx);
  const r = await sb.rpc('papan_keaktifan', { p_kelas: kelasKk }); if (r.error) { el.querySelector('[data-papan]').innerHTML = notice('Papan belum bisa dimuat.', 'warn'); return; }
  const rows = r.data || [], mine = S.mhs ? S.mhsData.keaktifan.filter(x => x.kelas_id === kelasKk) : [], poinku = mine.reduce((s, x) => s + (+x.poin || 0), 0);
  const rank = S.mhs ? 1 + rows.filter(x => +x.poin > poinku).length : null, atas = rows.filter(x => +x.poin > poinku).sort((a, b) => a.poin - b.poin)[0];
  const lv = levelOf(poinku), lvNext = LEVEL.slice().reverse().find(([m]) => m > poinku);
  el.querySelector('[data-papan]').innerHTML = `<div class="grid main-side"><div class="stack">
      ${S.mhs ? `<div class="me-card"><div class="rank">#${mine.length ? rank : '–'}<small>peringkatmu</small></div><div><h3>${nf(poinku)} poin, level ${lv[1]}</h3>
        <p class="mt-8">${!mine.length ? 'Belum ada poin di kelas ini. Ajukan pertanyaan atau jawab soal di pertemuan berikutnya.' : atas ? `${nf(+atas.poin - poinku + 0.5)} poin lagi untuk menyalip peringkat #${atas.peringkat}.` : 'Kamu di puncak papan. Pertahankan!'}</p>
        ${lvNext ? `<div class="progress"><i style="width:${Math.min(100, Math.round(poinku / lvNext[0] * 100))}%"></i></div><p class="small mt-8">${nf(lvNext[0] - poinku)} poin lagi menuju level ${lvNext[1]}</p>` : ''}</div></div>` : ''}
      ${panel('Papan kelas', papanHTML(rows) + (rows.length > 3 ? `<details class="mt-16"><summary class="small" style="cursor:pointer;color:var(--blue);font-weight:600">Lihat peringkat 4 dan seterusnya (${rows.length - 3})</summary><div class="mt-12">${daftarPeringkatHTML(rows)}</div></details>` : ''))}
    </div><div class="stack">
      ${panel('Level', `<div class="list">${LEVEL.slice().reverse().map(([m, n, c]) => `<div class="row" style="padding:9px 0"><span class="level" style="--lv:${c}"><i></i>${n}</span><span class="small muted" style="margin-left:auto">${m ? `mulai ${m} poin` : 'awal'}</span></div>`).join('')}</div><p class="small muted mt-12">Bertanya +0,5 poin. Menjawab soal +1 poin. Dosen bisa menambahkan poin untuk presentasi dan diskusi.</p>`)}
      ${S.mhs ? panel('Riwayat poinku', mine.length ? `<div class="list">${mine.map(x => `<div class="row"><div class="main-col"><div class="title">${esc(x.jenis)} <span class="muted">+${nf(+x.poin)}</span></div><div class="sub"><span>Pertemuan ${x.pertemuan}</span><span>${fmtPY(x.tanggal)}</span><span>${x.dicatat_oleh === 'mahasiswa' ? 'Dicatat sendiri' : 'Dicatat dosen'}</span></div></div>${x.dicatat_oleh === 'mahasiswa' ? `<button class="iconbtn" data-hapus="${x.id}" aria-label="Hapus catatan">${icon('trash')}</button>` : ''}</div>`).join('')}</div>` : '<p class="muted small">Belum ada.</p>', { flush: !!mine.length })
        : kartuMasukMhs('Masuk untuk mencatat poinmu', 'Kamu bisa mencatat sendiri saat bertanya atau menjawab di kelas.')}
    </div></div>`;
  ikatKartuMasuk(el, ctx);
  el.querySelectorAll('[data-hapus]').forEach(b => b.onclick = async () => {
    if (!await confirmDialog('Hapus catatan keaktifan ini?', { ok: 'Hapus', danger: true })) return;
    const r = await sb.rpc('mhs_hapus_keaktifan', { ...argMhs(), p_id: b.dataset.hapus });
    if (r.error) return gagal(r.error, 'Gagal menghapus.'); if (!r.data) return toast('Catatan dari dosen hanya bisa dihapus dosen.', 'info');
    toast('Catatan dihapus.'); ctx.reload(); });
}
function formCatat(ctx) {
  const k = kelasById(kelasKk), ev = kelasEvents(k).filter(e => e.tipe === 'kuliah' && e.iso <= today()).pop();
  openForm({
    title: 'Catat keaktifanku', submit: 'Catat', drawer: false,
    intro: `${esc(k.kode)} ${esc(k.nama)}. Catat dengan jujur; dosen bisa memeriksa dan menghapus catatan yang tidak sesuai.`,
    fields: [{ name: 'jenis', label: 'Yang kamu lakukan', type: 'select', value: 'Bertanya', options: [['Bertanya', 'Bertanya (+0,5)'], ['Menjawab', 'Menjawab soal (+1)']] },
      { name: 'pertemuan', label: 'Pertemuan ke-', type: 'number', value: ev ? ev.pert : 1, min: 1, max: 52 },
      { name: 'catatan', label: 'Catatan singkat', full: true, optional: true, placeholder: 'Contoh: bertanya tentang syarat KKT' }],
    onSubmit: async v => { const r = await sb.rpc('mhs_catat_keaktifan', { ...argMhs(), p_kelas: kelasKk, p_pertemuan: +v.pertemuan || 1, p_jenis: v.jenis, p_catatan: v.catatan || null });
      if (r.error) { gagal(r.error, 'Gagal mencatat.'); return false; } toast(`+${v.jenis === 'Bertanya' ? '0,5' : '1'} poin tercatat.`); ctx.reload(); }
  });
}
