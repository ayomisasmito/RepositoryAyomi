// Dosen: bimbingan (permintaan, terjadwal, riwayat, tugas akhir)
import { S, sb, STATUS, STATUS_TA } from '../../data/api.js';
import { bentrokDengan } from '../../data/agenda.js';
import { esc, safeUrl } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { today, fmt, fmtS, fmtP, fmtPY, jamID, toMin, toHM, fmtWaktu } from '../../lib/format.js';
import { empty, panel, toast, gagal, openDialog, openForm, confirmDialog, notice } from '../../lib/ui.js';
import { pageHead } from '../../shell.js';
import { badge, kategoriLabel, bukaTiket, statusTA } from '../../components/views.js';
import { buatKode } from '../../components/akses.js';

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
      <h3 class="mt-24" style="font-size:14.5px">Riwayat ${esc(b.nama.split(' ')[0])} (${lain.length})</h3>
      ${lain.length ? `<div class="list mt-8" style="border:1px solid var(--line);border-radius:12px">${lain.slice(0, 12).map(x => `<div class="row" style="padding:10px 14px"><div class="main-col"><div class="title" style="font-size:13.5px">${esc(x.topik)}</div><div class="sub"><span>${fmtPY(x.tgl)}</span>${x.catatanSesi ? `<span>${esc(x.catatanSesi.slice(0, 80))}</span>` : ''}</div></div>${badge(x.status)}</div>`).join('')}</div>` : '<p class="small muted mt-8">Ini bimbingan pertamanya.</p>'}`,
    foot: aksi.join('')
  });
  d.el.querySelectorAll('[data-a]').forEach(btn => btn.onclick = async () => {
    const a = btn.dataset.a;
    if (a === 'tiket') return bukaTiket(b);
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

export async function bimbingan(el, ctx) {
  const T = today(), q = cari.toLowerCase();
  const cocok = b => !q || (b.nama + ' ' + b.nim + ' ' + b.topik).toLowerCase().includes(q);
  const g = {
    permintaan: S.bimbingan.filter(b => (b.status === 'menunggu' || b.status === 'usul') && b.tgl >= T).sort((a, b) => (a.tgl + a.jam).localeCompare(b.tgl + b.jam)),
    terjadwal: S.bimbingan.filter(b => b.status === 'disetujui' && b.tgl >= T).sort((a, b) => (a.tgl + a.jam).localeCompare(b.tgl + b.jam)),
    riwayat: S.bimbingan.filter(b => !((['menunggu', 'usul', 'disetujui'].includes(b.status)) && b.tgl >= T)).sort((a, b) => (b.tgl + b.jam).localeCompare(a.tgl + a.jam))
  };
  el.innerHTML = pageHead('Bimbingan', 'Tinjau permintaan, kelola jadwal, catat hasil, dan pantau tugas akhir mahasiswa.',
    `<a class="btn ghost" href="#/dosen/kalender?tab=slot">${icon('clock')}Atur jam bimbingan</a>`) +
    `<div class="tabs" role="tablist">${[['permintaan', 'Permintaan', g.permintaan.length], ['terjadwal', 'Terjadwal', g.terjadwal.length], ['riwayat', 'Riwayat', g.riwayat.length], ['ta', 'Tugas akhir', S.ta.filter(t => t.status === 'aktif').length]].map(([k, l, n]) => `<button role="tab" data-t="${k}" aria-selected="${tab === k}">${l}<span class="n">${n}</span></button>`).join('')}</div><div data-isi></div>`;
  const isi = el.querySelector('[data-isi]');
  const show = () => {
    el.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tab)));
    if (tab === 'ta') return tugasAkhir(isi, ctx);
    const l = g[tab].filter(cocok);
    isi.innerHTML = `<div class="toolbar"><div class="search grow">${icon('search')}<input class="input" type="search" data-q value="${esc(cari)}" placeholder="Cari nama, NIM, atau topik" aria-label="Cari bimbingan"></div></div>
      <section class="panel">${l.length ? `<div class="list">${l.map(b => barisBimbingan(b)).join('')}</div>` : empty({ ic: 'users', title: tab === 'permintaan' ? 'Tidak ada permintaan baru' : tab === 'terjadwal' ? 'Tidak ada bimbingan terjadwal' : 'Belum ada riwayat', text: cari ? 'Tidak ada yang cocok dengan pencarian.' : '' })}</section>`;
    ikatBaris(isi, ctx);
    const inp = isi.querySelector('[data-q]'); inp.oninput = () => { cari = inp.value; const pos = inp.selectionStart; show(); const n = isi.querySelector('[data-q]'); n.focus(); n.setSelectionRange(pos, pos); };
  };
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; show(); });
  show();
}

/* ---------- Tugas akhir ---------- */
function tugasAkhir(isi, ctx) {
  const prog = nim => { const p = S.progres.filter(x => x.nim === nim); return { ok: p.filter(x => x.status_review === 'disetujui').length, tunggu: p.filter(x => x.status_review === 'dikirim').length, revisi: p.filter(x => x.status_review === 'revisi').length }; };
  const aktif = S.ta.filter(t => t.status === 'aktif'), lain = S.ta.filter(t => t.status !== 'aktif');
  const row = t => { const p = prog(t.nim); return `<div class="row clickable" data-ta="${esc(t.nim)}" tabindex="0" role="button"><span class="avatar" style="background:var(--blue-soft);color:var(--blue)">${esc(t.nama.split(' ').map(w => w[0]).slice(0, 2).join(''))}</span>
    <div class="main-col"><div class="hstack"><span class="title">${esc(t.nama)}</span><span class="small muted">${esc(t.nim)}</span>${t.status !== 'aktif' ? `<span class="badge plain">${esc(t.status)}</span>` : ''}${p.tunggu ? `<span class="badge info">${p.tunggu} bab menunggu review</span>` : ''}</div>
      <div class="sub"><span>${esc(t.judul || 'Judul belum ditetapkan')}</span><span>${esc(t.peran || '')}</span></div></div>
    <div style="width:160px"><div class="between small"><span class="muted">Bab disetujui</span><b>${p.ok}/5</b></div><div class="progress mt-8"><i style="width:${p.ok * 20}%"></i></div></div></div>`; };
  isi.innerHTML = `<div class="toolbar"><button class="btn" data-tambah>${icon('plus')}Tambah mahasiswa TA</button></div>
    <section class="panel">${aktif.length ? `<div class="list">${aktif.map(row).join('')}</div>` : empty({ ic: 'cap', title: 'Belum ada mahasiswa tugas akhir', text: 'Tambahkan mahasiswa bimbingan agar mereka bisa mengirim bab dan Anda bisa memantau progresnya.' })}</section>
    ${lain.length ? `<details class="mt-16"><summary class="small" style="cursor:pointer;font-weight:600;color:var(--blue)">Lulus atau tidak aktif (${lain.length})</summary><section class="panel mt-12"><div class="list">${lain.map(row).join('')}</div></section></details>` : ''}`;
  isi.querySelector('[data-tambah]').onclick = () => formTA(ctx);
  isi.querySelectorAll('[data-ta]').forEach(r => { const go = () => detailTA(r.dataset.ta, ctx); r.onclick = go; r.onkeydown = e => { if (e.key === 'Enter') go(); }; });
}
function formTA(ctx, t = null) {
  openForm({ title: t ? 'Ubah data tugas akhir' : 'Tambah mahasiswa tugas akhir', submit: 'Simpan',
    fields: [{ name: 'nim', label: 'NIM', value: t ? t.nim : '', required: true }, { name: 'nama', label: 'Nama', value: t ? t.nama : '', required: true },
      { name: 'judul', label: 'Judul tugas akhir', type: 'textarea', rows: 2, value: t ? t.judul || '' : '', full: true, optional: true },
      { name: 'peran', label: 'Peran Anda', type: 'select', value: t ? t.peran : 'Pembimbing 1', options: [['Pembimbing 1', 'Pembimbing 1'], ['Pembimbing 2', 'Pembimbing 2'], ['Penguji', 'Penguji']] },
      { name: 'status', label: 'Status', type: 'select', value: t ? t.status : 'aktif', options: [['aktif', 'Aktif'], ['lulus', 'Lulus'], ['berhenti', 'Berhenti']] },
      { name: 'mulai', label: 'Mulai', type: 'date', value: t ? t.mulai : today() }, { name: 'kode', label: 'Buatkan kode pribadi bila belum ada', type: 'checkbox', value: !t, full: true }],
    validate: v => ({ nim: !v.nim && 'Isi NIM.', nama: !v.nama && 'Isi nama.', _: !t && S.ta.some(x => x.nim === v.nim) ? 'NIM ini sudah terdaftar.' : '' }),
    onSubmit: async v => {
      const isi = { nim: v.nim, nama: v.nama, judul: v.judul || null, peran: v.peran, status: v.status, mulai: v.mulai || null };
      const r = t ? await sb.from('ta_mahasiswa').update(isi).eq('nim', t.nim).select() : await sb.from('ta_mahasiswa').insert(isi).select();
      if (r.error) { gagal(r.error, 'Gagal menyimpan.'); return false; }
      if (v.kode) await buatKode([{ nim: v.nim, nama: v.nama }], ctx); else await ctx.reload(); toast('Data tugas akhir disimpan.');
    } });
}
function detailTA(nim, ctx) {
  const t = S.ta.find(x => x.nim === nim); if (!t) return;
  const p = b => S.progres.find(x => x.nim === nim && x.bab === b) || { bab: b, status_review: 'belum' };
  const d = openDialog({ title: t.nama, drawer: true,
    body: `<p class="muted">${esc(t.nim)}, ${esc(t.peran || '')}</p><h3 class="mt-12" style="font-size:15px">${esc(t.judul || 'Judul belum ditetapkan')}</h3>
      <div class="stack mt-16" style="gap:12px">${[1, 2, 3, 4, 5].map(b => { const x = p(b); return `<section class="panel" style="padding:14px 16px" data-bab="${b}">
        <div class="between"><b>Bab ${b}</b>${statusTA(x.status_review)}</div>
        ${x.tanggal_kirim ? `<p class="small muted mt-8">Dikirim ${fmtPY(x.tanggal_kirim)}${x.revisi_ke ? `, revisi ke-${x.revisi_ke}` : ''}${safeUrl(x.tautan) ? `. <a href="${esc(safeUrl(x.tautan))}" target="_blank" rel="noopener">Buka dokumen</a>` : ''}</p>` : '<p class="small muted mt-8">Belum ada kiriman.</p>'}
        ${x.catatan_mhs ? `<p class="small mt-8"><b>Catatan mahasiswa:</b> ${esc(x.catatan_mhs)}</p>` : ''}
        <div class="form-grid mt-12"><div class="field"><label for="st${b}">Status review</label><select id="st${b}" data-st>${Object.entries(STATUS_TA).map(([k, [l]]) => `<option value="${k}"${k === x.status_review ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="field full"><label for="ub${b}">Umpan balik</label><textarea id="ub${b}" data-ub rows="2">${esc(x.umpan_balik || '')}</textarea></div></div>
        <button class="btn sm mt-12" data-simpan="${b}">Simpan bab ${b}</button></section>`; }).join('')}</div>`,
    foot: `<button class="btn ghost" data-edit>${icon('edit')}Ubah data</button><button class="btn danger" data-del>${icon('trash')}Hapus</button>` });
  d.el.querySelectorAll('[data-simpan]').forEach(btn => btn.onclick = async () => {
    const b = +btn.dataset.simpan, box = d.el.querySelector(`[data-bab="${b}"]`);
    const isi = { nim, bab: b, status_review: box.querySelector('[data-st]').value, umpan_balik: box.querySelector('[data-ub]').value.trim() || null, diperbarui: new Date().toISOString() };
    const r = await sb.from('progres_ta').upsert(isi, { onConflict: 'nim,bab' }).select();
    if (r.error) return gagal(r.error, 'Gagal menyimpan.'); toast(`Bab ${b} disimpan.`); await ctx.reload();
  });
  d.el.querySelector('[data-edit]').onclick = () => { d.close(); formTA(ctx, t); };
  d.el.querySelector('[data-del]').onclick = async () => { if (!await confirmDialog(`Hapus ${t.nama} dari daftar tugas akhir beserta progres babnya?`, { ok: 'Hapus', danger: true })) return;
    const r = await sb.from('ta_mahasiswa').delete().eq('nim', nim).select(); if (r.error) return gagal(r.error, 'Gagal menghapus.'); d.close(); toast('Dihapus.'); ctx.reload(); };
}
