// Komponen tampilan bersama: agenda, kalender, rincian acara, kartu kursus, badge, histogram, papan keaktifan, tiket
import { S, STATUS, warnaKelas, kelasById, namaKelas, sb } from '../data/api.js';
import { agenda, evKalender } from '../data/agenda.js';
import { esc, safeUrl, uid } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { fmt, fmtS, fmtP, today, addDays, D, isoOf, BULAN, HARI3, rentangJam, jamID, nf, toMin, toHM, senin } from '../lib/format.js';
import { openDialog, openForm, toast, gagal, empty, confirmDialog } from '../lib/ui.js';
import { unduhIcs, outlookURL, googleURL } from '../lib/files.js';

export const badge = (st, map = STATUS) => { const [l, c] = map[st] || [st, '']; return `<span class="badge ${c}">${esc(l)}</span>`; };
export const kelasDot = k => `<span class="dot" style="background:${warnaKelas(k)}"></span>`;
export const kategoriLabel = b => b.kategori || (b.kelasId ? namaKelas(b.kelasId) : 'Umum');

/* ---------- daftar agenda per hari ---------- */
let REG = [];
export function agendaHTML(evs, { from, to, kosong = 'Tidak ada agenda.', tampilKosong = false } = {}) {
  REG = REG.length > 2000 ? [] : REG;
  const hari = {}; evs.forEach(e => (hari[e.iso] = hari[e.iso] || []).push(e));
  let days = Object.keys(hari).sort();
  if (tampilKosong && from && to) { days = []; for (let i = from; i <= to; i = addDays(i, 1)) days.push(i); }
  if (!days.length) return empty({ ic: 'calendar', title: kosong });
  const T = today();
  return days.map(iso => {
    const l = hari[iso] || [], d = D(iso);
    return `<div class="agenda-day${iso === T ? ' today' : ''}"><div class="dl">${iso === T ? 'Hari ini' : HARI3[d.getDay()] + ', ' + d.getDate()}<span>${fmtP(iso)}</span></div>
      <div>${l.length ? l.map(e => { const i = REG.push(e) - 1;
        return `<button class="ag-item ${e.status || ''}" data-ev="${i}" style="--c:${e.warna}"><span class="bar" style="width:4px;align-self:stretch;border-radius:4px;background:${e.warna}"></span>
          <span class="time">${rentangJam(e.mulai, e.selesai)}</span>
          <span style="flex:1;min-width:0"><span class="t">${esc(e.judul)}</span>
            <span class="sub small muted" style="display:flex;flex-wrap:wrap;gap:2px 12px">${e.kode ? `<span>${esc(e.kode)}</span>` : ''}${e.ruang ? `<span>${icon('pin', 'i14')} ${esc(e.ruang)}</span>` : ''}<span>${esc(e.jenis)}</span></span>
            ${e.statusText ? `<span class="badge ${e.status === 'batal' ? 'bad' : e.status === 'diganti' || e.status === 'usul' ? 'warn' : e.status === 'menunggu' ? 'warn' : 'ok'} mt-8">${esc(e.statusText)}</span>` : ''}</span></button>`;
      }).join('') : '<span class="small muted">Kosong</span>'}</div></div>`;
  }).join('');
}
export function ikatAgenda(root, ctx, role) {
  root.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => rincianAcara(REG[+b.dataset.ev], ctx, role));
}

