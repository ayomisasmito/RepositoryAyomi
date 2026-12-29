// Dosen: periksa jejak AI pada tugas mahasiswa. Berkas dibaca di peramban dan tidak disimpan ke server.
import { S } from '../../data/api.js';
import { esc, uid, store } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { today } from '../../lib/format.js';
import { empty, panel, toast, notice, confirmDialog } from '../../lib/ui.js';
import { unduhCSV } from '../../lib/files.js';
import { bacaDokumen } from '../../lib/dokumen.js';
import { analisis, periksaDoi, status, TINGKAT } from '../../lib/periksa.js';
import { pageHead } from '../../shell.js';

let daftar = [], buka = null, gambar = () => {};   // hanya di memori; hilang saat halaman dimuat ulang

const pemilik = nama => { const r = (S.roster || []).find(m => m.nim && nama.includes(m.nim)) || (S.akses || []).find(m => m.nim && nama.includes(m.nim)); return r ? `${r.nama || ''} (${r.nim})`.trim() : ''; };
const waktu = s => { const d = new Date(s); return !s || isNaN(d) ? '' : d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }); };

async function proses(x, baca, daring) {
  try {
    const d = await baca(); Object.assign(x, { meta: d.meta, hasil: analisis(d), fase: 'selesai' });
    if (daring && x.hasil.doi.length) { x.fase = 'doi'; gambar();
      const t = await periksaDoi(x.hasil.doi), i = x.hasil.temuan.findIndex(y => y.tingkat === 'lemah');
      x.hasil.temuan.splice(i < 0 ? x.hasil.temuan.length : i, 0, ...t); x.fase = 'selesai'; }
  } catch (e) { console.error(e); x.fase = 'galat'; x.galat = e.message || 'Berkas tidak bisa dibaca.'; }
  gambar();
}

