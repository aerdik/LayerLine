// Belge modeli: bir çalışma = tuval + katman listesi. Orijinal fotoğraflar asla
// değişmez; katmanlar yalnızca onlara referans verir ve ayarları saklar (bozmadan düzenleme).
import { uid, clone, clamp } from './util.js';
import { transformWarp } from './warp.js'; // perspektifli katmanın düzlemi tuvalle birlikte kayar

export const DOC_VERSION = 1;

export const SIZE_PRESETS = [
  { id: 'post45', label: 'Gönderi 4:5', w: 1080, h: 1350, note: 'Instagram akışı' },
  { id: 'post11', label: 'Kare 1:1', w: 1080, h: 1080, note: 'Instagram kare' },
  { id: 'post34', label: 'Gönderi 3:4', w: 1080, h: 1440, note: 'Yeni profil ızgarası' },
  { id: 'story', label: 'Story 9:16', w: 1080, h: 1920, note: 'Story ve reels kapağı' },
  { id: 'carousel3', label: 'Carousel 3 parça', w: 3240, h: 1350, note: '3 × 1080×1350' },
  { id: 'profile', label: 'Profil fotoğrafı', w: 1080, h: 1080, note: 'Yuvarlak kırpılır', circle: true },
  { id: 'highlight', label: 'Öne çıkan kapağı', w: 1080, h: 1920, note: 'Ortadaki daire görünür', circleCenter: true },
  { id: 'logo', label: 'Logo tuvali', w: 2000, h: 2000, note: 'Logo ve ikon' },
  // Diğer platformlar (group: hangi sekmede görüneceği)
  { id: 'tiktok', label: 'TikTok kapak', w: 1080, h: 1920, note: 'TikTok video ve foto modu', group: 'tiktok' },
  { id: 'tiktok-photo', label: 'TikTok foto 3:4', w: 1080, h: 1440, note: 'Foto modu kaydırmalı', group: 'tiktok' },
  { id: 'tiktok-profile', label: 'TikTok profil', w: 1080, h: 1080, note: 'Yuvarlak kırpılır', circle: true, group: 'tiktok' },
  { id: 'yt-thumb', label: 'YouTube kapak', w: 1280, h: 720, note: 'Video küçük resmi 16:9', group: 'youtube' },
  { id: 'yt-shorts', label: 'YouTube Shorts', w: 1080, h: 1920, note: 'Shorts kapağı 9:16', group: 'youtube' },
  { id: 'yt-banner', label: 'YouTube kanal kapağı', w: 2560, h: 1440, note: 'Ortadaki 1546×423 her cihazda görünür', group: 'youtube', safe: { w: 1546, h: 423 } },
  { id: 'yt-profile', label: 'YouTube profil', w: 800, h: 800, note: 'Yuvarlak kırpılır', circle: true, group: 'youtube' },
  { id: 'yt-post', label: 'YouTube topluluk', w: 1080, h: 1080, note: 'Topluluk gönderisi', group: 'youtube' },
  { id: 'fb-post', label: 'Facebook gönderi', w: 1080, h: 1350, note: 'Akış 4:5', group: 'facebook' },
  { id: 'fb-cover', label: 'Facebook kapak', w: 1640, h: 624, note: 'Sayfa kapağı (telefonda kenarlar kesilir)', group: 'facebook', safe: { w: 1230, h: 624 } },
  { id: 'fb-event', label: 'Facebook etkinlik', w: 1920, h: 1005, note: 'Etkinlik kapağı', group: 'facebook' },
  { id: 'fb-link', label: 'Facebook bağlantı', w: 1200, h: 630, note: 'Paylaşılan bağlantı görseli', group: 'facebook' },
  { id: 'li-post', label: 'LinkedIn gönderi', w: 1200, h: 1500, note: 'Akış 4:5', group: 'linkedin' },
  { id: 'li-link', label: 'LinkedIn yatay', w: 1200, h: 627, note: 'Bağlantı ve duyuru', group: 'linkedin' },
  { id: 'li-banner', label: 'LinkedIn kapak', w: 1584, h: 396, note: 'Profil arka planı', group: 'linkedin' },
  { id: 'x-post', label: 'X gönderi', w: 1600, h: 900, note: 'Akış 16:9', group: 'x' },
  { id: 'x-header', label: 'X kapak', w: 1500, h: 500, note: 'Profil üst görseli', group: 'x' },
  { id: 'pin', label: 'Pinterest pin', w: 1000, h: 1500, note: 'Pin 2:3', group: 'pinterest' },
  { id: 'pin-square', label: 'Pinterest kare', w: 1000, h: 1000, note: 'Kare pin', group: 'pinterest' },
  { id: 'wa-status', label: 'WhatsApp durum', w: 1080, h: 1920, note: 'Durum 9:16', group: 'diger' },
  { id: 'wa-profile', label: 'WhatsApp profil', w: 640, h: 640, note: 'İşletme profil resmi', circle: true, group: 'diger' },
  { id: 'gbp', label: 'Google işletme', w: 1200, h: 900, note: 'Haritalar ve işletme profili 4:3', group: 'diger' },
  { id: 'listing', label: 'İlan sitesi fotoğrafı', w: 1600, h: 1200, note: 'Sahibinden, Emlakjet gibi 4:3', group: 'diger' },
  { id: 'wide', label: 'Ekran 16:9', w: 1920, h: 1080, note: 'Sunum, TV ekranı, web', group: 'diger' },
  { id: 'web-banner', label: 'Web afişi', w: 1920, h: 600, note: 'Site üst görseli', group: 'diger' },
  { id: 'mail-header', label: 'E-posta başlığı', w: 1200, h: 400, note: 'Bülten üst görseli', group: 'diger' },
];
export const PRESET_GROUPS = [
  { id: 'instagram', label: 'Instagram', icon: 'instagram' }, { id: 'tiktok', label: 'TikTok', icon: 'tiktok' }, { id: 'youtube', label: 'YouTube', icon: 'youtube' },
  { id: 'facebook', label: 'Facebook', icon: 'facebook' }, { id: 'linkedin', label: 'LinkedIn', icon: null }, { id: 'x', label: 'X', icon: 'x' },
  { id: 'pinterest', label: 'Pinterest', icon: 'pinterest' }, { id: 'diger', label: 'Diğer', icon: null },
];
export const presetGroup = p => p.group || 'instagram';