/* ---------- rincian satu acara ---------- */
export function rincianAcara(e, ctx, role) {
  if (!e) return;
  const k = e.kelasId ? kelasById(e.kelasId) : null, dosen = role === 'dosen' && S.isDosen, ev = evKalender(e);
  let aksi = '';
  if (dosen) {
    if (e.tipe === 'kuliah') aksi = e.status ? `<button class="btn ghost" data-a="pulih">${icon('refresh')}Pulihkan pertemuan</button>` : `<button class="btn" data-a="ubah">${icon('edit')}Pindahkan atau batalkan</button>`;
    else if (e.tipe === 'ganti' && e.pid) aksi = `<button class="btn ghost" data-a="pulih">${icon('trash')}Hapus pengganti</button>`;
    else if (e.tipe === 'akt') aksi = e.status === 'batal' ? `<button class="btn ghost" data-a="akt-pulih">Aktifkan lagi tanggal ini</button>` : `<button class="btn ghost" data-a="akt-batal">Batalkan tanggal ini</button>`;
  }
  const d = openDialog({
    title: e.judul,
    body: `<div class="hstack" style="margin-bottom:14px"><span class="dot" style="background:${e.warna};width:12px;height:12px"></span><span class="muted">${esc(e.jenis)}</span>${e.statusText ? `<span class="badge ${e.status === 'batal' ? 'bad' : 'warn'}">${esc(e.statusText)}</span>` : ''}</div>
      <dl class="kv"><dt>Tanggal</dt><dd>${fmt(e.iso)}</dd><dt>Waktu</dt><dd>${rentangJam(e.mulai, e.selesai)}</dd>
      <dt>Tempat</dt><dd>${esc(e.ruang || '—')}</dd>${k ? `<dt>Mata kuliah</dt><dd><a href="#/${role === 'dosen' ? 'dosen' : 'mhs'}/kursus/${k.id}">${esc(k.kode)} ${esc(k.nama)}</a></dd>` : ''}
      ${e.info ? `<dt>Keterangan</dt><dd>${esc(e.info)}</dd>` : ''}</dl>
      ${role !== 'dosen' && (e.tipe === 'akt' || e.tipe === 'sibuk') ? `<p class="small muted mt-16">Butuh bimbingan? Pilih jam kosong atau usulkan waktu di luar kegiatan ini. <a href="#/mhs/bimbingan?ajukan">Ajukan bimbingan</a></p>` : `<div class="hstack mt-24"><span class="small muted">Tambahkan ke kalender:</span>
        <a class="btn subtle sm" href="${outlookURL(ev)}" target="_blank" rel="noopener">Outlook</a>
        <a class="btn subtle sm" href="${googleURL(ev)}" target="_blank" rel="noopener">Google</a>
        <button class="btn subtle sm" data-a="ics">Unduh .ics</button></div>`}`,
    foot: aksi ? aksi + '<button class="btn ghost" data-close>Tutup</button>' : '<button class="btn ghost" data-close>Tutup</button>'
  });
  d.el.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
    const a = b.dataset.a;
    if (a === 'ics') return unduhIcs(ev, 'agenda-' + e.iso);
    if (a === 'ubah') { d.close(); return formUbahPertemuan(e, ctx); }
    if (a === 'pulih') {
      const l = (k.perubahan || []).filter(p => p.id !== e.pid);
      const r = await sb.from('kelas').update({ perubahan: l }).eq('id', k.id).select();
      if (r.error) return gagal(r.error, 'Gagal memulihkan.'); d.close(); toast('Pertemuan dipulihkan.'); return ctx.reload();
    }
    if (a === 'akt-batal' || a === 'akt-pulih') {
      const x = S.aktivitas.find(z => z.id === e.aid); let l = (x.batal || []).filter(t => t !== e.iso); if (a === 'akt-batal') l.push(e.iso);
      const r = await sb.from('aktivitas').update({ batal_tanggal: l.sort() }).eq('id', x.id).select();
      if (r.error) return gagal(r.error, 'Gagal menyimpan.'); d.close(); toast(a === 'akt-batal' ? 'Aktivitas dibatalkan pada tanggal ini.' : 'Aktivitas aktif lagi.'); return ctx.reload();
    }
  });
}
export function formUbahPertemuan(e, ctx) {
  const k = kelasById(e.kelasId);
  openForm({
    title: 'Pindahkan atau batalkan pertemuan', submit: 'Simpan perubahan',
    intro: `${esc(k.kode)} ${esc(k.nama)}, ${fmt(e.iso)} pukul ${rentangJam(e.mulai, e.selesai)}`,
    fields: [
      { name: 'jenis', label: 'Apa yang terjadi?', type: 'select', value: 'ganti', options: [['ganti', 'Dipindah ke tanggal lain'], ['batal', 'Dibatalkan tanpa pengganti']], full: true },
      { name: 'tgl', label: 'Tanggal pengganti', type: 'date', value: e.iso },
      { name: 'mulai', label: 'Mulai', type: 'time', value: e.mulai }, { name: 'selesai', label: 'Selesai', type: 'time', value: e.selesai },
      { name: 'ruang', label: 'Ruang atau tautan', value: e.ruang, optional: true },
      { name: 'cat', label: 'Catatan untuk mahasiswa', full: true, optional: true, placeholder: 'Contoh: siapkan bab 3' },
      { name: 'umumkan', label: 'Terbitkan juga sebagai pengumuman kelas', type: 'checkbox', value: true, full: true }
    ],
    onMount: a => { const j = a.el.querySelector('[name=jenis]'), t = () => ['tgl', 'mulai', 'selesai', 'ruang'].forEach(n => a.el.querySelector(`[data-f=${n}]`).hidden = j.value !== 'ganti'); j.onchange = t; t(); },
    validate: v => v.jenis === 'ganti' ? { tgl: !v.tgl && 'Pilih tanggal pengganti.', selesai: toMin(v.selesai) <= toMin(v.mulai) && 'Jam selesai harus setelah jam mulai.' } : {},
    onSubmit: async v => {
      const p = { id: uid(), asal: e.iso, asalJam: e.mulai, jenis: v.jenis, cat: v.cat };
      if (v.jenis === 'ganti') Object.assign(p, { tgl: v.tgl, mulai: v.mulai, selesai: v.selesai, ruang: v.ruang });
      const l = (k.perubahan || []).filter(x => !(x.asal === e.iso && (!x.asalJam || x.asalJam === e.mulai))); l.push(p);
      const r = await sb.from('kelas').update({ perubahan: l }).eq('id', k.id).select();
      if (r.error) { gagal(r.error, 'Gagal menyimpan.'); return false; }
      if (v.umumkan) {
        const judul = v.jenis === 'ganti' ? `${k.kode} ${fmtP(e.iso)} dipindah ke ${fmtP(v.tgl)}` : `${k.kode} ${fmtP(e.iso)} dibatalkan`;
        const isi = v.jenis === 'ganti' ? `Kuliah ${k.nama} tanggal ${fmt(e.iso)} dipindah ke ${fmt(v.tgl)}, pukul ${jamID(v.mulai)}–${jamID(v.selesai)}${v.ruang ? ' di ' + v.ruang : ''}.${v.cat ? ' ' + v.cat : ''}`
          : `Kuliah ${k.nama} tanggal ${fmt(e.iso)} dibatalkan.${v.cat ? ' ' + v.cat : ''}`;
        await sb.from('pengumuman').insert({ dosen_id: S.dosenId, judul, isi, kelas_id: k.id, disematkan: false });
      }
      toast(v.jenis === 'ganti' ? `Pertemuan dipindah ke ${fmtS(v.tgl)}.` : 'Pertemuan dibatalkan.'); ctx.reload();
    }
  });
}

