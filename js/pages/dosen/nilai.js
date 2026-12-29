// Dosen: nilai akhir (impor Excel/CSV, validasi, pratinjau, terbit, ekspor)
import { S, sb, kelasById, warnaKelas } from '../../data/api.js';
import { esc } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { nf, today } from '../../lib/format.js';
import { empty, panel, toast, gagal, openDialog, confirmDialog, notice } from '../../lib/ui.js';
import { bacaSheet, unduhCSV } from '../../lib/files.js';
import { pageHead } from '../../shell.js';
import { panelNilaiTugas } from './nilaiTugas.js';
import { statNilai, histogramHTML, ringkasStatHTML } from '../../components/views.js';

/* urai lembar kerja menjadi baris + temuan validasi */
export function uraiNilai(rows) {
  const norm = s => String(s ?? '').trim().toLowerCase();
  let h = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i++) if ((rows[i] || []).some(c => /^(nim|npm|nrp|no\.?\s*induk)/.test(norm(c)))) { h = i; break; }
  let ci = { nim: 0, nama: 1, nilai: 2, huruf: 3 }, head = null;
  if (h >= 0) {
    head = rows[h].map(norm);
    const cari = res => { for (const re of res) { const i = head.findIndex(x => re.test(x)); if (i >= 0) return i; } return -1; };
    ci = { nim: cari([/^(nim|npm|nrp)/, /induk/]), nama: cari([/nama/]), nilai: cari([/nilai\s*akhir/, /^na$/, /^nilai\b/, /akhir/, /total/, /skor/, /angka/]), huruf: cari([/huruf/, /grade/, /indeks|index/, /^nh$/]) };
    if (ci.nilai < 0) return { error: 'Kolom nilai tidak ditemukan. Beri judul kolom "Nilai Akhir".' };
  }
  const out = [], seen = new Map();
  for (let i = h >= 0 ? h + 1 : 0; i < rows.length; i++) {
    const r = rows[i] || []; if (r.every(c => String(c).trim() === '')) continue;
    const nim = String(r[ci.nim] ?? '').trim(), raw = String(r[ci.nilai] ?? '').trim().replace(',', '.'), nilai = raw === '' ? NaN : +raw;
    const o = { baris: i + 1, nim, nama: String(ci.nama >= 0 ? r[ci.nama] ?? '' : '').trim(), nilai, huruf: ci.huruf >= 0 ? String(r[ci.huruf] ?? '').trim() : '', rincian: {}, err: [], warn: [] };
    if (head) head.forEach((hn, j) => { if (!hn || /^(no\.?|nomor|urut)$/.test(hn) || [ci.nim, ci.nama, ci.nilai, ci.huruf].includes(j)) return; const v = String(r[j] ?? '').trim().replace(',', '.'); if (v !== '' && !isNaN(+v)) o.rincian[String(rows[h][j]).trim()] = +v; });
    if (!nim) o.err.push('NIM kosong');
    if (isNaN(nilai)) o.err.push('Nilai bukan angka'); else if (nilai < 0 || nilai > 100) o.err.push('Nilai di luar 0–100');
    if (nim && seen.has(nim)) { o.warn.push(`NIM ganda (baris ${seen.get(nim).baris})`); seen.get(nim).warn.push(`NIM ganda (baris ${o.baris})`); seen.get(nim).dipakai = false; }
    if (nim) seen.set(nim, o); o.dipakai = !o.err.length;
    out.push(o);
  }
  if (!out.length) return { error: 'Tidak ada baris yang terbaca. Pastikan ada kolom NIM dan Nilai Akhir.' };
  return { rows: out, adaHeader: h >= 0 };
}

