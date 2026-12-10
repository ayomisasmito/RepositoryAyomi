// Dosen: bimbingan (permintaan, terjadwal, riwayat per sesi & per mahasiswa)
import { S, sb, STATUS } from '../../data/api.js';
import { bentrokDengan } from '../../data/agenda.js';
import { esc, safeUrl } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { today, fmt, fmtS, fmtP, fmtPY, jamID, toMin, toHM, fmtWaktu } from '../../lib/format.js';
import { empty, panel, toast, gagal, openDialog, openForm, confirmDialog, notice } from '../../lib/ui.js';
import { pageHead } from '../../shell.js';
import { badge, kategoriLabel, bukaTiket } from '../../components/views.js';
import { unduhCSV } from '../../lib/files.js';

let tab = 'permintaan', cari = '';
const jamAkhir = b => toHM(toMin(b.jam) + (+b.durasi || 30));
const ubah = async (b, isi, pesan, ctx) => {
  const r = await sb.from('bimbingan').update(isi).eq('id', b.id).select();
  if (r.error) { gagal(r.error, 'Gagal menyimpan.'); return false; }
  if (!(r.data || []).length) { toast('Tidak tersimpan. Periksa izin akses.', 'bad'); return false; }
  toast(pesan); await ctx.reload(); return true;
};

export function barisBimbingan(b, { ringkas = false } = {}) {
  const bt = b.status === 'menunggu' || b.status === 'usul' ? bentrokDengan(b.tgl, toMin(b.jam), toMin(b.jam) + (+b.durasi || 30), b.id) : [];
  return `<div class="row clickable" data-b="${b.id}" tabindex="0" role="button" aria-label="Rincian bimbingan ${esc(b.nama)}">
    <div class="datebox"><b>${new Date(b.tgl + 'T00:00').getDate()}</b><span>${fmtP(b.tgl).split(' ')[1]}</span></div>
    <div class="main-col"><div class="hstack"><span class="title">${esc(b.nama)}</span><span class="small muted">${esc(b.nim)}</span>${badge(b.status)}</div>
      <div class="sub"><span>${jamID(b.jam)}–${jamID(jamAkhir(b))}</span><span>${esc(b.cara)}</span><span>${esc(kategoriLabel(b))}</span>${b.luar ? '<span>Di luar jam bimbingan</span>' : ''}</div>
      ${ringkas ? '' : `<p class="small mt-8" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(b.topik)}</p>`}
      ${bt.length ? `<span class="badge warn mt-8">Bentrok: ${esc(bt.slice(0, 2).join(', '))}</span>` : ''}</div>
    ${b.status === 'menunggu' ? `<div class="side"><button class="btn sm" data-setuju="${b.id}">Setujui</button></div>` : ''}</div>`;
}
export function ikatBaris(root, ctx) {
  root.querySelectorAll('[data-b]').forEach(r => { const go = () => detailBimbingan(S.bimbingan.find(x => x.id === r.dataset.b), ctx); r.onclick = e => { if (!e.target.closest('button')) go(); }; r.onkeydown = e => { if (e.key === 'Enter' && e.target === r) go(); }; });
  root.querySelectorAll('[data-setuju]').forEach(b => b.onclick = () => ubah(S.bimbingan.find(x => x.id === b.dataset.setuju), { status: 'disetujui' }, 'Bimbingan disetujui.', ctx));
}

