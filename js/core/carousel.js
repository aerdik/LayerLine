// Kaydırmalı gönderi stüdyosu (saf hesaplar): tek uzun tuvalde n sayfa (slide), sayfa kılavuzları,
// kesimden taşan yazı uyarısı, sayfa ekle / sil / taşı / çoğalt (içerik sayfayla birlikte gider),
// sayfaya özel zemin, telefon önizlemesindeki kaydırma fiziği. DOM yok, Node'da test edilir.
import { splitSpec, TILE_RATIOS } from './split.js';
import { aabb } from './geometry.js';
import { clone, uid, clamp } from './util.js';
import { MAX_DOC_SIDE, MAX_DOC_AREA, uniqueName, touch } from './doc.js';

export const MAX_SLIDES = 10;
export const SLIDE_RATIOS = TILE_RATIOS; // 4:5 (1080×1350), 1:1, 3:4
const EPS = 0.5;

// Oran anahtarı (45, 11, 34) ya da null
export function ratioKeyOf(tw, th) {
  for (const [k, r] of Object.entries(TILE_RATIOS)) if (Math.abs(tw / th - r.w / r.h) < 0.02) return k;
  return null;
}

// Sayfa bilgisi: kaç sayfa, her biri kaç piksel
export function slideInfo(doc) {
  const sp = splitSpec(doc);
  const n = sp.mode === 'swipe' && sp.rows === 1 ? sp.cols : 1;
  const tw = doc.w / n, th = doc.h;
  return { n, tw, th, ratio: (doc.split && doc.split.ratio) || ratioKeyOf(tw, th) };
}
export function slideRects(doc) {
  const { n, tw, th } = slideInfo(doc);
  return Array.from({ length: n }, (_, i) => ({ i, x: i * tw, y: 0, w: tw, h: th }));
}
export const slideIndexAt = (doc, x) => { const { n, tw } = slideInfo(doc); return clamp(Math.floor(x / tw), 0, n - 1); };

// Yazının gerçek mürekkep genişliği (kutu değil): measure(L) → en uzun satırın genişliği (UI verir)
export function inkBox(L, measure = null) {
  const b = aabb(L);
  if (L.type !== 'text' || !measure || (L.rot && Math.abs(L.rot % 180) > 0.5)) return b;
  const lw = Math.min(Math.abs(L.w), Math.max(0, measure(L) || 0));
  if (!lw) return b;
  const x0 = L.align === 'left' ? L.x - Math.abs(L.w) / 2 : L.align === 'right' ? L.x + Math.abs(L.w) / 2 - lw : L.x - lw / 2;
  return { ...b, x0, x1: x0 + lw, cx: x0 + lw / 2, w: lw };
}

// Bütün sayfaları kaplayan katman (geniş fotoğraf, kesintisiz zemin): sayfa işlemlerinde yerinde kalır, boyu uyar
export function isFullSpan(doc, L) {
  const { n, tw } = slideInfo(doc);
  if (n < 2 || L.slideBg) return false;
  const b = aabb(L);
  return b.x0 <= tw * 0.06 && b.x1 >= doc.w - tw * 0.06;
}
// Katmanın kapladığı sayfalar
export function layerSlides(doc, L, measure = null) {
  const { tw } = slideInfo(doc);
  const b = inkBox(L, measure);
  const first = slideIndexAt(doc, b.x0 + EPS), last = slideIndexAt(doc, b.x1 - EPS);
  return { first, last, crosses: last > first, box: b };
}

// Bir arada taşınan birimler: aynı link (grup) birlikte; birimin sayfası ortasına göre
export function slideUnits(doc, measure = null) {
  const units = new Map();
  for (const L of doc.layers) {
    const key = L.link || L.id;
    if (!units.has(key)) units.set(key, []);
    units.get(key).push(L);
  }
  const out = [];
  for (const layers of units.values()) {
    const span = layers.some(L => isFullSpan(doc, L));
    const bs = layers.map(L => inkBox(L, measure));
    const x0 = Math.min(...bs.map(b => b.x0)), x1 = Math.max(...bs.map(b => b.x1));
    const bg = layers.every(L => L.slideBg);
    out.push({ layers, span, bg, x0, x1, slide: slideIndexAt(doc, (x0 + x1) / 2) });
  }
  return out;
}

