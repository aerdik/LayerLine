// Küçük DOM yardımcıları, ikonlar, bildirim, iletişim kutuları, alttan kayan sayfalar.
import { ICONS } from './icons.js';
// null/undefined/false çocuklar ekranda "null" yazısı olarak görünmesin (koşullu düğmeler için)
if (typeof Element !== 'undefined' && !Element.prototype.__llSafe) {
  const keep = a => a.filter(x => x !== null && x !== undefined && x !== false);
  for (const P of [Element.prototype, DocumentFragment.prototype]) for (const k of ['append', 'prepend', 'replaceChildren', 'before', 'after', 'replaceWith']) {
    const orig = P[k]; if (typeof orig !== 'function') continue;
    P[k] = function (...a) { return orig.apply(this, keep(a)); };
  }
  Element.prototype.__llSafe = true;
}

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function icon(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic ' + cls); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICONS[name] || ICONS.dot;
  return s;
}

export function btn(label, onclick, { icon: ic, cls = '', title, id, disabled } = {}) {
  const b = h('button', { class: 'btn ' + cls, type: 'button', title: title || (ic && !label ? undefined : undefined), 'aria-label': title || label || ic, id, disabled }, ic ? icon(ic) : null, label ? h('span', {}, label) : null);
  if (onclick) b.addEventListener('click', onclick);
  return b;
}
export function iconBtn(ic, title, onclick, cls = '') { return btn('', onclick, { icon: ic, title, cls: 'icon ' + cls }); }

let toastTimer = null;
export function toast(msg, { ms = 2400, kind = '', action = null } = {}) {
  let t = $('#toast');
  if (!t) { t = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
  t.className = 'show ' + kind + (action ? ' act' : ''); t.textContent = msg;
  // İsteğe bağlı düğme (ör. "Geri al"): basınca bildirim kapanır, iş yapılır
  if (action) t.append(h('button', { type: 'button', class: 'toast-act', id: action.id || 'toast-act', onclick: () => { clearTimeout(toastTimer); t.className = ''; action.fn(); } }, action.label));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, action ? Math.max(ms, 7000) : ms);
}

// Uygulama içi onay kutusu (sistem confirm'ü kullanılmaz)
export function confirmBox(title, text, { ok = 'Tamam', cancel = 'Vazgeç', danger = false } = {}) {
  return new Promise(resolve => {
    const close = v => { wrap.remove(); resolve(v); };
    const wrap = h('div', { class: 'modal-wrap', onclick: e => { if (e.target === wrap) close(false); } },
      h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
        h('h3', {}, title), text ? h('p', {}, text) : null,
        h('div', { class: 'row end' }, btn(cancel, () => close(false), { cls: 'ghost' }), btn(ok, () => close(true), { cls: danger ? 'danger' : 'primary' }))));
    document.body.append(wrap);
    wrap.querySelector('.primary, .danger')?.focus();
  });
}
export function promptBox(title, value = '', { ok = 'Kaydet', placeholder = '' } = {}) {
  return new Promise(resolve => {
    const inp = h('input', { type: 'text', value, placeholder, class: 'inp' });
    const close = v => { wrap.remove(); resolve(v); };
    const wrap = h('div', { class: 'modal-wrap', onclick: e => { if (e.target === wrap) close(null); } },
      h('form', { class: 'modal', onsubmit: e => { e.preventDefault(); close(inp.value.trim()); } },
        h('h3', {}, title), inp,
        h('div', { class: 'row end' }, btn('Vazgeç', () => close(null), { cls: 'ghost' }), h('button', { class: 'btn primary', type: 'submit' }, ok))));
    document.body.append(wrap);
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  });
}

// Alttan kayan / sağdan açılan sayfa
// Çalışma alanını kaplayan paneller açılıp kapanınca ve boyu değişince editöre haber verilir;
// editör fotoğrafı/tasarımı panelin kapatmadığı alana sığdırır (görüntü hep tam görünür).
const notifySheet = () => window.dispatchEvent(new CustomEvent('layerline:sheet'));
export function sheet({ title, body, onClose, cls = '', full = false }) {
  let ro = null; const covers = /\bed-sheet\b/.test(cls);
  const close = () => { wrap.classList.remove('open'); ro?.disconnect(); setTimeout(() => { wrap.remove(); if (covers) notifySheet(); }, 220); if (covers) setTimeout(notifySheet, 0); onClose && onClose(); document.removeEventListener('keydown', esc); };
  const esc = e => { if (e.key === 'Escape') close(); };
  const wrap = h('div', { class: 'sheet-wrap ' + cls, onclick: e => { if (e.target === wrap) close(); } },
    h('section', { class: 'sheet' + (full ? ' full' : ''), role: 'dialog', 'aria-label': title },
      h('header', { class: 'sheet-h' }, h('div', { class: 'grab' }), h('h2', {}, title), iconBtn('x', 'Kapat', () => close())),
      h('div', { class: 'sheet-b' }, body)));
  document.body.append(wrap);
  // en-boy oranlı çizim sahneleri: oran CSS'e aktarılır ki sahne ekrana sığarken şekli bozulmasın
  for (const el of wrap.querySelectorAll('.sheet-b > * > .adv-stage')) el.parentElement.classList.add('has-stage');
  for (const el of wrap.querySelectorAll('.draw-stage')) { const m = /([\d.]+)\s*\/\s*([\d.]+)/.exec(el.style.aspectRatio || ''); if (m && +m[2]) el.style.setProperty('--ar', String(+m[1] / +m[2])); }
  requestAnimationFrame(() => wrap.classList.add('open'));
  document.addEventListener('keydown', esc);
  if (covers) {
    setTimeout(notifySheet, 240); // açılış kayması bitince
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => { if (wrap.classList.contains('open')) notifySheet(); }); ro.observe(wrap.firstChild); }
  }
  return { close, el: wrap };
}

