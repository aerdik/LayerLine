// Beyaz damlalık: dokunulan rengi (vesikalık arkasındaki beyaz/gri fon, düz zemin) saydam yapar.
// Dokunulan noktadan başlayıp ona bağlı aynı renkteki alanı siler (kişinin beyaz gömleği gibi ayrık alanlar kalır);
// "her yer" modunda görüntüdeki bütün benzer rengi siler. Kenarlar yumuşak, kenardaki fon rengi temizlenir
// (kişinin saçında beyaz hare kalmaz). Daha önce saydam olan yerler saydam kalır: otomatik ayırmanın üstüne çalışır.

// Algıya yakın renk uzaklığı (0..~255): yeşil farkı daha çok, mavi farkı daha az görülür
function dist(r, g, b, R, G, B) {
  const dr = r - R, dg = g - G, db = b - B;
  const rm = (r + R) / 2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db) / 3;
}

// Dokunulan yerin rengi: çevresindeki 7x7 görünür pikselin ortancası (tek gürültülü pikselden etkilenmez)
export function sampleColor(img, x, y, r = 3) {
  const { data, width: w, height: h } = img;
  const rs = [], gs = [], bs = [];
  for (let yy = Math.max(0, y - r); yy <= Math.min(h - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(w - 1, x + r); xx++) {
    const i = (yy * w + xx) * 4; if (data[i + 3] < 128) continue;
    rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2]);
  }
  if (!rs.length) return null;
  const med = a => a.sort((p, q) => p - q)[a.length >> 1];
  return [med(rs), med(gs), med(bs)];
}

