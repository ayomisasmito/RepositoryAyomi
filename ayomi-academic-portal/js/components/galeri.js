// Galeri & gambar tulisan matematika: semua gambar dihitung di peramban (tanpa berkas gambar),
// kecuali jenis "gambar" yang memakai unggahan/tautan.
import { esc, safeUrl } from '../lib/dom.js';
import { compile } from '../lib/rumus.js';
import { texHTML, renderTex } from '../lib/tulisan.js';

const BG = '#0E1F3A', GOLD = '214,168,95', BLUE = '120,170,230', IVORY = '238,232,220', WARNA = [GOLD, BLUE, IVORY];

/* ---------- jenis gambar & parameternya (dipakai juga oleh editor) ---------- */
// [kunci, label, nilai bawaan, tipe] — tipe: angka (bawaan) | teks | cek
export const JENIS = {
  lorenz: { label: 'Atraktor Lorenz (chaos)', param: [['sigma', 'σ (sigma)', 10], ['rho', 'ρ (rho)', 28], ['beta', 'β (beta)', 2.6667]] },
  logistik: { label: 'Diagram bifurkasi peta logistik', param: [['rmin', 'r minimum', 2.6], ['rmax', 'r maksimum', 4]] },
  pso: { label: 'Particle swarm pada fungsi Rastrigin', param: [['partikel', 'Jumlah partikel', 16], ['iterasi', 'Jumlah iterasi', 50], ['seed', 'Benih acak', 7]] },
  replikator: { label: 'Dinamika replikator 3 strategi', param: [['menang', 'Hadiah menang', 1.4], ['kalah', 'Kerugian kalah', 1], ['label', 'Nama strategi (pisahkan koma)', 'Batu, Kertas, Gunting', 'teks']] },
  fungsi: { label: 'Grafik fungsi y = f(x)', param: [['f1', 'f₁(x)', 'sin(x)', 'teks'], ['f2', 'f₂(x) (opsional)', '', 'teks'], ['f3', 'f₃(x) (opsional)', '', 'teks'], ['xmin', 'x minimum', -6.28], ['xmax', 'x maksimum', 6.28]] },
  kontur: { label: 'Peta kontur f(x, y)', param: [['f', 'f(x, y)', 'x^2 + 3y^2 - x y', 'teks'], ['xmin', 'x minimum', -3], ['xmax', 'x maksimum', 3], ['ymin', 'y minimum', -3], ['ymax', 'y maksimum', 3], ['jalur', 'Tampilkan lintasan gradient descent', true, 'cek']] },
  fase: { label: 'Potret fase sistem 2D', param: [['dx', 'dx/dt', 'y', 'teks'], ['dy', 'dy/dt', '-sin(x) - 0.25y', 'teks'], ['xmin', 'x minimum', -7], ['xmax', 'x maksimum', 7], ['ymin', 'y minimum', -4], ['ymax', 'y maksimum', 4]] },
  gambar: { label: 'Gambar unggahan atau tautan', param: [] }
};
export const paramBawaan = j => Object.fromEntries((JENIS[j] || JENIS.lorenz).param.map(([k, , v]) => [k, v]));
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

/* ---------- galeri di profil ---------- */
export const GALERI_BAWAAN = [
  { id: '', judul: 'Atraktor Lorenz', kategori: 'Sistem chaos', ringkas: 'Tiga persamaan sederhana, tetapi lintasannya tidak pernah berulang dan sangat peka terhadap kondisi awal.', rumus: '\\dot x = \\sigma (y - x),\\quad \\dot y = x(\\rho - z) - y,\\quad \\dot z = xy - \\beta z', gambar: 'lorenz', param: {} },
  { id: '', judul: 'Peta logistik', kategori: 'Bifurkasi', ringkas: 'Saat laju pertumbuhan r naik, populasi berubah dari stabil, berosilasi, lalu menjadi chaos.', rumus: 'x_{n+1} = r\\,x_n\\,(1 - x_n)', gambar: 'logistik', param: {} },
  { id: '', judul: 'Particle swarm pada fungsi Rastrigin', kategori: 'Optimisasi metaheuristik', ringkas: 'Kawanan partikel saling berbagi posisi terbaik untuk menemukan minimum global di antara banyak minimum lokal.', rumus: 'f(x,y) = 20 + x^2 + y^2 - 10(\\cos 2\\pi x + \\cos 2\\pi y)', gambar: 'pso', param: {} },
  { id: '', judul: 'Dinamika replikator', kategori: 'Teori permainan evolusioner', ringkas: 'Tiga strategi saling mengalahkan seperti batu, gunting, kertas. Proporsinya berputar menuju keseimbangan Nash.', rumus: '\\dot x_i = x_i[(Ax)_i - x^{\\top}Ax]', gambar: 'replikator', param: {} }
];

