// Membaca teks dan riwayat berkas tugas (.docx, .pdf, .txt, .md) langsung di peramban
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/';
const MAKS = 25 * 1048576;

/* pembaca ZIP ringkas: cukup untuk .docx */
async function bacaZip(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf), td = new TextDecoder(); let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Berkas .docx rusak atau dilindungi kata sandi.');
  const isi = new Map(); let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n > 0; n--) {
    const nl = v.getUint16(p + 28, true);
    isi.set(td.decode(u8.subarray(p + 46, p + 46 + nl)), { cara: v.getUint16(p + 10, true), kecil: v.getUint32(p + 20, true), besar: v.getUint32(p + 24, true), pos: v.getUint32(p + 42, true) });
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async nama => {
    const f = isi.get(nama); if (!f) return null; if (f.besar > 4 * MAKS) throw new Error('Isi dokumen terlalu besar.');
    const a = f.pos + 30 + v.getUint16(f.pos + 26, true) + v.getUint16(f.pos + 28, true), d = u8.subarray(a, a + f.kecil);
    const teks = f.cara === 0 ? td.decode(d) : await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    return new DOMParser().parseFromString(teks, 'application/xml');
  };
}
const el = (r, nama) => [...r.getElementsByTagNameNS('*', nama)];
function teksWord(doc) {
  if (!doc) return '';
  return el(doc, 'p').filter(p => p.namespaceURI.includes('wordprocessingml')).map(p => {
    let s = ''; const jalan = n => { for (const c of n.children) {
      const t = c.localName; if (t === 'p' || t === 'del' || t === 'Fallback' || t === 'instrText') continue;   // kotak teks dibaca sebagai paragraf sendiri
      if (t === 't') s += c.textContent; else if (t === 'tab') s += c.parentNode.localName === 'tabs' ? '' : '\t'; else if (t === 'br') s += '\n'; else jalan(c); } };
    jalan(p); return s; }).join('\n');
}
async function bacaDocx(buf) {
  const z = await bacaZip(buf), doc = await z('word/document.xml'); if (!doc) throw new Error('Berkas ini bukan dokumen Word.');
  const [kaki, app, core, rel] = await Promise.all(['word/footnotes.xml', 'docProps/app.xml', 'docProps/core.xml', 'word/_rels/document.xml.rels'].map(z));
  const a = (d, n) => d ? el(d, n)[0]?.textContent.trim() || '' : '', menit = a(app, 'TotalTime');
  // catatan kaki ditaruh di depan agar tidak bercampur dengan daftar pustaka
  return { teks: [teksWord(kaki).trim(), teksWord(doc)].filter(Boolean).join('\n'), tautan: rel ? el(rel, 'Relationship').filter(r => r.getAttribute('TargetMode') === 'External').map(r => r.getAttribute('Target')) : [],
    meta: { aplikasi: a(app, 'Application'), menit: menit === '' ? null : +menit, revisi: a(core, 'revision'), pembuat: a(core, 'creator'), pengubah: a(core, 'lastModifiedBy'), dibuat: a(core, 'created'), diubah: a(core, 'modified'), keterangan: a(core, 'description') } };
}
async function bacaPdf(buf) {
  let lib; try { lib = await import(PDFJS + 'pdf.min.mjs'); } catch { throw new Error('Pembaca PDF gagal dimuat. Periksa koneksi internet.'); }
  lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
  const tugas = lib.getDocument({ data: buf, isEvalSupported: false });
  try {
    const pdf = await tugas.promise, hal = [], tautan = [];
    for (let i = 1; i <= pdf.numPages; i++) { const h = await pdf.getPage(i);
      hal.push((await h.getTextContent()).items.map(x => (x.str || '') + (x.hasEOL ? '\n' : '')).join(''));
      for (const n of await h.getAnnotations()) if (n.url) tautan.push(n.url); }
    const { info = {} } = await pdf.getMetadata().catch(() => ({}));
    const tgl = s => { const m = String(s || '').match(/(\d{4})(\d\d)(\d\d)(\d\d)?(\d\d)?/); return m ? `${m[1]}-${m[2]}-${m[3]}${m[4] ? `T${m[4]}:${m[5] || '00'}` : ''}` : ''; };
    return { teks: hal.join('\n'), tautan, meta: { aplikasi: [info.Creator, info.Producer].filter(Boolean).join(' / '), menit: null, pembuat: info.Author || '', dibuat: tgl(info.CreationDate), diubah: tgl(info.ModDate) } };
  } catch (x) { throw new Error(x?.name === 'PasswordException' ? 'PDF ini dilindungi kata sandi.' : 'PDF tidak bisa dibaca.'); }
  finally { tugas.destroy(); }
}
export async function bacaDokumen(file) {
  if (file.size > MAKS) throw new Error('Ukuran berkas melebihi 25 MB.');
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['docx', 'pdf', 'txt', 'md'].includes(ext)) throw new Error(ext === 'doc' ? 'Format .doc lama belum didukung. Simpan ulang sebagai .docx.' : 'Format berkas tidak didukung.');
  const h = ext === 'docx' ? await bacaDocx(await file.arrayBuffer()) : ext === 'pdf' ? await bacaPdf(await file.arrayBuffer()) : { teks: await file.text(), tautan: [], meta: null };
  if (!/[\p{L}\p{N}]+(\s+[\p{L}\p{N}]+){9}/u.test(h.teks)) throw new Error('Teks tidak terbaca. Mungkin berkas ini hasil pindaian atau foto.');
  return { ...h, markdown: ext === 'md' };
}
