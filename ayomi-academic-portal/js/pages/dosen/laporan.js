// Dosen: laporan & analitik
import { S, kelasById, namaKelas, STATUS } from '../../data/api.js';
import { esc } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { today, addDays, nf, pct, BLN } from '../../lib/format.js';
import { panel, stat, empty } from '../../lib/ui.js';
import { unduhCSV } from '../../lib/files.js';
import { pageHead } from '../../shell.js';
import { statNilai, kategoriLabel } from '../../components/views.js';

let dari = null, sampai = null;
const bar = (rows, warna = 'var(--blue)', lw = 96) => { const mx = Math.max(1, ...rows.map(r => r[1]));
  return `<div class="histo">${rows.map(([l, n]) => `<div class="hrow" style="grid-template-columns:${lw}px 1fr 40px"><span class="small">${esc(l)}</span><span class="hbar"><i style="width:${Math.round(n / mx * 100)}%;background:${warna}"></i></span><span class="small muted" style="text-align:right">${n}</span></div>`).join('')}</div>`; };
export async function laporan(el, ctx) {
  dari = dari || addDays(today(), -180); sampai = sampai || today();
  const B = S.bimbingan.filter(b => b.tgl >= dari && b.tgl <= sampai);
  const perSt = Object.keys(STATUS).map(s => [STATUS[s][0], B.filter(b => b.status === s).length]).filter(x => x[1]);
  const perKat = {}; B.forEach(b => { const k = kategoriLabel(b); perKat[k] = (perKat[k] || 0) + 1; });
  const perBln = {}; B.forEach(b => { const k = b.tgl.slice(0, 7); perBln[k] = (perBln[k] || 0) + 1; });
  const selesai = B.filter(b => b.status === 'selesai'), jam = selesai.reduce((s, b) => s + (+b.durasi || 0), 0) / 60;
  const unik = new Set(B.map(b => b.nim)).size;
  const ta = S.ta.map(t => { const p = S.progres.filter(x => x.nim === t.nim); return { ...t, ok: p.filter(x => x.status_review === 'disetujui').length, revisi: p.filter(x => x.status_review === 'revisi').length, sesi: S.bimbingan.filter(b => b.nim === t.nim && b.status === 'selesai').length }; });
  const kk = S.kelas.map(k => { const r = S.keaktifan.filter(x => x.kelas_id === k.id), m = new Set(r.map(x => x.nim)).size, dasar = S.roster.filter(x => x.kelas_id === k.id).length || k.jml || 0;
    return { k, n: r.length, m, dasar, poin: r.reduce((s, x) => s + (+x.poin || 0), 0) }; }).filter(x => x.n || !x.k.arsip);
  const nl = S.kelas.map(k => ({ k, s: statNilai(S.nilai.filter(x => x.kelas_id === k.id)) })).filter(x => x.s);
  el.innerHTML = pageHead('Laporan', 'Ringkasan bimbingan, tugas akhir, keaktifan, dan nilai. Semua tabel bisa diekspor ke CSV.') +
    `<div class="toolbar"><div class="field" style="flex-direction:row;align-items:center;gap:8px"><label for="ld" class="small">Dari</label><input id="ld" class="input" type="date" value="${dari}" style="width:auto"></div>
      <div class="field" style="flex-direction:row;align-items:center;gap:8px"><label for="ls" class="small">Sampai</label><input id="ls" class="input" type="date" value="${sampai}" style="width:auto"></div>
      <span class="small muted">Rentang berlaku untuk bimbingan.</span></div>
    <div class="grid cols-4" style="margin-bottom:18px">${stat('Pengajuan bimbingan', B.length, { ic: 'users' })}${stat('Mahasiswa dibimbing', unik, { ic: 'user' })}${stat('Sesi selesai', selesai.length, { ic: 'ok', d: `${nf(jam)} jam total` })}${stat('Mahasiswa TA aktif', S.ta.filter(t => t.status === 'aktif').length, { ic: 'cap', accent: true })}</div>
    <div class="grid cols-2">
      ${panel('Bimbingan per status', perSt.length ? bar(perSt) : '<p class="muted small">Tidak ada data.</p>', { actions: `<button class="btn subtle sm" data-x="bimb">${icon('download')}CSV</button>` })}
      ${panel('Bimbingan per bulan', Object.keys(perBln).length ? bar(Object.keys(perBln).sort().map(k => [`${BLN[+k.slice(5) - 1]} ${k.slice(2, 4)}`, perBln[k]]), 'var(--gold)', 70) : '<p class="muted small">Tidak ada data.</p>')}
      ${panel('Bimbingan per kategori', Object.keys(perKat).length ? bar(Object.entries(perKat).sort((a, b) => b[1] - a[1]), 'var(--blue)', 150) : '<p class="muted small">Tidak ada data.</p>')}
      ${panel('Progres tugas akhir', ta.length ? `<div class="table-wrap" style="margin:-18px -20px"><table class="data stack-sm"><thead><tr><th>Mahasiswa</th><th class="num">Bab disetujui</th><th class="num">Revisi</th><th class="num">Sesi selesai</th></tr></thead><tbody>${ta.map(t => `<tr><td data-l="Mahasiswa">${esc(t.nama)}<div class="small muted">${esc(t.status)}</div></td><td data-l="Bab" class="num">${t.ok}/5</td><td data-l="Revisi" class="num">${t.revisi}</td><td data-l="Sesi" class="num">${t.sesi}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Belum ada mahasiswa tugas akhir.</p>', { actions: `<button class="btn subtle sm" data-x="ta">${icon('download')}CSV</button>` })}
    </div>
    <div class="grid cols-2 mt-16">
      ${panel('Keaktifan per mata kuliah', kk.length ? `<div class="table-wrap" style="margin:-18px -20px"><table class="data stack-sm"><thead><tr><th>Mata kuliah</th><th class="num">Catatan</th><th class="num">Partisipasi</th><th class="num">Poin</th></tr></thead><tbody>${kk.map(x => `<tr><td data-l="Mata kuliah">${esc(x.k.kode)} ${esc(x.k.nama)}</td><td data-l="Catatan" class="num">${x.n}</td><td data-l="Partisipasi" class="num">${x.dasar ? `${pct(x.m, x.dasar)}%` : x.m + ' mhs'}</td><td data-l="Poin" class="num">${nf(x.poin)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Tidak ada data.</p>', { actions: `<button class="btn subtle sm" data-x="kk">${icon('download')}CSV</button>` })}
      ${panel('Nilai per mata kuliah', nl.length ? `<div class="table-wrap" style="margin:-18px -20px"><table class="data stack-sm"><thead><tr><th>Mata kuliah</th><th class="num">n</th><th class="num">Rata-rata</th><th class="num">Median</th><th class="num">Min–maks</th></tr></thead><tbody>${nl.map(({ k, s }) => `<tr><td data-l="Mata kuliah">${esc(k.kode)} ${esc(k.nama)}${k.nilaiTerbit ? '' : ' <span class="badge warn">Draf</span>'}</td><td data-l="n" class="num">${s.n}</td><td data-l="Rata-rata" class="num">${nf(s.mean)}</td><td data-l="Median" class="num">${nf(s.med)}</td><td data-l="Rentang" class="num">${nf(s.min)}–${nf(s.max)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Belum ada nilai.</p>', { actions: `<button class="btn subtle sm" data-x="nilai">${icon('download')}CSV</button>` })}
    </div>`;
  el.querySelector('#ld').onchange = e => { dari = e.target.value || dari; ctx.rerender(); };
  el.querySelector('#ls').onchange = e => { sampai = e.target.value || sampai; ctx.rerender(); };
  const X = {
    bimb: () => unduhCSV(['Tanggal', 'Jam', 'Durasi (menit)', 'NIM', 'Nama', 'Kategori', 'Cara', 'Status', 'Topik', 'Catatan hasil'], B.map(b => [b.tgl, b.jam, b.durasi, b.nim, b.nama, kategoriLabel(b), b.cara, STATUS[b.status]?.[0] || b.status, b.topik, b.catatanSesi]), `laporan-bimbingan-${dari}-${sampai}`),
    ta: () => unduhCSV(['NIM', 'Nama', 'Judul', 'Status', 'Bab disetujui', 'Revisi aktif', 'Sesi selesai'], ta.map(t => [t.nim, t.nama, t.judul || '', t.status, t.ok, t.revisi, t.sesi]), 'laporan-tugas-akhir-' + today()),
    kk: () => unduhCSV(['Kode', 'Mata kuliah', 'Catatan', 'Mahasiswa aktif', 'Jumlah mahasiswa', 'Partisipasi (%)', 'Total poin'], kk.map(x => [x.k.kode, x.k.nama, x.n, x.m, x.dasar || '', x.dasar ? pct(x.m, x.dasar) : '', String(x.poin).replace('.', ',')]), 'laporan-keaktifan-' + today()),
    nilai: () => unduhCSV(['Kode', 'Mata kuliah', 'Status', 'n', 'Rata-rata', 'Median', 'Simpangan baku', 'Min', 'Maks'], nl.map(({ k, s }) => [k.kode, k.nama, k.nilaiTerbit ? 'Terbit' : 'Draf', s.n, nf(s.mean, 2), nf(s.med, 2), nf(s.sd, 2), s.min, s.max]), 'laporan-nilai-' + today())
  };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
}