export const visualHTML = (p, kelas = '') => p.gambar === 'gambar'
  ? `<div class="gcanvas ${kelas}">${safeUrl(p.gambar_url) ? `<img src="${esc(safeUrl(p.gambar_url))}" alt="${esc(p.judul)}" loading="lazy">` : '<div class="gkosong">Belum ada gambar</div>'}</div>`
  : `<div class="gcanvas ${kelas}"><canvas data-pos="${esc(p.id || p.gambar)}" role="img" aria-label="${esc(p.judul)}"></canvas></div>`;

export function galeriHTML(pos) {
  return `<section class="galeri" aria-labelledby="galeri-j"><div class="galeri-inner">
    <div class="galeri-head"><h2 id="galeri-j">Matematika di balik riset</h2>
      <p>Cuplikan model dari bidang riset dan pengajaran. Gambar dihitung langsung di peramban Anda. <a href="#/tulisan">Lihat semua tulisan</a></p></div>
    <div class="galeri-grid">${pos.map(p => `<figure class="gfig">
      ${p.id ? `<a class="glink" href="#/tulisan/${esc(p.id)}" aria-label="Baca: ${esc(p.judul)}">` : ''}${visualHTML(p)}${p.id ? '</a>' : ''}
      <figcaption>${p.kategori ? `<span class="gk">${esc(p.kategori)}</span>` : ''}<b>${p.id ? `<a href="#/tulisan/${esc(p.id)}">${esc(p.judul)}</a>` : esc(p.judul)}</b>${p.ringkas ? `<p>${esc(p.ringkas)}</p>` : ''}${p.rumus ? `<span class="gr">${texHTML(p.rumus)}</span>` : ''}</figcaption></figure>`).join('')}</div>
  </div></section>`;
}

