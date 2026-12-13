// Yazıyı konunun arkasına alma: saf yardımcılar (arayüzden bağımsız, testli)
import { uid } from './util.js';
import { refineField } from './guided.js';

// Sıralama: konu kopyası başlığın hemen üstüne konur. Başlık: şablonun "arkada kalsın" dediği yazı, yoksa
// fotoğrafın üstündeki en büyük yazı. Başlığın üstündeki küçük yazılar (telefon, alt bant) konunun önünde kalır.
export function behindOrder(layers, photoId) {
  const pi = layers.findIndex(l => l.id === photoId);
  let pick = -1, best = -1;
  for (let i = pi + 1; i < layers.length; i++) {
    const l = layers[i]; if (l.type !== 'text' || l.visible === false) continue;
    const score = (l.behind ? 1e9 : 0) + (l.size || 0);
    if (score >= best) { best = score; pick = i; }
  }
  return { photoIndex: pi, insertAt: pick >= 0 ? pick + 1 : pi + 1, hasText: pick >= 0 };
}
export function makeSubjectLayer(L, asset, name = 'Önde: konu') {
  const c = JSON.parse(JSON.stringify(L));
  return { ...c, id: uid('ly'), name, assetId: asset.id, natW: asset.w, natH: asset.h, follow: L.id, followAsset: L.assetId,
    locked: true, effects: [], slot: undefined, autoFill: false, origAssetId: null, origNat: null, edits: [], altered: false, wm: null };
}


// ——— 0.22: iki çeşit ayırma ———
// "object": öndeki nesne (araba, eşya, ev) ayrılır; yazı onun arkasında, arka planın önünde.
// "sky": gökyüzü binadan ayrılır; yazı gökyüzünde ama binanın arkasında (bina, ağaç, zemin önde).
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

// Hangisi uygun? Belirgin bir nesne (araba, insan, eşya) varsa nesne; yoksa yeterli gökyüzü varsa gök; yoksa nesne.
export function suggestMode({ skyRatio = 0, dets = [] } = {}) {
  const obj = dets.filter(d => (d.score || 0) >= 0.45 && d.w * d.h >= 0.03).sort((a, b) => b.w * b.h * b.score - a.w * a.h * a.score)[0] || null;
  const hasSky = skyRatio >= 0.06;
  if (obj && (!hasSky || obj.w * obj.h >= 0.06)) return { mode: 'object', obj };
  if (hasSky) return { mode: 'sky', obj };
  return { mode: 'object', obj };
}

// Göğün bittiği yer (çatı çizgisi): ortadaki sütunlarda üstten başlayan göğün alt sınırı, 0..1 (yoksa null)
export function skyline(mask, W, H) {
  const xs = [], a = Math.floor(W * 0.2), b = Math.ceil(W * 0.8);
  for (let x = a; x < b; x++) {
    if (mask[x] < 0.5) continue; // bu sütunun tepesi gök değil
    let y = 0; while (y < H && mask[y * W + x] >= 0.5) y++;
    xs.push(y / H);
  }
  if (xs.length < (b - a) * 0.15) return null;
  xs.sort((p, q) => p - q);
  return xs[Math.floor(xs.length / 2)];
}

// Saydamlığın kapladığı kutu (0..1)
export function alphaBox(alpha, W, H, th = 128) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (alpha[y * W + x] >= th) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0: x0 / W, y0: y0 / H, x1: (x1 + 1) / W, y1: (y1 + 1) / H };
}

// Fotoğraf içindeki nokta (0..1) → tasarımdaki yeri (döndürülmemiş katman)
export function photoToDoc(L, u, v) {
  const c = L.crop || { x: 0, y: 0, w: 1, h: 1 };
  return { x: L.x - L.w / 2 + (u - c.x) / c.w * L.w, y: L.y - L.h / 2 + (v - c.y) / c.h * L.h };
}

// Yazı yoksa konacak başlığın yeri: alt kısmı binanın / nesnenin arkasına girsin, üstü görünsün
export function titlePlacement({ mode, doc, L, box = null, skyV = null }) {
  const size = Math.round(doc.w * 0.24), x = doc.w / 2;
  let y = mode === 'sky' ? doc.h * 0.22 : doc.h * 0.3;
  if (!L.rotation) {
    if (mode === 'sky' && skyV != null) y = photoToDoc(L, 0.5, skyV).y - size * 0.1;
    else if (mode === 'object' && box) y = photoToDoc(L, 0.5, box.y0).y + size * 0.12;
  }
  const lo = Math.ceil(size * 0.55), hi = Math.floor(doc.h - size * 0.55);
  return { x, y: Math.min(hi, Math.max(lo, Math.round(y))), size };
}

