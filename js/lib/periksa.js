// Mesin pemeriksaan jejak AI pada teks tugas. Murni (tanpa DOM), sehingga mudah diuji.
// Prinsip: mencari bukti yang bisa ditelusuri, bukan menebak "persentase AI".
// Tingkat temuan: kuat (jejak langsung), sedang (perlu ditanyakan), lemah (petunjuk gaya; tidak mengubah status).

export const TINGKAT = { kuat: ['Jejak langsung', 'bad'], sedang: ['Perlu ditanyakan', 'warn'], lemah: ['Petunjuk lemah', ''] };

const POLA = [
  ['kuat', 'Kalimat khas balasan chatbot', 'Kalimat seperti ini biasanya berasal dari jawaban chatbot yang ikut tersalin. Periksa konteksnya: tugas yang membahas AI bisa saja mengutipnya.', [
    /\bsebagai (?:sebuah |suatu )?(?:model bahasa|asisten (?:AI|virtual|kecerdasan buatan)|AI\s*,)/gi,
    /\bas an? (?:AI|artificial intelligence)(?: language model| assistant| model|\s*,)/gi,
    /\b(?:batas|pembaruan) pengetahuan (?:terakhir )?saya\b/gi, /\bmy (?:last )?knowledge (?:update|cut-?off)\b/gi,
    /\bapakah (?:anda|kamu) (?:ingin|mau) saya (?:buatkan|bantu|lanjutkan|tambahkan|ubah|jelaskan|susun)/gi,
    /\bjika (?:anda|kamu) (?:mau|ingin|berkenan), saya (?:bisa|dapat|juga)/gi,
    /\bwould you like me to\b/gi, /\blet me know if you(?:'d| would) like\b/gi,
    /^[ \t]*(?:tentu(?: saja)?|baik)[,!.] (?:berikut|ini(?:lah)?|saya akan)\b/gim, /^[ \t]*(?:certainly|sure|of course)[,!] (?:here|below|i)\b/gim,
    /^[ \t]*berikut (?:adalah |ini )?(?:versi|hasil) (?:parafrase|revisi|perbaikan|yang (?:lebih|sudah))/gim]],
  ['kuat', 'Kode internal alat AI', 'Penanda ini dihasilkan alat AI saat menampilkan sumber dan tidak muncul bila teks diketik sendiri.', [
    /oaicite|contentReference\[|cite?turn\d+\w*|\bturn\d+(?:search|view|news|file)\d+/gi, /\[cite(?:_start|_end|:\s*\d)[^\]\n]*\]?/gi, /【\d+[†:][^】\n]*】/g]],
  ['kuat', 'Tautan yang disalin dari alat AI', 'Alamat tautan memuat penanda asal dari alat AI. Ini menunjukkan sumbernya ditemukan lewat alat itu, belum tentu teksnya ditulis AI.', [
    /\S*utm_source=(?:chatgpt|openai|copilot|perplexity|gemini|claude)\S*/gi]],
  ['sedang', 'Isian templat yang belum diganti', 'Tanda kurung siku ini tampak seperti bagian templat yang lupa diisi.', [
    /\[(?:nama|judul|masukkan|isi|sebutkan|tanggal|tahun|sumber|insert|your|name|title|date|source)\b[^\]\n]{0,60}\]/gi]]
];
const FRASA = ['penting untuk dicatat', 'penting untuk diingat', 'secara keseluruhan', 'memainkan peran penting', 'memegang peranan penting', 'peran krusial', 'di era digital',
  'bukan sekadar', 'lebih dari sekadar', 'seiring dengan perkembangan', 'dalam konteks ini', 'dapat disimpulkan bahwa', 'secara komprehensif', 'secara holistik', 'membuka peluang',
  'it is important to note', 'plays a crucial role', 'plays a vital role', 'in conclusion', 'delve into', 'underscores the', 'multifaceted', 'rich tapestry', 'ever-evolving'];
const BUKAN_NAMA = new Set(('januari februari maret april mei juni juli agustus september oktober november desember january february march may june july august october december ' +
  'tahun pada sejak hingga sampai antara dalam gambar tabel bab persamaan lampiran semester periode akses diakses covid in since table figure undang uu nomor no pasal revisi edisi').split(' '));

const potong = (t, i, n = 0, r = 70) => (i > r ? '…' : '') + t.slice(Math.max(0, i - r), i + n + r).replace(/\s+/g, ' ').trim() + (i + n + r < t.length ? '…' : '');
export const hitungKata = t => (t.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) || []).length;