/* ---------- menggambar ---------- */
function siapkan(cv, rasio = +(cv.dataset.rasio || 0.72)) {
  const r = cv.parentElement.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(240, Math.round(r.width || 320)), h = Math.round(w * rasio);
  cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = BG; c.fillRect(0, 0, w, h);
  return { c, w, h };
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function label(c, t, x, y, a = 0.8) { c.font = '600 11px Inter, system-ui, sans-serif'; c.fillStyle = `rgba(${IVORY},${a})`; c.fillText(t, x, y); }
function galat(c, w, h, pesan) {
  c.fillStyle = `rgba(${IVORY},0.85)`; c.font = '600 13px Inter, system-ui, sans-serif'; c.fillText('Rumus belum bisa digambar', 16, h / 2 - 8);
  c.font = '12px Inter, system-ui, sans-serif'; c.fillStyle = `rgba(${GOLD},0.95)`; c.fillText(String(pesan).slice(0, 70), 16, h / 2 + 12);
}
function sumbu(c, w, h, X, Y, x0, x1, y0, y1) {
  c.strokeStyle = `rgba(${IVORY},0.12)`; c.lineWidth = 1;
  const tick = (a, b) => { const r = Math.pow(10, Math.floor(Math.log10((b - a) / 5))); const s = [1, 2, 5, 10].map(k => k * r).find(k => (b - a) / k <= 8); return s; };
  const sx = tick(x0, x1), sy = tick(y0, y1);
  for (let v = Math.ceil(x0 / sx) * sx; v <= x1; v += sx) { c.beginPath(); c.moveTo(X(v), 0); c.lineTo(X(v), h); c.stroke(); }
  for (let v = Math.ceil(y0 / sy) * sy; v <= y1; v += sy) { c.beginPath(); c.moveTo(0, Y(v)); c.lineTo(w, Y(v)); c.stroke(); }
  c.strokeStyle = `rgba(${IVORY},0.45)`;
  if (x0 < 0 && x1 > 0) { c.beginPath(); c.moveTo(X(0), 0); c.lineTo(X(0), h); c.stroke(); }
  if (y0 < 0 && y1 > 0) { c.beginPath(); c.moveTo(0, Y(0)); c.lineTo(w, Y(0)); c.stroke(); }
}

const GAMBAR = {
  lorenz(cv, q) {
    const { c, w, h } = siapkan(cv), s = num(q.sigma, 10), r = num(q.rho, 28), b = num(q.beta, 8 / 3), dt = 0.005;
    let x = 0.1, y = 0, z = 0; const P = [];
    for (let i = 0; i < 26000; i++) {
      const dx = s * (y - x), dy = x * (r - z) - y, dz = x * y - b * z;
      x += dx * dt; y += dy * dt; z += dz * dt; if (!Number.isFinite(x + y + z)) break; if (i > 400) P.push([x, z]);
    }
    if (P.length < 2) return galat(c, w, h, 'Lintasan menyebar ke tak hingga. Coba parameter lain.');
    let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity; P.forEach(([u, v]) => { ax = Math.min(ax, u); bx = Math.max(bx, u); az = Math.min(az, v); bz = Math.max(bz, v); });
    const k = Math.min((w - 24) / ((bx - ax) || 1), (h - 24) / ((bz - az) || 1)), px = u => w / 2 + (u - (ax + bx) / 2) * k, py = v => h / 2 - (v - (az + bz) / 2) * k;
    c.lineWidth = 0.7; c.lineJoin = 'round';
    for (let i = 1; i < P.length; i++) {
      const t = i / P.length; c.strokeStyle = `rgba(${t < .5 ? BLUE : GOLD},${0.25 + 0.5 * Math.abs(t - .5)})`;
      c.beginPath(); c.moveTo(px(P[i - 1][0]), py(P[i - 1][1])); c.lineTo(px(P[i][0]), py(P[i][1])); c.stroke();
    }
    label(c, 'x', w - 16, h - 10); label(c, 'z', 10, 16);
  },
  logistik(cv, q) {
    const { c, w, h } = siapkan(cv), m = 10; let r0 = num(q.rmin, 2.6), r1 = num(q.rmax, 4);
    r0 = Math.max(0, Math.min(4, r0)); r1 = Math.max(r0 + 0.01, Math.min(4, r1));
    c.fillStyle = `rgba(${GOLD},0.22)`;
    for (let i = 0; i < w * 1.5; i++) {
      const r = r0 + (r1 - r0) * i / (w * 1.5); let x = 0.5;
      for (let n = 0; n < 300; n++) x = r * x * (1 - x);
      for (let n = 0; n < 220; n++) { x = r * x * (1 - x); c.fillRect(m + (w - 2 * m) * (r - r0) / (r1 - r0), h - m - (h - 2 * m) * x, 1, 1); }
    }
    const X = r => m + (w - 2 * m) * (r - r0) / (r1 - r0);
    c.strokeStyle = `rgba(${IVORY},0.35)`; c.setLineDash([3, 4]); c.lineWidth = 1;
    [3, 3.449, 3.5699].filter(r => r > r0 && r < r1).forEach(r => { c.beginPath(); c.moveTo(X(r), m); c.lineTo(X(r), h - m); c.stroke(); });
    c.setLineDash([]); if (3 > r0 && 3 < r1) label(c, 'r = 3', X(3) + 4, 18); if (3.75 > r0 && 3.75 < r1) label(c, 'chaos', X(3.75), 18);
    label(c, `r ${String(r0).replace('.', ',')} – ${String(r1).replace('.', ',')}`, m, h - 14, 0.6);
  },
  pso(cv, q) {
    const { c, w, h } = siapkan(cv), L = 5.12, f = (x, y) => 20 + x * x + y * y - 10 * (Math.cos(2 * Math.PI * x) + Math.cos(2 * Math.PI * y));
    const step = 3, img = c.createImageData(Math.ceil(w / step), Math.ceil(h / step));
    for (let j = 0; j < img.height; j++) for (let i = 0; i < img.width; i++) {
      const x = -L + 2 * L * (i * step) / w, y = -L + 2 * L * (j * step) / h, v = Math.min(1, f(x, y) / 80), k = (j * img.width + i) * 4;
      img.data[k] = 14 + 40 * v; img.data[k + 1] = 31 + 60 * v; img.data[k + 2] = 58 + 110 * v; img.data[k + 3] = 255;
    }
    const tmp = document.createElement('canvas'); tmp.width = img.width; tmp.height = img.height; tmp.getContext('2d').putImageData(img, 0, 0);
    c.imageSmoothingEnabled = true; c.drawImage(tmp, 0, 0, w, h);
    const R = rng(num(q.seed, 7)), N = Math.max(2, Math.min(80, Math.round(num(q.partikel, 16)))), T = Math.max(1, Math.min(300, Math.round(num(q.iterasi, 50))));
    const X = x => (x + L) / (2 * L) * w, Y = y => (y + L) / (2 * L) * h;
    const p = Array.from({ length: N }, () => { const x = -L + 2 * L * R(), y = -L + 2 * L * R(); return { x, y, vx: 0, vy: 0, bx: x, by: y, bf: f(x, y), jejak: [[x, y]] }; });
    const g0 = p.reduce((a, b) => b.bf < a.bf ? b : a); let gx = g0.bx, gy = g0.by, gf = g0.bf;
    for (let t = 0; t < T; t++) {
      const wI = 0.72 - 0.4 * t / T;
      p.forEach(s => {
        s.vx = wI * s.vx + 1.5 * R() * (s.bx - s.x) + 1.5 * R() * (gx - s.x); s.vy = wI * s.vy + 1.5 * R() * (s.by - s.y) + 1.5 * R() * (gy - s.y);
        s.x = Math.max(-L, Math.min(L, s.x + s.vx)); s.y = Math.max(-L, Math.min(L, s.y + s.vy)); s.jejak.push([s.x, s.y]);
        const v = f(s.x, s.y); if (v < s.bf) { s.bf = v; s.bx = s.x; s.by = s.y; } if (v < gf) { gf = v; gx = s.x; gy = s.y; }
      });
    }
    p.forEach(s => { c.beginPath(); s.jejak.forEach(([x, y], k) => k ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)));
      c.strokeStyle = `rgba(${IVORY},0.16)`; c.lineWidth = 0.8; c.stroke();
      c.fillStyle = `rgba(${IVORY},0.55)`; c.beginPath(); c.arc(X(s.jejak[0][0]), Y(s.jejak[0][1]), 1.8, 0, 7); c.fill(); });
    c.strokeStyle = `rgb(${GOLD})`; c.lineWidth = 1.6; c.beginPath(); c.arc(X(gx), Y(gy), 7, 0, 7); c.stroke();
    c.fillStyle = `rgb(${GOLD})`; c.beginPath(); c.arc(X(gx), Y(gy), 2.6, 0, 7); c.fill();
    label(c, 'solusi terbaik', Math.min(X(gx) + 11, w - 80), Y(gy) - 9);
  },
  replikator(cv, q) {
    const { c, w, h } = siapkan(cv), pad = 22, a = num(q.menang, 1.4), b = num(q.kalah, 1);
    const A = [[0, -b, a], [a, 0, -b], [-b, a, 0]];
    const nama = String(q.label || 'Batu, Kertas, Gunting').split(',').map(s => s.trim()).concat(['A', 'B', 'C']).slice(0, 3);
    const V = [[w / 2, pad], [pad + 10, h - pad], [w - pad - 10, h - pad]];
    const P = x => [x[0] * V[0][0] + x[1] * V[1][0] + x[2] * V[2][0], x[0] * V[0][1] + x[1] * V[1][1] + x[2] * V[2][1]];
    c.strokeStyle = `rgba(${IVORY},0.4)`; c.lineWidth = 1; c.beginPath(); V.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke();
    const laju = x => { const Ax = A.map(r => r[0] * x[0] + r[1] * x[1] + r[2] * x[2]), m = x[0] * Ax[0] + x[1] * Ax[1] + x[2] * Ax[2]; return x.map((v, i) => v * (Ax[i] - m)); };
    c.strokeStyle = `rgba(${BLUE},0.35)`;
    for (let i = 1; i < 14; i++) for (let j = 1; j < 14 - i; j++) {
      const x = [i / 14, j / 14, 1 - i / 14 - j / 14], d = laju(x), n = Math.hypot(...d) || 1, s = P(x), e = P(x.map((v, k) => v + d[k] / n * 0.025));
      c.beginPath(); c.moveTo(...s); c.lineTo(...e); c.stroke();
    }
    [[0.85, 0.1, 0.05], [0.1, 0.06, 0.84], [0.04, 0.9, 0.06]].forEach((x0, s) => {
      let x = x0.slice(); c.beginPath(); c.moveTo(...P(x));
      for (let t = 0; t < 9000; t++) { const d = laju(x); x = x.map((v, i) => Math.max(1e-6, v + 0.004 * d[i])); const z = x[0] + x[1] + x[2]; x = x.map(v => v / z); c.lineTo(...P(x)); }
      c.strokeStyle = s === 0 ? `rgba(${GOLD},0.95)` : `rgba(${GOLD},0.5)`; c.lineWidth = 1.3; c.stroke();
    });
    const ne = P([1 / 3, 1 / 3, 1 / 3]); c.fillStyle = `rgb(${IVORY})`; c.beginPath(); c.arc(ne[0], ne[1], 3.2, 0, 7); c.fill();
    label(c, nama[0], V[0][0] - nama[0].length * 3.2, V[0][1] - 6); label(c, nama[1], V[1][0] - 8, V[1][1] + 14); label(c, nama[2], V[2][0] - nama[2].length * 6.2 + 8, V[2][1] + 14);
    label(c, 'Nash', ne[0] + 7, ne[1] + 4);
  },
  fungsi(cv, q) {
    const { c, w, h } = siapkan(cv), x0 = num(q.xmin, -6.28), x1 = num(q.xmax, 6.28) > x0 ? num(q.xmax, 6.28) : x0 + 1;
    const fs = ['f1', 'f2', 'f3'].map(k => String(q[k] || '').trim()).map((t, i) => t ? { t, i, ...compile(t, ['x']) } : null).filter(Boolean);
    if (!fs.length) return galat(c, w, h, 'Isi minimal satu fungsi f(x).');
    const salah = fs.find(f => f.error); if (salah) return galat(c, w, h, `f${salah.i + 1}: ${salah.error}`);
    const N = 600, data = fs.map(f => Array.from({ length: N + 1 }, (_, k) => { const x = x0 + (x1 - x0) * k / N; return [x, f.f(x)]; }));
    const ys = data.flat().map(d => d[1]).filter(Number.isFinite).sort((a, b) => a - b);
    if (!ys.length) return galat(c, w, h, 'Fungsi tidak terdefinisi pada rentang ini.');
    let y0 = ys[Math.floor(ys.length * 0.02)], y1 = ys[Math.ceil(ys.length * 0.98) - 1]; if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; }
    const pad = (y1 - y0) * 0.12; y0 -= pad; y1 += pad;
    const X = x => (x - x0) / (x1 - x0) * w, Y = y => h - (y - y0) / (y1 - y0) * h;
    sumbu(c, w, h, X, Y, x0, x1, y0, y1);
    data.forEach((d, i) => {
      c.strokeStyle = `rgb(${WARNA[i]})`; c.lineWidth = 2; c.beginPath(); let naik = false;
      d.forEach(([x, y], k) => { const ok = Number.isFinite(y) && Math.abs(Y(y)) < 4 * h; if (!ok) { naik = false; return; }
        if (naik && Math.abs(y - d[k - 1][1]) > (y1 - y0) * 1.5) naik = false; naik ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)); naik = true; });
      c.stroke(); label(c, `f${i + 1}(x) = ${fs[i].t}`.slice(0, 48), 10, 18 + i * 16, 0.9);
    });
  },
  kontur(cv, q) {
    const { c, w, h } = siapkan(cv), { f, error } = compile(q.f || '', ['x', 'y']); if (error) return galat(c, w, h, error);
    const x0 = num(q.xmin, -3), x1 = Math.max(x0 + 1e-6, num(q.xmax, 3)), y0 = num(q.ymin, -3), y1 = Math.max(y0 + 1e-6, num(q.ymax, 3));
    const nx = 120, ny = Math.round(nx * h / w), G = [], v = [];
    for (let j = 0; j <= ny; j++) { G.push([]); for (let i = 0; i <= nx; i++) { const z = f(x0 + (x1 - x0) * i / nx, y1 - (y1 - y0) * j / ny); G[j].push(z); if (Number.isFinite(z)) v.push(z); } }
    if (!v.length) return galat(c, w, h, 'Fungsi tidak terdefinisi pada rentang ini.');
    v.sort((a, b) => a - b); const L = Array.from({ length: 12 }, (_, k) => v[Math.floor((k + 0.5) / 12 * (v.length - 1))]);
    const sx = w / nx, sy = h / ny;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const z = G[j][i]; if (!Number.isFinite(z)) continue; let k = 0; while (k < L.length && z > L[k]) k++;
      const t = k / L.length; c.fillStyle = `rgb(${14 + 30 * (1 - t)},${31 + 50 * (1 - t)},${58 + 90 * (1 - t)})`; c.fillRect(i * sx, j * sy, sx + 0.6, sy + 0.6); }
    c.lineWidth = 1;
    L.forEach((lv, k) => { c.strokeStyle = `rgba(${GOLD},${0.35 + 0.5 * (1 - k / L.length)})`; c.beginPath();
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = G[j][i], b = G[j][i + 1], d = G[j + 1][i], e = G[j + 1][i + 1]; if (![a, b, d, e].every(Number.isFinite)) continue;
        const pts = [], ed = (p, q2, xa, ya, xb, yb) => { if ((p - lv) * (q2 - lv) < 0) { const t = (lv - p) / (q2 - p); pts.push([(xa + (xb - xa) * t) * sx, (ya + (yb - ya) * t) * sy]); } };
        ed(a, b, i, j, i + 1, j); ed(b, e, i + 1, j, i + 1, j + 1); ed(d, e, i, j + 1, i + 1, j + 1); ed(a, d, i, j, i, j + 1);
        for (let m = 0; m + 1 < pts.length; m += 2) { c.moveTo(...pts[m]); c.lineTo(...pts[m + 1]); }
      } c.stroke(); });
    if (q.jalur !== false && q.jalur !== 'false') {
      const X = x => (x - x0) / (x1 - x0) * w, Y = y => (y1 - y) / (y1 - y0) * h, hx = (x1 - x0) * 1e-4, hy = (y1 - y0) * 1e-4;
      let x = x0 + (x1 - x0) * 0.12, y = y0 + (y1 - y0) * 0.88; const lr = 0.02 * Math.min(x1 - x0, y1 - y0); c.strokeStyle = `rgb(${IVORY})`; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X(x), Y(y));
      for (let t = 0; t < 400; t++) { const gx = (f(x + hx, y) - f(x - hx, y)) / (2 * hx), gy = (f(x, y + hy) - f(x, y - hy)) / (2 * hy), n = Math.hypot(gx, gy);
        if (!Number.isFinite(n) || n < 1e-6) break; x -= lr * gx / Math.max(1, n); y -= lr * gy / Math.max(1, n); if (x < x0 || x > x1 || y < y0 || y > y1) break; c.lineTo(X(x), Y(y)); }
      c.stroke(); c.fillStyle = `rgb(${GOLD})`; c.beginPath(); c.arc(X(x), Y(y), 3.5, 0, 7); c.fill();
    }
  },
  fase(cv, q) {
    const { c, w, h } = siapkan(cv), A = compile(q.dx || '', ['x', 'y']), B = compile(q.dy || '', ['x', 'y']);
    if (A.error || B.error) return galat(c, w, h, A.error ? 'dx/dt: ' + A.error : 'dy/dt: ' + B.error);
    const x0 = num(q.xmin, -7), x1 = Math.max(x0 + 1e-6, num(q.xmax, 7)), y0 = num(q.ymin, -4), y1 = Math.max(y0 + 1e-6, num(q.ymax, 4));
    const X = x => (x - x0) / (x1 - x0) * w, Y = y => h - (y - y0) / (y1 - y0) * h, F = (x, y) => [A.f(x, y), B.f(x, y)];
    sumbu(c, w, h, X, Y, x0, x1, y0, y1);
    c.strokeStyle = `rgba(${BLUE},0.5)`; c.lineWidth = 1;
    for (let i = 0; i <= 22; i++) for (let j = 0; j <= 15; j++) {
      const x = x0 + (x1 - x0) * (i + 0.5) / 23, y = y0 + (y1 - y0) * (j + 0.5) / 16, [u, v] = F(x, y), px = u / (x1 - x0) * w, py = -v / (y1 - y0) * h, n = Math.hypot(px, py);
      if (!Number.isFinite(n) || n < 1e-9) continue; const L = 7, ex = X(x) + px / n * L, ey = Y(y) + py / n * L;
      c.beginPath(); c.moveTo(X(x), Y(y)); c.lineTo(ex, ey); c.stroke(); c.fillStyle = `rgba(${BLUE},0.6)`; c.fillRect(ex - 1, ey - 1, 2, 2);
    }
    const dt = 0.01 * Math.min(x1 - x0, y1 - y0) / 2, rk = (x, y, s) => { const k1 = F(x, y), k2 = F(x + s * dt / 2 * k1[0], y + s * dt / 2 * k1[1]), k3 = F(x + s * dt / 2 * k2[0], y + s * dt / 2 * k2[1]), k4 = F(x + s * dt * k3[0], y + s * dt * k3[1]);
      return [x + s * dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), y + s * dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])]; };
    const R = rng(3);
    for (let n = 0; n < 14; n++) {
      const sx = x0 + (x1 - x0) * R(), sy = y0 + (y1 - y0) * R();
      [1, -1].forEach(s => { let x = sx, y = sy; c.strokeStyle = `rgba(${GOLD},${s > 0 ? 0.9 : 0.45})`; c.lineWidth = 1.3; c.beginPath(); c.moveTo(X(x), Y(y));
        for (let t = 0; t < 1500; t++) { [x, y] = rk(x, y, s); if (!Number.isFinite(x + y) || x < x0 - 1 || x > x1 + 1 || y < y0 - 1 || y > y1 + 1) break; c.lineTo(X(x), Y(y)); } c.stroke(); });
    }
    label(c, 'x', w - 14, Y(Math.max(y0, Math.min(y1, 0))) - 6); label(c, 'y', X(Math.max(x0, Math.min(x1, 0))) + 6, 14);
  }
};