// ——— elle düzeltme fırçası (önizleme boyutunda) ———
// wt: fırçanın ne kadar söz sahibi olduğu (0..1), val: 1 öne al, 0 arkaya at
export function makeEdit(w, h) { return { w, h, wt: new Float32Array(w * h), val: new Uint8Array(w * h), n: 0 }; }
export function paintDab(E, cx, cy, r, front) {
  const { w, h, wt, val } = E, v = front ? 1 : 0, r0 = r * 0.55;
  const X0 = Math.max(0, Math.floor(cx - r)), X1 = Math.min(w - 1, Math.ceil(cx + r)), Y0 = Math.max(0, Math.floor(cy - r)), Y1 = Math.min(h - 1, Math.ceil(cy + r));
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d > r) continue;
    const t = d <= r0 ? 1 : 1 - (d - r0) / (r - r0), k = t * t * (3 - 2 * t), i = y * w + x;
    if (val[i] === v || wt[i] === 0) { val[i] = v; if (k > wt[i]) wt[i] = k; }
    else if (k > 0.5) { val[i] = v; wt[i] = k; } // ters fırça baskın gelirse yerini alır
    else wt[i] = Math.max(0, wt[i] - k);
  }
  E.n++;
}
// İki nokta arasına dökülen damlalar (parmak hızlı kaysa da boşluk kalmasın)
export function paintLine(E, ax, ay, bx, by, r, front) {
  const d = Math.hypot(bx - ax, by - ay), st = Math.max(1, r * 0.3), n = Math.max(1, Math.ceil(d / st));
  for (let k = 1; k <= n; k++) paintDab(E, ax + (bx - ax) * k / n, ay + (by - ay) * k / n, r, front);
}
// Fırça düzeltmelerini saydamlığa uygula. alpha W×H (Uint8), düzeltme E (başka boyutta olabilir, büyütülür)
export function blendEdit(alpha, W, H, E) {
  if (!E || !E.n) return alpha;
  const { w, h, wt, val } = E, wv = new Float32Array(w * h);
  for (let i = 0; i < wv.length; i++) wv[i] = wt[i] * val[i];
  const out = new Uint8ClampedArray(alpha), sx = w / W, sy = h / H;
  for (let y = 0; y < H; y++) {
    const fy = Math.min(h - 1, Math.max(0, (y + 0.5) * sy - 0.5)), y0 = fy | 0, y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = Math.min(w - 1, Math.max(0, (x + 0.5) * sx - 0.5)), x0 = fx | 0, x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
      const a = y0 * w + x0, b = y0 * w + x1, c = y1 * w + x0, d = y1 * w + x1;
      const W1 = (wt[a] * (1 - tx) + wt[b] * tx) * (1 - ty) + (wt[c] * (1 - tx) + wt[d] * tx) * ty;
      if (W1 < 0.002) continue;
      const V1 = (wv[a] * (1 - tx) + wv[b] * tx) * (1 - ty) + (wv[c] * (1 - tx) + wv[d] * tx) * ty;
      const i = y * W + x; out[i] = out[i] * (1 - W1) + 255 * V1;
    }
  }
  return out;
}

// ——— gök modu: binanın kenarını renge bakarak netleştir ———
// mask: gök olasılığı (W×H, 0..1, findSky çıktısı). small: findSky'ın küçük kopyası (yerel gök rengi OR/OG/OB).
// soft 0..1: kenar yumuşaklığı. Döner: { alpha (önde kalan: bina, ağaç, zemin), data (kenarı göğün renginden arındırılmış kopya) }
export function skyFront(img, mask, small, soft = 0.3, { refine = true } = {}) {
  const { width: W, height: H, data } = img, N = W * H;
  // gök maskesi küçük kopyada bulunur; kenarı fotoğrafın kendi renklerine oturt (çatı, kule, anten keskin kalsın)
  if (refine) { try { mask = refineField(img, Float32Array.from(mask), { amount: 1 }); } catch { /* olduğu gibi */ } }
  const alpha = new Uint8ClampedArray(N), out = new Uint8ClampedArray(data);
  const { w: sw, h: sh, OR, OG, OB } = small, sx = sw / W, sy = sh / H;
  const t0 = 0.05, t1 = t0 + 0.12 + 0.3 * soft;
  const bil = (A, fx, fy) => { fx = Math.min(sw - 1, Math.max(0, fx)); fy = Math.min(sh - 1, Math.max(0, fy)); const x0 = fx | 0, y0 = fy | 0, x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1), tx = fx - x0, ty = fy - y0; return (A[y0 * sw + x0] * (1 - tx) + A[y0 * sw + x1] * tx) * (1 - ty) + (A[y1 * sw + x0] * (1 - tx) + A[y1 * sw + x1] * tx) * ty; };
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const m = mask[i];
    if (m <= 0.02) { alpha[i] = 255; continue; }
    if (m >= 0.98) { alpha[i] = 0; continue; }
    const p = i * 4, fx = (x + 0.5) * sx - 0.5, fy = (y + 0.5) * sy - 0.5;
    const or = bil(OR, fx, fy), og = bil(OG, fx, fy), ob = bil(OB, fx, fy);
    const r = data[p] / 255, g = data[p + 1] / 255, b = data[p + 2] / 255;
    const dist = Math.abs(r - or) + Math.abs(g - og) + Math.abs(b - ob);
    const byColor = clamp01((dist - t0) / (t1 - t0)), byShape = 1 - m;
    const f = clamp01(byShape * 0.3 + byColor * 0.7);
    alpha[i] = Math.round(f * 255);
    if (f > 0.08 && f < 0.97) { // kenar pikselinden göğün payını çıkar: yazının üstünde mavi hâle kalmasın
      out[p] = clamp01((r - (1 - f) * or) / f) * 255; out[p + 1] = clamp01((g - (1 - f) * og) / f) * 255; out[p + 2] = clamp01((b - (1 - f) * ob) / f) * 255;
    }
  }
  return { alpha, data: out };
}