/** pisahkan isi dan daftar pustaka (judul daftar pustaka terakhir yang berdiri sendiri di satu baris) */
export function pisahPustaka(teks) {
  const re = /^[ \t]*(?:(?:bab\s+)?[\divxlc]+[.)]?\s+)?(?:daftar\s+(?:pustaka|rujukan|referensi)|referensi|rujukan|references|bibliography)[ \t]*:?[ \t]*$/gim;
  let m, i = -1; while ((m = re.exec(teks))) i = m.index;
  return i < 0 ? { isi: teks, pustaka: '' } : { isi: teks.slice(0, i), pustaka: teks.slice(i) };
}

/** sitasi (Nama, tahun) dan Nama (tahun) */
export function ambilSitasi(isi) {
  const out = new Map(), tambah = (nama, tahun, i) => {
    if (BUKAN_NAMA.has(nama.toLowerCase()) || nama.length < 2) return;
    const k = nama.toLowerCase() + tahun; if (!out.has(k)) out.set(k, { nama, tahun, konteks: potong(isi, i, 0, 60) });
  };
  for (const m of isi.matchAll(/\(([^()]{3,200})\)/g)) for (const b of m[1].split(';')) {
    const s = b.match(/^\s*(?:lihat |see |dalam |cf\. |e\.g\.,? )?(\p{Lu}[\p{L}'’-]+)(?:[^\d;]{0,80}?),?\s*((?:19|20)\d{2})[a-z]?(?:\s*[,:]\s*(?:(?:hlm|hal|p|pp)\.?\s*)?[\d–-]+)?\s*$/u);
    if (s) tambah(s[1], s[2], m.index);
  }
  for (const m of isi.matchAll(/(\p{Lu}[\p{L}'’-]+)(?:\s*,?\s+(?:et al\.?|dkk\.?|(?:dan|and|&)\s+\p{Lu}[\p{L}'’-]+))?\s*\(((?:19|20)\d{2})[a-z]?\)/gu)) tambah(m[1], m[2], m.index);
  return [...out.values()];
}
function sitasiYatim(isi, pustaka) {
  const p = pustaka.toLowerCase(), hilang = [];
  for (const s of ambilSitasi(isi)) {
    const n = s.nama.toLowerCase(); let i = -1, ada = false;
    while (!ada && (i = p.indexOf(n, i + 1)) >= 0) ada = p.slice(i, i + 300).includes(s.tahun);
    if (!ada) hilang.push({ label: `${s.nama} (${s.tahun})`, konteks: s.konteks });
  }
  const no = new Set([...pustaka.matchAll(/^\s*\[(\d{1,3})\]/gm)].map(m => +m[1]));
  if (no.size) { const lihat = new Set();
    for (const m of isi.matchAll(/\[(\d{1,3}(?:\s*[,–-]\s*\d{1,3})*)\]/g)) for (const x of m[1].split(/\D+/)) if (!no.has(+x) && !lihat.has(x)) { lihat.add(x); hilang.push({ label: `[${x}]`, konteks: potong(isi, m.index, 0, 60) }); } }
  return hilang;
}

export function ambilDoi(teks) {
  const out = new Map();
  for (const m of teks.matchAll(/\b10\.\d{4,9}\/[^\s"<>]+/g)) {
    let d = m[0].replace(/[.,;:'’”]+$/, '');
    while (/[)\]}]$/.test(d) && (d.match(/[)\]}]/g) || []).length > (d.match(/[([{]/g) || []).length) d = d.slice(0, -1).replace(/[.,;:]+$/, '');
    const k = d.toLowerCase(); if (out.has(k)) continue;
    // DOI di ujung baris PDF bisa terpotong: siapkan versi yang disambung dengan baris berikutnya
    const sisa = teks.slice(m.index + m[0].length).match(/^\n([^\s"<>]+)/);
    out.set(k, { doi: d, sambung: sisa && d === m[0] ? (d + sisa[1]).replace(/[.,;:)\]]+$/, '') : '', konteks: teks.slice(Math.max(0, m.index - 450), m.index + 120), status: 'belum' });
  }
  return [...out.values()];
}

const kalimatDari = t => t.replace(/\b(dkk|et al|hlm|hal|dll|dsb|dr|prof|no|vol|pp|p)\./gi, '$1').split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => hitungKata(s) >= 4);

function temuanGaya(isi) {
  const kata = hitungKata(isi), kal = kalimatDari(isi), out = [];
  if (kata < 300 || kal.length < 12) return out;
  const n = kal.map(hitungKata), mean = n.reduce((a, b) => a + b, 0) / n.length, cv = Math.sqrt(n.reduce((a, b) => a + (b - mean) ** 2, 0) / n.length) / mean;
  if (cv < 0.33) out.push({ tingkat: 'lemah', judul: 'Panjang kalimat sangat seragam', uraian: `Rata-rata ${mean.toFixed(0)} kata per kalimat dengan variasi kecil. Penulis yang rapi juga bisa menulis seperti ini.`, kutipan: [] });
  const low = isi.toLowerCase(), kena = FRASA.map(f => [f, low.split(f).length - 1]).filter(x => x[1]), total = kena.reduce((a, x) => a + x[1], 0);
  if (total >= 4 && total / kata * 1000 >= 4) out.push({ tingkat: 'lemah', judul: 'Banyak frasa umum yang sering dipakai AI', uraian: `${total} kemunculan dalam ${kata} kata. Frasa ini juga lazim dalam tulisan akademik biasa.`, kutipan: kena.map(([f, c]) => c > 1 ? `${f} (${c}×)` : f) });
  return out;
}
function temuanBerkas(meta, kata) {
  const out = []; if (!meta) return out;
  const pembuat = [meta.aplikasi, meta.pembuat, meta.keterangan].join(' ');
  if (/python-docx|docx\.js|docxtemplater|reportlab|pandoc/i.test(pembuat)) out.push({ tingkat: 'sedang', judul: 'Berkas dihasilkan program', uraian: 'Berkas ini tidak dibuat langsung di pengolah kata. Beberapa chatbot menghasilkan berkas dengan cara ini, tetapi konverter dokumen juga begitu.', kutipan: [pembuat.match(/python-docx|docx\.js|docxtemplater|reportlab|pandoc/i)[0]] });
  else if (/microsoft/i.test(meta.aplikasi || '') && meta.menit != null && kata >= 300 && kata / Math.max(meta.menit, 1) > 50) out.push({ tingkat: meta.menit > 0 ? 'sedang' : 'lemah', judul: 'Waktu penyuntingan sangat singkat',
    uraian: `Word mencatat ${meta.menit} menit penyuntingan untuk ${kata} kata. Bisa berarti teks ditempel sekaligus. Bisa juga tugas ditulis di Google Docs, Word daring, atau berkas lain lalu disalin.`, kutipan: [] });
  return out;
}

function susunPertanyaan(isi, sitasi) {
  const q = [], kal = kalimatDari(isi).filter(s => hitungKata(s) >= 8 && s.length <= 260 && !/[=<>]{1}.*[=<>]/.test(s)), pakai = new Set();
  const ambil = re => { const c = kal.filter(s => re.test(s) && !pakai.has(s)), s = c[Math.floor(c.length / 2)]; if (s) pakai.add(s); return s; };
  if (sitasi.length) { const s = sitasi[Math.floor(sitasi.length / 2)]; q.push(`Anda merujuk ${s.nama} (${s.tahun}). Bagaimana Anda menemukan sumber itu, dan apa temuan utamanya?`); }
  const sebab = ambil(/\b(karena|sehingga|oleh karena itu|akibatnya|because|therefore|thus)\b/i); if (sebab) q.push(`Anda menulis: “${sebab}” Jelaskan alasannya dengan kata-kata Anda sendiri.`);
  const angka = ambil(/\d+(?:[.,]\d+)?\s*(?:%|persen|percent)|\b\d+[.,]\d+\b/); if (angka) q.push(`Anda menulis: “${angka}” Dari mana angka itu diperoleh?`);
  const lain = ambil(/\b(adalah|merupakan|metode|model|teorema|method|theorem|is defined)\b/i); if (lain) q.push(`Anda menulis: “${lain}” Berikan satu contoh lain yang tidak ada di tugas.`);
  if (hitungKata(isi) >= 100) q.push('Tunjukkan draf, catatan, atau riwayat versi tugas ini. Bagian mana yang paling banyak Anda ubah?');
  return q;
}

/** analisis({teks, tautan, meta, markdown}) → hasil. DOI diperiksa terpisah lewat periksaDoi. */
export function analisis({ teks, tautan = [], meta = null, markdown = false }) {
  teks = String(teks || '').replace(/\r\n?/g, '\n'); const { isi, pustaka } = pisahPustaka(teks), kata = hitungKata(isi), temuan = [];
  const cari = teks.replace(/[‘’]/g, "'") + (tautan.length ? '\n' + tautan.join('\n') : '');
  for (const [tingkat, judul, uraian, res] of POLA) {
    const k = new Set(); for (const re of res) for (const m of cari.matchAll(re)) k.add(potong(cari, m.index, m[0].length));
    if (k.size) temuan.push({ tingkat, judul, uraian, kutipan: [...k] });
  }
  if (!markdown) { const md = [...teks.matchAll(/\*\*[^*\n]{2,80}\*\*|^#{2,4} \S.{0,80}$/gm)].map(m => m[0]);
    if (md.length >= 2) temuan.push({ tingkat: 'sedang', judul: 'Sisa format Markdown', uraian: 'Tanda ** dan ## adalah format yang dipakai chatbot dan sering ikut tersalin. Aplikasi catatan seperti Notion juga memakainya.', kutipan: md }); }
  const sitasi = ambilSitasi(isi);
  if (pustaka) { const y = sitasiYatim(isi, pustaka);
    if (y.length) temuan.push({ tingkat: 'sedang', judul: 'Sitasi tidak ada di daftar pustaka', uraian: 'Bisa karena sumbernya karangan, bisa juga karena lupa dicantumkan atau penulisan namanya berbeda.', kutipan: y.map(x => `${x.label}: ${x.konteks}`) }); }
  temuan.push(...temuanBerkas(meta, hitungKata(teks)), ...temuanGaya(isi));
  temuan.forEach((t, i) => { t.id = 't' + i; t.abai = false; });
  return { kata, temuan, doi: ambilDoi(teks), jumlahSitasi: sitasi.length, adaPustaka: !!pustaka, pertanyaan: susunPertanyaan(isi, sitasi) };
}

/* ---------- pemeriksaan DOI (hanya nomor DOI yang dikirim) ---------- */
const kataJudul = s => (s.replace(/<[^>]+>/g, ' ').toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []);
export function judulCocok(judul, konteks) {
  const w = [...new Set(kataJudul(judul))]; if (w.length < 3) return true;
  // PDF bisa memenggal kata, jadi bandingkan tanpa spasi dan tanda hubung
  const k = konteks.toLowerCase().replace(/[\s-]+/g, ''); return w.filter(x => k.includes(x)).length / w.length >= 0.4;
}
export async function periksaDoi(list, ambil = fetch) {
  const url = d => encodeURIComponent(d).replace(/%2F/gi, '/');
  // 1 = terdaftar, 100 = tidak terdaftar; selain itu dianggap gagal diperiksa
  const terdaftar = async d => { const j = await (await ambil('https://doi.org/api/handles/' + url(d))).json(); if (j.responseCode === 1) return true; if (j.responseCode === 100) return false; throw new Error('DOI: kode ' + j.responseCode); };
  // Crossref membatasi permintaan bersamaan: ambil judul satu per satu, ulangi bila ditolak sementara
  let antreJudul = Promise.resolve();
  const judulDari = async d => { for (let i = 0; i < 3; i++) {
    const r = await ambil('https://api.crossref.org/works/' + url(d));
    if (r.ok) return ((await r.json()).message.title || [])[0]?.replace(/<[^>]+>/g, '') || '';
    if (r.status !== 429 && r.status < 500) return ''; await new Promise(ok => setTimeout(ok, 1000 * (i + 1))); } return ''; };
  const satu = async x => {
    try {
      let ada = await terdaftar(x.doi);
      if (!ada && x.sambung && await terdaftar(x.sambung)) { x.doi = x.sambung; ada = true; }
      if (!ada) { x.status = 'tidak-ada'; return; }
      x.status = 'ada';
      x.judul = await (antreJudul = antreJudul.then(() => judulDari(x.doi)).catch(() => ''));
      if (x.judul && !judulCocok(x.judul, x.konteks)) x.status = 'beda';
    } catch { x.status = 'gagal'; }
  };
  const antre = [...list]; await Promise.all(Array.from({ length: 4 }, async () => { while (antre.length) await satu(antre.shift()); }));
  const out = [], t = list.filter(x => x.status === 'tidak-ada'), b = list.filter(x => x.status === 'beda');
  if (t.length) out.push({ id: 'doi-a', abai: false, tingkat: 'sedang', judul: 'DOI tidak terdaftar', uraian: 'Rujukan karangan AI sering memakai DOI yang tidak pernah ada. Pastikan dulu bukan salah ketik.', kutipan: t.map(x => x.doi) });
  if (b.length) out.push({ id: 'doi-b', abai: false, tingkat: 'sedang', judul: 'DOI mengarah ke tulisan lain', uraian: 'Judul yang terdaftar untuk DOI ini tidak cocok dengan rujukan yang ditulis.', kutipan: b.map(x => `${x.doi} sebenarnya: “${x.judul}”`) });
  return out;
}

export function status(temuan) {
  const a = temuan.filter(t => !t.abai);
  return a.some(t => t.tingkat === 'kuat') ? ['Ada jejak langsung', 'bad'] : a.some(t => t.tingkat === 'sedang') ? ['Perlu ditanyakan', 'warn'] : ['Tidak ada jejak', 'plain'];
}