/** gambar satu kanvas sesuai tulisan */
export function gambarPos(cv, p) {
  const fn = GAMBAR[p.gambar]; if (!fn) return;
  try { fn(cv, { ...paramBawaan(p.gambar), ...(p.param || {}) }); cv.dataset.siap = '1'; }
  catch (e) { console.warn('gambar', e); try { const { c, w, h } = siapkan(cv); galat(c, w, h, 'Gagal menggambar.'); } catch { /* abaikan */ } }
}

let pasangUlang = null;
/** gambar semua kanvas [data-pos] di root; daftar = tulisan yang tampil */
export function gambarGaleri(root, daftar) {
  const cari = id => daftar.find(p => (p.id || p.gambar) === id);
  const cvs = [...root.querySelectorAll('canvas[data-pos]')];
  const jalankan = cv => { const p = cari(cv.dataset.pos); if (p) gambarPos(cv, p); };
  renderTex(root);
  const sek = root.querySelector('.galeri') || root;
  if ('IntersectionObserver' in window && sek !== root) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); cvs.forEach(jalankan); } }, { rootMargin: '300px' });
    io.observe(sek);
  } else cvs.forEach(jalankan);
  if (pasangUlang) window.removeEventListener('resize', pasangUlang);
  let t, lebar = window.innerWidth;
  pasangUlang = () => { if (Math.abs(window.innerWidth - lebar) < 40) return; lebar = window.innerWidth; clearTimeout(t);
    t = setTimeout(() => cvs.filter(cv => cv.isConnected && cv.dataset.siap).forEach(jalankan), 250); };
  window.addEventListener('resize', pasangUlang, { passive: true });
}