export function detailBimbingan(b, ctx) {
  if (!b) return;
  const lain = S.bimbingan.filter(x => x.nim === b.nim && x.id !== b.id).sort((a, c) => (c.tgl + c.jam).localeCompare(a.tgl + a.jam));
  const bt = bentrokDengan(b.tgl, toMin(b.jam), toMin(b.jam) + (+b.durasi || 30), b.id);
  const T = today(), aktif = ['menunggu', 'usul', 'disetujui'].includes(b.status);
  const aksi = [];
  if (b.status === 'menunggu' || b.status === 'usul') aksi.push(`<button class="btn" data-a="setuju">${icon('check')}Setujui</button>`);
  if (aktif) aksi.push(`<button class="btn ghost" data-a="usul">${icon('calendar')}Usulkan waktu lain</button>`);
  if (b.status === 'disetujui') aksi.push(`<button class="btn ghost" data-a="selesai">${icon('ok')}Tandai selesai</button>`);
  if (b.status === 'selesai') aksi.push(`<button class="btn ghost" data-a="selesai">${icon('edit')}Ubah catatan sesi</button>`);
  if (b.status === 'menunggu' || b.status === 'usul') aksi.push(`<button class="btn danger" data-a="tolak">Tolak</button>`);
  if (b.status === 'disetujui') aksi.push(`<button class="btn danger" data-a="batal">Batalkan</button>`);
  const d = openDialog({
    title: `Bimbingan ${b.nama}`, drawer: true,
    body: `<div class="hstack" style="margin-bottom:14px">${badge(b.status)}<span class="small muted">Diajukan ${fmtWaktu(b.dibuat)}</span></div>
      ${bt.length && aktif ? notice(`Waktu ini bentrok dengan ${esc(bt.join(', '))}.`, 'warn') + '<div style="height:12px"></div>' : ''}
      <dl class="kv"><dt>Mahasiswa</dt><dd>${esc(b.nama)} (${esc(b.nim)})</dd><dt>Tanggal</dt><dd>${fmt(b.tgl)}</dd><dt>Waktu</dt><dd>${jamID(b.jam)}–${jamID(jamAkhir(b))}, ${b.durasi} menit</dd>
        <dt>Cara</dt><dd>${esc(b.cara)}${b.lokasi ? `, ${esc(b.lokasi)}` : ''}</dd><dt>Kategori</dt><dd>${esc(kategoriLabel(b))}</dd>
        ${safeUrl(b.tautan) ? `<dt>Dokumen</dt><dd><a href="${esc(safeUrl(b.tautan))}" target="_blank" rel="noopener">Buka dokumen</a></dd>` : ''}
        <dt>Kode akses</dt><dd><code>${esc(b.kode)}</code></dd></dl>
      <h3 class="mt-24" style="font-size:14.5px">Topik</h3><p class="mt-8" style="white-space:pre-line">${esc(b.topik)}</p>
      ${b.balasan ? `<h3 class="mt-16" style="font-size:14.5px">Catatan untuk mahasiswa</h3><p class="mt-8">${esc(b.balasan)}</p>` : ''}
      ${b.catatanSesi ? `<h3 class="mt-16" style="font-size:14.5px">Catatan hasil bimbingan</h3><p class="mt-8" style="white-space:pre-line">${esc(b.catatanSesi)}</p>` : ''}
      <div class="hstack mt-16"><button class="btn subtle sm" data-a="tiket">${icon('file')}Tiket</button><button class="btn subtle sm" data-a="catat">${icon('msg')}Tulis catatan untuk mahasiswa</button><button class="btn subtle sm" data-a="hapus">${icon('trash')}Hapus</button></div>
      <div class="between mt-24"><h3 style="font-size:14.5px">Riwayat ${esc(b.nama.split(' ')[0])} (${lain.length})</h3>${lain.length ? `<button class="btn subtle sm" data-a="riwayat">Lihat semua</button>` : ''}</div>
      ${lain.length ? `<div class="list mt-8" style="border:1px solid var(--line);border-radius:12px">${lain.slice(0, 12).map(x => `<div class="row" style="padding:10px 14px"><div class="main-col"><div class="title" style="font-size:13.5px">${esc(x.topik)}</div><div class="sub"><span>${fmtPY(x.tgl)}</span>${x.catatanSesi ? `<span>${esc(x.catatanSesi.slice(0, 80))}</span>` : ''}</div></div>${badge(x.status)}</div>`).join('')}</div>` : '<p class="small muted mt-8">Ini bimbingan pertamanya.</p>'}`,
    foot: aksi.join('')
  });
  d.el.querySelectorAll('[data-a]').forEach(btn => btn.onclick = async () => {
    const a = btn.dataset.a;
    if (a === 'tiket') return bukaTiket(b);
    if (a === 'riwayat') { d.close(); return riwayatMahasiswa(b.nim, ctx); }
    if (a === 'setuju') { if (await ubah(b, { status: 'disetujui' }, 'Bimbingan disetujui.', ctx)) d.close(); return; }
    if (a === 'hapus') { if (!await confirmDialog(`Hapus data bimbingan ${b.nama} tanggal ${fmtP(b.tgl)}?`, { ok: 'Hapus', danger: true, detail: 'Riwayat ini hilang permanen. Untuk menolak, pakai tombol Tolak.' })) return;
      const r = await sb.from('bimbingan').delete().eq('id', b.id).select(); if (r.error) return gagal(r.error, 'Gagal menghapus.'); d.close(); toast('Data bimbingan dihapus.'); return ctx.reload(); }
    d.close();
    if (a === 'usul') openForm({ title: 'Usulkan waktu lain', submit: 'Kirim usulan', intro: 'Mahasiswa akan melihat usulan ini dan bisa menerimanya.',
      fields: [{ name: 'tgl', label: 'Tanggal', type: 'date', value: b.tgl, min: T }, { name: 'jam', label: 'Jam', type: 'time', value: b.jam },
        { name: 'durasi', label: 'Lama (menit)', type: 'number', value: b.durasi, min: 10, max: 240 }, { name: 'cara', label: 'Cara', type: 'select', value: b.cara, options: [['Daring', 'Daring'], ['Luring', 'Luring'], ['Daring/Luring', 'Daring/Luring']] },
        { name: 'lokasi', label: 'Tempat atau tautan', value: b.lokasi, full: true, optional: true }, { name: 'catatan', label: 'Pesan untuk mahasiswa', type: 'textarea', rows: 3, full: true, optional: true }],
      validate: v => ({ tgl: v.tgl < T && 'Tanggal sudah lewat.', durasi: (+v.durasi < 10 || +v.durasi > 240) && 'Antara 10 dan 240 menit.' }),
      onSubmit: async v => ubah(b, { tanggal: v.tgl, jam_mulai: v.jam + ':00', durasi_menit: +v.durasi, cara: v.cara, lokasi: v.lokasi || null, status: 'usul', catatan_dosen: v.catatan || `Jadwal diusulkan ke ${fmt(v.tgl)} pukul ${jamID(v.jam)}.` }, 'Usulan waktu terkirim.', ctx) });
    if (a === 'tolak' || a === 'batal') openForm({ title: a === 'tolak' ? 'Tolak pengajuan' : 'Batalkan bimbingan', submit: a === 'tolak' ? 'Tolak pengajuan' : 'Batalkan bimbingan', drawer: false,
      fields: [{ name: 'alasan', label: 'Alasan untuk mahasiswa', type: 'textarea', rows: 3, full: true, required: true, placeholder: 'Contoh: silakan ajukan ulang setelah revisi bab 2 selesai.' }],
      validate: v => ({ alasan: !v.alasan && 'Tuliskan alasan singkat.' }),
      onSubmit: async v => ubah(b, { status: a === 'tolak' ? 'ditolak' : 'dibatalkan', catatan_dosen: v.alasan }, a === 'tolak' ? 'Pengajuan ditolak.' : 'Bimbingan dibatalkan.', ctx) });
    if (a === 'selesai') openForm({ title: 'Catatan hasil bimbingan', submit: 'Simpan & tandai selesai',
      fields: [{ name: 'catatan', label: 'Ringkasan dan tindak lanjut', type: 'textarea', rows: 6, full: true, value: b.catatanSesi, placeholder: 'Yang dibahas, keputusan, dan tugas berikutnya.', hint: 'Catatan ini bisa dibaca mahasiswa yang bersangkutan.' }],
      onSubmit: async v => ubah(b, { status: 'selesai', catatan_sesi: v.catatan || null }, 'Bimbingan ditandai selesai.', ctx) });
    if (a === 'catat') openForm({ title: 'Catatan untuk mahasiswa', submit: 'Simpan', drawer: false,
      fields: [{ name: 'c', label: 'Catatan', type: 'textarea', rows: 4, full: true, value: b.balasan }],
      onSubmit: async v => ubah(b, { catatan_dosen: v.c || null }, 'Catatan disimpan.', ctx) });
  });
}

