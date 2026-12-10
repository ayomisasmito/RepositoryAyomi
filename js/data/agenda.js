// Mesin agenda: kuliah (UTS/UAS otomatis, ganti/batal), aktivitas, bimbingan
import { S, warnaKelas, WARNA_BIMB, WARNA_AKT, namaKelas, kelasAktif } from './api.js';
import { addDays, isoOf, toMin, toHM, fmtS, jamID, D } from '../lib/format.js';

export const PEKAN_UTS = 8, PEKAN_UAS = 16;
const awalPekan = iso => { const d = D(iso); d.setDate(d.getDate() - d.getDay()); return d; };
export const tglPekan = (k, n, h) => { const d = awalPekan(k.mulai); d.setDate(d.getDate() + 7 * (n - 1) + h); return isoOf(d); };
export function pekanUjian(k) {
  const N = Math.max(+k.pekan || 16, 1);
  return { N, uts: N >= PEKAN_UTS ? PEKAN_UTS : 0, uas: N >= PEKAN_UAS ? PEKAN_UAS : (N > PEKAN_UTS ? N : 0) };
}
/** Semua kejadian satu kelas */
export function kelasEvents(k) {
  const out = []; if (!k.mulai || !(k.sesi || []).length) return out;
  const { N, uts, uas } = pekanUjian(k), warna = warnaKelas(k);
  const sesi = k.sesi.slice().sort((a, b) => a.hari - b.hari || toMin(a.mulaiJam) - toMin(b.mulaiJam));
  const reg = [];
  for (let w = 1; w <= N; w++) {
    if (w === uts || w === uas) continue;
    sesi.forEach(s => { const iso = tglPekan(k, w, s.hari); if (iso >= k.mulai) reg.push({ iso, w, s }); });
  }
  reg.sort((a, b) => a.iso.localeCompare(b.iso) || toMin(a.s.mulaiJam) - toMin(b.s.mulaiJam));
  reg.forEach((r, i) => {
    const s = r.s, pert = i + 1;
    const topik = (k.rencana || []).find(x => +x.pekan === r.w);
    const ev = { tipe: 'kuliah', kelasId: k.id, iso: r.iso, w: r.w, pert, mulai: s.mulaiJam, selesai: s.selesaiJam, ruang: s.ruang,
      judul: k.nama, kode: k.kode, jenis: 'Kuliah', info: `Pertemuan ${pert}, pekan ${r.w}` + (topik && topik.topik ? `: ${topik.topik}` : ''), warna, status: '', statusText: '' };
    const p = (k.perubahan || []).find(x => x.asal === r.iso && (!x.asalJam || x.asalJam === s.mulaiJam));
    if (p) {
      ev.pid = p.id;
      if (p.jenis === 'ganti' && p.tgl) {
        ev.status = 'diganti';
        ev.statusText = `Dipindah ke ${fmtS(p.tgl)}${p.mulai ? ', ' + jamID(p.mulai) : ''}${p.ruang ? ', ' + p.ruang : ''}`;
        out.push({ tipe: 'ganti', kelasId: k.id, pid: p.id, iso: p.tgl, w: r.w, pert, mulai: p.mulai || s.mulaiJam, selesai: p.selesai || s.selesaiJam,
          ruang: p.ruang || s.ruang, judul: k.nama, kode: k.kode, jenis: 'Kuliah pengganti',
          info: `Pengganti pertemuan ${pert}` + (p.cat ? `. ${p.cat}` : ''), warna, status: 'pengganti', statusText: `Pengganti untuk ${fmtS(r.iso)}` });
      } else { ev.status = 'batal'; ev.statusText = 'Dibatalkan' + (p.cat ? `: ${p.cat}` : ''); }
    }
    out.push(ev);
  });
  const f = sesi[0];
  [['UTS', uts, k.utsTgl, k.utsMulai, k.utsSelesai, k.utsRuang], ['UAS', uas, k.uasTgl, k.uasMulai, k.uasSelesai, k.uasRuang]].forEach(([nm, w, tg, m1, m2, rg]) => {
    if (!w && !tg) return;
    out.push({ tipe: 'ujian', kelasId: k.id, iso: tg || tglPekan(k, w, f.hari), w, mulai: m1 || f.mulaiJam, selesai: m2 || f.selesaiJam, ruang: rg || f.ruang,
      judul: `${nm} ${k.nama}`, kode: k.kode, jenis: nm === 'UTS' ? 'Ujian tengah semester' : 'Ujian akhir semester',
      info: (w ? `Pekan ${w}` : '') + (m1 ? '' : ', jam dan ruang mengikuti kuliah biasa'), warna, status: '', statusText: '' });
  });
  return out;
}
export function kenaAktivitas(a, iso, w, tampilBatal) {
  let ok;
  if (a.ulang === 'mingguan') ok = (a.hariList && a.hariList.length ? a.hariList : [a.hari]).includes(w) && (!a.tgl || iso >= a.tgl) && (!a.tglAkhir || iso <= a.tglAkhir);
  else if (a.ulang === 'rentang') ok = a.tgl <= iso && iso <= (a.tglAkhir || a.tgl);
  else ok = a.tgl === iso;
  if (!ok) return false;
  return tampilBatal ? true : !(a.batal || []).includes(iso);
}
function aktEvents(from, to) {
  const out = [];
  S.aktivitas.forEach(a => {
    for (let iso = from; iso <= to; iso = addDays(iso, 1)) {
      const w = D(iso).getDay(); if (!kenaAktivitas(a, iso, w, true)) continue;
      const bt = (a.batal || []).includes(iso);
      out.push({ tipe: 'akt', aid: a.id, iso, mulai: a.seharian ? '' : a.mulai, selesai: a.seharian ? '' : a.selesai, ruang: a.lokasi || '',
        judul: a.judul, jenis: 'Aktivitas dosen', info: '', warna: a.warna || WARNA_AKT, status: bt ? 'batal' : '', statusText: bt ? 'Dibatalkan' : '' });
    }
  });
  return out;
}
export const urutEv = (a, b) => a.iso.localeCompare(b.iso) || toMin(a.mulai || '00:00') - toMin(b.mulai || '00:00') || String(a.judul).localeCompare(String(b.judul));
/**
 * agenda(from, to, {akt, bimb, kelasIds})
 *  akt: sertakan aktivitas dosen (dosen saja); bimb: daftar bimbingan yang disertakan
 */
