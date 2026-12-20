// Beyaz damlalık paneli: fotoğraftaki fona (vesikalığın beyaz/gri arkası, düz zemin) dokun, o zemin komple silinsin.
// Sonuç saydam PNG, kişi önde kalır. "Otomatik ayır" önce kişiyi ayırır; damlalık kalan fon parçalarını temizler.
// Kullanıldığı yerler: editörde fotoğraf katmanı (Beyaz damlalık), müşteri kartında kişinin vesikalığı.
import { h, btn, toast, sheet, slider, segmented } from './dom.js';
import { keyColor, opaqueBounds } from '../core/colorkey.js';
import { downscale } from './assets.js';

const WORK_MAX = 1600;

// src: tuval (fotoğraf ya da daha önce ayrılmış saydam kopya). onSave(canvas) → kaydeder. trim: saydam kenarlar kırpılsın mı
export function openColorKey({ title = 'Beyaz damlalık', src, onSave, trim = false, auto = true } = {}) {
  if (!src) { toast('Fotoğraf açılamadı', { kind: 'bad' }); return null; }
  const work = Math.max(src.width, src.height) > WORK_MAX ? downscale(src, src.width, src.height, WORK_MAX) : copyOf(src);
  const W = work.width, H = work.height;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  const orig = ctx.getImageData(0, 0, W, H);
  let cur = new ImageData(new Uint8ClampedArray(orig.data), W, H);
  const undo = [];
  const opts = { tol: 50, mode: 'connected' };
  const view = h('canvas', { class: 'ck-view', id: 'ck-view', width: W, height: H, 'aria-label': 'Silmek istediğin zemine dokun' });
  const vctx = view.getContext('2d');
  const paint = () => { vctx.clearRect(0, 0, W, H); vctx.putImageData(cur, 0, 0); };
  const info = h('div', { class: 'tiny', id: 'ck-info' }, 'Silmek istediğin zemine dokun. Kişinin arkasındaki fon komple gider; kişi önde kalır.');
  const undoB = btn('Geri al', () => { if (!undo.length) return; cur = undo.pop(); paint(); undoB.disabled = !undo.length; }, { icon: 'undo', cls: 'sm', id: 'ck-undo', disabled: true });
  const push = () => { undo.push(new ImageData(new Uint8ClampedArray(cur.data), W, H)); if (undo.length > 12) undo.shift(); undoB.disabled = false; };

  function tapAt(nx, ny) {
    const x = Math.round(nx * (W - 1)), y = Math.round(ny * (H - 1));
    const before = new ImageData(new Uint8ClampedArray(cur.data), W, H);
    const r = keyColor(cur, { x, y, tol: opts.tol / 100, mode: opts.mode });
    if (!r.removed) { info.textContent = r.color ? 'Burada silinecek düz zemin bulunamadı. Hassasiyeti artırıp tekrar dokunabilirsin.' : 'Burası zaten saydam.'; return 0; }
    undo.push(before); if (undo.length > 12) undo.shift(); undoB.disabled = false;
    paint();
    const pct = Math.round(r.removed / (W * H) * 100);
    info.textContent = `Zemin silindi (%${pct}). Kalan fon parçası varsa ona da dokun.`;
    return r.removed;
  }
  view.addEventListener('pointerdown', e => {
    const b = view.getBoundingClientRect(); if (!b.width) return;
    e.preventDefault();
    tapAt((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
  });

  let autoB = null;
  if (auto) {
    autoB = btn('Otomatik ayır', async () => {
      autoB.disabled = true; const old = info.textContent; info.textContent = 'Kişi ayrılıyor…';
      try {
        const { cutoutEngineReady } = await import('./personcut.js');
        if (!(await cutoutEngineReady())) { info.textContent = 'Otomatik ayırma için önce Ayarlar › Tanıma modelini indir. Damlalık şimdi de çalışır.'; return; }
        const { findSubject, cutoutFull } = await import('./advanced.js');
        const base = copyOf(work); base.getContext('2d').putImageData(orig, 0, 0);
        const pv = downscale(base, W, H, 1024);
        let hint = null;
        try {
          const { aiReady, detect } = await import('../core/ai.js');
          if (aiReady()) { const ps = (await detect(pv, { min: 0.4 }).catch(() => [])).filter(o => o.name === 'person').sort((a, b) => b.w * b.h - a.w * a.h); if (ps[0]) hint = { type: 'tap', nx: ps[0].x + ps[0].w / 2, ny: ps[0].y + ps[0].h * 0.42 }; }
        } catch { /* kişi bulunamazsa asıl konu */ }
        const { subj, m } = await findSubject(pv, hint);
        const out = await cutoutFull(base, subj, m, pv.width, pv.height, 0.3);
        const od = out.getContext('2d').getImageData(0, 0, W, H).data;
        push();
        const d = cur.data;
        for (let i = 0; i < d.length; i += 4) {
          const a = Math.min(d[i + 3], od[i + 3]);
          if (od[i + 3] < 255) { d[i] = od[i]; d[i + 1] = od[i + 1]; d[i + 2] = od[i + 2]; }
          d[i + 3] = a;
        }
        paint(); info.textContent = 'Kişi ayrıldı. Kalan fon parçası varsa damlalıkla dokun.';
      } catch (e) { console.warn(e); info.textContent = old; toast('Otomatik ayırma bu fotoğrafta olmadı; damlalıkla zemine dokun.', { ms: 3000 }); }
      finally { autoB.disabled = false; }
    }, { icon: 'wand', cls: 'sm', id: 'ck-auto' });
  }

  const s = sheet({ title, cls: 'ed-sheet ck-sheet', body: h('div', { class: 'col' },
    h('div', { class: 'ck-stage' }, view), info,
    segmented([{ value: 'connected', label: 'Dokunduğum zemin' }, { value: 'all', label: 'Bu renk her yerde' }], opts.mode, v => { opts.mode = v; }, { cls: 'full' }),
    slider({ label: 'Hassasiyet', value: opts.tol, min: 0, max: 100, unit: '', onInput: v => { opts.tol = v; }, onChange: v => { opts.tol = v; } }),
    h('div', { class: 'tiny' }, 'Hassasiyet artınca fona yakın tonlar da gider. Kişinin beyaz gömleği de gidiyorsa hassasiyeti azalt ve Geri al.'),
    h('div', { class: 'btnrow' }, autoB, undoB,
      btn('Baştan', () => { push(); cur = new ImageData(new Uint8ClampedArray(orig.data), W, H); paint(); info.textContent = 'Fotoğraf ilk hâline döndü.'; }, { icon: 'restore', cls: 'sm', id: 'ck-reset' })),
    h('div', { class: 'row end' },
      btn('Vazgeç', () => s.close(), { cls: 'ghost' }),
      btn('Kaydet', async () => {
        let out = copyOf(work); out.getContext('2d').putImageData(cur, 0, 0);
        if (trim) { const b = opaqueBounds(cur); if (!b) return toast('Fotoğrafta görünür bir şey kalmadı', { kind: 'bad' }); if (b.w < W || b.h < H) { const t = document.createElement('canvas'); t.width = b.w; t.height = b.h; t.getContext('2d').drawImage(out, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h); out = t; } }
        try { await onSave?.(out); s.close(); } catch (e) { toast(e.message || 'Kaydedilemedi', { kind: 'bad' }); }
      }, { icon: 'check', cls: 'primary', id: 'ck-save' }))) });
  paint();
  return { close: () => s.close(), tapAt, el: s.el };
}

function copyOf(src) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0); return c;
}