export const WORKSPACES = [
  { id: 'post', label: 'Gönderi tasarım', desc: 'Yazı, logo, şekil ve fotoğrafla gönderi', size: 'post45', ready: true },
  { id: 'photo', label: 'Fotoğraf düzenleme', desc: 'Fotoğrafı aç, düzenle, kaydet', size: 'photo', ready: true },
  { id: 'carousel', label: 'Bölünmüş carousel', desc: '2-10 parça, kaydırınca devam eden tasarım', size: 'carousel3', ready: true },
  { id: 'grid', label: 'Profil ızgarası', desc: 'Ayrı gönderiler profilde tek resim olur', size: null, ready: true },
  { id: 'story', label: 'Story', desc: 'Dikey story ve reels kapağı', size: 'story', ready: true },
  { id: 'logo', label: 'Logo tasarımı', desc: 'Sıfırdan logo ve ikon', size: 'logo', ready: true },
  { id: 'batch', label: 'Toplu düzenleme', desc: '20 fotoğrafı tek tuşla', size: null, ready: true },
  { id: 'draw', label: 'Çizim', desc: 'Kalem ve fırçalarla çizim', size: 'post45', ready: true },
  { id: 'night', label: 'Gece stüdyosu', desc: 'Gündüzü geceye çevir, ışıkları yak', size: null, ready: true },
];

export const MAX_DOC_SIDE = 10800; // 10 parçalı carousel (10 × 1080)
export const MAX_DOC_AREA = 16e6;   // iPhone Safari tuval sınırı
export function sanitizeSize(w, h) {
  let W = clamp(Math.round(Number(w) || 1080), 16, MAX_DOC_SIDE), H = clamp(Math.round(Number(h) || 1350), 16, MAX_DOC_SIDE);
  if (W * H > MAX_DOC_AREA) { const k = Math.sqrt(MAX_DOC_AREA / (W * H)); W = Math.floor(W * k); H = Math.floor(H * k); }
  return { w: W, h: H };
}

export function createDoc({ w = 1080, h = 1350, name = 'Yeni çalışma', workspace = 'post', bg = '#ffffff', preset = null } = {}) {
  const s = sanitizeSize(w, h);
  const now = Date.now();
  return {
    v: DOC_VERSION,
    id: uid('doc'),
    name,
    workspace,
    preset,
    w: s.w,
    h: s.h,
    bg: { color: bg, transparent: false },
    layers: [],
    clientId: null, // 2. adım: müşteri kartı
    createdAt: now,
    updatedAt: now,
  };
}

const BASE = () => ({
  id: uid('ly'),
  name: '',
  x: 0, y: 0, w: 100, h: 100, // x,y = merkez
  rot: 0,
  opacity: 1,
  blend: 'normal',
  visible: true,
  locked: false,
  flipX: false,
  flipY: false,
  effects: [], // 4. adım: gölge, yansıma, parlama
});

