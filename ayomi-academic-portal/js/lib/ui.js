// Komponen UI bersama: toast, dialog/laci, konfirmasi, keadaan kosong, formulir
import { esc } from './dom.js';
import { icon } from './icons.js';

/* ---------- toast ---------- */
let wrap;
export function toast(msg, type = 'ok') {
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toasts'; wrap.setAttribute('role', 'status'); wrap.setAttribute('aria-live', 'polite'); document.body.appendChild(wrap); }
  const t = document.createElement('div'); t.className = 'toast ' + type;
  t.innerHTML = icon(type === 'bad' ? 'bad' : type === 'info' ? 'info' : 'ok') + `<div>${esc(msg)}</div>`;
  wrap.appendChild(t); setTimeout(() => t.remove(), type === 'bad' ? 6500 : 3800);
}
// Pesan galat yang ramah: tidak membocorkan detail teknis berlebihan
export function gagal(err, pesan = 'Terjadi kesalahan.') {
  console.error(err);
  let m = (err && (err.message || err.error_description)) || '';
  if (/JWT|session|not authenticated/i.test(m)) m = 'Sesi masuk berakhir. Silakan masuk lagi.';
  else if (/row-level security|permission denied/i.test(m)) m = 'Akses ditolak. Pastikan Anda masuk sebagai dosen.';
  else if (/Failed to fetch|NetworkError/i.test(m)) m = 'Koneksi terputus. Periksa internet lalu coba lagi.';
  else if (/conflicting key value violates exclusion|exclusion constraint/i.test(m)) m = 'Waktu itu bentrok dengan bimbingan lain yang sudah disetujui.';
  else if (/does not exist|schema cache|Could not find/i.test(m)) m = 'Struktur database belum diperbarui — jalankan migrasi_v7.sql.';
  else if (m.length > 160) m = m.slice(0, 160) + '…';
  toast(m ? `${pesan} ${m}` : pesan, 'bad');
}

/* ---------- dialog & laci ---------- */
let stack = [];
document.addEventListener('keydown', e => {
  const top = stack[stack.length - 1]; if (!top) return;
  if (e.key === 'Escape') { e.preventDefault(); top.close(); }
  if (e.key === 'Tab') {
    const f = [...top.el.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null);
    if (!f.length) return; const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
});
/**
 * openDialog({title, body, foot, wide, drawer, onMount, onClose}) → {el, body, close}
 * body/foot: string HTML
 */
export function openDialog({ title, body = '', foot = '', wide = false, drawer = false, onMount, onClose, label }) {
  const prev = document.activeElement;
  const ov = document.createElement('div'); ov.className = 'overlay' + (drawer ? ' drawer' : '');
  const tid = 'dlg' + Math.random().toString(36).slice(2, 7);
  ov.innerHTML = `<div class="dialog${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="${tid}">
    <div class="dialog-head"><h2 id="${tid}" style="font-size:18px">${esc(title)}</h2>
      <button class="iconbtn" data-close aria-label="Tutup">${icon('x')}</button></div>
    <div class="dialog-body">${body}</div>${foot ? `<div class="dialog-foot">${foot}</div>` : ''}</div>`;
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const api = {
    el: ov, body: ov.querySelector('.dialog-body'),
    close() {
      if (!ov.isConnected) return; ov.remove(); stack = stack.filter(x => x !== api);
      if (!stack.length) document.body.style.overflow = '';
      onClose && onClose(); if (prev && prev.focus) prev.focus();
    }
  };
  stack.push(api);
  ov.addEventListener('mousedown', e => { if (e.target === ov) api.close(); });
  ov.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => api.close()));
  onMount && onMount(api);
  const first = ov.querySelector('.dialog-body input:not([type=hidden]),.dialog-body select,.dialog-body textarea') || ov.querySelector('[data-close]');
  setTimeout(() => first && first.focus(), 30);
  return api;
}
export function confirmDialog(text, { title = 'Konfirmasi', ok = 'Lanjutkan', danger = false, detail = '' } = {}) {
  return new Promise(res => {
    let done = false;
    const d = openDialog({
      title, body: `<p>${esc(text)}</p>${detail ? `<p class="muted small mt-8">${esc(detail)}</p>` : ''}`,
      foot: `<button class="btn ghost" data-close>Batal</button><button class="btn ${danger ? 'danger' : ''}" data-ok>${esc(ok)}</button>`,
      onClose: () => { if (!done) res(false); }
    });
    d.el.querySelector('[data-ok]').onclick = () => { done = true; d.close(); res(true); };
  });
}

/* ---------- formulir deklaratif ----------
   fields: [{name,label,type,value,options:[[v,l]],hint,full,required,placeholder,min,max,step,rows,html}] */