// Yatay kaydırma: şablon motorunun kutularıyla birlikte (tf, logoBox, cbox, tplBox)
export function shiftLayer(L, dx) {
  if (!dx) return L;
  L.x += dx;
  if (L.tf) L.tf.left += dx;
  if (L.logoBox) L.logoBox = { ...L.logoBox, b: [L.logoBox.b[0] + dx, L.logoBox.b[1], L.logoBox.b[2], L.logoBox.b[3]] };
  if (L.cbox) L.cbox = [L.cbox[0] + dx, L.cbox[1], L.cbox[2], L.cbox[3]];
  if (L.tplBox) L.tplBox = [L.tplBox[0] + dx, ...L.tplBox.slice(1)];
  return L;
}
// Bütün sayfalara yayılan katmanı yeni tuval genişliğine uydur (soldan dayalı, oran bozulmaz)
export function stretchSpan(L, oldW, newW) {
  if (oldW === newW) return L;
  const k = newW / oldW;
  const nw = L.w * k;
  if ((L.type === 'image' || L.type === 'logo') && L.crop && !L.fit && L.natW) {
    // kutunun boyu aynı kalır, genişleyen kısım fotoğraftan kırpılarak alınır (taşmayan kısım kadar)
    const c = L.crop, cw = clamp(c.w * k, 0.02, 1);
    const cx = c.x + c.w / 2;
    L.crop = { ...c, w: cw, x: clamp(cx - cw / 2, 0, 1 - cw) };
    if (c.w * k > 1) { L.h = L.h * (c.w * k); } // fotoğraf yetmezse boyu da büyür (en-boy korunur)
  }
  L.x = L.x * k; L.w = nw;
  if (L.tf) { L.tf.left *= k; L.tf.boxW *= k; }
  if (L.cbox) L.cbox = [L.cbox[0] * k, L.cbox[1], L.cbox[2] * k, L.cbox[3]];
  if (L.tplBox) L.tplBox = [L.tplBox[0] * k, L.tplBox[1], L.tplBox[2] * k, ...L.tplBox.slice(3)];
  return L;
}

function setSlides(doc, n, tw) {
  const ratio = (doc.split && doc.split.ratio) || ratioKeyOf(tw, doc.h) || '45';
  doc.split = { ...(doc.split || {}), cols: n, rows: 1, mode: 'swipe', ratio };
  delete doc.split.fit;
  doc.w = Math.round(n * tw);
}
export function canAddSlide(doc) {
  const { n, tw, th } = slideInfo(doc);
  const w = (n + 1) * tw;
  return n < MAX_SLIDES && w <= MAX_DOC_SIDE + 0.5 && w * th <= MAX_DOC_AREA;
}

// Tek gönderiyi kaydırmalıya çevir: mevcut içerik 1. sayfada kalır, sağa boş sayfalar eklenir
export function ensureCarousel(doc, n = 2) {
  const info = slideInfo(doc);
  if (info.n >= 2) return info.n;
  if (!ratioKeyOf(doc.w, doc.h)) throw new Error('Bu tuval oranı kaydırmalı gönderiye uymuyor (4:5, 1:1 ya da 3:4 olmalı)');
  const tw = doc.w;
  n = clamp(Math.round(n), 2, MAX_SLIDES);
  while (n > 2 && (n * tw > MAX_DOC_SIDE + 0.5 || n * tw * doc.h > MAX_DOC_AREA)) n--;
  setSlides(doc, n, tw);
  doc.workspace = 'carousel';
  touch(doc);
  return n;
}

// at konumuna boş sayfa ekle: sağdaki içerik bir sayfa kayar, kesintisiz katmanlar uzar
export function insertSlide(doc, at = null) {
  const { n, tw } = slideInfo(doc);
  if (n < 2) throw new Error('Önce kaydırmalı gönderi olmalı');
  if (!canAddSlide(doc)) throw new Error(n >= MAX_SLIDES ? 'En fazla 10 sayfa olur' : 'Cihaz sınırı: daha fazla sayfa sığmıyor');
  at = clamp(at == null ? n : Math.round(at), 0, n);
  const oldW = doc.w;
  for (const u of slideUnits(doc)) {
    if (u.span) { for (const L of u.layers) stretchSpan(L, oldW, oldW + tw); continue; }
    if (u.slide >= at) for (const L of u.layers) shiftLayer(L, tw);
  }
  setSlides(doc, n + 1, tw);
  touch(doc);
  return at;
}