export async function periksa(el) {
  const daring = store.get('ayomi.periksa.doi', true);
  el.innerHTML = pageHead('Periksa AI', 'Cari jejak penggunaan AI pada tugas mahasiswa.') + `
    ${notice('Hasil di sini adalah <b>bahan untuk bertanya, bukan bukti pelanggaran</b>. Skor pola AI mengukur kemiripan gaya tulisan dan bisa keliru. Tugas tanpa temuan juga belum tentu bebas AI. Bicarakan dengan mahasiswa sebelum mengambil keputusan.', 'warn')}
    <section class="panel mt-16"><div class="panel-body"><div class="grid cols-2">
      <label class="jatuh" data-jatuh>${icon('upload')}<b>Pilih atau seret berkas tugas</b><span class="small muted">.docx, .pdf, .txt, atau .md. Bisa banyak sekaligus, maksimal 25 MB per berkas. Berkas .docx memberi informasi paling lengkap.</span>
        <input type="file" class="sr-only" data-berkas multiple accept=".docx,.pdf,.txt,.md"></label>
      <form data-tempel><div class="field"><label for="pt">Atau tempel teks</label><textarea id="pt" rows="5" placeholder="Tempel isi tugas di sini"></textarea></div>
        <div class="hstack mt-12"><input class="input" data-nama aria-label="Nama mahasiswa atau tugas (opsional)" placeholder="Nama mahasiswa (opsional)" style="flex:1;min-width:0"><button class="btn" type="submit">${icon('search')}Periksa</button></div></form></div>
      <label class="check mt-16"><input type="checkbox" data-doi${daring ? ' checked' : ''}> Periksa keaslian DOI secara daring</label>
      <p class="small muted mt-8">Tugas dibaca di peramban ini dan tidak diunggah. Jika DOI diperiksa, hanya nomor DOI yang dikirim ke doi.org dan Crossref.</p></div></section>
    <div class="mt-24" data-daftar></div><div class="mt-24" data-detail style="scroll-margin-top:90px"></div>`;
  const kotak = el.querySelector('[data-daftar]'), rinci = el.querySelector('[data-detail]'), cek = el.querySelector('[data-doi]'), inp = el.querySelector('[data-berkas]'), jatuh = el.querySelector('[data-jatuh]');
  gambar = () => { if (el.isConnected) { tampilDaftar(kotak); tampilRinci(rinci); } };
  cek.onchange = () => store.set('ayomi.periksa.doi', cek.checked);

  const terima = async files => {
    const baru = [...files].map(f => ({ f, x: { id: uid(), nama: f.name, siapa: pemilik(f.name), fase: 'baca' } })); if (!baru.length) return;
    daftar.push(...baru.map(b => b.x)); if (baru.length === 1) buka = baru[0].x.id; gambar();
    for (const { f, x } of baru) await proses(x, () => bacaDokumen(f), cek.checked);   // satu per satu agar peramban tetap ringan
  };
  inp.onchange = () => { terima(inp.files); inp.value = ''; };
  jatuh.ondragover = e => { e.preventDefault(); jatuh.classList.add('on'); };
  jatuh.ondragleave = () => jatuh.classList.remove('on');
  jatuh.ondrop = e => { e.preventDefault(); jatuh.classList.remove('on'); terima(e.dataTransfer.files); };
  el.querySelector('[data-tempel]').onsubmit = async e => {
    e.preventDefault(); const t = e.target.querySelector('textarea'), n = e.target.querySelector('[data-nama]');
    if (t.value.trim().split(/\s+/).length < 30) return toast('Tempel minimal 30 kata.', 'info');
    const x = { id: uid(), nama: n.value.trim() || 'Teks tempelan', siapa: pemilik(n.value), fase: 'baca' }, teks = t.value;
    daftar.push(x); buka = x.id; e.target.reset(); await proses(x, async () => ({ teks }), cek.checked);
  };
  kotak.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lihat) { buka = b.dataset.lihat; gambar(); rinci.scrollIntoView({ behavior: 'smooth' }); }
    else if (b.dataset.buang) { daftar = daftar.filter(x => x.id !== b.dataset.buang); gambar(); }
    else if (b.hasAttribute('data-kosong')) { if (await confirmDialog('Kosongkan semua hasil pemeriksaan?', { ok: 'Kosongkan', danger: true })) { daftar = []; gambar(); } }
    else if (b.hasAttribute('data-csv')) unduhCSV(['Berkas', 'Mahasiswa', 'Kesimpulan', 'Skor pola AI (%)', 'Kata', 'Temuan', 'Diabaikan dosen'], daftar.map(x => x.hasil
      ? [x.nama, x.siapa, status(x.hasil.temuan)[0], x.hasil.pola.persen ?? '', x.hasil.kata, x.hasil.temuan.filter(t => !t.abai).map(t => `${t.judul} [${TINGKAT[t.tingkat][0]}]`).join('; '), x.hasil.temuan.filter(t => t.abai).map(t => t.judul).join('; ')]
      : [x.nama, x.siapa, x.galat || 'Belum selesai', '', '', '', '']), `periksa-ai-${today()}`);
  };
  rinci.onclick = async e => {
    const x = daftar.find(d => d.id === buka), a = e.target.closest('[data-abai]'), s = e.target.closest('[data-salin]');
    if (a) { const t = x.hasil.temuan.find(t => t.id === a.dataset.abai); t.abai = !t.abai; gambar(); rinci.querySelector(`[data-abai="${t.id}"]`)?.focus({ preventScroll: true }); }
    if (s) { try { await navigator.clipboard.writeText(x.hasil.pertanyaan.map((q, i) => `${i + 1}. ${q}`).join('\n')); toast('Pertanyaan disalin.'); } catch { toast('Salin pertanyaan secara manual.', 'info'); } }
  };
  gambar();
}

