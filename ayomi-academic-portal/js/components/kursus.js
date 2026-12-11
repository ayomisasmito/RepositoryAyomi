// Halaman detail mata kuliah (mahasiswa & dosen)
import { S, sb, kelasById, warnaKelas, namaKelas } from '../data/api.js';
import { kelasEvents, pekanUjian } from '../data/agenda.js';
import { esc, safeUrl } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { HARI, fmt, fmtS, fmtP, today, jamID, rentangJam, nf } from '../lib/format.js';
import { empty, panel, toast, gagal, confirmDialog, notice } from '../lib/ui.js';
import { pageHead } from '../shell.js';
import { agendaHTML, ikatAgenda } from './views.js';
import { pengumumanHTML, ikatPengumuman, materiHTML, ikatMateri } from './konten.js';
import { formKelas, formInfoKelas, formBerkas, formPengumuman, hapusBaris, simpanTabel } from './forms.js';
import { formRoster, buatKode, unduhKode, kodeChip } from './akses.js';

const tabAktif = {};
export async function kursusDetail(el, ctx, [id], role) {
  const k = kelasById(id), dosen = role === 'dosen';
  if (!k) { el.innerHTML = empty({ ic: 'book', title: 'Mata kuliah tidak ditemukan', text: 'Mungkin sudah dihapus.', action: `<a class="btn" href="#/${role}/kursus">Kembali ke daftar</a>` }); return; }
  ctx.judul = k.nama;
  const crumbs = document.querySelector('.crumbs'); if (crumbs) crumbs.insertAdjacentHTML('beforeend', `<span aria-hidden="true">/</span><span>${esc(k.kode)}</span>`);
  const ev = kelasEvents(k), T = today();
  const kuliah = ev.filter(e => e.tipe !== 'ganti').sort((a, b) => a.iso.localeCompare(b.iso));
  const next = ev.filter(e => e.iso >= T && e.status !== 'batal' && e.status !== 'diganti').sort((a, b) => a.iso.localeCompare(b.iso))[0];
  const ujian = ev.filter(e => e.tipe === 'ujian');
  const berkas = S.berkas.filter(b => b.kelasId === id), materi = berkas.filter(b => b.jenis !== 'Tugas'), tugas = berkas.filter(b => b.jenis === 'Tugas');
  const peng = S.pengumuman.filter(p => p.kelasId === id || !p.kelasId);
  const roster = S.roster.filter(r => r.kelas_id === id);
  const tabs = [['ikhtisar', 'Ikhtisar'], ['rencana', 'Rencana pekanan'], ['materi', 'Materi', materi.length], ['tugas', 'Tugas', tugas.length], ['pengumuman', 'Pengumuman', peng.length]];
  if (dosen) tabs.push(['mhs', 'Mahasiswa', roster.length]);
  const tab = tabAktif[id] && tabs.some(t => t[0] === tabAktif[id]) ? tabAktif[id] : 'ikhtisar';
  el.innerHTML = `<div class="panel" style="overflow:hidden;margin-bottom:20px"><div style="height:6px;background:${warnaKelas(k)}"></div>
    <div class="panel-body between" style="align-items:flex-start">
      <div><span class="small muted" style="font-family:var(--f-stat);font-weight:700">${esc(k.kode)}</span>${k.semester || k.tahun ? `<span class="small muted"> &nbsp; ${esc(k.semester)} ${esc(k.tahun)}</span>` : ''}${k.arsip ? ' <span class="badge plain">Arsip</span>' : ''}
        <h1 style="margin-top:4px">${esc(k.nama)}</h1>
        <div class="hstack mt-8 small muted">${k.sesi.map(s => `<span class="hstack" style="gap:5px">${icon('clock', 'i14')}${HARI[s.hari]} ${jamID(s.mulaiJam)}–${jamID(s.selesaiJam)}${s.ruang && s.ruang !== '—' ? `, ${esc(s.ruang)}` : ''}</span>`).join('')}</div></div>
      ${dosen ? `<div class="hstack"><button class="btn ghost sm" data-k="info">${icon('edit')}Informasi</button><button class="btn ghost sm" data-k="jadwal">${icon('calendar')}Jadwal</button>
        <button class="btn sm" data-k="materi">${icon('plus')}Materi</button></div>` : (next ? `<div class="panel" style="padding:12px 16px;background:var(--surface-2)"><span class="small muted">Pertemuan berikutnya</span><div style="font-weight:650">${fmtS(next.iso)}, ${rentangJam(next.mulai, next.selesai)}</div><span class="small muted">${esc(next.ruang || '')}</span></div>` : '')}
    </div></div>
    <div class="tabs" role="tablist">${tabs.map(([t, l, n]) => `<button role="tab" data-tab="${t}" aria-selected="${t === tab}">${l}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>
    <div data-isi></div>`;
  const isi = el.querySelector('[data-isi]');
  const show = t => {
    tabAktif[id] = t; el.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    if (t === 'ikhtisar') {
      const cp = String(k.cpmk || '').split(/\n/).map(x => x.trim()).filter(Boolean), ref = String(k.referensi || '').split(/\n/).map(x => x.trim()).filter(Boolean);
      isi.innerHTML = `<div class="grid main-side"><div class="stack">
        ${panel('Deskripsi', k.deskripsi ? `<div class="prose">${k.deskripsi.split(/\n{2,}/).map(x => `<p>${esc(x)}</p>`).join('')}</div>` : `<p class="muted">${dosen ? 'Belum ada deskripsi. Klik Informasi untuk menambahkan.' : 'Deskripsi belum tersedia.'}</p>`)}
        ${panel('Capaian pembelajaran', cp.length ? `<ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px">${cp.map(c => `<li>${esc(c)}</li>`).join('')}</ol>` : '<p class="muted">Belum diisi.</p>')}
        ${panel('Referensi', ref.length ? `<ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px">${ref.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : '<p class="muted">Belum diisi.</p>')}
      </div><div class="stack">
        ${panel('Dokumen', safeUrl(k.rps) ? `<a class="btn ghost" href="${esc(safeUrl(k.rps))}" target="_blank" rel="noopener" style="width:100%">${icon('file')}Buka RPS</a>` : '<p class="muted small">RPS belum diunggah.</p>')}
        ${panel('Ujian', ujian.length ? `<div class="list">${ujian.map(u => `<div class="row" style="padding:10px 0"><div class="datebox"><b>${new Date(u.iso + 'T00:00').getDate()}</b><span>${fmtP(u.iso).split(' ')[1]}</span></div><div class="main-col"><div class="title">${esc(u.judul.split(' ')[0])}</div><div class="sub"><span>${rentangJam(u.mulai, u.selesai)}</span><span>${esc(u.ruang || '')}</span></div></div></div>`).join('')}</div>` : '<p class="muted small">Belum ada jadwal ujian.</p>')}
        ${panel('Ringkasan', `<dl class="kv"><dt>Mulai</dt><dd>${fmt(k.mulai)}</dd><dt>Jumlah pekan</dt><dd>${pekanUjian(k).N}</dd><dt>Mahasiswa</dt><dd>${dosen ? roster.length || k.jml || '—' : k.jml || '—'}</dd><dt>Materi</dt><dd>${materi.length}</dd><dt>Tugas</dt><dd>${tugas.length}</dd></dl>`)}
      </div></div>`;
    }
    if (t === 'rencana') {
      const N = pekanUjian(k).N, per = {}; kuliah.forEach(e => (per[e.w] = per[e.w] || []).push(e));
      const pertDiPekan = w => (per[w] || []).filter(e => e.pert).map(e => e.pert);
      isi.innerHTML = `<section class="panel"><div class="table-wrap"><table class="data stack-sm"><thead><tr><th style="width:80px">Pekan</th><th>Tanggal</th><th>Topik</th><th>Materi</th></tr></thead><tbody>
        ${Array.from({ length: N }, (_, i) => i + 1).map(w => { const l = per[w] || [], uj = l.find(e => e.tipe === 'ujian'), top = (k.rencana || []).find(x => +x.pekan === w);
          const mat = berkas.filter(b => b.pertemuan && pertDiPekan(w).includes(+b.pertemuan));
          return `<tr${uj ? ' class="warn-row"' : ''}><td data-l="Pekan"><b>${w}</b></td>
            <td data-l="Tanggal">${l.map(e => `<div class="${e.status ? 'muted' : ''}" style="${e.status === 'batal' || e.status === 'diganti' ? 'text-decoration:line-through' : ''}">${fmtS(e.iso)}</div>${e.statusText && e.tipe !== 'ujian' ? `<div class="small" style="color:var(--warn)">${esc(e.statusText)}</div>` : ''}`).join('') || '—'}</td>
            <td data-l="Topik">${uj ? `<b>${esc(uj.judul.split(' ')[0])}</b>` : dosen ? `<input class="input" data-topik="${w}" value="${esc(top ? top.topik : '')}" placeholder="Topik pekan ${w}" aria-label="Topik pekan ${w}">` : esc(top ? top.topik : '') || '<span class="muted">—</span>'}</td>
            <td data-l="Materi">${mat.map(b => `<a href="${esc(safeUrl(b.url))}" target="_blank" rel="noopener" class="small">${esc(b.judul)}</a>`).join('<br>') || '<span class="muted small">—</span>'}</td></tr>`; }).join('')}
        </tbody></table></div>${dosen ? `<div class="panel-body" style="border-top:1px solid var(--line)"><button class="btn" data-simpan-rencana>Simpan rencana</button> <span class="small muted">Materi tampil di pekannya bila nomor pertemuannya diisi.</span></div>` : ''}</section>`;
      const sv = isi.querySelector('[data-simpan-rencana]');
      if (sv) sv.onclick = async () => { const rencana = [...isi.querySelectorAll('[data-topik]')].map(x => ({ pekan: +x.dataset.topik, topik: x.value.trim() })).filter(x => x.topik);
        const r = await simpanTabel('kelas', { rencana }, k.id); if (r.error) return gagal(r.error, 'Rencana gagal disimpan.'); toast('Rencana pekanan disimpan.'); ctx.reload(); };
    }
    if (t === 'materi') {
      const g = {}; materi.forEach(b => (g[b.pertemuan || 0] = g[b.pertemuan || 0] || []).push(b));
      const ks = Object.keys(g).map(Number).sort((a, b) => (a || 99) - (b || 99));
      isi.innerHTML = (dosen ? `<div class="toolbar"><button class="btn" data-tambah-materi>${icon('plus')}Tambah materi</button></div>` : '') +
        (materi.length ? ks.map(p => `<section class="panel" style="margin-bottom:14px"><div class="panel-head"><h3>${p ? `Pertemuan ${p}` : 'Materi umum'}</h3></div>${materiHTML(g[p], role, { tampilKelas: false })}</section>`).join('') : `<section class="panel">${materiHTML([], role)}</section>`);
      ikatMateri(isi, ctx); const tm = isi.querySelector('[data-tambah-materi]'); if (tm) tm.onclick = () => formBerkas(ctx, null, { kelasId: id });
    }
    if (t === 'tugas') {
      const l = tugas.slice().sort((a, b) => String(a.tenggat || '9').localeCompare(String(b.tenggat || '9')));
      isi.innerHTML = (dosen ? `<div class="toolbar"><button class="btn" data-tambah-tugas>${icon('plus')}Tambah tugas</button></div>` : '') + `<section class="panel">${materiHTML(l, role, { kosong: 'Belum ada tugas.', tampilKelas: false })}</section>`;
      ikatMateri(isi, ctx); const tt = isi.querySelector('[data-tambah-tugas]'); if (tt) tt.onclick = () => formBerkas(ctx, null, { kelasId: id, jenis: 'Tugas' });
    }
    if (t === 'pengumuman') {
      isi.innerHTML = (dosen ? `<div class="toolbar"><button class="btn" data-tulis>${icon('plus')}Tulis pengumuman</button></div>` : '') + `<section class="panel">${pengumumanHTML(peng, role)}</section>`;
      ikatPengumuman(isi, ctx); const tw = isi.querySelector('[data-tulis]'); if (tw) tw.onclick = () => formPengumuman(ctx, null, { kelasId: id });
    }
    if (t === 'mhs') {
      const poin = {}; S.keaktifan.filter(x => x.kelas_id === id).forEach(x => poin[x.nim] = (poin[x.nim] || 0) + (+x.poin || 0));
      const nil = {}; S.nilai.filter(x => x.kelas_id === id).forEach(x => nil[x.nim] = x);
      isi.innerHTML = `<div class="toolbar"><button class="btn" data-roster>${icon('plus')}Tambah atau tempel daftar</button>
          <button class="btn ghost" data-kode ${roster.length ? '' : 'disabled'}>${icon('key')}Buat kode yang belum ada</button>
          <button class="btn ghost" data-unduh ${roster.length ? '' : 'disabled'}>${icon('download')}Unduh daftar kode</button></div>
        <section class="panel">${roster.length ? `<div class="table-wrap"><table class="data stack-sm"><thead><tr><th>NIM</th><th>Nama</th><th>Kode pribadi</th><th class="num">Poin</th><th class="num">Nilai</th><th></th></tr></thead><tbody>
          ${roster.map(r => `<tr><td data-l="NIM">${esc(r.nim)}</td><td data-l="Nama">${esc(r.nama)}</td><td data-l="Kode">${kodeChip(r.nim)}</td><td data-l="Poin" class="num">${nf(poin[r.nim] || 0)}</td><td data-l="Nilai" class="num">${nil[r.nim] ? nf(+nil[r.nim].nilai) : '—'}</td>
            <td><button class="iconbtn" data-rm="${r.id}" aria-label="Keluarkan ${esc(r.nama)}">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>`
          : empty({ ic: 'users', title: 'Belum ada daftar mahasiswa', text: 'Tempel daftar dari Excel atau SIAKAD. Daftar ini dipakai untuk kode pribadi, keaktifan, dan laporan.' })}</section>`;
      isi.querySelector('[data-roster]').onclick = () => formRoster(ctx, id);
      const kb = isi.querySelector('[data-kode]'); if (kb) kb.onclick = () => buatKode(roster.map(r => ({ nim: r.nim, nama: r.nama })), ctx);
      const ub = isi.querySelector('[data-unduh]'); if (ub) ub.onclick = () => unduhKode(roster.map(r => ({ nim: r.nim, nama: r.nama })), 'kode-' + k.kode);
      isi.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => hapusBaris('mahasiswa', b.dataset.rm, ctx, 'Keluarkan mahasiswa ini dari daftar kelas? Kode pribadi, poin, dan nilainya tetap tersimpan.', 'Dikeluarkan dari daftar.'));
    }
  };
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => show(b.dataset.tab));
  el.querySelector('.tabs').addEventListener('keydown', e => { if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return; const bs = [...el.querySelectorAll('[data-tab]')], i = bs.indexOf(document.activeElement); if (i < 0) return; const n = bs[(i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length]; n.focus(); n.click(); });
  if (dosen) {
    el.querySelector('[data-k=info]').onclick = () => formInfoKelas(ctx, k);
    el.querySelector('[data-k=jadwal]').onclick = () => formKelas(ctx, k);
    el.querySelector('[data-k=materi]').onclick = () => formBerkas(ctx, null, { kelasId: id });
  }
  show(tab);
}
