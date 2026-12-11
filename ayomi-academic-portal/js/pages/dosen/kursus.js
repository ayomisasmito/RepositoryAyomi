// Dosen: mata kuliah, pengumuman, materi
import { S, sb, kelasAktif, kelasById } from '../../data/api.js';
import { esc } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { empty, toast, gagal, confirmDialog } from '../../lib/ui.js';
import { pageHead } from '../../shell.js';
import { kartuKursus } from '../../components/views.js';
import { kursusDetail as detail } from '../../components/kursus.js';
import { formKelas, formPengumuman, formBerkas } from '../../components/forms.js';
import { pengumumanHTML, ikatPengumuman, materiHTML, ikatMateri, filterMateriHTML, ikatFilter, ikatDirektori, direktoriShellHTML } from '../../components/konten.js';

export async function kursus(el, ctx) {
  const aktif = kelasAktif(), arsip = S.kelas.filter(k => k.arsip);
  const aksi = k => `<div class="hstack mt-8" data-stop>${k.arsip
    ? `<button class="btn ghost sm" data-salin="${k.id}">${icon('refresh')}Buka semester baru</button><button class="btn subtle sm" data-aktif="${k.id}">Aktifkan lagi</button><button class="btn subtle sm" data-hapus="${k.id}">Hapus</button>`
    : `<button class="btn subtle sm" data-edit="${k.id}">${icon('edit')}Ubah</button><button class="btn subtle sm" data-arsip="${k.id}">${icon('archive')}Arsipkan</button>`}</div>`;
  el.innerHTML = pageHead('Mata kuliah', 'Jadwal, rencana pekanan, materi, dan daftar mahasiswa setiap mata kuliah. Arsipkan setelah semester selesai.',
    `<button class="btn" data-tambah>${icon('plus')}Tambah mata kuliah</button>`) +
    (aktif.length ? `<div class="grid auto">${aktif.map(k => kartuKursus(k, '#/dosen', aksi(k))).join('')}</div>` : `<section class="panel">${empty({ ic: 'book', title: 'Belum ada mata kuliah aktif', text: 'Tambahkan mata kuliah semester ini. Tanggal 16 pekan, UTS, dan UAS dibuat otomatis.', action: '<button class="btn" data-tambah>Tambah mata kuliah</button>' })}</section>`) +
    (arsip.length ? `<details class="mt-24"${aktif.length ? '' : ' open'}><summary style="cursor:pointer;font-weight:650;font-family:var(--f-head)">Arsip semester (${arsip.length})</summary><p class="small muted mt-8">Kelas arsip beserta papan keaktifan dan nilainya tetap tersimpan. Mahasiswa masih bisa melihat nilai yang sudah terbit.</p><div class="grid auto mt-12">${arsip.map(k => kartuKursus(k, '#/dosen', aksi(k))).join('')}</div></details>` : '');
  el.querySelectorAll('[data-stop]').forEach(x => x.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); }));
  el.querySelectorAll('[data-tambah]').forEach(b => b.onclick = () => formKelas(ctx));
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => formKelas(ctx, kelasById(b.dataset.edit)));
  el.querySelectorAll('[data-salin]').forEach(b => b.onclick = () => formKelas(ctx, kelasById(b.dataset.salin), true));
  const set = async (id, on, pesan) => { const r = await sb.from('kelas').update({ diarsipkan: on }).eq('id', id).select(); if (r.error) return gagal(r.error, 'Gagal menyimpan.'); toast(pesan); ctx.reload(); };
  el.querySelectorAll('[data-arsip]').forEach(b => b.onclick = async () => { const k = kelasById(b.dataset.arsip);
    if (await confirmDialog(`Arsipkan ${k.kode} ${k.nama}?`, { ok: 'Arsipkan', detail: 'Jadwal dan papan keaktifannya disembunyikan dari tampilan utama. Data tidak dihapus.' })) set(k.id, true, 'Mata kuliah diarsipkan.'); });
  el.querySelectorAll('[data-aktif]').forEach(b => b.onclick = () => set(b.dataset.aktif, false, 'Mata kuliah aktif lagi.'));
  el.querySelectorAll('[data-hapus]').forEach(b => b.onclick = async () => { const k = kelasById(b.dataset.hapus);
    if (!await confirmDialog(`Hapus ${k.kode} ${k.nama} secara permanen?`, { ok: 'Hapus permanen', danger: true, detail: 'Materi, pengumuman, daftar mahasiswa, keaktifan, dan nilai kelas ini ikut terhapus. Tindakan ini tidak bisa dibatalkan.' })) return;
    const r = await sb.from('kelas').delete().eq('id', k.id).select(); if (r.error) return gagal(r.error, 'Gagal menghapus.'); toast('Mata kuliah dihapus.'); ctx.reload(); });
}
export const kursusDetail = (el, ctx, p) => detail(el, ctx, p, 'dosen');

