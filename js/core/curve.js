// Kavisli yazı: tek satır yazıyı bir yay üzerine yerleştirir.
// curve: -100..100. Artı değer kemer (∩), eksi değer gülümseme (∪). 100 = tam daire.
// Ekranda harf harf döndürülerek, PDF/SVG'de nokta nokta bükülerek çizilir; ikisi aynı geometriyi kullanır.

export const MAX_CURVE = 100;

export function curveAmount(L) {
  const c = Number(L && L.curve) || 0;
  return Math.max(-MAX_CURVE, Math.min(MAX_CURVE, c));
}

// lineWidth: düz satırın genişliği, lineH: satır yüksekliği, size: yazı boyu
export function curveInfo(L, lineWidth, lineH) {
  const c = curveAmount(L);
  if (!c || !(lineWidth > 0)) return null;
  const up = c > 0;
  const theta = Math.min(Math.abs(c) / 100, 0.985) * Math.PI * 2; // tam daireyi biraz açık bırak, uçlar birleşmesin
  const R = lineWidth / theta;
  const size = Number(L.size) || lineH / 1.2 || 0;
  const asc = size * 0.8, desc = size * 0.2;
  // Yayın kutusu: harflerin üst ve alt kenarlarını yay boyunca örnekleyerek bul (taban ortası 0,0)
  const tmp = { up, R, mid: 0 };
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i <= 48; i++) {
    const s = (i / 48 - 0.5) * lineWidth;
    for (const v of [-asc, desc]) {
      const p = bendPoint(tmp, s, v);
      if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
    }
  }
  const mid = (y0 + y1) / 2; // kutu ortası; top/bottom bendPoint ile aynı koordinatta (ortaya göre)
  return { c, up, theta, R, width: x1 - x0, height: Math.max(y1 - y0, lineH * 0.5), top: y0 - mid, bottom: y1 - mid, mid };
}

// s: satır ortasından yay boyunca uzaklık, v: taban çizgisine göre dikey (yukarı eksi)
// Dönüş: yay kutusunun ortasına göre [x, y] ve o noktadaki dönme açısı
export function bendPoint(info, s, v = 0) {
  const a = s / info.R;
  if (info.up) {
    const r = info.R - v;
    return { x: r * Math.sin(a), y: info.R - r * Math.cos(a) - info.mid, rot: a };
  }
  const r = info.R + v;
  return { x: r * Math.sin(a), y: -info.R + r * Math.cos(a) - info.mid, rot: -a };
}
