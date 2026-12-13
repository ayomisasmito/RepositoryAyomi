// Dosen: ringkasan
import { S, kelasAktif, kelasById, warnaKelas } from '../../data/api.js';
import { agenda } from '../../data/agenda.js';
import { esc } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { today, addDays, sapaan, fmtP, fmtWaktu, nf, BULAN } from '../../lib/format.js';
import { empty, panel, stat, notice } from '../../lib/ui.js';
import { pageHead } from '../../shell.js';
import { agendaHTML, ikatAgenda } from '../../components/views.js';
import { barisBimbingan, ikatBaris } from './bimbingan.js';
import { formAktivitas, formSlot, formPengumuman, formBerkas, formKeaktifan } from '../../components/forms.js';

export async function ringkasan(el, ctx) {
  const T = today(), d7 = addDays(T, 6);
  const tunggu = S.bimbingan.filter(b => b.status === 'menunggu' && b.tgl >= T).sort((a, b) => (a.tgl + a.jam).localeCompare(b.tgl + b.jam));
  const terjadwal = S.bimbingan.filter(b => b.status === 'disetujui' && b.tgl >= T && b.tgl <= d7);
  const ev = agenda(T, d7, { akt: true, bimb: S.bimbingan.filter(b => b.status === 'disetujui') });
  const mengajar = ev.filter(e => e.tipe === 'kuliah' || e.tipe === 'ujian' || e.tipe === 'ganti').filter(e => !['batal', 'diganti'].includes(e.status));
  const dibimbing = new Set(S.bimbingan.filter(b => b.tgl >= addDays(T, -180) && !['ditolak', 'dibatalkan'].includes(b.status)).map(b => b.nim)).size;
  const selesaiBln = S.bimbingan.filter(b => b.status === 'selesai' && (b.tgl || '').startsWith(T.slice(0, 7))).length;
  // aktivitas mahasiswa terbaru
  const akt = [
    ...S.bimbingan.filter(b => b.dibuat).map(b => ({ t: b.dibuat, ic: 'users', teks: `<b>${esc(b.nama)}</b> mengajukan bimbingan untuk ${fmtP(b.tgl)}`, href: '#/dosen/bimbingan' })),
    ...S.keaktifan.filter(k => k.dicatat_oleh === 'mahasiswa').map(k => ({ t: k.created_at, ic: 'hand', teks: `<b>${esc(k.nama)}</b> mencatat ${esc(k.jenis).toLowerCase()} di ${esc(kelasById(k.kelas_id)?.kode || 'kelas')}`, href: '#/dosen/keaktifan' })),
  ].filter(x => x.t).sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, 7);
  // statistik bulan ini
  const bln = T.slice(0, 7), bBulan = S.bimbingan.filter(b => (b.tgl || '').startsWith(bln));
  const perSt = ['disetujui', 'selesai', 'menunggu', 'ditolak'].map(s => [s, bBulan.filter(b => b.status === s).length]);
  const mx = Math.max(1, ...perSt.map(x => x[1]));
  const first = S.dosen.nama.split(/[ ,]/)[0];
  el.innerHTML = pageHead(`${sapaan()}, Pak ${first}`, `${kelasAktif().length} mata kuliah aktif, ${mengajar.length} jadwal mengajar dalam 7 hari ke depan.`,
    `<a class="btn" href="#/dosen/bimbingan">${icon('users')}Tinjau bimbingan</a>`) +
    `<div class="grid cols-4" style="margin-bottom:18px">
      ${stat('Mahasiswa dibimbing', dibimbing, { ic: 'cap', href: '#/dosen/bimbingan', d: `6 bulan terakhir, ${selesaiBln} sesi selesai bulan ini` })}
      ${stat('Permintaan menunggu', tunggu.length, { ic: 'users', accent: tunggu.length > 0, href: '#/dosen/bimbingan' })}
      ${stat('Mata kuliah aktif', kelasAktif().length, { ic: 'book', href: '#/dosen/kursus' })}
      ${stat('Bimbingan 7 hari', terjadwal.length, { ic: 'calendar', href: '#/dosen/kalender' })}</div>
    ${(S.permintaanKode || []).some(x => x.status === 'menunggu') ? `<div style="margin-bottom:18px">${notice(`<b>${S.permintaanKode.filter(x => x.status === 'menunggu').length} mahasiswa meminta reset akses portal.</b> <a href="#/dosen/pengaturan?tab=akses">Tinjau permintaan</a>`, 'warn')}</div>` : ''}
    <div class="grid main-side"><div class="stack">
      ${panel('Permintaan bimbingan', tunggu.length ? `<div class="list">${tunggu.slice(0, 5).map(b => barisBimbingan(b, { ringkas: true })).join('')}</div>` : empty({ ic: 'ok', title: 'Semua permintaan sudah ditinjau' }), { flush: true, more: `<a class="more" href="#/dosen/bimbingan">Semua</a>` })}
      ${panel('Agenda 7 hari ke depan', `<div class="list">${agendaHTML(ev, { kosong: 'Tidak ada agenda 7 hari ke depan.' })}</div>`, { flush: true, more: `<a class="more" href="#/dosen/kalender">Kalender</a>` })}
    </div><div class="stack">
      ${panel('Aksi cepat', `<div class="grid cols-2" style="gap:8px">
        <button class="btn ghost" data-q="slot" style="justify-content:flex-start">${icon('clock')}Jam bimbingan</button>
        <button class="btn ghost" data-q="akt" style="justify-content:flex-start">${icon('calendar')}Aktivitas</button>
        <button class="btn ghost" data-q="peng" style="justify-content:flex-start">${icon('megaphone')}Pengumuman</button>
        <button class="btn ghost" data-q="materi" style="justify-content:flex-start">${icon('upload')}Materi</button>
        <button class="btn ghost" data-q="kk" style="justify-content:flex-start">${icon('trophy')}Keaktifan</button>
        <a class="btn ghost" href="#/dosen/nilai" style="justify-content:flex-start">${icon('award')}Impor nilai</a></div>`)}
      ${panel('Aktivitas mahasiswa terbaru', akt.length ? `<div class="list">${akt.map(a => `<a class="row" href="${a.href}" style="text-decoration:none;color:inherit"><span class="ico" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center;background:var(--surface-2);color:var(--muted);flex:none">${icon(a.ic)}</span><div class="main-col"><div class="small">${a.teks}</div><div class="sub">${fmtWaktu(a.t)}</div></div></a>`).join('')}</div>` : empty({ ic: 'info', title: 'Belum ada aktivitas' }), { flush: true })}
      ${panel(`Bimbingan ${BULAN[+bln.slice(5) - 1]}`, `<div class="histo">${perSt.map(([s, n]) => `<div class="hrow"><span class="small">${{ disetujui: 'Disetujui', selesai: 'Selesai', menunggu: 'Menunggu', ditolak: 'Ditolak' }[s]}</span><span class="hbar"><i style="width:${Math.round(n / mx * 100)}%"></i></span><span class="small muted" style="text-align:right">${n}</span></div>`).join('')}</div>
        <p class="small muted mt-12">${bBulan.length} pengajuan bulan ini. Total poin keaktifan tercatat: ${nf(S.keaktifan.reduce((s, k) => s + (+k.poin || 0), 0))}.</p>`, { more: `<a class="more" href="#/dosen/laporan">Laporan</a>` })}
    </div></div>`;
  ikatBaris(el, ctx); ikatAgenda(el, ctx, 'dosen');
  const Q = { slot: () => formSlot(ctx), akt: () => formAktivitas(ctx), peng: () => formPengumuman(ctx), materi: () => formBerkas(ctx), kk: () => formKeaktifan(ctx) };
  el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => Q[b.dataset.q]());
}