/* ---------- kalender bulan ---------- */
export function kalenderBulan(host, { getEv, ctx, role, onDay }) {
  let y = host._y ?? new Date().getFullYear(), m = host._m ?? new Date().getMonth();
  const draw = () => {
    host._y = y; host._m = m;
    const first = new Date(y, m, 1), start = new Date(y, m, 1 - ((first.getDay() + 6) % 7)), cells = [];
    for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); cells.push(isoOf(d)); }
    const evs = getEv(cells[0], cells[41]), per = {}; evs.forEach(e => (per[e.iso] = per[e.iso] || []).push(e));
    const T = today();
    host.innerHTML = `<div class="cal-head"><h3>${BULAN[m]} ${y}</h3><div class="hstack">
        <button class="iconbtn" data-k="-1" aria-label="Bulan sebelumnya">${icon('chevL')}</button>
        <button class="btn ghost sm" data-k="0">Hari ini</button>
        <button class="iconbtn" data-k="1" aria-label="Bulan berikutnya">${icon('chevR')}</button></div></div>
      <div class="cal" role="grid">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(x => `<div class="dow" role="columnheader">${x}</div>`).join('')}
      ${cells.map(iso => { const l = per[iso] || [], d = D(iso);
        return `<button class="cell${d.getMonth() !== m ? ' out' : ''}${iso === T ? ' today' : ''}" data-iso="${iso}" aria-label="${fmt(iso)}, ${l.length} agenda">
          <span class="n">${d.getDate()}</span>${l.slice(0, 3).map(e => `<span class="ev ${e.status || ''}" style="--c:${e.warna}">${e.mulai ? jamID(e.mulai) + ' ' : ''}${esc(e.kode || e.judul)}</span>`).join('')}
          ${l.length > 3 ? `<span class="more">+${l.length - 3} lagi</span>` : ''}<span class="dots">${l.slice(0, 5).map(e => `<i style="--c:${e.warna}"></i>`).join('')}</span></button>`; }).join('')}</div>`;
    host.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = +b.dataset.k; if (!k) { y = new Date().getFullYear(); m = new Date().getMonth(); } else { m += k; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } } draw(); });
    host.querySelectorAll('[data-iso]').forEach(c => c.onclick = () => onDay ? onDay(c.dataset.iso) : hariDialog(c.dataset.iso, getEv, ctx, role));
  };
  draw();
}
export function hariDialog(iso, getEv, ctx, role) {
  const evs = getEv(iso, iso);
  const d = openDialog({ title: fmt(iso), body: `<div class="list">${agendaHTML(evs, { kosong: 'Tidak ada agenda di hari ini.' })}</div>` });
  d.body.querySelectorAll('.agenda-day').forEach(x => { x.style.gridTemplateColumns = '1fr'; x.style.padding = '0'; x.querySelector('.dl').hidden = true; });
  ikatAgenda(d.body, ctx, role);
}