// i. sayfayı sil: o sayfadaki içerik gider, sağdakiler sola kayar. Silinen katman kimlikleri döner.
export function removeSlide(doc, i) {
  const { n, tw } = slideInfo(doc);
  if (n <= 2) throw new Error('Kaydırmalı gönderide en az 2 sayfa kalmalı');
  i = clamp(Math.round(i), 0, n - 1);
  const oldW = doc.w, gone = new Set();
  for (const u of slideUnits(doc)) {
    if (u.span) { for (const L of u.layers) stretchSpan(L, oldW, oldW - tw); continue; }
    if (u.slide === i) u.layers.forEach(L => gone.add(L.id));
    else if (u.slide > i) for (const L of u.layers) shiftLayer(L, -tw);
  }
  doc.layers = doc.layers.filter(L => !gone.has(L.id));
  setSlides(doc, n - 1, tw);
  touch(doc);
  return [...gone];
}

// Sayfa sırası: order[yeniYer] = eskiSayfa. İçerik sayfasıyla gider; kesintisiz katmanlar yerinde kalır.
export function reorderSlides(doc, order, measure = null) {
  const { n, tw } = slideInfo(doc);
  if (!Array.isArray(order) || order.length !== n || new Set(order).size !== n || order.some(v => !(v >= 0 && v < n))) throw new Error('Geçersiz sayfa sırası');
  const newPos = []; order.forEach((old, pos) => { newPos[old] = pos; });
  for (const u of slideUnits(doc, measure)) {
    if (u.span) continue;
    const dx = (newPos[u.slide] - u.slide) * tw;
    for (const L of u.layers) shiftLayer(L, dx);
  }
  touch(doc);
  return newPos;
}
export function moveSlide(doc, from, to, measure = null) {
  const { n } = slideInfo(doc);
  const order = [...Array(n).keys()];
  const [x] = order.splice(clamp(from, 0, n - 1), 1);
  order.splice(clamp(to, 0, n - 1), 0, x);
  return reorderSlides(doc, order, measure);
}

// i. sayfayı hemen sağına kopyala (yeni kimlikler, grup bağları korunur)
export function duplicateSlide(doc, i) {
  const { tw } = slideInfo(doc);
  const src = slideUnits(doc).filter(u => !u.span && u.slide === i);
  insertSlide(doc, i + 1);
  const idMap = new Map(), linkMap = new Map(), copies = [];
  for (const u of src) for (const L of u.layers) {
    const c = clone(L);
    c.id = uid('ly'); idMap.set(L.id, c.id);
    if (c.link) { if (!linkMap.has(c.link)) linkMap.set(c.link, uid('ln')); c.link = linkMap.get(c.link); }
    shiftLayer(c, tw);
    copies.push({ src: L, c });
  }
  for (const { src: L, c } of copies) {
    if (c.follow && idMap.has(c.follow)) c.follow = idMap.get(c.follow);
    for (const mk of ['merge', 'front']) if (c[mk]?.shape && idMap.has(c[mk].shape)) c[mk] = { ...c[mk], shape: idMap.get(c[mk].shape) };
    c.name = uniqueName(doc, String(L.name || 'Katman').replace(/ \(\d+\. sayfa\)$/, '') + ` (${i + 2}. sayfa)`);
    doc.layers.splice(doc.layers.indexOf(L) + 1, 0, c); // kopya kaynağının hemen üstünde: katman sırası korunur
  }
  touch(doc);
  return copies.map(x => x.c.id);
}

