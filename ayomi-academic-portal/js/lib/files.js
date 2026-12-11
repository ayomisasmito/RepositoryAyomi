// Ekspor kalender (.ics / Outlook), CSV, dan pembaca Excel
import { toHM, toMin } from './format.js';
import { toast } from './ui.js';

const akhirDari = e => e.isoAkhir ? { iso: e.isoAkhir, jam: e.jamAkhir || e.jam } : { iso: e.iso, jam: toHM(toMin(e.jam) + (e.durasi || 60)) };
export function outlookURL(e) {
  const s = encodeURIComponent, a = akhirDari(e);
  return 'https://outlook.office.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&subject=' + s(e.judul)
    + '&startdt=' + s(e.iso + 'T' + e.jam + ':00') + '&enddt=' + s(a.iso + 'T' + a.jam + ':00')
    + '&location=' + s(e.lokasi || '') + '&body=' + s(e.ket || '');
}
export function googleURL(e) {
  const a = akhirDari(e), f = (i, j) => i.replace(/-/g, '') + 'T' + j.replace(':', '') + '00';
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.judul)
    + '&dates=' + f(e.iso, e.jam) + '/' + f(a.iso, a.jam) + '&location=' + encodeURIComponent(e.lokasi || '') + '&details=' + encodeURIComponent(e.ket || '');
}
export function unduhIcs(list, nama = 'jadwal') {
  const ev = Array.isArray(list) ? list : [list];
  const cap = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const br = t => String(t || '').replace(/[\\;,]/g, ' ').replace(/\n/g, '\\n');
  let b = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ayomi Academic Portal//ID', 'METHOD:PUBLISH'];
  ev.forEach((e, i) => {
    const a = akhirDari(e);
    b = b.concat(['BEGIN:VEVENT', 'UID:' + Date.now() + '-' + i + '@ayomi-portal', 'DTSTAMP:' + cap,
      'DTSTART:' + e.iso.replace(/-/g, '') + 'T' + e.jam.replace(':', '') + '00',
      'DTEND:' + a.iso.replace(/-/g, '') + 'T' + a.jam.replace(':', '') + '00',
      'SUMMARY:' + br(e.judul), 'LOCATION:' + br(e.lokasi), 'DESCRIPTION:' + br(e.ket)])
      .concat(e.rrule ? ['RRULE:' + e.rrule] : [])
      .concat((e.exdate || []).map(d => 'EXDATE:' + d.replace(/-/g, '') + 'T' + e.jam.replace(':', '') + '00'))
      .concat(['BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', 'DESCRIPTION:' + br(e.judul), 'END:VALARM', 'END:VEVENT']);
  });
  b.push('END:VCALENDAR');
  simpanBlob(new Blob([b.join('\r\n')], { type: 'text/calendar' }), nama + '.ics');
  toast('Berkas kalender diunduh. Buka untuk menambahkannya ke Outlook atau Google Calendar.');
}
export function simpanBlob(blob, nama) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
// CSV dengan BOM agar Excel membaca UTF-8; sel diawali = + - @ dinetralkan (cegah injeksi rumus)
export function unduhCSV(head, rows, nama) {
  const q = v => { v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v) && isNaN(+v)) v = "'" + v; return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const txt = [head.map(q).join(',')].concat(rows.map(r => r.map(q).join(','))).join('\n');
  simpanBlob(new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' }), nama + '.csv');
  toast('Berkas CSV diunduh.');
}
// SheetJS dimuat hanya saat dibutuhkan
export function muatXlsx() {
  return window.XLSX ? Promise.resolve(window.XLSX) : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload = () => ok(window.XLSX); s.onerror = () => no(new Error('Pustaka Excel gagal dimuat. Periksa koneksi internet.'));
    document.head.appendChild(s);
  });
}
export async function bacaSheet(file) {
  const X = await muatXlsx();
  const wb = X.read(await file.arrayBuffer(), { type: 'array' });
  return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
}