/* ---------- kartu mata kuliah ---------- */
export function kartuKursus(k, base, extra = '') {
  const n = S.berkas.filter(b => b.kelasId === k.id).length;
  const jad = k.sesi.map(s => `${['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][s.hari]} ${jamID(s.mulaiJam)}`).join(', ');
  return `<a class="panel course" href="${base}/kursus/${k.id}" style="--c:${warnaKelas(k)}"><span class="stripe"></span>
    <div class="body"><span class="code">${esc(k.kode)}${k.semester ? ` <span class="muted">${esc(k.semester)} ${esc(k.tahun)}</span>` : ''}</span><h3>${esc(k.nama)}</h3>
      ${k.deskripsi ? `<p class="small muted" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(k.deskripsi)}</p>` : ''}${extra}</div>
    <div class="foot"><span>${icon('clock')}${esc(jad || 'Jadwal belum diatur')}</span><span>${icon('folder')}${n} materi</span>${k.arsip ? '<span class="badge plain">Arsip</span>' : ''}</div></a>`;
}

/* ---------- statistik nilai ---------- */
const BIN = [['< 40', 0, 40], ['40–54', 40, 55], ['55–64', 55, 65], ['65–74', 65, 75], ['75–84', 75, 85], ['85–100', 85, 1e9]];
export function statNilai(arr) {
  const v = arr.map(x => +x.nilai).filter(x => !isNaN(x)).sort((a, b) => a - b), n = v.length; if (!n) return null;
  const mean = v.reduce((s, x) => s + x, 0) / n, med = n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
  const sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / n);
  const huruf = {}; arr.forEach(x => { const h = String(x.huruf || '').trim(); if (h) huruf[h] = (huruf[h] || 0) + 1; });
  return { n, mean, med, sd, min: v[0], max: v[n - 1], v, bins: BIN.map(([l, a, b]) => ({ l, a, b, n: v.filter(x => x >= a && x < b).length })), huruf };
}
export function histogramHTML(st, saya = null) {
  const mx = Math.max(1, ...st.bins.map(b => b.n));
  return `<div class="histo" role="img" aria-label="Sebaran nilai kelas">${st.bins.map(b => `<div class="hrow${saya != null && saya >= b.a && saya < b.b ? ' me' : ''}"><span>${b.l}</span><span class="hbar"><i style="width:${Math.round(b.n / mx * 100)}%"></i></span><span class="small muted" style="text-align:right">${b.n}</span></div>`).join('')}</div>`;
}
export const ringkasStatHTML = st => `<div class="grid cols-4" style="gap:10px">${[['Rata-rata', nf(st.mean)], ['Median', nf(st.med)], ['Tertinggi', nf(st.max)], ['Terendah', nf(st.min)]].map(([k, v]) => `<div class="stat panel" style="padding:12px 14px"><span class="k">${k}</span><span class="v" style="font-size:22px">${v}</span></div>`).join('')}</div>`;