const statusKelas = id => { const n = S.nilai.filter(x => x.kelas_id === id).length, k = kelasById(id); return !n ? ['Belum ada', ''] : k && k.nilaiTerbit ? ['Terbit', 'ok'] : ['Draf', 'warn']; };
let buka = null;
export async function nilai(el, ctx) {
  const ks = S.kelas.filter(k => !k.arsip || S.nilai.some(n => n.kelas_id === k.id));
  el.innerHTML = pageHead('Nilai', 'Impor nilai akhir dari Excel atau CSV, periksa, lalu terbitkan. Mahasiswa hanya bisa melihat nilainya sendiri.', `<button class="btn" data-impor>${icon('upload')}Impor nilai</button>`) +
    `<section class="panel">${ks.length ? `<div class="table-wrap"><table class="data stack-sm"><thead><tr><th>Mata kuliah</th><th>Status</th><th class="num">Mahasiswa</th><th class="num">Rata-rata</th><th class="num">Median</th><th></th></tr></thead><tbody>
      ${ks.map(k => { const rows = S.nilai.filter(x => x.kelas_id === k.id), s = statNilai(rows), [l, c] = statusKelas(k.id);
        return `<tr><td data-l="Mata kuliah"><span class="hstack"><span class="dot" style="background:${warnaKelas(k)}"></span><b>${esc(k.kode)}</b> ${esc(k.nama)}${k.arsip ? ' <span class="badge plain">Arsip</span>' : ''}</span></td>
          <td data-l="Status"><span class="badge ${c}">${l}</span></td><td data-l="Mahasiswa" class="num">${rows.length || '—'}</td><td data-l="Rata-rata" class="num">${s ? nf(s.mean) : '—'}</td><td data-l="Median" class="num">${s ? nf(s.med) : '—'}</td>
          <td style="text-align:right">${rows.length ? `<button class="btn ghost sm" data-lihat="${k.id}">Kelola</button>` : `<button class="btn subtle sm" data-impor-k="${k.id}">Impor</button>`}</td></tr>`; }).join('')}</tbody></table></div>`
      : empty({ ic: 'award', title: 'Belum ada mata kuliah' })}</section><div data-detail class="mt-24"></div><div data-tugas class="mt-24"></div>`;
  panelNilaiTugas(el.querySelector('[data-tugas]'), ctx);
  el.querySelector('[data-impor]').onclick = () => wizardImpor(ctx);
  el.querySelectorAll('[data-impor-k]').forEach(b => b.onclick = () => wizardImpor(ctx, b.dataset.imporK));
  el.querySelectorAll('[data-lihat]').forEach(b => b.onclick = () => { buka = b.dataset.lihat; detail(el.querySelector('[data-detail]'), ctx); el.querySelector('[data-detail]').scrollIntoView({ behavior: 'smooth' }); });
  if (buka && S.nilai.some(n => n.kelas_id === buka)) detail(el.querySelector('[data-detail]'), ctx);
}
function detail(box, ctx) {
  const k = kelasById(buka), rows = S.nilai.filter(x => x.kelas_id === buka).sort((a, b) => a.nim.localeCompare(b.nim)), s = statNilai(rows);
  const huruf = s ? Object.entries(s.huruf).sort() : [], terbit = k.nilaiTerbit;
  box.innerHTML = `<section class="panel"><div class="panel-head"><h3>${esc(k.kode)} ${esc(k.nama)}</h3><div class="hstack">
      <button class="btn ${terbit ? 'ghost' : 'gold'} sm" data-terbit>${terbit ? 'Tarik ke draf' : 'Terbitkan ke mahasiswa'}</button>
      <button class="btn ghost sm" data-ekspor>${icon('download')}Ekspor CSV</button><button class="btn subtle sm" data-impor>${icon('upload')}Impor ulang</button><button class="btn subtle sm" data-hapus>${icon('trash')}Hapus semua</button></div></div>
    <div class="panel-body">${notice(terbit ? 'Nilai ini <b>sudah terbit</b>. Setiap mahasiswa bisa melihat nilainya sendiri dan statistik kelas tanpa identitas.' : 'Nilai ini masih <b>draf</b>. Mahasiswa belum bisa melihatnya.', terbit ? 'ok' : 'warn')}
      ${s ? `<div class="grid cols-2 mt-16" style="align-items:start"><div>${ringkasStatHTML(s)}<p class="small muted mt-12">Simpangan baku ${nf(s.sd)}. ${huruf.length ? 'Sebaran huruf: ' + huruf.map(([h, n]) => `${esc(h)} ${n}`).join(', ') + '.' : ''}</p></div><div>${histogramHTML(s)}</div></div>` : ''}
      <div class="toolbar mt-24"><div class="search grow">${icon('search')}<input class="input" type="search" data-q placeholder="Cari NIM atau nama" aria-label="Cari mahasiswa"></div></div>
      <div class="table-wrap" style="border:1px solid var(--line);border-radius:12px"><table class="data stack-sm"><thead><tr><th>NIM</th><th>Nama</th><th class="num">Nilai</th><th>Huruf</th><th>Rincian</th></tr></thead><tbody data-tb></tbody></table></div></div></section>`;
  const tb = box.querySelector('[data-tb]'), q = box.querySelector('[data-q]');
  const draw = () => { const t = q.value.toLowerCase(); tb.innerHTML = rows.filter(r => !t || (r.nim + ' ' + r.nama).toLowerCase().includes(t)).map(r => `<tr><td data-l="NIM">${esc(r.nim)}</td><td data-l="Nama">${esc(r.nama || '')}</td><td data-l="Nilai" class="num"><b>${nf(+r.nilai)}</b></td><td data-l="Huruf">${esc(r.huruf || '—')}</td><td data-l="Rincian" class="small muted">${Object.entries(r.rincian || {}).map(([a, b]) => `${esc(a)} ${nf(+b)}`).join(', ') || '—'}</td></tr>`).join(''); };
  q.oninput = draw; draw();
  box.querySelector('[data-terbit]').onclick = async () => {
    if (!terbit && !await confirmDialog(`Terbitkan nilai ${k.kode} ke ${rows.length} mahasiswa?`, { ok: 'Terbitkan', detail: 'Mahasiswa bisa langsung melihat nilainya sendiri.' })) return;
    const r = await sb.from('kelas').update({ nilai_terbit: !terbit }).eq('id', k.id).select(); if (r.error) return gagal(r.error, 'Gagal menyimpan.');
    toast(terbit ? 'Nilai ditarik ke draf.' : 'Nilai diterbitkan.'); ctx.reload(); };
  box.querySelector('[data-ekspor]').onclick = () => { const keys = [...new Set(rows.flatMap(r => Object.keys(r.rincian || {})))];
    unduhCSV(['NIM', 'Nama', ...keys, 'Nilai Akhir', 'Huruf'], rows.map(r => [r.nim, r.nama, ...keys.map(x => (r.rincian || {})[x] ?? ''), r.nilai, r.huruf || '']), `nilai-${k.kode}-${today()}`); };
  box.querySelector('[data-impor]').onclick = () => wizardImpor(ctx, k.id);
  box.querySelector('[data-hapus]').onclick = async () => { if (!await confirmDialog(`Hapus semua nilai ${k.kode}?`, { ok: 'Hapus', danger: true })) return;
    const r = await sb.from('nilai_akhir').delete().eq('kelas_id', k.id); if (r.error) return gagal(r.error, 'Gagal menghapus.'); buka = null; toast('Nilai dihapus.'); ctx.reload(); };
}

