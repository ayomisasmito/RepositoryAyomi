// Dosen: kalender & jadwal (agenda, bulan, aktivitas, jam bimbingan)
import { S, sb, WARNA_AKT } from '../../data/api.js';
import { agenda } from '../../data/agenda.js';
import { esc } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { today, addDays, senin, fmt, fmtP, fmtPY, HARI, jamID, setelah } from '../../lib/format.js';
import { empty, panel } from '../../lib/ui.js';
import { unduhIcs } from '../../lib/files.js';
import { pageHead } from '../../shell.js';
import { agendaHTML, ikatAgenda, kalenderBulan } from '../../components/views.js';
import { formAktivitas, formSlot, hapusBaris } from '../../components/forms.js';

let tab = 'agenda', minggu = 0;
const BD = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export const rinciAkt = a => (a.ulang === 'mingguan' ? 'Setiap ' + a.hariList.slice().sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)).map(h => HARI[h]).join(', ') + (a.tgl ? `, mulai ${fmtP(a.tgl)}` : '') + (a.tglAkhir ? ` sampai ${fmtPY(a.tglAkhir)}` : '')
  : a.ulang === 'rentang' ? `${fmtP(a.tgl)} – ${fmtPY(a.tglAkhir || a.tgl)}` : fmt(a.tgl)) + `, ${a.seharian ? 'sepanjang hari' : jamID(a.mulai) + '–' + jamID(a.selesai)}` + (a.lokasi ? `, ${a.lokasi}` : '');
