// Bölünmüş tasarım: kaydırmalı carousel (2-10 parça) ve profil ızgarası (3 sütun, 1-3 satır ayrı gönderi).
import { clamp } from './util.js';

export const TILE_RATIOS = { '45': { w: 1080, h: 1350, label: '4:5' }, '11': { w: 1080, h: 1080, label: '1:1' }, '34': { w: 1080, h: 1440, label: '3:4' } };
export const MAX_AREA = 16e6; // iPhone Safari tuval sınırının altında kal

// Belge ölçüsü: tile genişliği gerekirse küçülür (alan sınırı)
export function splitSize({ cols = 3, rows = 1, ratio = '45' } = {}) {
  cols = clamp(Math.round(cols), 1, 10); rows = clamp(Math.round(rows), 1, 3);
  const r = TILE_RATIOS[ratio] || TILE_RATIOS['45'];
  let tw = r.w, th = r.h;
  const area = cols * rows * tw * th;
  if (area > MAX_AREA) { const k = Math.sqrt(MAX_AREA / area); tw = Math.floor(tw * k); th = Math.floor(r.h / r.w * tw); }
  return { w: cols * tw, h: rows * th, tw, th, cols, rows };
}

// Geniş fotoğraf (panorama) için önerilen parça sayısı
export function autoPartsFor(imgW, imgH, ratio = '45') {
  const r = TILE_RATIOS[ratio] || TILE_RATIOS['45'];
  return clamp(Math.round((imgW / imgH) / (r.w / r.h)), 2, 10);
}

// Belgenin bölünme şekli. split alanı yoksa en-boy oranından tahmin edilir (eski çalışmalar).
export function splitSpec(doc) {
  const s = doc && doc.split;
  // Profilde kesintisiz yapboz: parçalar kırpma payı kadar üst üste biner (bkz. profilegrid.js)
  if (s && s.fit === 'visible' && s.cols >= 1 && s.rows >= 1 && TILE_RATIOS[s.ratio]) {
    const g = fitSpecGeom(doc.w, doc.h, s);
    if (g) return { cols: s.cols, rows: s.rows, mode: s.mode || 'grid', fit: g };
  }
  const fits = s && s.ratio && TILE_RATIOS[s.ratio] ? Math.abs((doc.w / s.cols) / (doc.h / s.rows) - TILE_RATIOS[s.ratio].w / TILE_RATIOS[s.ratio].h) < 0.02 : true;
  if (s && fits && s.cols >= 1 && s.rows >= 1 && (s.cols > 1 || s.rows > 1)) return { cols: s.cols, rows: s.rows, mode: s.mode || (s.rows > 1 ? 'grid' : 'swipe') };
  const r = doc.w / doc.h;
  for (const pr of [0.8, 1, 0.75]) {
    const n = r / pr;
    if (n >= 1.9 && Math.abs(n - Math.round(n)) < 0.02) return { cols: Math.round(n), rows: 1, mode: 'swipe' };
  }
  return { cols: 1, rows: 1, mode: 'single' };
}
export const tileCount = spec => spec.cols * spec.rows;

// Profil ızgarası 3:4 gösterir: 4:5 / 1:1 gönderinin yanları görünmez. Kesintisiz yapbozda parça başlangıçları
// görünen genişlik (vw) kadar aralıklı, her parça tam gönderi genişliğinde (tw): komşu parçalar 2·kenar payı kadar örtüşür.
export const GRID_ASPECT = 3 / 4;
export function fitSpecGeom(W, H, s) {
  const r = TILE_RATIOS[s.ratio]; if (!r) return null;
  const th = H / s.rows, tw = th * r.w / r.h, vw = Math.min(tw, th * GRID_ASPECT), m = (tw - vw) / 2;
  if (m < 0.5 || Math.abs(W - (s.cols * vw + 2 * m)) > 2) return null;
  return { step: vw / W, tile: tw / W, m: m / W };
}

// Parça dikdörtgenleri. index: soldan sağa, yukarıdan aşağı okuma sırası.
// post: paylaşım sırası. Profil ızgarasında en yeni gönderi sol üstte göründüğü için ters sırayla paylaşılır.
export function splitTiles(W, H, spec) {
  const out = [];
  const n = tileCount(spec);
  for (let r = 0; r < spec.rows; r++) for (let c = 0; c < spec.cols; c++) {
    let x0 = Math.round((c * W) / spec.cols), x1 = Math.round(((c + 1) * W) / spec.cols);
    if (spec.fit) { x0 = Math.round(c * spec.fit.step * W); x1 = c === spec.cols - 1 ? W : Math.min(W, x0 + Math.round(spec.fit.tile * W)); if (c === spec.cols - 1) x0 = Math.max(0, W - Math.round(spec.fit.tile * W)); }
    const y0 = Math.round((r * H) / spec.rows), y1 = Math.round(((r + 1) * H) / spec.rows);
    const index = r * spec.cols + c;
    out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, row: r, col: c, index, post: spec.mode === 'grid' ? n - index : index + 1 });
  }
  return out;
}

// Profil ızgarasında bir parçanın yeri ve paylaşım sırası için kısa açıklama
export function tileLabel(t, spec) {
  if (spec.mode !== 'grid') return `${t.index + 1}. parça`;
  const col = spec.cols === 3 ? ['sol', 'orta', 'sağ'][t.col] : `${t.col + 1}. sütun`;
  return `${t.post}. paylaş · ${spec.rows > 1 ? `${t.row + 1}. satır ` : ''}${col}`;
}

// Kesim çizgileri (belge koordinatı)
export function splitLines(doc) {
  const spec = splitSpec(doc), lines = [];
  if (spec.fit) { // profilde görünen birleşme yerleri
    for (let i = 1; i < spec.cols; i++) lines.push({ axis: 'x', pos: (spec.fit.m + spec.fit.step * i) * doc.w, label: `Profil kesimi ${i}` });
    for (let i = 1; i < spec.rows; i++) lines.push({ axis: 'y', pos: (doc.h / spec.rows) * i, label: `Satır ${i}` });
    return lines;
  }
  for (let i = 1; i < spec.cols; i++) lines.push({ axis: 'x', pos: (doc.w / spec.cols) * i, label: `Kesim ${i}` });
  for (let i = 1; i < spec.rows; i++) lines.push({ axis: 'y', pos: (doc.h / spec.rows) * i, label: `Satır ${i}` });
  return lines;
}