// Sayfaya özel zemin: en altta kilitli dikdörtgen (sayfayla birlikte taşınır). color null → kaldır.
export function slideBgLayer(doc, i) {
  const { tw } = slideInfo(doc);
  return doc.layers.find(L => L.slideBg && Math.abs(L.x - (i * tw + tw / 2)) < tw / 2) || null;
}
export function setSlideBg(doc, i, color, color2 = null) {
  const { tw, th } = slideInfo(doc);
  const cur = slideBgLayer(doc, i);
  if (!color) { if (cur) doc.layers = doc.layers.filter(L => L !== cur); touch(doc); return null; }
  const fill = { on: true, type: color2 ? 'linear' : 'solid', color, color2: color2 || color, angle: 90 };
  if (cur) { cur.fill = fill; touch(doc); return cur; }
  const L = {
    id: uid('ly'), name: uniqueName(doc, `${i + 1}. sayfa zemini`), type: 'shape', kind: 'rect', slideBg: true,
    x: i * tw + tw / 2, y: th / 2, w: tw + 1, h: th, rot: 0, opacity: 1, blend: 'normal', visible: true, locked: true, flipX: false, flipY: false, effects: [],
    fill, stroke: { on: false, color: '#000000', width: 4 }, radius: 0, points: 5,
  };
  doc.layers.unshift(L);
  touch(doc);
  return L;
}

// Oran değiştir (1:1, 4:5, 3:4): sayfa genişliği aynı, boy değişir. İçerik dikeyde ortalanır, tam boy öğeler uzar.
export function setSlideRatio(doc, key) {
  const r = TILE_RATIOS[key]; if (!r) throw new Error('Bilinmeyen oran');
  const { n, tw, th } = slideInfo(doc);
  const nh = Math.round(tw * r.h / r.w);
  if (doc.w * nh > MAX_DOC_AREA) throw new Error('Cihaz sınırı: bu oran bu kadar sayfaya sığmıyor');
  const dy = (nh - th) / 2;
  for (const L of doc.layers) {
    const b = aabb(L);
    const full = b.y0 <= th * 0.03 && b.y1 >= th * 0.97 && L.type !== 'text';
    if (full) {
      const k = nh / th;
      if ((L.type === 'image' || L.type === 'logo') && L.crop && !L.fit && L.natW) {
        // boy uzar: kırpma dikeyde açılır, yetmezse genişlik de büyür
        const c = L.crop, ch = c.h * k;
        if (ch <= 1) L.crop = { ...c, h: ch, y: clamp(c.y + c.h / 2 - ch / 2, 0, 1 - ch) };
        else { L.crop = { ...c, h: 1, y: 0 }; L.w *= ch; }
      }
      L.y = L.y * k; L.h = L.h * k;
      if (L.cbox) L.cbox = [L.cbox[0], L.cbox[1] * k, L.cbox[2], L.cbox[3] * k];
    } else {
      L.y += dy;
      if (L.tf) L.tf.top += dy;
      if (L.cbox) L.cbox = [L.cbox[0], L.cbox[1] + dy, L.cbox[2], L.cbox[3]];
      if (L.tplBox) L.tplBox = [L.tplBox[0], L.tplBox[1] + dy, ...L.tplBox.slice(2)];
      if (L.logoBox) L.logoBox = { ...L.logoBox, b: [L.logoBox.b[0], L.logoBox.b[1] + dy, L.logoBox.b[2], L.logoBox.b[3]] };
    }
  }
  doc.h = nh;
  doc.split = { ...(doc.split || {}), cols: n, rows: 1, mode: n > 1 ? 'swipe' : 'single', ratio: key };
  touch(doc);
  return nh;
}

// ——— Uyarılar: kesim çizgisine denk gelen yazı / logo ———
// margin: sayfa genişliğinin oranı; bu kadar yakın yazı "kenara çok yakın" uyarısı alır
export function edgeWarnings(doc, { measure = null, margin = 0.035 } = {}) {
  const { n, tw } = slideInfo(doc);
  const out = [];
  if (n < 2) return out;
  for (const L of doc.layers) {
    if (!L.visible || L.slideBg || L.opacity <= 0) continue;
    const important = L.type === 'text' || L.type === 'logo';
    if (!important) continue;
    if (L.type === 'text' && !String(L.text || '').trim()) continue;
    const s = layerSlides(doc, L, measure);
    const what = L.type === 'text' ? 'Yazı' : 'Logo';
    if (s.crosses) {
      out.push({ id: L.id, name: L.name, kind: 'cut', slide: slideIndexAt(doc, s.box.cx), from: s.first, to: s.last,
        msg: `${what} kesimden taşıyor: ${s.first + 1}. ve ${s.last + 1}. sayfaya bölünür, kaydırınca ikiye ayrılır` });
      continue;
    }
    const i = s.first, x0 = i * tw, x1 = x0 + tw, m = tw * margin;
    const nearL = i > 0 && s.box.x0 < x0 + m, nearR = i < n - 1 && s.box.x1 > x1 - m;
    if (nearL || nearR) out.push({ id: L.id, name: L.name, kind: 'near', slide: i, msg: `${what} kesime çok yakın (${i + 1}. sayfa ${nearL ? 'sol' : 'sağ'} kenarı): telefonda kenara yapışık görünür` });
  }
  return out;
}
// Kesimden geçen fotoğraf ve şekiller (bilerek yapılır, bilgi olarak gösterilir)
export function flowingLayers(doc) {
  const { n } = slideInfo(doc);
  if (n < 2) return [];
  return doc.layers.filter(L => L.visible && !L.slideBg && L.type !== 'text' && L.type !== 'logo' && !isFullSpan(doc, L))
    .map(L => ({ L, s: layerSlides(doc, L) })).filter(x => x.s.crosses)
    .map(x => ({ id: x.L.id, name: x.L.name, from: x.s.first, to: x.s.last }));
}

