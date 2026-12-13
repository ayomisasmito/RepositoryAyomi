// Formulir dosen (dipakai di beberapa halaman)
import { S, sb, PALET, WARNA_AKT, kelasById, kelasAktif, warnaKelas, JENIS_BERKAS, POIN } from '../data/api.js';
import { kelasEvents, pekanUjian } from '../data/agenda.js';
import { esc } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { HARI, today, toMin, fmtP, fmtS, jamID } from '../lib/format.js';
import { openForm, toast, gagal, swatchHTML, bindSwatch, fieldHTML, confirmDialog } from '../lib/ui.js';

/* simpan dengan cadangan bila kolom baru belum ada di database */
export async function simpanTabel(tbl, isi, id, baru = []) {
  const jalan = o => id ? sb.from(tbl).update(o).eq('id', id).select() : sb.from(tbl).insert(o).select().single();
  let r = await jalan(isi);
  if (r.error && /column|schema cache/i.test(r.error.message || '') && baru.length) {
    const c = { ...isi }; baru.forEach(k => delete c[k]); r = await jalan(c);
    if (!r.error) toast('Tersimpan, tetapi sebagian kolom baru belum ada. Jalankan migrasi_v7.sql.', 'info');
  }
  if (!r.error && id && (!r.data || !r.data.length)) r.error = { message: 'permission denied (tidak ada baris yang berubah)' };
  return r;
}
const warnaBebas = dipakai => PALET.find(c => !dipakai.some(x => String(x || '').toLowerCase() === c.toLowerCase())) || PALET[dipakai.length % PALET.length];
const hariOpt = v => HARI.map((h, i) => `<option value="${i}"${+v === i ? ' selected' : ''}>${h}</option>`).join('');