// Kaydırıcı + sayı kutusu
export function slider({ label, value, min, max, step = 1, unit = '', onInput, onChange, fmt }) {
  const out = h('input', { type: 'number', class: 'num', value: round(value, step), min, max, step, inputmode: 'decimal', 'aria-label': label });
  const r = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  const show = v => fmt ? fmt(v) : v;
  r.addEventListener('input', () => { out.value = round(+r.value, step); onInput && onInput(+r.value); });
  r.addEventListener('change', () => onChange && onChange(+r.value));
  out.addEventListener('change', () => { const v = Math.min(max, Math.max(min, +out.value || 0)); r.value = v; out.value = round(v, step); onInput && onInput(v); onChange && onChange(v); });
  void show;
  return h('label', { class: 'slider' }, h('span', { class: 'lbl' }, label), r, h('span', { class: 'numw' }, out, unit ? h('small', {}, unit) : null));
}
function round(v, step) { const d = String(step).includes('.') ? String(step).split('.')[1].length : 0; return Number(v).toFixed(d); }

export function toggle(label, checked, onChange, { id } = {}) {
  const i = h('input', { type: 'checkbox', checked: !!checked, role: 'switch', id });
  i.addEventListener('change', () => onChange(i.checked));
  return h('label', { class: 'toggle' }, h('span', {}, label), i, h('span', { class: 'sw' }));
}

export function segmented(options, value, onChange, { cls = '' } = {}) {
  const wrap = h('div', { class: 'seg ' + cls, role: 'radiogroup' });
  const render = v => {
    wrap.replaceChildren(...options.map(o => {
      const b = h('button', { type: 'button', class: o.value === v ? 'on' : '', role: 'radio', 'aria-checked': String(o.value === v), title: o.title || o.label }, o.icon ? icon(o.icon) : null, o.label && !o.iconOnly ? h('span', {}, o.label) : null);
      b.addEventListener('click', () => { render(o.value); onChange(o.value); });
      return b;
    }));
  };
  render(value);
  return wrap;
}

// Damlalık: editör açıkken tuvalden renk almayı sağlayan işlev (editör kaydeder)
let eyedropFn = null;
export function setEyedropper(fn) { eyedropFn = fn; }
export const hasEyedropper = () => !!eyedropFn;

export function colorField(label, value, onInput, onChange, { swatches = [] } = {}) {
  // Şablon renkleri saydamlık içerebilir (#rrggbbaa): renk seçici 6 haneyi düzenler, saydamlık korunur
  value = String(value || '#000000');
  const alpha = /^#[0-9a-f]{8}$/i.test(value) ? value.slice(7) : '';
  const base = value.slice(0, 7);
  const out = v => v + alpha;
  const c = h('input', { type: 'color', value: base, 'aria-label': label });
  const hex = h('input', { type: 'text', class: 'hex', value: base, maxlength: 7, spellcheck: 'false', 'aria-label': label + ' kodu' });
  c.addEventListener('input', () => { hex.value = c.value; onInput(out(c.value)); });
  c.addEventListener('change', () => onChange && onChange(out(c.value)));
  hex.addEventListener('change', () => {
    let v = hex.value.trim(); if (!v.startsWith('#')) v = '#' + v;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) { if (v.length === 4) v = '#' + v.slice(1).split('').map(x => x + x).join(''); c.value = v.toLowerCase(); hex.value = c.value; onInput(out(c.value)); onChange && onChange(out(c.value)); }
    else hex.value = c.value;
  });
  const sw = swatches.length ? h('div', { class: 'swatches' }, swatches.map(s => { const b = h('button', { type: 'button', class: 'swatch', style: { background: s }, title: s, 'aria-label': s }); b.addEventListener('click', () => { c.value = s; hex.value = s; onInput(out(s)); onChange && onChange(out(s)); }); return b; })) : null;
  const pick = eyedropFn ? iconBtn('eyedrop', 'Tuvalden renk al', async () => { const fn = eyedropFn; if (!fn) return; const v = await fn().catch(() => null); if (!v) return; c.value = v; hex.value = v; onInput(out(v)); onChange && onChange(out(v)); }) : null;
  if (pick) pick.classList.add('eyedrop-btn');
  return h('div', { class: 'color-field' }, h('span', { class: 'lbl' }, label), h('div', { class: 'row' }, c, hex, pick, alpha ? h('span', { class: 'tiny' }, '%' + Math.round(parseInt(alpha, 16) / 2.55)) : null), sw);
}

export function field(label, input) { return h('label', { class: 'field' }, h('span', { class: 'lbl' }, label), input); }

export function pickFiles({ accept = 'image/*', multiple = false } = {}) {
  return new Promise(resolve => {
    const i = h('input', { type: 'file', accept, multiple, style: { position: 'fixed', left: '-9999px' } });
    i.addEventListener('change', () => { resolve([...i.files]); i.remove(); });
    // iOS: iptal olayı her zaman gelmez; odak geri gelince boşsa kapat
    window.addEventListener('focus', () => setTimeout(() => { if (!i.files?.length) { i.remove(); resolve([]); } }, 1500), { once: true });
    document.body.append(i); i.click();
  });
}

export function flash(el) { if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); el.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
