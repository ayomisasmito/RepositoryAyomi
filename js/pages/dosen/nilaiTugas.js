// Dosen: nilai per tugas (impor CSV/Excel dari aplikasi Periksa Tugas). Terpisah dari nilai akhir.
import { S, sb, kelasById, warnaKelas } from '../../data/api.js';
import { esc } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { nf } from '../../lib/format.js';
import { empty, toast, gagal, openDialog, confirmDialog, notice } from '../../lib/ui.js';
import { bacaSheet } from '../../lib/files.js';
import { uraiNilai } from './nilai.js';

const BELUM = 'Tabel nilai tugas belum ada. Jalankan <b>migrasi_v8_nilai_tugas.sql</b> di Supabase SQL Editor, lalu muat ulang halaman ini.';

export function panelNilaiTugas(box, ctx) {
  if (S.nilaiTugas === null) { box.innerHTML = `<section class="panel"><div class="panel-head"><h3>Nilai tugas</h3></div><div class="panel-body">${notice(BELUM, 'warn')}</div></section>`; return; }
  const grup = new Map(); S.nilaiTugas.forEach(n => { const k = n.kelas_id + '|' + n.judul; if (!grup.has(k)) grup.set(k, { kelas: n.kelas_id, judul: n.judul, rows: [] }); grup.get(k).rows.push(n); });
  const list = [...grup.values()];
  box.innerHTML = `<section class="panel"><div class="panel-head"><h3>Nilai tugas</h3><button class="btn ghost sm" data-impor-tugas>${icon('upload')}Impor nilai tugas</button></div>
    ${list.length ? `<div class="table-wrap"><table class="data stack-sm"><thead><tr><th>Tugas</th><th>Mata kuliah</th><th class="num">Mahasiswa</th><th class="num">Rata-rata</th><th></th></tr></thead><tbody>${list.map((g, i) => { const k = kelasById(g.kelas);
      return `<tr><td data-l="Tugas"><b>${esc(g.judul)}</b></td><td data-l="Mata kuliah"><span class="hstack"><span class="dot" style="background:${warnaKelas(k)}"></span>${esc(k ? `${k.kode} ${k.nama}` : '—')}</span></td><td data-l="Mahasiswa" class="num">${g.rows.length}</td><td data-l="Rata-rata" class="num">${nf(g.rows.reduce((a, r) => a + +r.nilai, 0) / g.rows.length)}</td>
        <td style="text-align:right;white-space:nowrap"><button class="btn ghost sm" data-lihat-tugas="${i}">Lihat</button><button class="btn subtle sm" data-hapus-tugas="${i}">Hapus</button></td></tr>`; }).join('')}</tbody></table></div>`
      : empty({ ic: 'clipboard', title: 'Belum ada nilai tugas', text: 'Impor berkas nilai dari aplikasi Periksa Tugas di laptop Anda.' })}</section>`;
  box.querySelector('[data-impor-tugas]').onclick = () => imporTugas(ctx);
  box.querySelectorAll('[data-lihat-tugas]').forEach(b => b.onclick = () => { const g = list[b.dataset.lihatTugas];
    openDialog({ title: g.judul, wide: true, body: `<div class="table-wrap"><table class="data"><thead><tr><th>NIM</th><th>Nama</th><th class="num">Nilai</th></tr></thead><tbody>${g.rows.slice().sort((a, c) => a.nim.localeCompare(c.nim)).map(r => `<tr><td>${esc(r.nim)}</td><td>${esc(r.nama || '')}</td><td class="num"><b>${nf(+r.nilai)}</b></td></tr>`).join('')}</tbody></table></div>` }); });
  box.querySelectorAll('[data-hapus-tugas]').forEach(b => b.onclick = async () => { const g = list[b.dataset.hapusTugas];
    if (!await confirmDialog(`Hapus nilai "${g.judul}" dari website?`, { ok: 'Hapus', danger: true, detail: `${g.rows.length} mahasiswa tidak lagi melihat nilai ini.` })) return;
    const r = await sb.from('nilai_tugas').delete().eq('kelas_id', g.kelas).eq('judul', g.judul); if (r.error) return gagal(r.error, 'Gagal menghapus.'); toast('Nilai tugas dihapus.'); ctx.reload(); });
}

