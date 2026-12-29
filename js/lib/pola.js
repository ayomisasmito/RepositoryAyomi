// Skor pola AI: seberapa mirip gaya sebuah tulisan berbahasa Indonesia dengan gaya khas teks AI (0–100%).
// Ini ukuran kemiripan gaya, BUKAN peluang bahwa teks ditulis AI. Dihitung di peramban, tanpa mengirim teks.
// Ambang [manusia, AI] diambil dari perbandingan abstrak jurnal & Wikipedia Indonesia sebelum 2022 dengan contoh teks AI.

export const hitungKata = t => (t.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) || []).length;
/** sambung baris yang terpotong di tengah kalimat (umum pada PDF) */
export const rapikanBaris = t => t.split('\n').map(s => s.trim()).reduce((a, s) => { const z = a.length - 1;
  if (z >= 0 && s && a[z].length >= 50 && !/[.!?:;]["”’)]?$/.test(a[z])) a[z] = a[z].endsWith('-') && /^\p{Ll}/u.test(s) ? a[z].slice(0, -1) + s : a[z] + ' ' + s; else a.push(s); return a; }, []).join('\n');
export const kalimatDari = t => t.replace(/\b(dkk|et al|hlm|hal|dll|dsb|dr|prof|no|vol|pp|p)\./gi, '$1').split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => hitungKata(s) >= 4);

const SAMBUNG = /^(?:selain itu|oleh (?:karena|sebab) itu|dengan demikian|dengan begitu|namun(?: demikian)?|lebih (?:lanjut|jauh)|sementara itu|di sisi lain|pada akhirnya|secara keseluruhan|secara umum|meski(?:pun)? (?:demikian|begitu)|dalam (?:konteks ini|praktiknya)|sebagai (?:contoh|ilustrasi)|pertama|kedua|ketiga|sayangnya|menariknya|artinya|kesimpulannya)\b/i;
const DIKSI = /\b(?:signifikan|efektif|efisien|optimal|komprehensif|holistik|berkelanjutan|inklusif|strategis|krusial|fundamental|kompleks|relevan|mendalam|potensi|tantangan|peluang|penting|kesadaran|komitmen|kolaborasi|landasan|fondasi|bijak|adaptif|transformasi|dinamika)\b/gi;
const UMUM = /\b(?:dapat|menjadi|merupakan)\b/gi;
const SUSUNAN = /\btidak hanya\b.{3,140}\b(?:tetapi|tapi|melainkan|namun) juga\b|\b(?:bukan|lebih dari) sekadar\b|\b(?:memainkan|memegang|memiliki) peran(?:an)? (?:penting|krusial|strategis|besar)\b|\bpenting (?:untuk|bagi) (?:dicatat|diingat|dipahami|memahami)\b|\bdi era \p{L}+|\bdapat disimpulkan bahwa\b|\bmembuka peluang\b|\bseiring (?:dengan )?(?:perkembangan|bertambahnya|berkembangnya)\b|\bmulai dari\b.{3,80}\bhingga\b/giu;
const TIGA = /[^,]+, [^,]{2,40},? (?:dan|serta|hingga) \p{L}+/u;

const n = (t, re) => (t.match(re) || []).length;
const skala = (x, [a, b]) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const MIN = 150;

/** skorPola(teks) → {persen, tingkat, faktor:[{nama, nilai, bobot, ket}], kalimat:[{teks, alasan, baru}]} atau {alasan} bila tidak bisa dinilai */
export function skorPola(teks) {
  const rapi = rapikanBaris(teks), kal = kalimatDari(rapi), utuh = kal.join(' '), kata = hitungKata(utuh);
  if (kata < MIN || kal.length < 8) return { alasan: `Skor butuh minimal ${MIN} kata dan 8 kalimat.` };
  if (n(utuh, /\b(?:yang|dan|di|dengan|untuk|pada|dalam|adalah)\b/gi) / kata < 0.05) return { alasan: 'Skor hanya tersedia untuk tulisan berbahasa Indonesia.' };
  const p = kal.map(hitungKata), rata = p.reduce((a, b) => a + b, 0) / p.length, cv = Math.sqrt(p.reduce((a, b) => a + (b - rata) ** 2, 0) / p.length) / rata;
  const bagian = f => kal.filter(f).length / kal.length, pct = x => Math.round(x * 100) + '%', des = x => x.toFixed(1).replace('.', ',');
  const sambung = bagian(s => SAMBUNG.test(s)), diksi = n(utuh, DIKSI) / kata * 100, umum = n(utuh, UMUM) / kata * 100, susun = kal.reduce((a, s) => a + n(s, SUSUNAN), 0) / kata * 1000, rinci = bagian(s => /\d/.test(s));
  const faktor = [
    ['Panjang kalimat seragam', skala(cv, [0.42, 0.2]), 25, `variasi ${pct(cv)}, biasanya sekitar 44% pada tulisan manusia`],
    ['Kalimat diawali kata sambung', skala(sambung, [0.08, 0.3]), 20, `${pct(sambung)} kalimat, misalnya “Selain itu” atau “Dengan demikian”`],
    ['Kata-kata umum bernada positif', skala(diksi, [0.7, 2.6]), 20, `${des(diksi)} per 100 kata, misalnya “signifikan” atau “komprehensif”`],
    ['Banyak “dapat”, “menjadi”, “merupakan”', skala(umum, [1.2, 3]), 15, `${des(umum)} per 100 kata`],
    ['Susunan kalimat khas AI', skala(susun, [0, 8]), 10, `${des(susun)} per 1.000 kata, misalnya “tidak hanya … tetapi juga”`],
    ['Sedikit angka dan rincian', skala(rinci, [0.2, 0]), 10, `${pct(rinci)} kalimat memuat angka atau tahun`]
  ].map(([nama, nilai, bobot, ket]) => ({ nama, nilai, bobot, ket }));
  const persen = Math.round(faktor.reduce((a, f) => a + f.nilai * f.bobot, 0));
  const kalimat = rapi.split('\n').flatMap(b => kalimatDari(b).map((teks, i) => { const alasan = [];
    if (SAMBUNG.test(teks)) alasan.push('kata sambung di awal'); const d = n(teks, DIKSI), u = n(teks, UMUM);
    if (d) alasan.push('kata umum bernada positif'); if (n(teks, SUSUNAN)) alasan.push('susunan khas AI', 'susunan khas AI'); if (u) alasan.push('dapat/menjadi/merupakan'); if (TIGA.test(teks)) alasan.push('daftar tiga hal');
    return { teks, baru: i === 0, alasan: [...new Set(alasan)], kena: alasan.length >= 2 && !/\d/.test(teks) }; }));
  return { persen, tingkat: persen >= 60 ? 'tinggi' : persen >= 35 ? 'sedang' : 'rendah', faktor, kalimat, ditandai: kalimat.filter(k => k.kena).length };
}