function wizardImpor(ctx, kelasId = null) {
  const ks = S.kelas.filter(k => !k.arsip || k.id === kelasId); if (!ks.length) return toast('Tambahkan mata kuliah dulu.', 'info');
  let hasil = null;
  const d = openDialog({ title: 'Impor nilai akhir', wide: true, drawer: true,
    body: `<div class="form-grid"><div class="field"><label for="ik">Mata kuliah</label><select id="ik">${ks.map(k => `<option value="${k.id}"${k.id === kelasId ? ' selected' : ''}>${esc(k.kode)} ${esc(k.nama)}</option>`).join('')}</select></div>
      <div class="field"><label for="if">Berkas Excel atau CSV</label><input id="if" type="file" accept=".xlsx,.xls,.csv"></div></div>
      <p class="small muted mt-12">Kolom yang dikenali: <b>NIM</b>, <b>Nama</b>, <b>Nilai Akhir</b>, dan <b>Huruf</b> (opsional). Kolom angka lain seperti Tugas, UTS, dan UAS ikut tersimpan sebagai rincian. Impor menggantikan nilai kelas itu.</p>
      <div data-hasil class="mt-16"></div>`,
    foot: `<button class="btn ghost" data-close>Batal</button><button class="btn ghost" data-simpan="draf" disabled>Simpan sebagai draf</button><button class="btn" data-simpan="terbit" disabled>Simpan & terbitkan</button>` });
  const box = d.el.querySelector('[data-hasil]'), tombol = d.el.querySelectorAll('[data-simpan]');
  const tampil = () => {
    if (!hasil) return; const kid = d.el.querySelector('#ik').value;
    const roster = new Set(S.roster.filter(r => r.kelas_id === kid).map(r => r.nim));
    hasil.rows.forEach(r => { r.warn = r.warn.filter(w => !w.startsWith('Tidak ada di daftar')); if (roster.size && r.nim && !roster.has(r.nim)) r.warn.push('Tidak ada di daftar kelas'); });
    //  baris terakhir dari NIM ganda dipakai
    const last = new Map(); hasil.rows.filter(r => !r.err.length).forEach(r => last.set(r.nim, r)); hasil.rows.forEach(r => r.dipakai = !r.err.length && last.get(r.nim) === r);
    const pakai = hasil.rows.filter(r => r.dipakai), err = hasil.rows.filter(r => r.err.length), warn = hasil.rows.filter(r => !r.err.length && r.warn.length);
    const ada = S.nilai.filter(n => n.kelas_id === kid).length, s = statNilai(pakai);
    box.innerHTML = `<div class="grid cols-3" style="gap:10px"><div class="panel stat" style="padding:12px 14px"><span class="k">Siap diimpor</span><span class="v" style="font-size:24px;color:var(--ok)">${pakai.length}</span></div>
        <div class="panel stat" style="padding:12px 14px"><span class="k">Perlu diperiksa</span><span class="v" style="font-size:24px;color:var(--warn)">${warn.length}</span></div>
        <div class="panel stat" style="padding:12px 14px"><span class="k">Dilewati karena galat</span><span class="v" style="font-size:24px;color:var(--bad)">${err.length}</span></div></div>
      ${ada ? `<div class="mt-12">${notice(`Kelas ini sudah punya ${ada} nilai. Impor akan <b>menggantikan</b> semuanya.`, 'warn')}</div>` : ''}
      ${s ? `<p class="small muted mt-12">Rata-rata ${nf(s.mean)}, median ${nf(s.med)}, tertinggi ${nf(s.max)}, terendah ${nf(s.min)}.</p>` : ''}
      <div class="table-wrap mt-12" style="max-height:44vh;overflow:auto;border:1px solid var(--line);border-radius:12px"><table class="data"><thead><tr><th>Baris</th><th>NIM</th><th>Nama</th><th class="num">Nilai</th><th>Huruf</th><th>Catatan</th></tr></thead><tbody>
        ${hasil.rows.map(r => `<tr class="${r.err.length ? 'bad-row' : r.warn.length ? 'warn-row' : ''}"><td class="num">${r.baris}</td><td>${esc(r.nim || '—')}</td><td>${esc(r.nama)}</td><td class="num">${isNaN(r.nilai) ? '—' : nf(r.nilai)}</td><td>${esc(r.huruf)}</td><td class="small">${esc([...r.err, ...r.warn].join('; ') || 'OK')}${!r.dipakai && !r.err.length ? ' (tidak dipakai)' : ''}</td></tr>`).join('')}</tbody></table></div>
      ${hasil.rows.some(r => r.warn.some(w => w.startsWith('NIM ganda'))) ? `<p class="small mt-8" style="color:var(--warn)">Untuk NIM ganda, hanya baris terakhir yang dipakai.</p>` : ''}`;
    tombol.forEach(t => t.disabled = !hasil.rows.some(r => r.dipakai));
  };
  d.el.querySelector('#if').onchange = async e => {
    const f = e.target.files[0]; hasil = null; tombol.forEach(t => t.disabled = true); if (!f) { box.innerHTML = ''; return; }
    box.innerHTML = '<p class="muted">Membaca berkas…</p>';
    try { const r = uraiNilai(await bacaSheet(f)); if (r.error) { box.innerHTML = notice(esc(r.error), 'bad'); return; } hasil = r; tampil(); }
    catch (x) { box.innerHTML = notice('Berkas tidak bisa dibaca. Pastikan formatnya .xlsx, .xls, atau .csv.', 'bad'); console.error(x); }
  };
  d.el.querySelector('#ik').onchange = tampil;
  tombol.forEach(t => t.onclick = async () => {
    const kid = d.el.querySelector('#ik').value, k = kelasById(kid), terbit = t.dataset.simpan === 'terbit';
    const baris = hasil.rows.filter(r => r.dipakai).map(r => ({ kelas_id: kid, nim: r.nim, nama: r.nama || null, nilai: r.nilai, huruf: r.huruf || null, rincian: r.rincian }));
    tombol.forEach(x => x.disabled = true); t.textContent = 'Menyimpan…';
    const del = await sb.from('nilai_akhir').delete().eq('kelas_id', kid);
    if (del.error) { tombol.forEach(x => x.disabled = false); t.textContent = terbit ? 'Simpan & terbitkan' : 'Simpan sebagai draf'; return gagal(del.error, 'Gagal menyiapkan impor.'); }
    for (let i = 0; i < baris.length; i += 200) { const r = await sb.from('nilai_akhir').insert(baris.slice(i, i + 200)); if (r.error) { tombol.forEach(x => x.disabled = false); return gagal(r.error, 'Sebagian nilai gagal disimpan.'); } }
    await sb.from('kelas').update({ nilai_terbit: terbit }).eq('id', kid);
    d.close(); buka = kid; toast(`${baris.length} nilai ${k.kode} disimpan ${terbit ? 'dan diterbitkan' : 'sebagai draf'}.`); ctx.reload();
  });
}