let tampil = 'daftar', kat = '';
const katOf = b => b.kategori || (b.kelasId ? 'kelas' : 'Umum');
export async function bimbingan(el, ctx) {
  const T = today(), q = cari.toLowerCase();
  const cocok = b => (!q || (b.nama + ' ' + b.nim + ' ' + b.topik).toLowerCase().includes(q)) && (!kat || katOf(b) === kat);
  const g = {
    permintaan: S.bimbingan.filter(b => (b.status === 'menunggu' || b.status === 'usul') && b.tgl >= T).sort((a, b) => (a.tgl + a.jam).localeCompare(b.tgl + b.jam)),
    terjadwal: S.bimbingan.filter(b => b.status === 'disetujui' && b.tgl >= T).sort((a, b) => (a.tgl + a.jam).localeCompare(b.tgl + b.jam)),
    riwayat: S.bimbingan.filter(b => !((['menunggu', 'usul', 'disetujui'].includes(b.status)) && b.tgl >= T)).sort((a, b) => (b.tgl + b.jam).localeCompare(a.tgl + a.jam))
  };
  if (!g[tab]) tab = 'permintaan';
  el.innerHTML = pageHead('Bimbingan', 'Tinjau permintaan, kelola jadwal, catat hasil sesi, dan lihat riwayat bimbingan setiap mahasiswa.',
    `<a class="btn ghost" href="#/dosen/kalender?tab=slot">${icon('clock')}Atur jam bimbingan</a>`) +
    `<div class="tabs" role="tablist">${[['permintaan', 'Permintaan', g.permintaan.length], ['terjadwal', 'Terjadwal', g.terjadwal.length], ['riwayat', 'Riwayat', g.riwayat.length]].map(([k, l, n]) => `<button role="tab" data-t="${k}" aria-selected="${tab === k}">${l}<span class="n">${n}</span></button>`).join('')}</div><div data-isi></div>`;
  const isi = el.querySelector('[data-isi]');
  const show = () => {
    el.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tab)));
    const l = g[tab].filter(cocok), perMhs = tab === 'riwayat' && tampil === 'mhs';
    isi.innerHTML = `<div class="toolbar"><div class="search grow">${icon('search')}<input class="input" type="search" data-q value="${esc(cari)}" placeholder="Cari nama, NIM, atau topik" aria-label="Cari bimbingan"></div>
        <select class="input" data-kat style="width:auto" aria-label="Kategori"><option value="">Semua kategori</option>${[['Tugas Akhir', 'Tugas akhir'], ['Umum', 'Umum'], ['kelas', 'Mata kuliah']].map(([v, t]) => `<option value="${v}"${kat === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
        ${tab === 'riwayat' ? `<div class="seg" role="group" aria-label="Tampilan riwayat"><button data-v="daftar" aria-pressed="${!perMhs}">Semua sesi</button><button data-v="mhs" aria-pressed="${perMhs}">Per mahasiswa</button></div>` : ''}</div>
      <section class="panel">${!l.length ? empty({ ic: 'users', title: tab === 'permintaan' ? 'Tidak ada permintaan baru' : tab === 'terjadwal' ? 'Tidak ada bimbingan terjadwal' : 'Belum ada riwayat', text: cari || kat ? 'Tidak ada yang cocok dengan pencarian.' : '' })
        : perMhs ? daftarMahasiswa(l) : `<div class="list">${l.map(b => barisBimbingan(b)).join('')}</div>`}</section>`;
    ikatBaris(isi, ctx);
    isi.querySelectorAll('[data-nim]').forEach(r => { const go = () => riwayatMahasiswa(r.dataset.nim, ctx); r.onclick = go; r.onkeydown = e => { if (e.key === 'Enter') go(); }; });
    isi.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { tampil = b.dataset.v; show(); });
    isi.querySelector('[data-kat]').onchange = e => { kat = e.target.value; show(); };
    const inp = isi.querySelector('[data-q]'); inp.oninput = () => { cari = inp.value; const pos = inp.selectionStart; show(); const n = isi.querySelector('[data-q]'); n.focus(); n.setSelectionRange(pos, pos); };
  };
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; show(); });
  show();
}

/* ---------- riwayat per mahasiswa ---------- */
function daftarMahasiswa(list) {
  const per = new Map();
  list.forEach(b => { const o = per.get(b.nim) || { nim: b.nim, nama: b.nama, n: 0, selesai: 0, akhir: '', kat: new Set() }; o.n++; if (b.status === 'selesai') o.selesai++; if (b.tgl > o.akhir) o.akhir = b.tgl; o.kat.add(kategoriLabel(b)); per.set(b.nim, o); });
  const rows = [...per.values()].sort((a, b) => b.akhir.localeCompare(a.akhir));
  return `<div class="list">${rows.map(o => `<div class="row clickable" data-nim="${esc(o.nim)}" tabindex="0" role="button" aria-label="Riwayat ${esc(o.nama)}">
    <span class="avatar" style="background:var(--blue-soft);color:var(--blue)">${esc(o.nama.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase())}</span>
    <div class="main-col"><div class="hstack"><span class="title">${esc(o.nama)}</span><span class="small muted">${esc(o.nim)}</span></div>
      <div class="sub"><span>${o.selesai} sesi selesai dari ${o.n}</span><span>Terakhir ${fmtPY(o.akhir)}</span><span>${esc([...o.kat].join(', '))}</span></div></div>
    <span class="iconbtn" aria-hidden="true">${icon('chevR')}</span></div>`).join('')}</div>`;
}
export function riwayatMahasiswa(nim, ctx) {
  const l = S.bimbingan.filter(b => b.nim === nim).sort((a, b) => (b.tgl + b.jam).localeCompare(a.tgl + a.jam)); if (!l.length) return;
  const nama = l[0].nama, selesai = l.filter(b => b.status === 'selesai'), menit = selesai.reduce((s, b) => s + (+b.durasi || 0), 0);
  const d = openDialog({ title: `Riwayat bimbingan ${nama}`, drawer: true, wide: true,
    body: `<p class="muted">${esc(nim)}</p>
      <div class="grid cols-3 mt-16" style="gap:10px">${[['Total pengajuan', l.length], ['Sesi selesai', selesai.length], ['Total waktu', `${Math.round(menit / 6) / 10} jam`.replace('.', ',')]].map(([k, v]) => `<div class="panel stat" style="padding:12px 14px"><span class="k">${k}</span><span class="v" style="font-size:22px">${v}</span></div>`).join('')}</div>
      <div class="timeline mt-24">${l.map(b => `<div class="ti" data-buka="${b.id}" style="cursor:pointer"><b>${fmtPY(b.tgl)}, ${jamID(b.jam)}</b> ${badge(b.status)}
        <span>${esc(kategoriLabel(b))}. ${esc(b.topik)}</span>
        ${b.catatanSesi ? `<span style="color:var(--text);margin-top:4px"><b>Hasil:</b> ${esc(b.catatanSesi)}</span>` : ''}
        ${b.balasan && b.status !== 'selesai' ? `<span><b>Catatan:</b> ${esc(b.balasan)}</span>` : ''}
        ${safeUrl(b.tautan) ? `<a class="small" href="${esc(safeUrl(b.tautan))}" target="_blank" rel="noopener">Dokumen</a>` : ''}</div>`).join('')}</div>`,
    foot: `<button class="btn ghost" data-csv>${icon('download')}Unduh CSV</button><button class="btn" data-close>Tutup</button>` });
  d.el.querySelectorAll('[data-buka]').forEach(x => x.onclick = e => { if (e.target.closest('a')) return; d.close(); detailBimbingan(S.bimbingan.find(b => b.id === x.dataset.buka), ctx); });
  d.el.querySelector('[data-csv]').onclick = () => unduhCSV(['Tanggal', 'Jam', 'Durasi (menit)', 'Kategori', 'Status', 'Topik', 'Catatan hasil', 'Catatan untuk mahasiswa'],
    l.map(b => [b.tgl, b.jam, b.durasi, kategoriLabel(b), STATUS[b.status]?.[0] || b.status, b.topik, b.catatanSesi, b.balasan]), `riwayat-bimbingan-${nim}`);
}
