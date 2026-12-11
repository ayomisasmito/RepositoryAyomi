// Dosen: keaktifan per mata kuliah & pertemuan
import { S, sb, kelasAktif, kelasById, warnaKelas } from '../../data/api.js';
import { esc } from '../../lib/dom.js';
import { icon } from '../../lib/icons.js';
import { nf, fmtPY, today, pct } from '../../lib/format.js';
import { empty, panel, stat, toast, gagal } from '../../lib/ui.js';
import { unduhCSV } from '../../lib/files.js';
import { pageHead } from '../../shell.js';
import { papanHTML, levelOf } from '../../components/views.js';
import { formKeaktifan, hapusBaris } from '../../components/forms.js';

let kelas = null, sumber = '';
export async function keaktifan(el, ctx) {
  const ks = S.kelas.filter(k => !k.arsip || S.keaktifan.some(x => x.kelas_id === k.id));
  if (!kelas || !ks.some(k => k.id === kelas)) kelas = (kelasAktif()[0] || ks[0] || {}).id;
  el.innerHTML = pageHead('Keaktifan', 'Catat partisipasi per pertemuan, pantau statistik, dan ekspor rekap.',
    `<button class="btn ghost" data-ekspor>${icon('download')}Ekspor CSV</button><button class="btn" data-catat>${icon('plus')}Catat keaktifan</button>`);
  if (!ks.length) { el.insertAdjacentHTML('beforeend', `<section class="panel">${empty({ ic: 'trophy', title: 'Belum ada mata kuliah' })}</section>`); return; }
  const k = kelasById(kelas), rows = S.keaktifan.filter(x => x.kelas_id === kelas), roster = S.roster.filter(r => r.kelas_id === kelas);
  const per = {}; rows.forEach(x => { const o = per[x.nim] = per[x.nim] || { nim: x.nim, nama: x.nama, poin: 0, n: 0 }; o.poin += +x.poin || 0; o.n++; });
  const papan = Object.values(per).sort((a, b) => b.poin - a.poin || a.nama.localeCompare(b.nama));
  let rk = 0, prev = null; papan.forEach((p, i) => { if (p.poin !== prev) rk = i + 1; p.peringkat = rk; prev = p.poin; });
  const total = rows.reduce((s, x) => s + (+x.poin || 0), 0), dasar = roster.length || k.jml || 0;
  const perPert = {}; rows.forEach(x => perPert[x.pertemuan || 0] = (perPert[x.pertemuan || 0] || 0) + 1);
  const perJenis = {}; rows.forEach(x => perJenis[x.jenis || 'Lainnya'] = (perJenis[x.jenis || 'Lainnya'] || 0) + 1);
  const mxP = Math.max(1, ...Object.values(perPert)), mxJ = Math.max(1, ...Object.values(perJenis));
  const log = rows.filter(x => !sumber || x.dicatat_oleh === sumber);
  el.insertAdjacentHTML('beforeend', `<div class="toolbar"><select class="input" data-kelas style="width:auto;min-width:240px" aria-label="Mata kuliah">${ks.map(x => `<option value="${x.id}"${x.id === kelas ? ' selected' : ''}>${esc(x.kode)} ${esc(x.nama)}${x.arsip ? ' (arsip)' : ''}</option>`).join('')}</select>
      <label class="check" style="margin-left:auto"><input type="checkbox" data-publik${k.papanPublik ? ' checked' : ''}> Tampilkan papan di portal mahasiswa</label></div>
    <div class="grid cols-4" style="margin-bottom:18px">${stat('Total poin', nf(total), { ic: 'star', accent: true })}${stat('Catatan', rows.length, { ic: 'clipboard' })}
      ${stat('Mahasiswa aktif', papan.length, { ic: 'users', d: dasar ? `${pct(papan.length, dasar)}% dari ${dasar} mahasiswa` : 'Tambahkan daftar kelas untuk persentase' })}
      ${stat('Rata-rata poin', papan.length ? nf(total / papan.length) : '—', { ic: 'chart' })}</div>
    <div class="grid main-side"><div class="stack">
      ${panel('Peringkat', papan.length ? `${papanHTML(papan.slice(0, 3).map(p => ({ ...p, nama: p.nama })))}<div class="table-wrap mt-16"><table class="data stack-sm"><thead><tr><th class="num">#</th><th>NIM</th><th>Nama</th><th>Level</th><th class="num">Catatan</th><th class="num">Poin</th></tr></thead><tbody>
        ${papan.map(p => { const lv = levelOf(p.poin); return `<tr><td data-l="#" class="num">${p.peringkat}</td><td data-l="NIM">${esc(p.nim)}</td><td data-l="Nama">${esc(p.nama)}</td><td data-l="Level"><span class="level" style="--lv:${lv[2]}"><i></i>${lv[1]}</span></td><td data-l="Catatan" class="num">${p.n}</td><td data-l="Poin" class="num"><b>${nf(p.poin)}</b></td></tr>`; }).join('')}</tbody></table></div>` : empty({ ic: 'trophy', title: 'Belum ada catatan di kelas ini' }))}
      ${panel('Catatan keaktifan', `<div class="toolbar" style="padding:0 0 4px"><div class="seg" role="group" aria-label="Sumber">${[['', 'Semua'], ['dosen', 'Dicatat dosen'], ['mahasiswa', 'Dicatat mahasiswa']].map(([v, l]) => `<button data-src="${v}" aria-pressed="${sumber === v}">${l}</button>`).join('')}</div></div>
        ${log.length ? `<div class="list" style="margin:0 -20px -18px">${log.slice(0, 150).map(x => `<div class="row"><div class="main-col"><div class="title">${esc(x.nama)} <span class="muted small">${esc(x.nim)}</span></div><div class="sub"><span>${esc(x.jenis || '—')} +${nf(+x.poin)}</span><span>Pertemuan ${x.pertemuan || '—'}</span><span>${fmtPY(x.tanggal)}</span>${x.dicatat_oleh === 'mahasiswa' ? '<span class="badge info">Dicatat mahasiswa</span>' : ''}${x.catatan ? `<span>${esc(x.catatan)}</span>` : ''}</div></div>
          <div class="side"><button class="iconbtn" data-e="${x.id}" aria-label="Ubah">${icon('edit')}</button><button class="iconbtn" data-d="${x.id}" aria-label="Hapus">${icon('trash')}</button></div></div>`).join('')}</div>` : '<p class="muted small">Tidak ada catatan.</p>'}`)}
    </div><div class="stack">
      ${panel('Per pertemuan', Object.keys(perPert).length ? `<div class="histo">${Object.keys(perPert).map(Number).sort((a, b) => a - b).map(p => `<div class="hrow"><span class="small">Pert. ${p || '—'}</span><span class="hbar"><i style="width:${Math.round(perPert[p] / mxP * 100)}%"></i></span><span class="small muted" style="text-align:right">${perPert[p]}</span></div>`).join('')}</div>` : '<p class="muted small">Belum ada data.</p>')}
      ${panel('Per jenis', Object.keys(perJenis).length ? `<div class="histo">${Object.entries(perJenis).sort((a, b) => b[1] - a[1]).map(([j, n]) => `<div class="hrow" style="grid-template-columns:86px 1fr 34px"><span class="small">${esc(j)}</span><span class="hbar"><i style="width:${Math.round(n / mxJ * 100)}%;background:var(--gold)"></i></span><span class="small muted" style="text-align:right">${n}</span></div>`).join('')}</div>` : '<p class="muted small">Belum ada data.</p>')}
    </div></div>`);
  el.querySelector('[data-kelas]').onchange = e => { kelas = e.target.value; ctx.rerender(); };
  el.querySelector('[data-catat]').onclick = () => formKeaktifan(ctx, null, { kelasId: kelas });
  el.querySelectorAll('[data-src]').forEach(b => b.onclick = () => { sumber = b.dataset.src; ctx.rerender(); });
  el.querySelectorAll('[data-e]').forEach(b => b.onclick = () => formKeaktifan(ctx, S.keaktifan.find(x => x.id === b.dataset.e)));
  el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => hapusBaris('keaktifan', b.dataset.d, ctx, 'Hapus catatan keaktifan ini?', 'Catatan dihapus.'));
  el.querySelector('[data-publik]').onchange = async e => { const r = await sb.from('kelas').update({ papan_publik: e.target.checked }).eq('id', kelas).select(); if (r.error) return gagal(r.error, 'Gagal menyimpan.'); toast(e.target.checked ? 'Papan tampil di portal mahasiswa.' : 'Papan disembunyikan dari mahasiswa.'); ctx.reload(); };
  el.querySelector('[data-ekspor]').onclick = () => {
    if (!rows.length) return toast('Belum ada data untuk diekspor.', 'info');
    unduhCSV(['Kode', 'Mata kuliah', 'NIM', 'Nama', 'Pertemuan', 'Tanggal', 'Jenis', 'Poin', 'Dicatat oleh', 'Catatan'],
      rows.slice().sort((a, b) => a.nim.localeCompare(b.nim) || (a.pertemuan || 0) - (b.pertemuan || 0)).map(x => [k.kode, k.nama, x.nim, x.nama, x.pertemuan, x.tanggal, x.jenis, String(x.poin).replace('.', ','), x.dicatat_oleh, x.catatan || '']), `keaktifan-${k.kode}-${today()}`);
  };
}