function tampilDaftar(box) {
  if (!daftar.length) { box.innerHTML = `<section class="panel">${empty({ ic: 'file', title: 'Belum ada tugas yang diperiksa' })}</section>`; return; }
  box.innerHTML = `<section class="panel"><div class="panel-head"><h3>Hasil (${daftar.length})</h3><div class="hstack"><button class="btn ghost sm" data-csv>${icon('download')}Ekspor CSV</button><button class="btn subtle sm" data-kosong>Kosongkan</button></div></div>
    <div class="table-wrap"><table class="data stack-sm"><thead><tr><th>Tugas</th><th>Kesimpulan</th><th class="num">Pola AI</th><th class="num">Kata</th><th></th></tr></thead><tbody>${daftar.map(x => {
      const [l, c] = x.hasil ? status(x.hasil.temuan) : x.fase === 'galat' ? ['Gagal dibaca', 'bad'] : ['Membaca…', 'info'];
      return `<tr><td data-l="Tugas"><b style="overflow-wrap:anywhere">${esc(x.nama)}</b>${x.siapa ? `<div class="small muted">${esc(x.siapa)}</div>` : ''}${x.galat ? `<div class="small" style="color:var(--bad)">${esc(x.galat)}</div>` : ''}</td>
        <td data-l="Kesimpulan"><span class="badge ${c}">${l}</span>${x.fase === 'doi' ? '<div class="small muted">Memeriksa DOI…</div>' : ''}</td><td data-l="Pola AI" class="num">${x.hasil?.pola.persen != null ? `<b>${x.hasil.pola.persen}%</b>` : '—'}</td><td data-l="Kata" class="num">${x.hasil ? x.hasil.kata.toLocaleString('id-ID') : '—'}</td>
        <td style="text-align:right;white-space:nowrap">${x.hasil ? `<button class="btn ghost sm" data-lihat="${x.id}"${x.id === buka ? ' aria-current="true"' : ''}>Lihat</button>` : ''}<button class="iconbtn" data-buang="${x.id}" aria-label="Hapus ${esc(x.nama)} dari hasil">${icon('x')}</button></td></tr>`; }).join('')}</tbody></table></div></section>`;
}

const POLA_KET = { tinggi: ['Kemiripan tinggi', 'Gaya tulisan ini sangat mirip teks AI. Tanyakan proses penulisannya.'], sedang: ['Kemiripan sedang', 'Ada pola yang mirip teks AI, tetapi tulisan manusia yang formal juga bisa berada di rentang ini.'], rendah: ['Kemiripan rendah', 'Sedikit pola khas AI. Teks AI yang bergaya santai atau sudah diubah juga bisa mendapat skor rendah.'] };
function panelPola(p) {
  if (p.persen == null) return panel('Skor pola AI', `<p class="small muted">${esc(p.alasan)}</p>`);
  const [l, k] = POLA_KET[p.tingkat];
  return panel('Skor pola AI', `<div class="skor ${p.tingkat}"><span class="bignum">${p.persen}%</span><div><b>${l}</b><p class="small muted">${k}</p></div></div>
      <div class="meter ${p.tingkat}" role="img" aria-label="Skor ${p.persen} dari 100"><i style="width:${p.persen}%"></i></div>
      <div class="faktor">${p.faktor.map(f => `<div><div class="between"><b>${esc(f.nama)}</b><span class="small muted">${Math.round(f.nilai * f.bobot)} dari ${f.bobot}</span></div><div class="small muted">${esc(f.ket)}</div></div>`).join('')}</div>
      <details class="mt-16"><summary><b>Lihat tanda per kalimat</b> <span class="small muted">${p.ditandai} dari ${p.kalimat.length} kalimat</span></summary>
        <div class="teks-pola">${p.kalimat.map(s => `${s.baru ? '<br>' : ''}${s.kena ? `<mark title="${esc(s.alasan.join(', '))}">${esc(s.teks)}</mark><small class="muted"> (${esc(s.alasan.join(', '))})</small>` : esc(s.teks)}`).join(' ')}</div></details>
      <p class="small muted mt-16">Angka ini adalah kemiripan gaya, bukan peluang tugas dibuat AI, dan tidak mengubah kesimpulan. Saat diuji pada 152 tulisan manusia (abstrak jurnal dan Wikipedia), 7% mendapat skor 35–59% dan tidak ada yang mencapai 60%. Skor belum diuji pada tugas mahasiswa.</p>`);
}

