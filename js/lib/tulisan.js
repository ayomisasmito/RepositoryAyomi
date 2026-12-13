// Teks tulisan matematika: paragraf, subjudul "## ", rumus $...$ dan $$...$$ (KaTeX, dimuat bila perlu)
import { esc } from './dom.js';

const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
let janji = null;
export function muatKatex() {
  if (window.katex) return Promise.resolve(window.katex);
  if (janji) return janji;
  janji = new Promise(res => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = KATEX + 'katex.min.css'; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = KATEX + 'katex.min.js'; s.async = true;
    s.onload = () => res(window.katex || null); s.onerror = () => res(null); document.head.appendChild(s);
    setTimeout(() => res(window.katex || null), 8000);
  });
  return janji;
}
/** span rumus; teks mentah tampil dulu, lalu diganti KaTeX bila berhasil dimuat */
export const texHTML = (tex, display = false) => `<span class="tex${display ? ' tex-blok' : ''}" data-tex="${esc(tex)}"${display ? ' data-display="1"' : ''}>${esc(tex)}</span>`;
export async function renderTex(root) {
  const el = [...root.querySelectorAll('[data-tex]:not([data-tex-ok])')]; if (!el.length) return;
  const k = await muatKatex(); if (!k) return;
  el.forEach(e => { try { k.render(e.dataset.tex, e, { throwOnError: false, displayMode: e.dataset.display === '1', trust: false, maxSize: 20, maxExpand: 300, strict: 'ignore' }); e.dataset.texOk = '1'; } catch { /* biarkan teks mentah */ } });
}
// format sebaris: $rumus$, **tebal**, *miring*, `kode`, [teks](https://tautan)
const unesc = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
function format(t) {
  return esc(t)
    .replace(/`([^`\n]{1,200})`/g, '<code>$1</code>')
    .replace(/\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]{1,500})\)/g, (_, a, u) => `<a href="${esc(unesc(u))}" target="_blank" rel="noopener">${a}</a>`)
    .replace(/\*\*([^*\n]{1,300})\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*\w])\*([^*\n]{1,300})\*(?!\w)/g, '$1<i>$2</i>');
}
export function sebaris(t) {
  return String(t || '').split(/(\$[^$\n]{1,300}\$)/g).map(seg => /^\$[^$\n]+\$$/.test(seg) ? texHTML(seg.slice(1, -1)) : format(seg)).join('');
}
/** teks isi tulisan → HTML aman */
export function isiHTML(teks) {
  return String(teks || '').replace(/\r/g, '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => {
    const blok = p.match(/^\$\$([\s\S]+)\$\$$/); if (blok) return `<div class="tex-wadah">${texHTML(blok[1].trim(), true)}</div>`;
    if (p.startsWith('## ')) return `<h3>${sebaris(p.slice(3))}</h3>`;
    if (/^[-•] /m.test(p) && p.split('\n').every(l => /^[-•] /.test(l))) return `<ul>${p.split('\n').map(l => `<li>${sebaris(l.slice(2))}</li>`).join('')}</ul>`;
    return `<p>${sebaris(p).replace(/\n/g, '<br>')}</p>`;
  }).join('');
}
