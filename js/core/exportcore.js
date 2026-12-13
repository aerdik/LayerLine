// Dışa aktarmanın saf (DOM'suz) parçaları: boyut, parça, filigran yerleşimi, keskinleştirme, dosya adı.
import { safeFileName } from './util.js';

export const EXPORT_DEFAULTS = {
  format: 'jpeg', quality: 0.9, width: null, // null = tuval genişliği (0.9 neden: igout.js IG_JPEG açıklaması)
  sharpen: { on: true, amount: 0.45 }, // "Ekran için: Standart" (outsharp.js)
  // yüksek kaliteli hat (exportpipe.js): doğrusal ışıkta küçültme, aşamalı JPEG, renk örnekleme, boyut sınırı, ZIP
  linear: false, progressive: true, chroma: '444', maxBytes: 0, zip: false,
  watermark: { on: false, kind: 'text', text: 'ÖNİZLEME', assetId: null, pos: 'tile', size: 0.22, opacity: 0.35, color: '#ffffff' },
  split: true, caption: '', nameTemplate: '{ad}_{sira}', copyright: false, toDrive: false,
};

// Müşterili işte, kullanıcı adı değiştirmediyse dosya adı müşteri ve tarihle başlasın
export const CLIENT_NAME_TEMPLATE = '{musteri}_{ad}_{tarih}_{sira}';
export function nameTemplateFor(opt, hasClient) {
  if (opt.nameTouched) return opt.nameTemplate || '{ad}_{sira}';
  if (hasClient && (!opt.nameTemplate || opt.nameTemplate === '{ad}_{sira}')) return CLIENT_NAME_TEMPLATE;
  if (!hasClient && opt.nameTemplate === CLIENT_NAME_TEMPLATE) return '{ad}_{sira}';
  return opt.nameTemplate || '{ad}_{sira}';
}

// Hazır çıkış ayarları: tek dokunuşla boyut, biçim, kalite, netlik ve filigran.
// width: 'ig' (Instagram 1080, parçalıysa sütun×1080), 'orig' ya da en fazla piksel genişliği
export const BUILTIN_PRESETS = [
  { id: 'ig', name: 'Instagram gönderi', icon: 'feed', opt: { width: 'ig', format: 'jpeg', quality: 0.9, chroma: '444', progressive: true, sharpen: { on: true, amount: 0.45 }, watermark: { on: false } } },
  // Instagram en yüksek: kayıpsız PNG, tek kayıplı sıkıştırmayı Instagram yapar
  { id: 'igmax', name: 'Instagram en yüksek (PNG)', icon: 'sparkle', opt: { width: 'ig', format: 'png', sharpen: { on: true, amount: 0.45 }, watermark: { on: false } } },
  { id: 'proof', name: 'Müşteri onayı', icon: 'watermark', opt: { width: 720, format: 'jpeg', quality: 0.8, sharpen: { on: false }, watermark: { on: true, kind: 'text', text: 'ÖNİZLEME', pos: 'tile', opacity: 0.35, size: 0.22 } } },
  { id: 'max', name: 'En yüksek kalite', icon: 'sparkle', opt: { width: 'orig', format: 'jpeg', quality: 1, sharpen: { on: false }, watermark: { on: false } } },
  { id: 'web', name: 'İlan sitesi / web', icon: 'home', opt: { width: 1600, format: 'jpeg', quality: 0.85, sharpen: { on: true, amount: 0.25 }, watermark: { on: false }, copyright: true } },
  { id: 'wa', name: 'WhatsApp hızlı', icon: 'phone', opt: { width: 1280, format: 'jpeg', quality: 0.82, sharpen: { on: true, amount: 0.3 }, watermark: { on: false } } },
  { id: 'png', name: 'Saydam PNG', icon: 'layers', opt: { width: 'orig', format: 'png', sharpen: { on: false }, watermark: { on: false } } },
];

// Ayarı mevcut seçeneklerin üstüne uygular; kayıtlı ayardaki açıklama ve filigran logosu korunur
export function applyPreset(opt, preset, { docW, cols = 1, split = false } = {}) {
  const p = preset.opt || {};
  const out = { ...opt, ...p, sharpen: { ...opt.sharpen, ...(p.sharpen || {}) }, watermark: { ...opt.watermark, ...(p.watermark || {}) } };
  if (p.watermark && !p.watermark.assetId) out.watermark.assetId = opt.watermark?.assetId ?? null;
  const ig = split && cols > 1 ? 1080 * cols : 1080;
  let w = p.width;
  if (w === 'ig') w = ig; else if (w === 'orig' || w == null) w = p.width == null ? opt.width : docW;
  out.width = Math.max(16, Math.min(docW || w, Math.round(w)));
  out.caption = opt.caption; out.split = opt.split;
  if (out.format === 'png') out.copyright = false;
  return out;
}