export function fieldHTML(f) {
  if (f.type === 'html') return `<div class="${f.full ? 'full' : ''}">${f.html}</div>`;
  const id = 'f_' + f.name, req = f.required ? ' required' : '', ph = f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : '';
  const v = f.value ?? '';
  let ctl;
  if (f.type === 'select') ctl = `<select id="${id}" name="${f.name}"${req}>${(f.options || []).map(([a, b]) => `<option value="${esc(a)}"${String(a) === String(v) ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
  else if (f.type === 'textarea') ctl = `<textarea id="${id}" name="${f.name}" rows="${f.rows || 4}"${req}${ph}>${esc(v)}</textarea>`;
  else if (f.type === 'checkbox') return `<div class="${f.full ? 'full' : ''}"><label class="check"><input type="checkbox" id="${id}" name="${f.name}"${v ? ' checked' : ''}> ${esc(f.label)}</label>${f.hint ? `<div class="hint small muted mt-8">${esc(f.hint)}</div>` : ''}</div>`;
  else ctl = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(v)}"${req}${ph}${f.min != null ? ` min="${f.min}"` : ''}${f.max != null ? ` max="${f.max}"` : ''}${f.step != null ? ` step="${f.step}"` : ''}${f.accept ? ` accept="${f.accept}"` : ''}${f.auto ? ` autocomplete="${f.auto}"` : ''}>`;
  return `<div class="field${f.full ? ' full' : ''}" data-f="${f.name}"><label for="${id}">${esc(f.label)}${f.required ? '' : f.optional ? ' <span class="muted">(opsional)</span>' : ''}</label>${ctl}${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}<div class="err" hidden></div></div>`;
}
export const formHTML = fields => `<div class="form-grid">${fields.map(fieldHTML).join('')}</div>`;
export function readForm(root) {
  const o = {};
  root.querySelectorAll('[name]').forEach(el => {
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'file') o[el.name] = el.files && el.files[0] || null;
    else o[el.name] = typeof el.value === 'string' ? el.value.trim() : el.value;
  });
  return o;
}
export function setErr(root, name, msg) {
  const w = root.querySelector(`[data-f="${name}"]`); if (!w) return;
  const e = w.querySelector('.err'), c = w.querySelector('input,select,textarea');
  if (e) { e.textContent = msg || ''; e.hidden = !msg; } if (c) c.setAttribute('aria-invalid', msg ? 'true' : 'false');
}
export const clearErr = root => root.querySelectorAll('.field .err').forEach(e => { e.hidden = true; e.textContent = ''; e.previousElementSibling; e.parentElement.querySelector('input,select,textarea')?.setAttribute('aria-invalid', 'false'); });
/**
 * openForm({title, fields | body, submit, drawer, wide, onMount(api), validate(v,api)→{name:msg}, onSubmit(v,api) async → true to close})
 */
export function openForm(o) {
  const api = openDialog({
    title: o.title, drawer: o.drawer !== false, wide: o.wide,
    body: `<form novalidate>${o.intro ? `<div class="notice mb">${icon('info')}<div>${o.intro}</div></div><div style="height:14px"></div>` : ''}${o.body ?? formHTML(o.fields || [])}<button type="submit" hidden></button></form>`,
    foot: `${o.extraFoot || ''}<button class="btn ghost" type="button" data-close>Batal</button><button class="btn" type="button" data-submit>${esc(o.submit || 'Simpan')}</button>`,
    onMount: a => { o.onMount && o.onMount(a); }
  });
  const form = api.el.querySelector('form'), btn = api.el.querySelector('[data-submit]');
  const go = async e => {
    e && e.preventDefault(); clearErr(form);
    const v = o.collect ? o.collect(form, api) : readForm(form);
    if (o.validate) { const errs = o.validate(v, api) || {}; const ks = Object.keys(errs).filter(k => errs[k]);
      if (ks.length) { ks.forEach(k => setErr(form, k, errs[k])); const f = form.querySelector('[aria-invalid="true"]'); f && f.focus(); if (errs._) toast(errs._, 'bad'); return; } }
    btn.disabled = true; const t = btn.textContent; btn.textContent = 'Menyimpan…';
    try { const r = await o.onSubmit(v, api); if (r !== false) api.close(); }
    finally { if (btn.isConnected) { btn.disabled = false; btn.textContent = t; } }
  };
  form.addEventListener('submit', go); btn.addEventListener('click', go);
  return api;
}

/* ---------- potongan tampilan ---------- */
export const empty = ({ ic = 'info', title, text = '', action = '' }) =>
  `<div class="empty"><div class="em-ico">${icon(ic)}</div><b>${esc(title)}</b>${text ? `<p>${text}</p>` : ''}${action}</div>`;
export const skeleton = (n = 3) => `<div class="list">${Array.from({ length: n }, () => `<div class="row"><div class="main-col"><div class="skel" style="height:14px;width:55%"></div><div class="skel mt-8" style="height:12px;width:35%"></div></div></div>`).join('')}</div>`;
export const notice = (html, type = 'info') => `<div class="notice ${type}">${icon(type === 'warn' ? 'alert' : type === 'bad' ? 'bad' : type === 'ok' ? 'ok' : 'info')}<div>${html}</div></div>`;
export const panel = (title, body, { more = '', flush = false, id = '', actions = '' } = {}) =>
  `<section class="panel"${id ? ` id="${id}"` : ''}>${title ? `<div class="panel-head"><h3>${esc(title)}</h3>${actions || more}</div>` : ''}<div class="panel-body${flush ? ' flush' : ''}">${body}</div></section>`;
export const stat = (k, v, { d = '', ic = 'info', accent = false, href = '' } = {}) => {
  const tag = href ? 'a' : 'div';
  return `<${tag} class="panel stat${accent ? ' accent' : ''}"${href ? ` href="${href}"` : ''}><span class="ico">${icon(ic)}</span><span class="k">${esc(k)}</span><span class="v">${v}</span>${d ? `<span class="d">${d}</span>` : ''}</${tag}>`;
};
export function swatchHTML(name, value, palet) {
  return `<div class="swatches" data-swatch="${name}">${palet.map(c => `<button type="button" class="swatch" style="background:${c}" data-c="${c}" aria-pressed="${String(c).toLowerCase() === String(value || '').toLowerCase()}" aria-label="Warna ${c}"></button>`).join('')}<input type="hidden" name="${name}" value="${esc(value || palet[0])}"></div>`;
}
export function bindSwatch(root) {
  root.querySelectorAll('[data-swatch]').forEach(box => box.addEventListener('click', e => {
    const b = e.target.closest('.swatch'); if (!b) return;
    box.querySelectorAll('.swatch').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    box.querySelector('input').value = b.dataset.c;
  }));
}