const DOI_LABEL = { belum: ['Belum diperiksa', ''], ada: ['Terdaftar', 'ok'], beda: ['Judul tidak cocok', 'warn'], 'tidak-ada': ['Tidak terdaftar', 'warn'], gagal: ['Gagal diperiksa', ''] };
function tampilRinci(box) {
  const x = daftar.find(d => d.id === buka), h = x && x.hasil; if (!h) { box.innerHTML = ''; return; }
  const m = x.meta || {}, info = [['Pembuat', m.pembuat], ['Terakhir diubah oleh', m.pengubah], ['Dibuat', waktu(m.dibuat)], ['Diubah', waktu(m.diubah)], ['Lama penyuntingan', m.menit != null ? `${m.menit} menit` : ''], ['Jumlah revisi', m.revisi], ['Aplikasi', m.aplikasi]].filter(a => a[1]);
  const temuan = h.temuan.map(t => { const [l, c] = TINGKAT[t.tingkat]; return `<div class="temuan${t.abai ? ' abai' : ''}"><div class="between"><div><span class="badge ${c}">${l}</span><h4 class="mt-8">${esc(t.judul)}</h4></div>
      <button class="btn subtle sm" data-abai="${t.id}">${t.abai ? 'Pakai lagi' : 'Abaikan'}</button></div>
      ${t.abai ? '' : `<p class="small muted mt-8">${esc(t.uraian)}</p>${t.kutipan.length ? `<ul>${t.kutipan.slice(0, 8).map(k => `<li>${esc(k)}</li>`).join('')}${t.kutipan.length > 8 ? `<li class="muted">dan ${t.kutipan.length - 8} lainnya</li>` : ''}</ul>` : ''}`}</div>`; }).join('');
  box.innerHTML = `<h2 style="overflow-wrap:anywhere">${esc(x.nama)}</h2><div class="grid main-side mt-16" style="align-items:start"><div class="stack">
      ${panelPola(h.pola)}
      ${panel('Temuan', temuan || empty({ ic: 'search', title: 'Tidak ada bukti langsung', text: 'Ini tidak membuktikan tugas ditulis tanpa AI.' }), { flush: true })}
      ${h.pertanyaan.length ? panel('Pertanyaan untuk mahasiswa', `<ol class="tanya">${h.pertanyaan.map(q => `<li>${esc(q)}</li>`).join('')}</ol>`, { actions: `<button class="btn subtle sm" data-salin>${icon('copy')}Salin</button>` }) : ''}</div>
    <div class="stack">${panel('Rujukan', `<p class="small muted">${h.jumlahSitasi} sitasi nama dan tahun. ${h.adaPustaka ? 'Daftar pustaka ditemukan.' : 'Daftar pustaka tidak ditemukan, jadi sitasi tidak dicocokkan.'}</p>
        ${h.doi.map(d => { const [l, c] = d.status === 'ada' && !d.judul ? ['Terdaftar, judul tidak dicek', ''] : DOI_LABEL[d.status]; return `<div class="doi"><a class="small" href="https://doi.org/${esc(encodeURI(d.doi))}" target="_blank" rel="noopener">${esc(d.doi)}</a><span class="badge ${c}">${l}</span></div>`; }).join('') || '<p class="small muted mt-8">Tidak ada DOI.</p>'}`)}
      ${panel('Riwayat berkas', info.length ? `<dl class="kv">${info.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : '<p class="small muted">Tidak ada riwayat berkas.</p>')}</div></div>`;
}