// tol 0..1 (varsayılan 0.5): ne kadar farklı tonun aynı fon sayılacağı
export function keyColor(img, { x, y, tol = 0.5, mode = 'connected', color = null } = {}) {
  const { data, width: w, height: h } = img;
  x = Math.max(0, Math.min(w - 1, Math.round(x))); y = Math.max(0, Math.min(h - 1, Math.round(y)));
  const c = color || sampleColor(img, x, y);
  if (!c) return { removed: 0, color: null };
  const [R, G, B] = c;
  const n = w * h;
  const d = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) d[i] = data[p + 3] < 8 ? 999 : dist(data[p], data[p + 1], data[p + 2], R, G, B);
  // gürültüye karşı 3x3 yumuşatılmış uzaklık (bölge kararı için); kenar yumuşaklığı ham uzaklıktan
  const s = new Float32Array(n);
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    let t = 0, k = 0;
    for (let oy = -1; oy <= 1; oy++) { const y2 = yy + oy; if (y2 < 0 || y2 >= h) continue; for (let ox = -1; ox <= 1; ox++) { const x2 = xx + ox; if (x2 < 0 || x2 >= w) continue; const v = d[y2 * w + x2]; if (v < 999) { t += v; k++; } } }
    s[yy * w + xx] = k ? t / k : 999;
  }
  // fonun kendi dalgalanması (gölge, sıkıştırma gürültüsü): dokunulan yerin çevresinden ölçülür
  let sum = 0, sq = 0, cnt = 0;
  for (let yy = Math.max(0, y - 6); yy <= Math.min(h - 1, y + 6); yy++) for (let xx = Math.max(0, x - 6); xx <= Math.min(w - 1, x + 6); xx++) { const v = d[yy * w + xx]; if (v < 999) { sum += v; sq += v * v; cnt++; } }
  const mean = cnt ? sum / cnt : 0, sd = cnt ? Math.sqrt(Math.max(0, sq / cnt - mean * mean)) : 0;
  const lo = Math.max(4 + tol * 34, mean + sd * 2.2);
  const hi = lo + 10 + tol * 30;
  // bölge: bağlı alan (4 komşu) ya da her yer
  const reg = new Uint8Array(n);
  if (mode === 'all') { for (let i = 0; i < n; i++) if (s[i] < hi) reg[i] = 1; }
  else {
    const seed = y * w + x;
    if (s[seed] >= hi && d[seed] >= hi) return { removed: 0, color: c, lo, hi };
    const st = new Int32Array(n); let top = 0; st[top++] = seed; reg[seed] = 1;
    while (top) {
      const i = st[--top], xx = i % w;
      const nb = [xx > 0 ? i - 1 : -1, xx < w - 1 ? i + 1 : -1, i - w, i + w];
      for (const j of nb) { if (j < 0 || j >= n || reg[j]) continue; if (s[j] < hi) { reg[j] = 1; st[top++] = j; } }
    }
  }
  // kenar bandı: bölgeye 2 piksel komşu olanlar da yumuşak geçişe girer (saç teli, kenar hâlesi)
  const band = reg.slice();
  for (let pass = 0; pass < 2; pass++) {
    const prev = band.slice();
    for (let i = 0; i < n; i++) if (!prev[i]) { const xx = i % w; if ((xx > 0 && prev[i - 1]) || (xx < w - 1 && prev[i + 1]) || (i >= w && prev[i - w]) || (i < n - w && prev[i + w])) band[i] = 2; }
  }
  let removed = 0;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    if (!band[i] || data[p + 3] === 0) continue;
    const v = d[i];
    let a;
    if (v <= lo) a = 0;
    else {
      // kenar pikseli: fonla öndeki rengin karışımı. Saydamlık, yakındaki en belirgin ön renge göre oranlanır
      // (saç teli ve yumuşak kenar doğru incelir); çevresi de fonsa sıradan yumuşak geçiş
      const xx = i % w, yy = (i - xx) / w; let mx = 0;
      for (let oy = -2; oy <= 2; oy++) { const y2 = yy + oy; if (y2 < 0 || y2 >= h) continue; for (let ox = -2; ox <= 2; ox++) { const x2 = xx + ox; if (x2 < 0 || x2 >= w) continue; const q = d[y2 * w + x2]; if (q < 999 && q > mx) mx = q; } }
      a = mx < hi ? (v >= hi ? 1 : (v - lo) / (hi - lo)) : v >= Math.max(hi * 2, mx * 0.85) ? 1 : Math.min(1, (v - lo * 0.5) / (mx - lo * 0.5));
    }
    if (band[i] === 2) a = Math.max(a, 0.35 + 0.65 * a); // bölge dışındaki kenar pikseli hiçbir zaman tamamen silinmez
    if (a >= 0.995) continue;
    const oa = data[p + 3] / 255, na = oa * a;
    if (na < 0.02) { data[p + 3] = 0; removed++; continue; }
    // kenardaki fon rengini çıkar: görünen = ön*a + fon*(1-a) → ön = (görünen - fon*(1-a)) / a
    const k = Math.max(a, 0.15);
    data[p] = Math.max(0, Math.min(255, (data[p] - R * (1 - k)) / k));
    data[p + 1] = Math.max(0, Math.min(255, (data[p + 1] - G * (1 - k)) / k));
    data[p + 2] = Math.max(0, Math.min(255, (data[p + 2] - B * (1 - k)) / k));
    data[p + 3] = Math.round(na * 255);
    removed++;
  }
  // silinen alanın içinde kalan tek tük noktalar (toz, sıkıştırma kırıntısı) temizlenir
  if (removed) despeckle(img, reg);
  return { removed, color: c, lo, hi };
}

// Silinen bölgeye tamamen gömülü 1-3 piksellik görünür kırıntılar
function despeckle(img, reg) {
  const { data, width: w, height: h } = img;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (data[i * 4 + 3] === 0) continue;
    let open = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { if (!ox && !oy) continue; const j = i + oy * w + ox; if (data[j * 4 + 3] === 0 && reg[j]) open++; }
    if (open >= 7) data[i * 4 + 3] = 0;
  }
}

// Görünür piksellerin kutusu (kesik kişi kutuya sığarken boş kenar kalmasın)
export function opaqueBounds(img, th = 12) {
  const { data, width: w, height: h } = img;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > th) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