// Uyarıyı düzelt: yazıyı ortasının olduğu sayfanın içine al (kenar payıyla); sığmazsa kutuyu daralt
export function fitIntoSlide(doc, L, { measure = null, margin = 0.06 } = {}) {
  const { tw } = slideInfo(doc);
  const b = inkBox(L, measure);
  const i = slideIndexAt(doc, b.cx), x0 = i * tw + tw * margin, x1 = (i + 1) * tw - tw * margin;
  const patch = {};
  let bw = b.x1 - b.x0;
  if (bw > x1 - x0) {
    if (L.type !== 'text') return null;
    patch.w = x1 - x0; bw = Math.min(bw, x1 - x0);
  }
  let dx = 0;
  if (b.x0 < x0) dx = x0 - b.x0; else if (b.x1 > x1) dx = x1 - b.x1;
  if (L.type === 'text' && patch.w) { patch.x = (x0 + x1) / 2; return patch; }
  if (L.type === 'text' && Math.abs(L.w) > tw * (1 - 2 * margin)) { patch.w = tw * (1 - 2 * margin); patch.x = (x0 + x1) / 2; return patch; }
  patch.x = L.x + dx;
  return patch;
}

// Dışa aktarmada bir katmanın hangi parçada nereye düştüğü (parça içi koordinat). Kesimden geçen
// öğe bir parçanın sağ kenarında biter, sonrakinin sol kenarından devam eder.
export function piecesInTiles(box, tiles) {
  const out = [];
  for (const t of tiles) {
    const x0 = Math.max(box.x0, t.x), x1 = Math.min(box.x1, t.x + t.w);
    const y0 = Math.max(box.y0, t.y), y1 = Math.min(box.y1, t.y + t.h);
    if (x1 - x0 > 0 && y1 - y0 > 0) out.push({ index: t.index, x: x0 - t.x, y: y0 - t.y, w: x1 - x0, h: y1 - y0, srcX: x0 - box.x0 });
  }
  return out;
}

// ——— Telefon önizlemesi: kaydırma fiziği ———
// offset: parmağın kaydırdığı piksel (sola çekince eksi), velocity: px/ms (sola eksi)
export function swipeTarget({ index, offset = 0, velocity = 0, n, width }) {
  const proj = -(offset + velocity * 160) / width; // 160 ms ileri tahmin (atalet)
  let step = 0;
  if (Math.abs(velocity) > 0.3) step = velocity < 0 ? 1 : -1;
  else if (Math.abs(proj) > 0.42 || Math.abs(offset) > width * 0.33) step = proj > 0 ? 1 : -1;
  return clamp(index + step, 0, n - 1); // Instagram gibi: bir kaydırma = en fazla bir sayfa
}
// Baştaki / sondaki sayfada esneme (lastik): çektikçe azalan direnç
export function rubberBand(offset, width, k = 0.55) {
  const s = Math.sign(offset), a = Math.abs(offset);
  return s * (1 - 1 / ((a * k) / width + 1)) * width;
}
// Yerine oturma süresi: hızlı fiske kısa, yavaş bırakış uzun
export function settleMs(distance, velocity = 0) {
  const v = Math.abs(velocity);
  return Math.round(clamp(v > 0.05 ? Math.abs(distance) / v * 1.6 : 340, 170, 420));
}