export function fitRect(srcW, srcH, boxW, boxH, mode = 'cover') {
  const s = mode === 'cover' ? Math.max(boxW / srcW, boxH / srcH) : Math.min(boxW / srcW, boxH / srcH);
  return { w: srcW * s, h: srcH * s };
}

export function createImageLayer(doc, { assetId, natW, natH, name = 'Fotoğraf', fit = 'cover', type = 'image' }) {
  const L = { ...BASE(), type, name, assetId, natW, natH, crop: { x: 0, y: 0, w: 1, h: 1 }, adjust: {} };
  const r = type === 'logo'
    ? fitRect(natW, natH, doc.w * 0.35, doc.h * 0.2, 'contain')
    : fitRect(natW, natH, doc.w, doc.h, fit);
  L.w = r.w; L.h = r.h; L.x = doc.w / 2; L.y = doc.h / 2;
  return L;
}

export function createLogoLayer(doc, opts) {
  return createImageLayer(doc, { ...opts, type: 'logo', name: opts.name || 'Logo' });
}

export const DEFAULT_TEXT = {
  text: 'Yazınızı buraya yazın',
  font: 'Montserrat',
  weight: 700,
  italic: false,
  size: 72,
  lineHeight: 1.15,
  tracking: 0, // em'in binde biri
  align: 'center',
  upper: false,
  fill: { type: 'solid', color: '#ffffff', color2: '#ffcc00', angle: 90 },
  stroke: { on: false, color: '#000000', width: 4 },
  shadow: { on: false, color: '#000000', blur: 12, dx: 0, dy: 4, opacity: 0.5 },
};

export function createTextLayer(doc, props = {}) {
  const base = clone(DEFAULT_TEXT);
  const L = { ...BASE(), type: 'text', name: 'Yazı', ...base, ...props };
  // kısa yol: color verildiyse dolgu rengi olur (eskiden yok sayılıyordu)
  if (typeof props.color === 'string' && !props.fill) { L.fill = { ...base.fill, color: props.color }; delete L.color; }
  L.size = props.size || Math.round(Math.min(doc.w, doc.h) * 0.07);
  L.w = props.w || Math.round(doc.w * 0.8);
  L.h = Math.round(L.size * L.lineHeight);
  L.x = props.x ?? doc.w / 2;
  L.y = props.y ?? doc.h / 2;
  return L;
}

export const SHAPES = [
  { id: 'rect', label: 'Dikdörtgen' },
  { id: 'ellipse', label: 'Elips' },
  { id: 'line', label: 'Çizgi' },
  { id: 'triangle', label: 'Üçgen' },
  { id: 'star', label: 'Yıldız' },
  { id: 'arrow', label: 'Ok' },
];

export function createShapeLayer(doc, kind = 'rect', props = {}) {
  const m = Math.min(doc.w, doc.h);
  const L = {
    ...BASE(), type: 'shape', kind,
    name: (SHAPES.find(s => s.id === kind) || SHAPES[0]).label,
    fill: { on: kind !== 'line', type: 'solid', color: '#e8a33d', color2: '#d9482b', angle: 90 },
    stroke: { on: kind === 'line', color: '#ffffff', width: kind === 'line' ? Math.max(4, Math.round(m * 0.008)) : 6 },
    radius: 0,
    points: 5,
    ...props,
  };
  L.w = props.w || Math.round(m * (kind === 'line' ? 0.6 : 0.4));
  L.h = props.h || (kind === 'line' ? Math.max(8, L.stroke.width) : Math.round(m * 0.4));
  L.x = props.x ?? doc.w / 2; L.y = props.y ?? doc.h / 2;
  return L;
}

// ——— Katman işlemleri (belgeyi yerinde değiştirir) ———
export function findLayer(doc, id) { return doc.layers.find(l => l.id === id) || null; }
export function layerIndex(doc, id) { return doc.layers.findIndex(l => l.id === id); }

export function uniqueName(doc, base) {
  const names = new Set(doc.layers.map(l => l.name));
  if (!names.has(base)) return base;
  let i = 2; while (names.has(`${base} ${i}`)) i++;
  return `${base} ${i}`;
}