/* ---------- papan keaktifan (motivasi) ---------- */
export const LEVEL = [[10, 'Teladan', '#142B4A'], [5, 'Bintang', '#D6A85F'], [2, 'Aktif', '#2F6DB5'], [0, 'Pemula', '#9AA6B6']];
export const levelOf = p => LEVEL.find(([min]) => p >= min);
const medalSVG = (c1, c2) => `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 2h10l6 16-8 4zM44 2H34l-6 16 8 4z" fill="#234C72"/><circle cx="32" cy="38" r="21" fill="${c1}"/><circle cx="32" cy="38" r="16" fill="none" stroke="${c2}" stroke-width="2.5"/></svg>`;
const MEDAL = { 1: ['#D6A85F', '#F3DDB0'], 2: ['#B8C2CF', '#E6EBF1'], 3: ['#C98B5A', '#EBC8A8'] };
export function papanHTML(rows, { sorot = null } = {}) {
  if (!rows.length) return `<div class="board-empty">${icon('trophy')}<p class="mt-8">Belum ada poin. Jadilah yang pertama bertanya atau menjawab di kelas.</p></div>`;
  const top = rows.slice(0, 3);
  const pod = [1, 0, 2].filter(i => top[i]).map(i => { const r = top[i], p = i + 1, rk = Math.min(+r.peringkat || p, 3), lv = levelOf(+r.poin);
    return `<div class="podium p${p}">${rk === 1 ? `<svg class="crown" viewBox="0 0 26 18" aria-hidden="true"><path d="M2 16 4 4l6 6 3-8 3 8 6-6 2 12z" fill="currentColor"/></svg>` : ''}
      <span class="medal">${medalSVG(...MEDAL[rk])}<b>${r.peringkat || p}</b></span>
      <span class="nm" title="${esc(r.nama)}">${esc(r.nama)}</span><span class="pt">${nf(r.poin)} poin</span>
      <span class="level" style="--lv:${lv[2]}"><i></i>${lv[1]}</span>
      <span class="block" aria-hidden="true">${r.peringkat || p}</span></div>`; }).join('');
  return `<div class="board">${pod}</div>`;
}
export function daftarPeringkatHTML(rows, start = 3) {
  const l = rows.slice(start); if (!l.length) return '';
  return `<table class="data"><thead><tr><th style="width:56px">#</th><th>Nama</th><th>Level</th><th class="num">Poin</th></tr></thead><tbody>
    ${l.map(r => { const lv = levelOf(+r.poin); return `<tr><td class="num">${r.peringkat}</td><td>${esc(r.nama)}</td><td><span class="level" style="--lv:${lv[2]}"><i></i>${lv[1]}</span></td><td class="num">${nf(r.poin)}</td></tr>`; }).join('')}</tbody></table>`;
}