export async function pengumuman(el, ctx) {
  el.innerHTML = pageHead('Pengumuman', 'Kabar untuk semua mahasiswa atau satu mata kuliah. Pengumuman yang disematkan selalu tampil di atas.', `<button class="btn" data-tulis>${icon('plus')}Tulis pengumuman</button>`) +
    `<div class="toolbar"><div class="search grow">${icon('search')}<input class="input" type="search" data-q placeholder="Cari pengumuman" aria-label="Cari"></div>
      <select class="input" data-k style="width:auto;min-width:200px" aria-label="Mata kuliah"><option value="">Semua</option><option value="_umum">Untuk semua mahasiswa</option>${S.kelas.map(k => `<option value="${k.id}">${esc(k.kode)} ${esc(k.nama)}${k.arsip ? ' (arsip)' : ''}</option>`).join('')}</select></div><section class="panel" data-list></section>`;
  el.querySelector('[data-tulis]').onclick = () => formPengumuman(ctx);
  const q = el.querySelector('[data-q]'), sk = el.querySelector('[data-k]'), list = el.querySelector('[data-list]');
  const go = () => { const t = q.value.toLowerCase(); list.innerHTML = pengumumanHTML(S.pengumuman.filter(p => (!sk.value || (sk.value === '_umum' ? !p.kelasId : p.kelasId === sk.value)) && (!t || (p.judul + ' ' + p.isi).toLowerCase().includes(t))), 'dosen', { kosong: 'Tidak ada pengumuman.' }); ikatPengumuman(list, ctx); };
  q.oninput = sk.onchange = go; go();
}

let modeMateri = 'daftar';
export async function materi(el, ctx) {
  el.innerHTML = pageHead('Materi & tugas', 'Slide, modul, latihan, tugas dengan tenggat, dan rujukan untuk setiap mata kuliah.', `<button class="btn" data-tambah>${icon('upload')}Tambah materi</button>`) +
    `<div class="toolbar"><div class="seg" role="group" aria-label="Tampilan">${[['daftar', 'Daftar & filter'], ['dir', 'Direktori per semester']].map(([k, l]) => `<button data-mode="${k}" aria-pressed="${modeMateri === k}">${l}</button>`).join('')}</div></div><div data-isi></div>`;
  el.querySelector('[data-tambah]').onclick = () => formBerkas(ctx);
  el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { modeMateri = b.dataset.mode; ctx.rerender(); });
  const isi = el.querySelector('[data-isi]');
  if (modeMateri === 'dir') { isi.innerHTML = direktoriShellHTML(); return ikatDirektori(isi, () => S.berkas, 'dosen', ctx, { kosong: 'Belum ada materi.' }); }
  isi.innerHTML = filterMateriHTML(S.kelas, { tugas: true }) + '<section class="panel" data-list></section>';
  const list = isi.querySelector('[data-list]');
  ikatFilter(isi, () => S.berkas, l => { list.innerHTML = materiHTML(l, 'dosen', { kosong: 'Tidak ada materi yang cocok.' }); ikatMateri(list, ctx); });
}
