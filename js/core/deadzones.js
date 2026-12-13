// Instagram ölü alanları ve kesim göstergeleri. Değerler 1080 genişliğe göre, oranlanır.
// Kaynak: Instagram arayüzünün 2025-2026 yerleşimi (yaklaşık; uygulama sürümüne göre birkaç piksel değişebilir).
import { splitSpec, splitLines } from './split.js';
import { SIZE_PRESETS } from './doc.js';
export const ZONE_NOTE = 'Ölü alanlar yaklaşıktır; Instagram arayüzü sürüme göre birkaç piksel değişebilir.';

export function overlaysFor(doc) {
  const { w, h } = doc;
  const r = w / h;
  const out = { rects: [], lines: [], circles: [] };
  const k = w / 1080;
  // Story / reels (9:16): üstte profil satırı, altta yanıt/alt yazı ve sağda düğmeler.
  if (Math.abs(r - 9 / 16) < 0.01) {
    out.rects.push({ x: 0, y: 0, w, h: 250 * k, label: 'Üst arayüz (profil adı)' });
    out.rects.push({ x: 0, y: h - 340 * k, w, h: 340 * k, label: 'Alt arayüz (yanıt, açıklama)' });
    out.rects.push({ x: w - 140 * k, y: h - 900 * k, w: 140 * k, h: 560 * k, label: /^(tiktok|yt-shorts)/.test(doc.preset || '') ? 'Uygulama düğmeleri' : 'Reels düğmeleri' });
  }
  // 4:5 ve 1:1 gönderi: profil ızgarası 3:4 gösterir, yanlardan kırpar.
  if (r > 0.76 && r <= 1.01 && w <= 1440) {
    const gw = h * 0.75;
    if (gw < w - 1) {
      const side = (w - gw) / 2;
      out.rects.push({ x: 0, y: 0, w: side, h, label: 'Profil ızgarasında kırpılır (3:4)', kind: 'crop' });
      out.rects.push({ x: w - side, y: 0, w: side, h, label: 'Profil ızgarasında kırpılır (3:4)', kind: 'crop' });
    }
  }
  // Carousel: her 1080 (veya yüksekliğin 4:5 oranı) genişlikte kesim çizgisi.
  out.lines.push(...splitLines(doc));
  // Bölünmüş tasarımda profilde görünen parçalar (kapak ya da ızgaranın tamamı) 3:4 kırpılır
  const sp = splitSpec(doc);
  if (sp.fit) { // kesintisiz profil yapbozu: yalnız en dış kenar payları profilde hiç görünmez
    const m = sp.fit.m * w;
    out.rects.push({ x: 0, y: 0, w: m, h, label: 'Profilde görünmez (gönderi açılınca görünür)', kind: 'crop' });
    out.rects.push({ x: w - m, y: 0, w: m, h, label: 'Profilde görünmez (gönderi açılınca görünür)', kind: 'crop' });
  } else if (sp.cols * sp.rows > 1) {
    const tw = w / sp.cols, th = h / sp.rows, gw = th * 0.75;
    if (gw < tw - 1) {
      const side = (tw - gw) / 2;
      const tiles = sp.mode === 'grid' ? sp.cols * sp.rows : 1;
      for (let i = 0; i < tiles; i++) {
        const c = i % sp.cols, rr = Math.floor(i / sp.cols);
        out.rects.push({ x: c * tw, y: rr * th, w: side, h: th, label: 'Profil ızgarasında kırpılır (3:4)', kind: 'crop' });
        out.rects.push({ x: (c + 1) * tw - side, y: rr * th, w: side, h: th, label: 'Profil ızgarasında kırpılır (3:4)', kind: 'crop' });
      }
    }
  }
  const pr = SIZE_PRESETS.find(p => p.id === doc.preset);
  if (pr?.circle) out.circles.push({ cx: w / 2, cy: h / 2, r: Math.min(w, h) / 2, label: 'Profil dairesi' });
  if (pr?.safe && pr.w === w && pr.h === h) {
    // Kapak görsellerinde her cihazda görünen orta alanın dışı
    const sw = pr.safe.w, sh = pr.safe.h, x0 = (w - sw) / 2, y0 = (h - sh) / 2;
    if (y0 > 0) { out.rects.push({ x: 0, y: 0, w, h: y0, label: 'Bazı cihazlarda görünmez', kind: 'crop' }); out.rects.push({ x: 0, y: y0 + sh, w, h: h - y0 - sh, label: 'Bazı cihazlarda görünmez', kind: 'crop' }); }
    if (x0 > 0) { out.rects.push({ x: 0, y: y0, w: x0, h: sh, label: 'Bazı cihazlarda görünmez', kind: 'crop' }); out.rects.push({ x: x0 + sw, y: y0, w: x0, h: sh, label: 'Bazı cihazlarda görünmez', kind: 'crop' }); }
  }
  if (doc.preset === 'highlight') out.circles.push({ cx: w / 2, cy: h / 2, r: w * 0.32, label: 'Öne çıkan dairesi' });
  return out;
}

// Geniş tuval kaç carousel parçasına bölünür? (parça oranı 4:5, 1:1 veya 3:4)
export function carouselParts(doc) {
  const s = splitSpec(doc);
  return s.rows === 1 ? s.cols : s.cols * s.rows;
}

// Önemli içerik (yazı) ölü alana taşıyorsa uyarı listesi.
export function zoneWarnings(doc, boxes) {
  const ov = overlaysFor(doc);
  const warn = [];
  for (const b of boxes) for (const z of ov.rects) {
    const ix = Math.min(b.x1, z.x + z.w) - Math.max(b.x0, z.x), iy = Math.min(b.y1, z.y + z.h) - Math.max(b.y0, z.y);
    if (ix > 2 && iy > 2) warn.push({ id: b.id, zone: z.label });
  }
  return warn;
}