/* ---------- tiket bimbingan ---------- */
export function tiketHTML(b) {
  return `<div class="ticket"><div class="top"><div><p>Tiket bimbingan</p><h3 style="margin-top:4px">${esc(b.nama)}</h3><p>${esc(b.nim)}</p></div>
      <div style="text-align:right"><p>Kode akses</p><div class="code">${esc(b.kode || '—')}</div></div></div>
    <div class="bot"><dl class="kv"><dt>Tanggal</dt><dd>${fmt(b.tgl)}</dd><dt>Waktu</dt><dd>${jamID(b.jam)}–${jamID(toHM(toMin(b.jam) + (+b.durasi || 30)))} (${b.durasi} menit)</dd>
      <dt>Cara</dt><dd>${esc(b.cara)}${b.lokasi ? `, ${esc(b.lokasi)}` : ''}</dd><dt>Kategori</dt><dd>${esc(kategoriLabel(b))}</dd><dt>Status</dt><dd>${badge(b.status)}</dd>
      <dt>Topik</dt><dd>${esc(b.topik)}</dd></dl></div><div class="perf"></div>
    <div class="bot small muted">Tunjukkan tiket ini saat bimbingan. Simpan kode akses bila ingin memeriksa status tanpa masuk.</div></div>`;
}
export const evBimbingan = b => ({ judul: 'Bimbingan ' + (S.isDosen ? b.nama : 'dengan ' + S.dosen.nama), iso: b.tgl, jam: b.jam, durasi: +b.durasi || 30,
  lokasi: b.lokasi || b.cara, ket: `${b.nim}\n${b.topik}${b.balasan ? '\nCatatan: ' + b.balasan : ''}` });
export function bukaTiket(b) {
  const ev = evBimbingan(b);
  const d = openDialog({ title: 'Tiket bimbingan', body: tiketHTML(b),
    foot: `<a class="btn ghost" href="${outlookURL(ev)}" target="_blank" rel="noopener">Outlook</a><a class="btn ghost" href="${googleURL(ev)}" target="_blank" rel="noopener">Google</a><button class="btn ghost" data-ics>Unduh .ics</button><button class="btn" data-close>Selesai</button>` });
  d.el.querySelector('[data-ics]').onclick = () => unduhIcs(ev, 'bimbingan-' + b.tgl);
}

/* ---------- pratinjau berkas ---------- */
export function pratinjau(url, judul) {
  url = safeUrl(url); if (!url) return toast('Berkas ini tidak punya tautan.', 'info');
  let src = url;
  const g = url.match(/drive\.google\.com\/file\/d\/([^/]+)/); if (g) src = `https://drive.google.com/file/d/${g[1]}/preview`;
  else if (/\.(docx?|pptx?|xlsx?)(\?|$)/i.test(url)) src = 'https://view.officeapps.live.com/op/embed.aspx?src=' + encodeURIComponent(url);
  else if (!/\.(pdf|png|jpe?g|gif|webp|svg)(\?|$)/i.test(url) && !/docs\.google\.com/.test(url)) src = '';
  openDialog({ title: judul || 'Pratinjau', wide: true,
    body: src ? `<iframe src="${esc(src)}" title="${esc(judul || 'Pratinjau')}" style="width:100%;height:68vh;border:1px solid var(--line);border-radius:10px;background:#fff" loading="lazy" referrerpolicy="no-referrer"></iframe>`
      : `<p>Pratinjau tidak tersedia untuk tautan ini.</p>`,
    foot: `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${icon('external')}Buka di tab baru</a>` });
}
export const jenisIcon = j => ({ Tugas: 'clipboard', Slide: 'layers', Modul: 'book', Latihan: 'edit', Rujukan: 'link', Template: 'file' }[j] || 'file');
export { agenda };