/* ---------- mata kuliah ---------- */
function barisSesi(s) {
  return `<div class="repeat-row" data-sesi><div class="field"><label>Hari</label><select data-k="hari">${hariOpt(s ? s.hari : 1)}</select></div>
    <div class="field"><label>Mulai</label><input type="time" data-k="mulai" value="${s ? s.mulaiJam : '08:00'}"></div>
    <div class="field"><label>Selesai</label><input type="time" data-k="selesai" value="${s ? s.selesaiJam : '09:40'}"></div>
    <div class="field"><label>Ruang</label><input data-k="ruang" value="${esc(s ? s.ruang : '')}" placeholder="B-304 atau Daring"></div>
    <button type="button" class="iconbtn" data-hapus aria-label="Hapus pertemuan">${icon('trash')}</button></div>`;
}
export function formKelas(ctx, k = null, salin = false) {
  const baru = !k || salin;
  const v = k || { kode: '', nama: '', jml: '', mulai: today(), pekan: 16, sesi: [], tahun: '', semester: '' };
  const warna = salin || !k ? warnaBebas(kelasAktif().map(warnaKelas)) : warnaKelas(k);
  openForm({
    title: salin ? 'Mata kuliah semester baru' : k ? 'Ubah mata kuliah' : 'Tambah mata kuliah', wide: true, submit: baru ? 'Simpan mata kuliah' : 'Simpan perubahan',
    intro: salin ? 'Disalin dari arsip. Periksa tanggal mulai dan jadwalnya.' : '',
    body: `<div class="form-grid">
      ${fieldHTML({ name: 'kode', label: 'Kode', value: v.kode, required: true, placeholder: 'MBSU3178' })}
      ${fieldHTML({ name: 'nama', label: 'Nama mata kuliah', value: v.nama, required: true, placeholder: 'Teori Optimisasi' })}
      ${fieldHTML({ name: 'tahun', label: 'Tahun akademik', value: v.tahun, placeholder: '2026/2027', optional: true })}
      ${fieldHTML({ name: 'semester', label: 'Semester', type: 'select', value: v.semester, options: [['', 'Pilih'], ['Ganjil', 'Ganjil'], ['Genap', 'Genap'], ['Pendek', 'Pendek']] })}
      ${fieldHTML({ name: 'mulai', label: 'Pekan pertama mulai', type: 'date', value: salin ? today() : v.mulai, required: true })}
      ${fieldHTML({ name: 'pekan', label: 'Jumlah pekan', type: 'number', value: v.pekan, min: 1, max: 52 })}
      ${fieldHTML({ name: 'jml', label: 'Jumlah mahasiswa', type: 'number', value: v.jml ?? '', min: 0, optional: true })}
      <div class="field full"><span class="label">Warna</span>${swatchHTML('warna', warna, PALET)}</div></div>
      <h3 class="mt-24" style="font-size:15px">Pertemuan dalam sepekan</h3><p class="small muted mt-8" style="margin-bottom:10px">Tanggal 16 pekan dibuat otomatis. Pekan 8 menjadi UTS dan pekan 16 menjadi UAS.</p>
      <div data-sesi-list>${(v.sesi.length ? v.sesi : [null]).map(barisSesi).join('')}</div>
      <button type="button" class="btn ghost sm" data-tambah-sesi>${icon('plus')}Tambah pertemuan</button>
      <h3 class="mt-24" style="font-size:15px">Ujian</h3><p class="small muted mt-8" style="margin-bottom:10px">Kosongkan jam dan ruang bila sama dengan kuliah biasa.</p>
      <div class="form-grid">
        ${fieldHTML({ name: 'utsMulai', label: 'UTS mulai', type: 'time', value: v.utsMulai || '' })}${fieldHTML({ name: 'utsSelesai', label: 'UTS selesai', type: 'time', value: v.utsSelesai || '' })}
        ${fieldHTML({ name: 'utsRuang', label: 'Ruang UTS', value: v.utsRuang || '', optional: true })}${fieldHTML({ name: 'utsTgl', label: 'Tanggal UTS khusus', type: 'date', value: salin ? '' : v.utsTgl || '', optional: true })}
        ${fieldHTML({ name: 'uasMulai', label: 'UAS mulai', type: 'time', value: v.uasMulai || '' })}${fieldHTML({ name: 'uasSelesai', label: 'UAS selesai', type: 'time', value: v.uasSelesai || '' })}
        ${fieldHTML({ name: 'uasRuang', label: 'Ruang UAS', value: v.uasRuang || '', optional: true })}${fieldHTML({ name: 'uasTgl', label: 'Tanggal UAS khusus', type: 'date', value: salin ? '' : v.uasTgl || '', optional: true })}
      </div><div data-pratinjau class="mt-16"></div>`,
    onMount: a => {
      bindSwatch(a.el); const list = a.el.querySelector('[data-sesi-list]');
      a.el.querySelector('[data-tambah-sesi]').onclick = () => { list.insertAdjacentHTML('beforeend', barisSesi(null)); prev(); };
      list.addEventListener('click', e => { const b = e.target.closest('[data-hapus]'); if (!b) return; if (list.children.length < 2) return toast('Mata kuliah butuh minimal satu pertemuan.', 'info'); b.closest('[data-sesi]').remove(); prev(); });
      const prev = () => {
        const f = a.el.querySelector('form'), g = n => f.querySelector(`[name=${n}]`).value;
        const sesi = [...list.children].map(r => ({ hari: +r.querySelector('[data-k=hari]').value, mulaiJam: r.querySelector('[data-k=mulai]').value, selesaiJam: r.querySelector('[data-k=selesai]').value, ruang: r.querySelector('[data-k=ruang]').value }));
        const tmp = { id: 'x', kode: g('kode'), nama: g('nama'), mulai: g('mulai') || today(), pekan: +g('pekan') || 16, sesi, perubahan: [], utsTgl: g('utsTgl'), uasTgl: g('uasTgl'), utsMulai: g('utsMulai'), uasMulai: g('uasMulai') };
        if (sesi.some(s => !s.mulaiJam)) return;
        const ev = kelasEvents(tmp), per = {}; ev.forEach(e => (per[e.w] = per[e.w] || []).push(e));
        a.el.querySelector('[data-pratinjau]').innerHTML = `<details><summary class="small" style="cursor:pointer;color:var(--blue);font-weight:600">Pratinjau tanggal ${pekanUjian(tmp).N} pekan</summary>
          <div class="pkgrid mt-12">${Object.keys(per).sort((x, y) => x - y).map(w => { const l = per[w], uj = l.find(e => e.tipe === 'ujian');
            return `<div class="pk${uj ? ' uj' : ''}"><b>Pekan ${w}</b>${uj ? `<span>${uj.judul.split(' ')[0]}, ${fmtP(uj.iso)}</span>` : l.map(e => `<span>${fmtS(e.iso)}</span>`).join('')}</div>`; }).join('')}</div></details>`;
      };
      a.el.querySelector('form').addEventListener('input', prev); prev();
    },
    collect: f => {
      const o = {}; f.querySelectorAll('[name]').forEach(e => o[e.name] = (e.value || '').trim());
      o.sesi = [...f.querySelectorAll('[data-sesi]')].map(r => ({ hari: +r.querySelector('[data-k=hari]').value, jam_mulai: r.querySelector('[data-k=mulai]').value, jam_selesai: r.querySelector('[data-k=selesai]').value, ruang: r.querySelector('[data-k=ruang]').value.trim() || '—' }));
      return o;
    },
    validate: o => ({ kode: !o.kode && 'Isi kode mata kuliah.', nama: !o.nama && 'Isi nama mata kuliah.', mulai: !o.mulai && 'Pilih tanggal mulai.',
      _: o.sesi.some(s => !s.jam_mulai || toMin(s.jam_selesai) <= toMin(s.jam_mulai)) ? 'Setiap pertemuan harus selesai setelah jam mulainya.' : '' }),
    onSubmit: async o => {
      const isi = { dosen_id: S.dosenId, kode: o.kode, nama: o.nama, jumlah_mahasiswa: o.jml ? +o.jml : null, tanggal_mulai: o.mulai, jumlah_pekan: +o.pekan || 16,
        warna: o.warna || null, tahun_akademik: o.tahun || null, semester: o.semester || null,
        uts_tanggal: o.utsTgl || null, uts_mulai: o.utsMulai || null, uts_selesai: o.utsSelesai || null, uts_ruang: o.utsRuang || null,
        uas_tanggal: o.uasTgl || null, uas_mulai: o.uasMulai || null, uas_selesai: o.uasSelesai || null, uas_ruang: o.uasRuang || null };
      if (salin) Object.assign(isi, { deskripsi: k.deskripsi || null, cpmk: k.cpmk || null, rps_url: k.rps || null, referensi: k.referensi || null, rencana: k.rencana || [] });
      const r = await simpanTabel('kelas', isi, baru ? null : k.id, ['tahun_akademik', 'semester', 'deskripsi', 'cpmk', 'rps_url', 'referensi', 'rencana']);
      if (r.error) { gagal(r.error, 'Mata kuliah gagal disimpan.'); return false; }
      const kid = baru ? r.data.id : k.id;
      if (!baru) await sb.from('kelas_sesi').delete().eq('kelas_id', kid);
      const e2 = await sb.from('kelas_sesi').insert(o.sesi.map(s => ({ kelas_id: kid, ...s })));
      if (e2.error) { gagal(e2.error, 'Mata kuliah tersimpan, tetapi jadwal pertemuannya gagal.'); return false; }
      toast(baru ? 'Mata kuliah ditambahkan.' : 'Mata kuliah diperbarui.'); await ctx.reload();
      if (baru) location.hash = '#/dosen/kursus/' + kid;
    }
  });
}
export function formInfoKelas(ctx, k) {
  openForm({
    title: 'Informasi mata kuliah', wide: true, submit: 'Simpan informasi',
    fields: [
      { name: 'deskripsi', label: 'Deskripsi', type: 'textarea', value: k.deskripsi, full: true, rows: 4 },
      { name: 'cpmk', label: 'Capaian pembelajaran (CPMK)', type: 'textarea', value: k.cpmk, full: true, rows: 5, hint: 'Satu capaian per baris.' },
      { name: 'rps', label: 'Tautan RPS', type: 'url', value: k.rps, full: true, placeholder: 'https://…', optional: true },
      { name: 'referensi', label: 'Referensi', type: 'textarea', value: k.referensi, full: true, rows: 4, hint: 'Satu referensi per baris.' }
    ],
    validate: v => ({ rps: v.rps && !/^https?:\/\//i.test(v.rps) && 'Tautan harus diawali https://' }),
    onSubmit: async v => {
      const r = await simpanTabel('kelas', { deskripsi: v.deskripsi || null, cpmk: v.cpmk || null, rps_url: v.rps || null, referensi: v.referensi || null }, k.id);
      if (r.error) { gagal(r.error, 'Gagal menyimpan.'); return false; } toast('Informasi mata kuliah disimpan.'); ctx.reload();
    }
  });
}

/* ---------- aktivitas dosen ---------- */
export function formAktivitas(ctx, a = null) {
  const v = a || { judul: '', ulang: 'sekali', hariList: [new Date().getDay()], tgl: today(), tglAkhir: '', mulai: '13:00', selesai: '15:00', seharian: false, lokasi: '', batal: [], warna: '' };
  let batal = (v.batal || []).slice();
  openForm({
    title: a ? 'Ubah aktivitas' : 'Catat aktivitas', submit: a ? 'Simpan perubahan' : 'Simpan aktivitas',
    intro: 'Aktivitas menutup jam bimbingan di waktu yang sama.',
    body: `<div class="form-grid">
      ${fieldHTML({ name: 'judul', label: 'Aktivitas', value: v.judul, required: true, full: true, placeholder: 'Rapat prodi, les, cuti' })}
      <div class="field full"><span class="label">Warna</span>${swatchHTML('warna', v.warna || warnaBebas(S.aktivitas.map(x => x.warna)), PALET)}</div>
      ${fieldHTML({ name: 'ulang', label: 'Berlaku', type: 'select', value: v.ulang, options: [['sekali', 'Satu tanggal'], ['rentang', 'Rentang tanggal'], ['mingguan', 'Setiap minggu']] })}
      ${fieldHTML({ name: 'tgl', label: 'Tanggal', type: 'date', value: v.tgl })}
      ${fieldHTML({ name: 'tglAkhir', label: 'Sampai tanggal', type: 'date', value: v.tglAkhir })}
      <div class="field full" data-f="hari"><span class="label">Hari (boleh lebih dari satu)</span><div class="chipset">${HARI.map((h, i) => `<label class="chipsel"><input type="checkbox" name="hari_${i}"${(v.hariList || []).includes(i) ? ' checked' : ''}>${h}</label>`).join('')}</div><div class="err" hidden></div></div>
      ${fieldHTML({ name: 'mulai', label: 'Mulai', type: 'time', value: v.mulai })}${fieldHTML({ name: 'selesai', label: 'Selesai', type: 'time', value: v.selesai })}
      ${fieldHTML({ name: 'seharian', label: 'Sepanjang hari', type: 'checkbox', value: v.seharian, full: true })}
      ${fieldHTML({ name: 'lokasi', label: 'Tempat', value: v.lokasi, full: true, optional: true })}
      ${fieldHTML({ name: 'privat', label: 'Sembunyikan nama dan tempat dari mahasiswa', type: 'checkbox', value: v.privat, full: true, hint: "Mahasiswa tetap melihat jamnya sebagai 'Dosen tidak tersedia' agar tidak mengajukan bimbingan pada jam itu." })}
      <div class="field full" data-f="batalbox"><span class="label">Tanggal yang dibatalkan</span><div class="chipset" data-batal></div>
        <div class="hstack mt-8"><input type="date" class="input" data-batal-tgl style="max-width:200px"><button type="button" class="btn ghost sm" data-batal-add>Tambah tanggal</button></div></div>
    </div>`,
    onMount: d => {
      bindSwatch(d.el); const f = d.el.querySelector('form'), q = n => f.querySelector(`[name=${n}]`), w = n => f.querySelector(`[data-f=${n}]`);
      const atur = () => { const u = q('ulang').value, mg = u === 'mingguan', sh = q('seharian').checked;
        w('hari').hidden = !mg; w('tglAkhir').hidden = u === 'sekali'; w('batalbox').hidden = u === 'sekali';
        f.querySelector('[data-f=tgl] label').textContent = mg ? 'Mulai berlaku' : u === 'rentang' ? 'Dari tanggal' : 'Tanggal';
        f.querySelector('[data-f=tglAkhir] label').textContent = mg ? 'Berlaku sampai (kosongkan bila terus)' : 'Sampai tanggal';
        w('mulai').hidden = w('selesai').hidden = sh; };
      const gb = () => { f.querySelector('[data-batal]').innerHTML = batal.length ? batal.sort().map(t => `<span class="chipsel on">${fmtP(t)} <button type="button" class="iconbtn" style="width:22px;height:22px;color:#fff" data-rm="${t}" aria-label="Hapus ${fmtP(t)}">${icon('x')}</button></span>`).join('') : '<span class="small muted">Belum ada.</span>'; };
      f.addEventListener('change', atur); atur(); gb();
      f.querySelector('[data-batal-add]').onclick = () => { const t = f.querySelector('[data-batal-tgl]').value; if (!t) return toast('Pilih tanggal yang dibatalkan.', 'info'); if (!batal.includes(t)) batal.push(t); gb(); };
      f.querySelector('[data-batal]').onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { batal = batal.filter(x => x !== b.dataset.rm); gb(); } };
    },
    collect: f => { const o = {}; f.querySelectorAll('[name]').forEach(e => o[e.name] = e.type === 'checkbox' ? e.checked : (e.value || '').trim()); o.hariList = HARI.map((_, i) => i).filter(i => o['hari_' + i]); return o; },
    validate: o => { const mg = o.ulang === 'mingguan';
      return { judul: !o.judul && 'Isi nama aktivitas.', tgl: !mg && !o.tgl && 'Pilih tanggal.', hari: mg && !o.hariList.length && 'Pilih minimal satu hari.',
        tglAkhir: (o.ulang === 'rentang' && (!o.tglAkhir || o.tglAkhir < o.tgl) && 'Tanggal akhir harus setelah tanggal mulai.') || (mg && o.tgl && o.tglAkhir && o.tglAkhir < o.tgl && 'Harus setelah tanggal mulai berlaku.'),
        selesai: !o.seharian && toMin(o.selesai) <= toMin(o.mulai) && 'Jam selesai harus setelah jam mulai.' }; },
    onSubmit: async o => {
      const mg = o.ulang === 'mingguan';
      const isi = { dosen_id: S.dosenId, judul: o.judul, ulang: o.ulang, hari: mg ? o.hariList[0] : null, hari_list: mg ? o.hariList : null,
        tanggal_mulai: o.tgl || null, tanggal_selesai: o.ulang === 'sekali' ? null : (o.tglAkhir || null),
        jam_mulai: o.seharian ? '00:00' : o.mulai, jam_selesai: o.seharian ? '23:59' : o.selesai, sepanjang_hari: o.seharian,
        lokasi: o.lokasi || null, warna: o.warna || WARNA_AKT, batal_tanggal: o.ulang === 'sekali' ? [] : batal.sort(), privat: !!o.privat };
      const r = await simpanTabel('aktivitas', isi, a ? a.id : null, ['warna', 'batal_tanggal', 'hari_list', 'privat']);
      if (r.error) { gagal(r.error, 'Aktivitas gagal disimpan.'); return false; } toast(a ? 'Aktivitas diperbarui.' : 'Aktivitas tercatat.'); ctx.reload();
    }
  });
}

/* ---------- jam bimbingan (beberapa rentang sekaligus) ---------- */
const barisSlot = (s, mg) => `<div class="repeat-row" data-slot>
  <div class="field" data-w="hari"${mg ? '' : ' hidden'}><label>Hari</label><select data-k="hari">${hariOpt(s && s.hari != null ? s.hari : 4)}</select></div>
  <div class="field" data-w="tgl"${mg ? ' hidden' : ''}><label>Tanggal</label><input type="date" data-k="tgl" value="${s && s.tgl ? s.tgl : today()}"></div>
  <div class="field"><label>Mulai</label><input type="time" data-k="mulai" value="${s ? s.mulai : '09:00'}"></div>
  <div class="field"><label>Selesai</label><input type="time" data-k="selesai" value="${s ? s.selesai : '11:00'}"></div>
  <button type="button" class="iconbtn" data-hapus aria-label="Hapus rentang">${icon('trash')}</button></div>`;
export function formSlot(ctx, s = null) {
  openForm({
    title: s ? 'Ubah jam bimbingan' : 'Buka jam bimbingan', submit: s ? 'Simpan perubahan' : 'Buka jam',
    intro: 'Rentang waktu dipecah otomatis menjadi sesi sesuai lama tiap sesi. Jam yang bentrok dengan kuliah atau aktivitas tidak ditawarkan.',
    body: `<div class="form-grid">
      ${fieldHTML({ name: 'ulang', label: 'Berlaku', type: 'select', value: s ? s.ulang : 'mingguan', options: [['mingguan', 'Setiap minggu'], ['sekali', 'Tanggal tertentu']] })}
      ${fieldHTML({ name: 'durasi', label: 'Lama tiap sesi', type: 'select', value: s ? s.durasi : 30, options: [[20, '20 menit'], [30, '30 menit'], [45, '45 menit'], [60, '60 menit'], [90, '90 menit']] })}
      ${fieldHTML({ name: 'cara', label: 'Cara bimbingan', type: 'select', value: s ? s.cara : 'Daring', options: [['Daring', 'Daring'], ['Luring', 'Luring'], ['Daring/Luring', 'Daring/Luring']] })}
      ${fieldHTML({ name: 'lokasi', label: 'Tempat atau tautan', value: s ? s.lokasi : '', optional: true, placeholder: 'Ruang dosen atau tautan Teams' })}</div>
      <h3 class="mt-24" style="font-size:15px;margin-bottom:10px">Rentang waktu</h3>
      <div data-rows>${barisSlot(s, !s || s.ulang === 'mingguan')}</div>
      <button type="button" class="btn ghost sm" data-tambah>${icon('plus')}Tambah rentang waktu</button>`,
    onMount: d => { const f = d.el.querySelector('form'), rows = f.querySelector('[data-rows]'), mg = () => f.querySelector('[name=ulang]').value === 'mingguan';
      f.querySelector('[name=ulang]').onchange = () => rows.querySelectorAll('[data-slot]').forEach(r => { r.querySelector('[data-w=hari]').hidden = !mg(); r.querySelector('[data-w=tgl]').hidden = mg(); });
      f.querySelector('[data-tambah]').onclick = () => { const last = rows.lastElementChild; rows.insertAdjacentHTML('beforeend', barisSlot(last ? { hari: +last.querySelector('[data-k=hari]').value, tgl: last.querySelector('[data-k=tgl]').value, mulai: '13:00', selesai: '15:00' } : null, mg())); };
      rows.onclick = e => { const b = e.target.closest('[data-hapus]'); if (!b) return; if (rows.children.length < 2) return toast('Butuh minimal satu rentang waktu.', 'info'); b.closest('[data-slot]').remove(); };
    },
    collect: f => ({ ulang: f.querySelector('[name=ulang]').value, durasi: +f.querySelector('[name=durasi]').value, cara: f.querySelector('[name=cara]').value, lokasi: f.querySelector('[name=lokasi]').value.trim(),
      rows: [...f.querySelectorAll('[data-slot]')].map(r => ({ hari: +r.querySelector('[data-k=hari]').value, tgl: r.querySelector('[data-k=tgl]').value, mulai: r.querySelector('[data-k=mulai]').value, selesai: r.querySelector('[data-k=selesai]').value })) }),
    validate: o => ({ _: o.rows.some(r => !r.mulai || toMin(r.selesai) <= toMin(r.mulai)) ? 'Tiap rentang: jam selesai harus setelah jam mulai.' : o.ulang === 'sekali' && o.rows.some(r => !r.tgl) ? 'Pilih tanggal untuk tiap rentang.' : '' }),
    onSubmit: async o => {
      const buat = r => ({ dosen_id: S.dosenId, ulang: o.ulang, hari: o.ulang === 'mingguan' ? r.hari : null, tanggal: o.ulang === 'sekali' ? r.tgl : null, jam_mulai: r.mulai, jam_selesai: r.selesai, durasi_menit: o.durasi, cara: o.cara, lokasi: o.lokasi || null });
      let r;
      if (s) { r = await sb.from('slot_bimbingan').update(buat(o.rows[0])).eq('id', s.id); if (!r.error && o.rows.length > 1) r = await sb.from('slot_bimbingan').insert(o.rows.slice(1).map(buat)); }
      else r = await sb.from('slot_bimbingan').insert(o.rows.map(buat));
      if (r.error) { gagal(r.error, 'Jam bimbingan gagal disimpan.'); return false; }
      toast(s ? 'Jam bimbingan diperbarui.' : o.rows.length > 1 ? `${o.rows.length} rentang jam dibuka.` : 'Jam bimbingan dibuka.'); ctx.reload();
    }
  });
}

/* ---------- materi & tugas ---------- */
export function formBerkas(ctx, b = null, preset = {}) {
  const ak = kelasAktif(); if (!ak.length) return toast('Tambahkan mata kuliah dulu.', 'info');
  const v = b || { kelasId: preset.kelasId || ak[0].id, judul: '', jenis: preset.jenis || 'Materi', tgl: today(), url: '', cat: '', pertemuan: '', tenggat: '' };
  const tg = v.tenggat ? new Date(v.tenggat) : null, tgl = tg ? `${tg.getFullYear()}-${String(tg.getMonth() + 1).padStart(2, '0')}-${String(tg.getDate()).padStart(2, '0')}T${String(tg.getHours()).padStart(2, '0')}:${String(tg.getMinutes()).padStart(2, '0')}` : '';
  openForm({
    title: b ? 'Ubah materi' : 'Tambah materi atau tugas', submit: b ? 'Simpan perubahan' : 'Simpan',
    fields: [
      { name: 'kelasId', label: 'Mata kuliah', type: 'select', value: v.kelasId, options: ak.map(k => [k.id, `${k.kode} ${k.nama}`]), full: true },
      { name: 'judul', label: 'Judul', value: v.judul, required: true, full: true },
      { name: 'jenis', label: 'Jenis', type: 'select', value: v.jenis, options: JENIS_BERKAS.map(j => [j, j]) },
      { name: 'pertemuan', label: 'Pertemuan ke-', type: 'number', value: v.pertemuan || '', min: 1, max: 52, optional: true },
      { name: 'tgl', label: 'Tanggal terbit', type: 'date', value: v.tgl },
      { name: 'tenggat', label: 'Tenggat pengumpulan', type: 'datetime-local', value: tgl, optional: true },
      { name: 'url', label: 'Tautan', type: 'url', value: v.url, full: true, optional: true, placeholder: 'https://drive.google.com/…', hint: 'Isi tautan, atau unggah berkas di bawah.' },
      { name: 'file', label: 'Unggah berkas', type: 'file', full: true, optional: true, hint: 'Maksimal 25 MB. Berkas disimpan di Supabase Storage dan bisa dibuka publik.' },
      { name: 'cat', label: 'Catatan', type: 'textarea', value: v.cat, full: true, rows: 3, optional: true }
    ],
    onMount: d => { const f = d.el.querySelector('form'), j = f.querySelector('[name=jenis]'), t = () => f.querySelector('[data-f=tenggat]').hidden = j.value !== 'Tugas'; j.onchange = t; t(); },
    validate: v => ({ judul: !v.judul && 'Isi judul.', url: v.url && !/^https?:\/\//i.test(v.url) && 'Tautan harus diawali https://', file: v.file && v.file.size > 25 * 1024 * 1024 && 'Berkas lebih dari 25 MB.' }),
    onSubmit: async v => {
      let url = v.url;
      if (v.file) {
        const path = v.kelasId + '/' + Date.now() + '-' + v.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const up = await sb.storage.from('berkas').upload(path, v.file, { upsert: false });
        if (up.error) { gagal(up.error, 'Berkas gagal diunggah.'); return false; }
        url = sb.storage.from('berkas').getPublicUrl(path).data.publicUrl;
      }
      const isi = { kelas_id: v.kelasId, judul: v.judul, jenis: v.jenis, tanggal: v.tgl || today(), url: url || null, catatan: v.cat || null,
        pertemuan: v.pertemuan ? +v.pertemuan : null, tenggat: v.jenis === 'Tugas' && v.tenggat ? new Date(v.tenggat).toISOString() : null };
      const r = await simpanTabel('berkas', isi, b ? b.id : null, ['pertemuan', 'tenggat']);
      if (r.error) { gagal(r.error, 'Materi gagal disimpan.'); return false; } toast(b ? 'Materi diperbarui.' : 'Materi disimpan.'); ctx.reload();
    }
  });
}

/* ---------- pengumuman ---------- */
export function formPengumuman(ctx, p = null, preset = {}) {
  openForm({
    title: p ? 'Ubah pengumuman' : 'Tulis pengumuman', submit: p ? 'Simpan perubahan' : 'Terbitkan',
    fields: [
      { name: 'judul', label: 'Judul', value: p ? p.judul : '', required: true, full: true },
      { name: 'kelasId', label: 'Ditujukan ke', type: 'select', value: p ? p.kelasId : (preset.kelasId || ''), options: [['', 'Semua mahasiswa'], ...kelasAktif().map(k => [k.id, `${k.kode} ${k.nama}`])], full: true },
      { name: 'isi', label: 'Isi', type: 'textarea', value: p ? p.isi : '', required: true, full: true, rows: 6 },
      { name: 'pin', label: 'Sematkan di atas', type: 'checkbox', value: p ? p.pin : false, full: true }
    ],
    validate: v => ({ judul: !v.judul && 'Isi judul.', isi: !v.isi && 'Isi pengumuman.' }),
    onSubmit: async v => {
      const isi = { dosen_id: S.dosenId, judul: v.judul, isi: v.isi, kelas_id: v.kelasId || null, disematkan: v.pin };
      const r = p ? await sb.from('pengumuman').update(isi).eq('id', p.id).select() : await sb.from('pengumuman').insert(isi).select();
      if (r.error) { gagal(r.error, 'Pengumuman gagal disimpan.'); return false; } toast(p ? 'Pengumuman diperbarui.' : 'Pengumuman diterbitkan.'); ctx.reload();
    }
  });
}

/* ---------- keaktifan (dosen) ---------- */
export function formKeaktifan(ctx, e = null, preset = {}) {
  const ak = kelasAktif(); if (!ak.length) return toast('Tambahkan mata kuliah dulu.', 'info');
  const kid = e ? e.kelas_id : preset.kelasId || ak[0].id;
  const roster = () => S.roster.filter(r => r.kelas_id === kid);
  const jenisOpt = [...Object.entries(POIN).map(([j, p]) => [j, `${j} (+${String(p).replace('.', ',')})`]), ['Lainnya', 'Lainnya (poin manual)']];
  openForm({
    title: e ? 'Ubah catatan keaktifan' : 'Catat keaktifan', submit: e ? 'Simpan perubahan' : 'Catat',
    body: `<div class="form-grid">
      ${fieldHTML({ name: 'kelas', label: 'Mata kuliah', type: 'select', value: kid, options: ak.map(k => [k.id, `${k.kode} ${k.nama}`]), full: true })}
      ${fieldHTML({ name: 'nim', label: 'NIM', value: e ? e.nim : '', required: true, placeholder: 'Ketik atau pilih dari daftar' })}
      ${fieldHTML({ name: 'nama', label: 'Nama', value: e ? e.nama : '', required: true })}
      ${fieldHTML({ name: 'pertemuan', label: 'Pertemuan ke-', type: 'number', value: e ? e.pertemuan : (preset.pertemuan || 1), min: 1, max: 52 })}
      ${fieldHTML({ name: 'tanggal', label: 'Tanggal', type: 'date', value: e ? e.tanggal : today() })}
      ${fieldHTML({ name: 'jenis', label: 'Jenis', type: 'select', value: e ? (POIN[e.jenis] != null ? e.jenis : 'Lainnya') : 'Bertanya', options: jenisOpt })}
      ${fieldHTML({ name: 'poin', label: 'Poin', type: 'number', value: e ? e.poin : 0.5, step: 0.5, min: -10, max: 20 })}
      ${fieldHTML({ name: 'catatan', label: 'Catatan', value: e ? e.catatan || '' : '', full: true, optional: true })}
    </div><datalist id="dlRoster"></datalist>`,
    onMount: d => { const f = d.el.querySelector('form'), q = n => f.querySelector(`[name=${n}]`), dl = d.el.querySelector('#dlRoster');
      q('nim').setAttribute('list', 'dlRoster');
      const isi = () => { const kk = q('kelas').value; dl.innerHTML = S.roster.filter(r => r.kelas_id === kk).map(r => `<option value="${esc(r.nim)}">${esc(r.nama)}</option>`).join(''); };
      q('kelas').onchange = isi; isi();
      q('nim').addEventListener('change', () => { const r = S.roster.find(x => x.nim === q('nim').value.trim()) || S.akses.find(x => x.nim === q('nim').value.trim()); if (r && !q('nama').value) q('nama').value = r.nama; });
      q('jenis').onchange = () => { const j = q('jenis').value; if (POIN[j] != null) q('poin').value = POIN[j]; q('poin').readOnly = j !== 'Lainnya'; };
      q('poin').readOnly = q('jenis').value !== 'Lainnya';
    },
    validate: v => ({ nim: !v.nim && 'Isi NIM.', nama: !v.nama && 'Isi nama.', poin: isNaN(+v.poin) && 'Poin harus angka.' }),
    onSubmit: async v => {
      const isi = { kelas_id: v.kelas, nim: v.nim, nama: v.nama, pertemuan: +v.pertemuan || 1, tanggal: v.tanggal || today(), jenis: v.jenis, poin: +v.poin || 0, catatan: v.catatan || null };
      const r = e ? await sb.from('keaktifan').update(isi).eq('id', e.id).select() : await sb.from('keaktifan').insert({ ...isi, dicatat_oleh: 'dosen' }).select();
      if (r.error) { gagal(r.error, 'Gagal menyimpan keaktifan.'); return false; }
      if (e && !(r.data || []).length) { toast('Tidak tersimpan. Periksa izin akses.', 'bad'); return false; }
      toast(e ? 'Catatan diperbarui.' : `${v.nama.split(' ')[0]} mendapat ${String(isi.poin).replace('.', ',')} poin.`); ctx.reload();
    }
  });
}
export async function hapusBaris(tbl, id, ctx, pesan, ok = 'Dihapus.') {
  if (!await confirmDialog(pesan, { ok: 'Hapus', danger: true })) return;
  const r = await sb.from(tbl).delete().eq('id', id).select();
  if (r.error) return gagal(r.error, 'Gagal menghapus.');
  if (!(r.data || []).length) return toast('Tidak terhapus. Periksa izin akses.', 'bad');
  toast(ok); ctx.reload();
}