export function presetMatches(opt, preset, ctx) {
  const a = applyPreset(opt, preset, ctx);
  return a.width === opt.width && a.format === opt.format && (a.format === 'png' || Math.abs(a.quality - opt.quality) < 0.005) && !!a.watermark.on === !!opt.watermark.on && !!a.sharpen.on === !!opt.sharpen.on;
}

export function outputSize(doc, width) {
  const w = Math.max(16, Math.round(width || doc.w));
  return { w, h: Math.max(16, Math.round((w * doc.h) / doc.w)) };
}

export function splitRects(w, h, parts) {
  const out = [];
  if (parts <= 1) return [{ x: 0, y: 0, w, h }];
  const pw = w / parts;
  for (let i = 0; i < parts; i++) {
    const x0 = Math.round(i * pw), x1 = Math.round((i + 1) * pw);
    out.push({ x: x0, y: 0, w: x1 - x0, h });
  }
  return out;
}

// pos: tl,tc,tr,ml,c,mr,bl,bc,br — size: kısa kenarın oranı
export function watermarkRect(W, H, pos, size, aspect) {
  const base = Math.min(W, H) * size;
  let w = aspect >= 1 ? base * aspect : base, h = aspect >= 1 ? base : base / aspect;
  if (w > W * 0.95) { w = W * 0.95; h = w / aspect; }
  const m = Math.min(W, H) * 0.04;
  const col = pos[1] === 'l' ? 0 : pos[1] === 'r' ? 2 : 1;
  const row = pos[0] === 't' ? 0 : pos[0] === 'b' ? 2 : 1;
  const p = pos === 'c' ? { col: 1, row: 1 } : { col, row };
  const x = p.col === 0 ? m : p.col === 2 ? W - w - m : (W - w) / 2;
  const y = p.row === 0 ? m : p.row === 2 ? H - h - m : (H - h) / 2;
  return { x, y, w, h };
}
export const WM_POSITIONS = ['tl', 'tc', 'tr', 'ml', 'c', 'mr', 'bl', 'bc', 'br'];

export function tileGrid(W, H, w, h, gap = 0.6) {
  const out = [];
  const sx = w * (1 + gap), sy = h * (1 + gap * 1.6);
  let row = 0;
  for (let y = -h / 2; y < H + h; y += sy, row++) for (let x = (row % 2 ? -sx / 2 : 0) - w / 2; x < W + w; x += sx) out.push({ x, y, w, h });
  return out;
}

export function fileNames(template, name, count, ext, date = new Date(), vars = {}) {
  const ad = safeFileName(name);
  const tarih = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  return Array.from({ length: count }, (_, i) => {
    const sira = count === 1 ? '' : String(i + 1).padStart(2, '0');
    const s = (template || '{ad}_{sira}').replace(/\{ad\}/g, ad).replace(/\{musteri\}/g, safeFileName(vars.musteri || '')).replace(/\{tarih\}/g, tarih).replace(/\{sira\}/g, sira);
    const clean = s.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/[-_]{2,}/g, '_').replace(/^[-_]+|[-_]+$/g, '');
    return `${clean || ad}.${ext}`;
  });
}

// Keskinleştirme (unsharp mask, 3x3 yaklaşık bulanıklık), Instagram sıkıştırmasına karşı hafif netlik.
export function unsharp(data, w, h, amount = 0.35) {
  if (amount <= 0) return data;
  const src = new Uint8ClampedArray(data);
  const idx = (x, y) => (y * w + x) * 4;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = idx(x, y);
      for (let c = 0; c < 3; c++) {
        const blur = (src[idx(x - 1, y - 1) + c] + 2 * src[idx(x, y - 1) + c] + src[idx(x + 1, y - 1) + c]
          + 2 * src[idx(x - 1, y) + c] + 4 * src[i + c] + 2 * src[idx(x + 1, y) + c]
          + src[idx(x - 1, y + 1) + c] + 2 * src[idx(x, y + 1) + c] + src[idx(x + 1, y + 1) + c]) / 16;
        const v = src[i + c] + (src[i + c] - blur) * amount * 2;
        data[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
    }
  }
  return data;
}

export function captionTrim(s) { return String(s || '').replace(/\r/g, '').slice(0, 2200); }

// Onay görselinin alt bandındaki yazı: "v2 · 12.12.2026 · Onay bekliyor"
export function proofLabelText({ version = '', date = new Date(), note = 'Onay bekliyor', client = '' } = {}) {
  const d = date instanceof Date ? date : new Date(date);
  const ds = isNaN(d) ? '' : `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
  return [String(version || '').trim(), String(client || '').trim(), ds, String(note || '').trim()].filter(Boolean).join(' · ').slice(0, 120);
}