export function agenda(from, to, { akt = false, bimb = [], kelasIds = null } = {}) {
  const ev = [];
  kelasAktif().filter(k => !kelasIds || kelasIds.includes(k.id)).forEach(k => kelasEvents(k).forEach(e => { if (e.iso >= from && e.iso <= to) ev.push(e); }));
  if (akt) aktEvents(from, to).forEach(e => ev.push(e));
  bimb.forEach(b => {
    if (!b.tgl || b.tgl < from || b.tgl > to || ['ditolak', 'dibatalkan'].includes(b.status)) return;
    ev.push({ tipe: 'bimb', bid: b.id, iso: b.tgl, mulai: b.jam, selesai: toHM(toMin(b.jam) + (+b.durasi || 30)), ruang: b.lokasi || b.cara || '',
      judul: `Bimbingan: ${b.nama}`, jenis: 'Bimbingan', info: b.topik, warna: WARNA_BIMB, st: b.status,
      status: b.status === 'menunggu' ? 'menunggu' : b.status === 'usul' ? 'usul' : '', statusText: b.status === 'menunggu' ? 'Menunggu persetujuan' : b.status === 'usul' ? 'Usulan waktu baru' : '' });
  });
  S.pengumuman.forEach(p => {
    if (!p.ganti || !p.ganti.tanggal) return; const k = S.kelas.find(x => x.id === p.kelasId);
    if (k && k.arsip) return; if (kelasIds && k && !kelasIds.includes(k.id)) return;
    const t = p.ganti.tanggal; if (t < from || t > to) return;
    ev.push({ tipe: 'ganti', iso: t, mulai: p.ganti.mulai, selesai: p.ganti.selesai, ruang: p.ganti.ruang, judul: k ? k.nama : p.judul, kode: k ? k.kode : '',
      jenis: 'Kuliah pengganti', info: p.judul, warna: k ? warnaKelas(k) : WARNA_BIMB, status: 'pengganti', statusText: 'Kuliah pengganti' });
  });
  return ev.sort(urutEv);
}
export function bentrokDengan(iso, m1, m2, kecuali = null) {
  return agenda(iso, iso, { akt: true, bimb: S.bimbingan }).filter(e => {
    if (e.status === 'batal' || e.status === 'diganti' || (kecuali && e.bid === kecuali)) return false;
    const x = !e.mulai ? 0 : toMin(e.mulai), y = !e.mulai ? 1440 : toMin(e.selesai || '23:59');
    return m1 < y && x < m2;
  }).map(e => e.judul);
}
export const evKalender = e => ({ judul: (e.kode ? e.kode + ' ' : '') + e.judul, iso: e.iso, jam: e.mulai || '00:00',
  durasi: e.mulai ? Math.max(15, toMin(e.selesai) - toMin(e.mulai)) : 1440, lokasi: e.ruang || '', ket: [e.jenis, e.info].filter(Boolean).join('\n') });
export { namaKelas };