export function addLayer(doc, layer, index = doc.layers.length) {
  layer.name = uniqueName(doc, layer.name || 'Katman');
  doc.layers.splice(clamp(index, 0, doc.layers.length), 0, layer);
  touch(doc);
  return layer;
}
export function removeLayer(doc, id) {
  const i = layerIndex(doc, id);
  if (i >= 0) { doc.layers.splice(i, 1); touch(doc); }
  return i;
}
export function updateLayer(doc, id, patch) {
  const l = findLayer(doc, id);
  if (!l) return null;
  for (const [k, v] of Object.entries(patch)) {
    // adjust her zaman bütün olarak gelir (sıfırlanan ayar listeden düşer); birleştirirsek eski değer geri kalırdı
    if (k !== 'adjust' && v && typeof v === 'object' && !Array.isArray(v) && l[k] && typeof l[k] === 'object') l[k] = { ...l[k], ...v };
    else l[k] = v;
  }
  touch(doc);
  return l;
}
// Sırayı değiştir: index 0 = en altta.
export function moveLayer(doc, id, toIndex) {
  const i = layerIndex(doc, id);
  if (i < 0) return;
  const [l] = doc.layers.splice(i, 1);
  doc.layers.splice(clamp(toIndex, 0, doc.layers.length), 0, l);
  touch(doc);
}
export function duplicateLayer(doc, id) {
  const l = findLayer(doc, id);
  if (!l) return null;
  const c = clone(l);
  c.id = uid('ly');
  c.name = uniqueName(doc, l.name.replace(/ kopya( \d+)?$/, '') + ' kopya');
  c.x += Math.round(doc.w * 0.02); c.y += Math.round(doc.w * 0.02);
  doc.layers.splice(layerIndex(doc, id) + 1, 0, c);
  touch(doc);
  return c;
}
export function touch(doc) { doc.updatedAt = Date.now(); }

export function assetIdsOf(doc) {
  return [...new Set(doc.layers.filter(l => l.assetId).map(l => l.assetId))];
}

// Tuvali yeniden boyutla: içerik merkeze göre kayar, ölçeklenmez.
export function resizeCanvas(doc, w, h, { scaleContent = false, anchor = 'center' } = {}) {
  const s = sanitizeSize(w, h);
  const dx = anchor === 'left' ? 0 : (s.w - doc.w) / 2, dy = anchor === 'left' ? 0 : (s.h - doc.h) / 2;
  const k = Math.min(s.w / doc.w, s.h / doc.h);
  for (const l of doc.layers) {
    if (scaleContent) {
      l.x = s.w / 2 + (l.x - doc.w / 2) * k; l.y = s.h / 2 + (l.y - doc.h / 2) * k;
      l.w *= k; l.h *= k; if (l.type === 'text') l.size *= k;
      if (l.warp) l.warp = transformWarp(l.warp, (x, y) => [s.w / 2 + (x - doc.w / 2) * k, s.h / 2 + (y - doc.h / 2) * k]);
    } else { l.x += dx; l.y += dy; if (l.warp) l.warp = transformWarp(l.warp, (x, y) => [x + dx, y + dy]); }
  }
  doc.w = s.w; doc.h = s.h; touch(doc);
}

// Eski kayıtları yeni sürüme taşı (güncellemede veri bozulmasın).
export function migrateDoc(d) {
  if (!d || typeof d !== 'object') throw new Error('Geçersiz çalışma');
  const doc = clone(d);
  doc.v = doc.v || 1;
  doc.layers = Array.isArray(doc.layers) ? doc.layers : [];
  doc.bg = doc.bg || { color: '#ffffff', transparent: false };
  if (doc.clientId === undefined) doc.clientId = null;
  if (doc.templateId === undefined) doc.templateId = null;
  if (doc.fields === undefined) doc.fields = null;
  if (doc.bgRole === undefined) doc.bgRole = null;
  if (doc.caption === undefined) doc.caption = '';
  for (const l of doc.layers) {
    if (l.effects === undefined) l.effects = [];
    if (l.flipY === undefined) l.flipY = false;
    if (l.blend === undefined) l.blend = 'normal';
    if ((l.type === 'image' || l.type === 'logo') && !l.crop) l.crop = { x: 0, y: 0, w: 1, h: 1 };
  }
  doc.v = DOC_VERSION;
  return doc;
}

// Konu kopyası (yazı konunun arkasında): kopya katman, kaynak fotoğrafın yerini, kırpmasını ve düzenlemesini izler.
// Fotoğraf değiştirilirse (başka görsel konursa) eski konu yanlış durur: o zaman gizlenir.
export const FOLLOW_KEYS = ['x', 'y', 'w', 'h', 'rot', 'flipX', 'flipY', 'crop', 'fit', 'adjust'];
export function syncFollowers(doc) {
  let changed = false;
  for (const L of doc.layers) {
    if (!L.follow) continue;
    const S = doc.layers.find(l => l.id === L.follow); if (!S) continue;
    if (L.followAsset && S.assetId !== L.followAsset) { if (L.visible) { L.visible = false; changed = true; } continue; }
    for (const k of FOLLOW_KEYS) {
      const v = S[k];
      if (v === undefined) continue;
      const same = v && typeof v === 'object' ? JSON.stringify(v) === JSON.stringify(L[k]) : v === L[k];
      if (!same) { L[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v; changed = true; }
    }
  }
  return changed;
}