function evAkt(a) {
  const T = today(), mg = a.ulang === 'mingguan', days = a.hariList;
  const iso = mg ? days.map(h => setelah(a.tgl && a.tgl > T ? a.tgl : T, h)).sort()[0] : a.tgl;
  const akhir = a.ulang === 'rentang' ? (a.tglAkhir || a.tgl) : iso;
  const o = a.seharian ? { judul: a.judul, iso, jam: '00:00', isoAkhir: addDays(akhir, 1), jamAkhir: '00:00' } : { judul: a.judul, iso, jam: a.mulai, isoAkhir: akhir, jamAkhir: a.selesai };
  return { ...o, lokasi: a.lokasi, ket: '', rrule: mg ? 'FREQ=WEEKLY;BYDAY=' + days.map(h => BD[h]).join(',') + (a.tglAkhir ? ';UNTIL=' + a.tglAkhir.replace(/-/g, '') + 'T235959' : '') : '', exdate: mg ? a.batal : [] };
}
export async function kalender(el, ctx) {
  const qs = new URLSearchParams(location.hash.split('?')[1] || ''); if (qs.get('tab')) { tab = qs.get('tab'); history.replaceState(null, '', '#/dosen/kalender'); }
  const getEv = (a, b) => agenda(a, b, { akt: true, bimb: S.bimbingan });
  el.innerHTML = pageHead('Kalender & jadwal', 'Kuliah, ujian, bimbingan, dan aktivitas Anda. Klik agenda untuk memindahkan atau membatalkan pertemuan.',
    `<button class="btn ghost" data-akt>${icon('plus')}Catat aktivitas</button><button class="btn" data-slot>${icon('clock')}Buka jam bimbingan</button>`) +
    `<div class="tabs" role="tablist">${[['agenda', 'Agenda'], ['bulan', 'Bulan'], ['akt', 'Aktivitas', S.aktivitas.length], ['slot', 'Jam bimbingan', S.slot.length]].map(([k, l, n]) => `<button role="tab" data-t="${k}" aria-selected="${tab === k}">${l}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div><div data-isi></div>`;
  el.querySelector('[data-akt]').onclick = () => formAktivitas(ctx);
  el.querySelector('[data-slot]').onclick = () => formSlot(ctx);
  const isi = el.querySelector('[data-isi]');
  const show = () => {
    el.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tab)));
    if (tab === 'agenda') {
      const a = addDays(senin(), 7 * minggu), b = addDays(a, 6);
      isi.innerHTML = `<div class="toolbar"><button class="iconbtn" data-w="-1" aria-label="Pekan sebelumnya">${icon('chevL')}</button><button class="btn ghost sm" data-w="0">Pekan ini</button><button class="iconbtn" data-w="1" aria-label="Pekan berikutnya">${icon('chevR')}</button><b style="margin-left:6px">${fmtP(a)} – ${fmtPY(b)}</b></div>
        <section class="panel"><div class="list">${agendaHTML(getEv(a, b), { from: a, to: b, tampilKosong: true })}</div></section>`;
      isi.querySelectorAll('[data-w]').forEach(x => x.onclick = () => { const k = +x.dataset.w; minggu = k ? minggu + k : 0; show(); });
      ikatAgenda(isi, ctx, 'dosen');
    }
    if (tab === 'bulan') { isi.innerHTML = '<section class="panel"><div class="panel-body"></div></section>'; kalenderBulan(isi.querySelector('.panel-body'), { getEv, ctx, role: 'dosen' }); }
    if (tab === 'akt') {
      const T = today(), lampau = a => a.ulang === 'mingguan' ? !!(a.tglAkhir && a.tglAkhir < T) : (a.tglAkhir || a.tgl) < T;
      const row = a => `<div class="row"><span class="bar" style="background:${a.warna || WARNA_AKT}"></span><div class="main-col"><div class="title">${esc(a.judul)}</div><div class="sub"><span>${esc(rinciAkt(a))}</span>${a.batal.length ? `<span>Batal: ${a.batal.map(fmtP).join(', ')}</span>` : ''}<span>${a.privat ? 'Mahasiswa melihat: Dosen tidak tersedia' : 'Terlihat oleh mahasiswa'}</span></div></div>
        <div class="side"><button class="btn subtle sm" data-ics="${a.id}">.ics</button><button class="iconbtn" data-e="${a.id}" aria-label="Ubah">${icon('edit')}</button><button class="iconbtn" data-d="${a.id}" aria-label="Hapus">${icon('trash')}</button></div></div>`;
      const ak = S.aktivitas.filter(a => !lampau(a)), ar = S.aktivitas.filter(lampau);
      isi.innerHTML = `<section class="panel">${ak.length ? `<div class="list">${ak.map(row).join('')}</div>` : empty({ ic: 'calendar', title: 'Belum ada aktivitas', text: 'Catat rapat, les, atau cuti. Jamnya tidak ditawarkan untuk bimbingan dan tampil di jadwal mahasiswa.' })}</section>
        ${ar.length ? `<details class="mt-16"><summary class="small" style="cursor:pointer;font-weight:600;color:var(--blue)">Aktivitas yang sudah lewat (${ar.length})</summary><section class="panel mt-12"><div class="list">${ar.map(row).join('')}</div></section></details>` : ''}`;
      isi.querySelectorAll('[data-e]').forEach(b => b.onclick = () => formAktivitas(ctx, S.aktivitas.find(a => a.id === b.dataset.e)));
      isi.querySelectorAll('[data-d]').forEach(b => b.onclick = () => hapusBaris('aktivitas', b.dataset.d, ctx, 'Hapus aktivitas ini?', 'Aktivitas dihapus.'));
      isi.querySelectorAll('[data-ics]').forEach(b => b.onclick = () => unduhIcs(evAkt(S.aktivitas.find(a => a.id === b.dataset.ics)), 'aktivitas'));
    }
    if (tab === 'slot') {
      const sl = S.slot.slice().sort((a, b) => (a.ulang + (a.ulang === 'mingguan' ? (a.hari + 6) % 7 : a.tgl) + a.mulai).localeCompare(b.ulang + (b.ulang === 'mingguan' ? (b.hari + 6) % 7 : b.tgl) + b.mulai));
      const n = S.kosong.length;
      isi.innerHTML = `<div class="grid main-side"><section class="panel">${sl.length ? `<div class="list">${sl.map(s => `<div class="row"><span class="ico" style="width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:var(--blue-soft);color:var(--blue);flex:none">${icon('clock')}</span><div class="main-col"><div class="title">${s.ulang === 'sekali' ? fmt(s.tgl) : 'Setiap ' + HARI[s.hari]}, ${jamID(s.mulai)}–${jamID(s.selesai)}</div><div class="sub"><span>Sesi ${s.durasi} menit</span><span>${esc(s.cara)}</span>${s.lokasi ? `<span>${esc(s.lokasi)}</span>` : ''}</div></div>
          <div class="side"><button class="iconbtn" data-e="${s.id}" aria-label="Ubah">${icon('edit')}</button><button class="iconbtn" data-d="${s.id}" aria-label="Tutup jam">${icon('trash')}</button></div></div>`).join('')}</div>`
          : empty({ ic: 'clock', title: 'Belum ada jam bimbingan', text: 'Buka jam mingguan atau untuk tanggal tertentu. Sesi kosong dihitung otomatis.', action: '<button class="btn" data-slot2>Buka jam bimbingan</button>' })}</section>
        ${panel('Yang dilihat mahasiswa', `<p><b style="font:600 28px var(--f-stat)">${n}</b> sesi kosong dalam 3 pekan ke depan.</p><p class="small muted mt-8">Sesi yang bentrok dengan kuliah, ujian, aktivitas, atau bimbingan lain tidak ditawarkan.</p>`)}</div>`;
      isi.querySelectorAll('[data-e]').forEach(b => b.onclick = () => formSlot(ctx, S.slot.find(s => s.id === b.dataset.e)));
      isi.querySelectorAll('[data-d]').forEach(b => b.onclick = () => hapusBaris('slot_bimbingan', b.dataset.d, ctx, 'Tutup jam bimbingan ini? Bimbingan yang sudah disetujui tidak terpengaruh.', 'Jam bimbingan ditutup.'));
      const s2 = isi.querySelector('[data-slot2]'); if (s2) s2.onclick = () => formSlot(ctx);
    }
  };
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; show(); });
  show();
}
