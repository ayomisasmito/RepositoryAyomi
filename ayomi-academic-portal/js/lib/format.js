// Tanggal, jam, angka — format Indonesia
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const HARI3 = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export const isoOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const today = () => isoOf(new Date());
export const D = iso => new Date(iso + 'T00:00:00');
export const addDays = (iso, n) => { const d = D(iso); d.setDate(d.getDate() + n); return isoOf(d); };
export const diffDays = (a, b) => Math.round((D(b) - D(a)) / 864e5);
export const setelah = (iso, w) => { const d = D(iso); d.setDate(d.getDate() + ((w - d.getDay() + 7) % 7)); return isoOf(d); };
export const senin = (iso = today()) => { const d = D(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoOf(d); };

export const fmt = iso => { if (!iso) return '—'; const d = D(iso); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; };
export const fmtS = iso => { if (!iso) return '—'; const d = D(iso); return `${HARI[d.getDay()]}, ${d.getDate()} ${BLN[d.getMonth()]}`; };
export const fmtP = iso => { if (!iso) return '—'; const d = D(iso); return `${d.getDate()} ${BLN[d.getMonth()]}`; };
export const fmtPY = iso => { if (!iso) return '—'; const d = D(iso); return `${d.getDate()} ${BLN[d.getMonth()]} ${d.getFullYear()}`; };
export const fmtWaktu = ts => { if (!ts) return '—'; const d = new Date(ts); return `${d.getDate()} ${BLN[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`; };

export const jam5 = t => String(t || '00:00').slice(0, 5);
export const toMin = t => { const [h, m] = jam5(t).split(':').map(Number); return h * 60 + (m || 0); };
export const toHM = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
export const tumpang = (a, b, c, d) => a < d && c < b;
// 13:00 → 13.00 (gaya Indonesia)
export const jamID = t => jam5(t).replace(':', '.');
export const rentangJam = (a, b) => a || b ? `${jamID(a)}–${jamID(b)}` : 'Sepanjang hari';

export function relatif(iso) {
  const n = diffDays(today(), iso);
  if (n === 0) return 'hari ini'; if (n === 1) return 'besok'; if (n === -1) return 'kemarin';
  if (n > 1 && n < 14) return `${n} hari lagi`; if (n < -1 && n > -14) return `${-n} hari lalu`;
  return fmtPY(iso);
}
export function sapaan() { const h = new Date().getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; }
export const nf = (n, dig = 1) => { n = +n || 0; return Number.isInteger(n) ? String(n) : n.toFixed(dig).replace('.', ','); };
export const nf1 = n => (Math.round((+n || 0) * 10) / 10).toString().replace('.', ',');
export const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