function imporTugas(ctx) {
  const ks = S.kelas.filter(k => !k.arsip); if (!ks.length) return toast('Tambahkan mata kuliah dulu.', 'info');
  let baris = [];
  const d = openDialog({ title: 'Impor nilai tugas', wide: true, drawer: true,
    body: `<div class="form-grid"><div class="field"><label for="tk">Mata kuliah</label><select id="tk">${ks.map(k => `<option value="${k.id}">${esc(k.kode)} ${esc(k.nama)}</option>`).join('')}</select></div>
      <div class="field"><label for="tf">Berkas nilai (CSV atau Excel)</label><input id="tf" type="file" accept=".csv,.xlsx,.xls"></div>
      <div class="field full"><label for="tj">Nama tugas</label><input id="tj" maxlength="120" placeholder="Misalnya Tugas 1"></div></div>
      <p class="small muted mt-12">Kolom yang dibaca: <b>NIM</b>, <b>Nama</b>, dan <b>Nilai</b>. Hanya angka nilai yang disimpan di website.</p><div data-hasil class="mt-16"></div>`,
    foot: `<button class="btn ghost" data-close>Batal</button><button class="btn" data-simpan disabled>Terbitkan ke mahasiswa</button>` });
  const q = s => d.el.querySelector(s), box = q('[data-hasil]'), btn = q('[data-simpan]');
  let hasil = null;
  const tampil = () => {
    if (!hasil) return; const kid = q('#tk').value, judul = q('#tj').value.trim(), roster = new Set(S.roster.filter(r => r.kelas_id === kid).map(r => r.nim));
    const akhir = new Map(); hasil.filter(r => !r.err.length).forEach(r => akhir.set(r.nim, r)); baris = [...akhir.values()];
    const err = hasil.filter(r => r.err.length), asing = roster.size ? baris.filter(r => !roster.has(r.nim)) : [], ada = S.nilaiTugas.filter(n => n.kelas_id === kid && n.judul === judul).length;
    box.innerHTML = `${ada ? notice(`Nilai "${esc(judul)}" sudah ada untuk ${ada} mahasiswa. Nilai dengan NIM yang sama akan diganti.`, 'warn') : ''}
      <p class="mt-12"><b>${baris.length}</b> nilai siap diterbitkan${err.length ? `, <b>${err.length}</b> baris dilewati (${esc([...new Set(err.flatMap(r => r.err))].join(', '))})` : ''}.</p>
      ${asing.length ? `<p class="small mt-8" style="color:var(--warn)">Tidak ada di daftar kelas: ${esc(asing.map(r => r.nim).join(', '))}</p>` : ''}
      <div class="table-wrap mt-12" style="max-height:44vh;overflow:auto;border:1px solid var(--line);border-radius:12px"><table class="data"><thead><tr><th>NIM</th><th>Nama</th><th class="num">Nilai</th></tr></thead><tbody>${baris.map(r => `<tr><td>${esc(r.nim)}</td><td>${esc(r.nama)}</td><td class="num">${nf(r.nilai)}</td></tr>`).join('')}</tbody></table></div>`;
    btn.disabled = !baris.length || !judul;
  };
  q('#tf').onchange = async e => { const f = e.target.files[0]; hasil = null; btn.disabled = true; box.innerHTML = ''; if (!f) return;
    if (!q('#tj').value.trim()) q('#tj').value = f.name.replace(/\.[^.]+$/, '').replace(/^nilai[-_ ]+/i, '').replace(/ \(\d+\)$/, '');
    try { const r = uraiNilai(await bacaSheet(f)); if (r.error) { box.innerHTML = notice(esc(r.error), 'bad'); return; } hasil = r.rows; tampil(); }
    catch (x) { console.error(x); box.innerHTML = notice('Berkas tidak bisa dibaca. Pastikan formatnya .csv atau .xlsx.', 'bad'); } };
  q('#tk').onchange = tampil; q('#tj').oninput = tampil;
  btn.onclick = async () => {
    const kelas_id = q('#tk').value, judul = q('#tj').value.trim(); btn.disabled = true; btn.textContent = 'Menyimpan…';
    const r = await sb.from('nilai_tugas').upsert(baris.map(b => ({ kelas_id, judul, nim: b.nim, nama: b.nama || null, nilai: b.nilai })), { onConflict: 'kelas_id,judul,nim' });
    if (r.error) { btn.disabled = false; btn.textContent = 'Terbitkan ke mahasiswa'; return gagal(r.error, 'Nilai belum tersimpan.'); }
    d.close(); toast(`${baris.length} nilai "${judul}" diterbitkan.`); ctx.reload();
  };
}
