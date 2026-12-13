// Artikel bergaya blog: isi tersusun dari blok (paragraf, subjudul, rumus, gambar model, foto, kutipan, daftar, pemisah)
import { esc, safeUrl } from '../lib/dom.js';
import { sebaris, texHTML, isiHTML } from '../lib/tulisan.js';
import { JENIS, paramBawaan } from './galeri.js';

export const BLOK = {
  paragraf: { label: 'Paragraf', ic: 'file' },
  subjudul: { label: 'Subjudul', ic: 'filter' },
  rumus: { label: 'Rumus', ic: 'sigma' },
  model: { label: 'Gambar model', ic: 'wave' },
  foto: { label: 'Foto / gambar', ic: 'eye' },
  kutipan: { label: 'Kutipan', ic: 'msg' },
  daftar: { label: 'Daftar', ic: 'clipboard' },
  pemisah: { label: 'Pemisah', ic: 'chevL' }
};
export const blokBaru = t => ({ t, ...(t === 'model' ? { gambar: 'fungsi', param: paramBawaan('fungsi'), ket: '' } : t === 'foto' ? { url: '', ket: '' } : t === 'rumus' ? { tex: '' } : t === 'daftar' ? { teks: '', urut: false } : t === 'pemisah' ? {} : { teks: '' }) });

/** isi teks lama (paragraf, ## subjudul, $$rumus$$, daftar "- ") → blok */
export function blokDariIsi(isi) {
  return String(isi || '').replace(/\r/g, '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).map(p => {
    const m = p.match(/^\$\$([\s\S]+)\$\$$/); if (m) return { t: 'rumus', tex: m[1].trim() };
    if (p.startsWith('## ')) return { t: 'subjudul', teks: p.slice(3).trim() };
    if (p.startsWith('> ')) return { t: 'kutipan', teks: p.replace(/^> ?/gm, '') };
    const ls = p.split('\n');
    if (ls.every(l => /^[-•] /.test(l))) return { t: 'daftar', teks: ls.map(l => l.slice(2)).join('\n'), urut: false };
    if (ls.every(l => /^\d+[.)] /.test(l))) return { t: 'daftar', teks: ls.map(l => l.replace(/^\d+[.)] /, '')).join('\n'), urut: true };
    return { t: 'paragraf', teks: p };
  });
}
/** blok → teks sederhana (cadangan kolom isi & hitung waktu baca) */
export const teksDariBlok = bl => (bl || []).map(b => b.t === 'subjudul' ? '## ' + b.teks : b.t === 'rumus' ? `$$${b.tex}$$` : b.t === 'daftar' ? String(b.teks || '').split('\n').filter(Boolean).map((l, i) => (b.urut ? `${i + 1}. ` : '- ') + l).join('\n')
  : b.t === 'kutipan' ? String(b.teks || '').split('\n').map(l => '> ' + l).join('\n') : b.t === 'paragraf' ? b.teks : '').filter(Boolean).join('\n\n');

export function waktuBaca(p) {
  const kata = (p.blok && p.blok.length ? teksDariBlok(p.blok) : p.isi || '').split(/\s+/).filter(Boolean).length + String(p.ringkas || '').split(/\s+/).length;
  return Math.max(1, Math.round(kata / 200));
}

/** HTML isi artikel + daftar kanvas model yang perlu digambar */
export function isiArtikel(p, idDasar = p.id || 'x') {
  const gambar = [];
  if (!p.blok || !p.blok.length) return { html: isiHTML(p.isi), gambar };
  const html = p.blok.map((b, i) => {
    switch (b.t) {
      case 'paragraf': return String(b.teks || '').trim() ? `<p>${sebaris(b.teks).replace(/\n/g, '<br>')}</p>` : '';
      case 'subjudul': return b.teks ? `<h3 id="${esc(idDasar)}-s${i}">${sebaris(b.teks)}</h3>` : '';
      case 'rumus': return b.tex ? `<div class="tex-wadah">${texHTML(b.tex, true)}</div>` : '';
      case 'kutipan': return b.teks ? `<blockquote>${sebaris(b.teks).replace(/\n/g, '<br>')}</blockquote>` : '';
      case 'daftar': { const ls = String(b.teks || '').split('\n').map(x => x.trim()).filter(Boolean); if (!ls.length) return ''; const tg = b.urut ? 'ol' : 'ul'; return `<${tg}>${ls.map(l => `<li>${sebaris(l)}</li>`).join('')}</${tg}>`; }
      case 'pemisah': return '<hr class="pemisah">';
      case 'foto': { const u = safeUrl(b.url); return u ? `<figure class="art-fig"><img src="${esc(u)}" alt="${esc(b.ket || '')}" loading="lazy">${b.ket ? `<figcaption>${sebaris(b.ket)}</figcaption>` : ''}</figure>` : ''; }
      case 'model': { if (!JENIS[b.gambar] || b.gambar === 'gambar') return ''; const id = `${idDasar}-b${i}`; gambar.push({ id, gambar: b.gambar, param: b.param || {}, judul: b.ket || JENIS[b.gambar].label });
        return `<figure class="art-fig"><div class="gcanvas"><canvas data-pos="${esc(id)}" data-rasio="0.56" role="img" aria-label="${esc(b.ket || JENIS[b.gambar].label)}"></canvas></div>${b.ket ? `<figcaption>${sebaris(b.ket)}</figcaption>` : ''}</figure>`; }
      default: return '';
    }
  }).join('');
  return { html, gambar };
}
