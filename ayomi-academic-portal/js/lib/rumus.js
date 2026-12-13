// Pengurai ekspresi matematika yang aman (tanpa eval): mengubah teks seperti
// "sin(2pi x) + x^2/3" menjadi fungsi JavaScript murni. Hanya angka, variabel yang
// diizinkan, operator + - * / ^, kurung, konstanta pi/e, dan fungsi matematika.
const FN = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, exp: Math.exp, ln: Math.log, log: Math.log10,
  sqrt: Math.sqrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, sign: Math.sign, round: Math.round,
  min: Math.min, max: Math.max, pow: Math.pow, atan2: Math.atan2
};
const KONST = { pi: Math.PI, e: Math.E };
const ada = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function token(s) {
  const t = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
      if (s[j] === 'e' && /[-+0-9]/.test(s[j + 1] || '') && /[0-9]/.test(s[j + 1] === '-' || s[j + 1] === '+' ? s[j + 2] || '' : s[j + 1])) { j += 2; while (j < s.length && /[0-9]/.test(s[j])) j++; }
      const v = Number(s.slice(i, j)); if (!isFinite(v)) throw new Error(`Angka "${s.slice(i, j)}" tidak valid`); t.push({ k: 'n', v }); i = j; continue; }
    if (/[a-zA-Z_]/.test(c)) { let j = i; while (j < s.length && /[a-zA-Z_0-9]/.test(s[j])) j++; t.push({ k: 'id', v: s.slice(i, j).toLowerCase() }); i = j; continue; }
    if ('+-*/^(),'.includes(c)) { t.push({ k: c }); i++; continue; }
    if (c === '·' || c === '×') { t.push({ k: '*' }); i++; continue; }
    throw new Error(`Karakter "${c}" tidak dikenal`);
  }
  return t;
}

/** compile("x^2 + y", ["x","y"]) → { f(x,y), error } */
export function compile(teks, vars = ['x']) {
  try {
    if (!String(teks || '').trim()) throw new Error('Ekspresi kosong');
    if (String(teks).length > 300) throw new Error('Ekspresi terlalu panjang');
    const t = token(String(teks)); let p = 0;
    const lihat = () => t[p], ambil = k => { const x = t[p]; if (!x || (k && x.k !== k)) throw new Error(k ? `Diharapkan "${k}"` : 'Ekspresi terpotong'); p++; return x; };
    const awalFaktor = x => x && (x.k === 'n' || x.k === 'id' || x.k === '(');
    function expr() { let a = term(); while (lihat() && (lihat().k === '+' || lihat().k === '-')) { const o = ambil().k, b = term(), l = a; a = o === '+' ? v => l(v) + b(v) : v => l(v) - b(v); } return a; }
    function term() {
      let a = unary();
      for (;;) {
        const x = lihat();
        if (x && (x.k === '*' || x.k === '/')) { ambil(); const b = unary(), l = a; a = x.k === '*' ? v => l(v) * b(v) : v => l(v) / b(v); }
        else if (awalFaktor(x)) { const b = pangkat(), l = a; a = v => l(v) * b(v); } // perkalian tersirat: 2x, 2pi, x(y+1)
        else return a;
      }
    }
    function unary() { const x = lihat(); if (x && x.k === '-') { ambil(); const a = unary(); return v => -a(v); } if (x && x.k === '+') { ambil(); return unary(); } return pangkat(); }
    function pangkat() { const a = atom(); if (lihat() && lihat().k === '^') { ambil(); const b = unary(); return v => Math.pow(a(v), b(v)); } return a; }
    function atom() {
      const x = ambil();
      if (x.k === 'n') { const c = x.v; return () => c; }
      if (x.k === '(') { const a = expr(); ambil(')'); return a; }
      if (x.k === 'id') {
        if (ada(FN, x.v) && lihat() && lihat().k === '(') {
          ambil('('); const args = [expr()]; while (lihat() && lihat().k === ',') { ambil(); args.push(expr()); } ambil(')');
          const g = FN[x.v]; return args.length === 1 ? (a => v => g(a(v)))(args[0]) : v => g(...args.map(a => a(v)));
        }
        const i = vars.indexOf(x.v); if (i >= 0) return v => v[i];
        if (ada(KONST, x.v)) { const c = KONST[x.v]; return () => c; }
        throw new Error(ada(FN, x.v) ? `Fungsi ${x.v} perlu tanda kurung` : `Nama "${x.v}" tidak dikenal. Variabel yang boleh: ${vars.join(', ')}`);
      }
      throw new Error(`Tanda "${x.k}" tidak pada tempatnya`);
    }
    const root = expr(); if (p < t.length) throw new Error(`Ada sisa "${t[p].k === 'id' || t[p].k === 'n' ? t[p].v : t[p].k}" yang tidak terbaca`);
    const f = (...a) => root(a);
    return { f, error: null };
  } catch (e) { return { f: null, error: e.message }; }
}
