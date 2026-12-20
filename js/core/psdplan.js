// Photoshop (PSD) katman planı: tarayıcısız, test edilir. Çizimi ui/psdexport.js yapar.
// Uygulamadaki her katman PSD'de aynı adla ve aynı sırayla ayrı katman olur; birlikte taşınan (bağlı) öğeler
// klasör (grup) olur. Yazılar düzenlenebilir yazı katmanıdır (font adıyla); Photoshop'ta birebir karşılığı olmayanlar
// (cam, bulanıklık, 3D, eğri yazı, yazı içinde fotoğraf, perspektif, gizleme alanı) göründüğü gibi resim katmanı olur.
import { needsBackdrop } from './glassfx.js';

// Photoshop karışım modu adları
export function psdBlend(mode) {
  if (!mode || mode === 'normal') return 'normal';
  if (mode === 'add') return 'linear dodge';
  return mode.replace(/-/g, ' ');
}

const WEIGHTS = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
// Google yazı tiplerinin PostScript adı kuralı: "Playfair Display" 700 italik → "PlayfairDisplay-BoldItalic"
export function postScriptName(family, weight = 400, italic = false) {
  const w = WEIGHTS[Math.round((+weight || 400) / 100) * 100] || 'Regular';
  const style = italic ? (w === 'Regular' ? 'Italic' : w + 'Italic') : w;
  return String(family || 'Inter').replace(/[^A-Za-z0-9]/g, '') + '-' + style;
}

// Yazı katmanı düzenlenebilir mi, yoksa resim mi olmalı? Dönüş: null (düzenlenebilir) ya da nedeni
export function textRasterReason(L) {
  if (L.warp) return 'perspektif';
  if (Number(L.curve) || (L.curve && L.curve.on)) return 'eğri yazı';
  if (L.onPath) return 'yola yazı';
  if (L.textMask && L.textMask.on) return 'yazı içinde fotoğraf';
  if (L.vertical) return 'dikey yazı';
  return null;
}
// Katman neden resim olarak gelir (yazı dışı). null: kendi başına çizilen normal katman
export function rasterKind(L) {
  if (L.type === 'shape' && L.hide) return 'stack'; // gizleme alanı altındakini bulanıklaştırır: alttakilerle birlikte çizilir
  if (needsBackdrop(L.effects)) return 'stack';     // cam efekti arkasını görür
  return 'solo';
}

const hexRGB = h => { const s = String(h || '#000000').replace('#', ''); const n = parseInt(s.length === 3 ? s.split('').map(c => c + c).join('') : s.slice(0, 6), 16) || 0; return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; };

// Photoshop yazı verisi (ag-psd biçimi). lay: { lines:[{text,width}], height, lineHeight }
export function psdText(L, lay, { scale = 1, spans = null } = {}) {
  const s = scale, size = (L.size || 40) * s;
  const lines = lay.lines.map(l => l.text);
  const text = (L.upper ? lines.map(t => t.toLocaleUpperCase('tr')) : lines).join('\r');
  const lh = (lay.lineHeight || size * (L.lineHeight || 1.15)) * (s === 1 ? 1 : 1);
  const top = (L.y - lay.height / 2) * s;
  // ilk satırın taban çizgisi: satır kutusunun içinde, yazı boyunun ~%80'i aşağıda
  const asc = size * 0.8, desc = size * 0.2, lineH = lh * (s === 1 ? 1 : s);
  const baseY = top + (lineH - (asc + desc)) / 2 + asc;
  const just = L.align === 'left' ? 'left' : L.align === 'right' ? 'right' : 'center';
  const ax = (L.align === 'left' ? L.x - L.w / 2 : L.align === 'right' ? L.x + L.w / 2 : L.x) * s;
  const rot = ((L.rot || 0) * Math.PI) / 180, c = Math.cos(rot), sn = Math.sin(rot);
  // döndürme yazının merkezi çevresinde: taban noktasını döndür
  const cx = L.x * s, cy = L.y * s, dx = ax - cx, dy = baseY - cy;
  const tx = cx + dx * c - dy * sn, ty = cy + dx * sn + dy * c;
  const col = hexRGB(L.fill?.color || '#000000');
  const style = {
    font: { name: postScriptName(L.font, L.weight, L.italic) }, fontSize: size, fillColor: col,
    autoLeading: false, leading: lineH, tracking: Math.round(L.tracking || 0),
  };
  if (L.stroke?.on && L.stroke.width > 0) { style.strokeFlag = false; }
  const out = { text, transform: [c, sn, -sn, c, tx, ty], antiAlias: 'smooth', style, paragraphStyle: { justification: just } };
  // çok renkli / biçimli yazı (zengin yazı): aralıklar Photoshop biçim parçalarına çevrilir
  if (Array.isArray(spans) && spans.length && text.length === String(L.text || '').length) {
    const n = text.length, runs = []; let at = 0;
    const st = sp => { const o = {}; if (sp.color) o.fillColor = hexRGB(sp.color); if (sp.font || sp.weight || sp.italic != null) o.font = { name: postScriptName(sp.font || L.font, sp.weight || L.weight, sp.italic ?? L.italic) }; if (sp.scale) o.fontSize = size * sp.scale; return o; };
    for (const sp of [...spans].sort((a, b) => a.a - b.a)) {
      const a = Math.min(n, sp.a), b = Math.min(n, sp.b); if (b <= at) continue;
      if (a > at) runs.push({ length: a - at, style: {} });
      runs.push({ length: b - Math.max(a, at), style: st(sp) }); at = b;
    }
    if (at < n) runs.push({ length: n - at, style: {} });
    if (runs.length > 1) out.styleRuns = runs;
  }
  return out;
}

// Yazının gölge ve konturu → Photoshop katman efektleri (Update'ten sonra da görünsün)
export function psdTextEffects(L, scale = 1) {
  const fx = {};
  if (L.shadow?.on) {
    const dist = Math.hypot(L.shadow.dx || 0, L.shadow.dy || 0) * scale;
    const ang = Math.round((Math.atan2(L.shadow.dy || 0, -(L.shadow.dx || 0)) * 180) / Math.PI);
    fx.dropShadow = [{ enabled: true, color: hexRGB(L.shadow.color), opacity: L.shadow.opacity ?? 0.5, angle: ang, distance: { units: 'Pixels', value: dist }, size: { units: 'Pixels', value: (L.shadow.blur || 0) * scale }, blendMode: 'multiply' }];
  }
  if (L.stroke?.on && L.stroke.width > 0) fx.stroke = [{ enabled: true, position: 'outside', fillType: 'color', color: hexRGB(L.stroke.color), size: { units: 'Pixels', value: L.stroke.width * scale }, opacity: 1, blendMode: 'normal' }];
  return Object.keys(fx).length ? fx : null;
}

// Katmanları PSD düzenine çevir: alttan üste; ardışık aynı bağlantılı (link) katmanlar klasör olur.
// Dönüş: [{ kind:'layer', L } | { kind:'group', name, items:[{kind:'layer',L}] }]
export function psdTree(doc) {
  const out = [];
  let cur = null;
  for (const L of doc.layers) {
    if (L.type === 'image' && !L.assetId && L.slot) continue; // boş şablon fotoğraf alanı
    const item = { kind: 'layer', L };
    if (L.link) {
      if (cur && cur.link === L.link) { cur.items.push(item); continue; }
      cur = { kind: 'group', link: L.link, name: '', items: [item] }; out.push(cur); continue;
    }
    cur = null; out.push(item);
  }
  // tek öğeli grup gereksiz; grup adı: içindeki ilk yazı ya da ilk katmanın adı
  return out.map(g => {
    if (g.kind !== 'group') return g;
    if (g.items.length === 1) return g.items[0];
    const t = g.items.map(i => i.L).find(L => L.type === 'text' && String(L.text || '').trim());
    const base = t ? String(t.text).split('\n')[0].trim().slice(0, 28) : (g.items[0].L.name || 'Grup');
    return { ...g, name: 'Grup: ' + base };
  });
}

// Aynı adlı katmanlar: Photoshop'ta karışmasın diye ad aynen kalır (uygulamadaki gibi); boş ad doldurulur
export function layerName(L) {
  const n = String(L.name || '').trim();
  if (n) return n;
  return { text: 'Yazı', image: 'Fotoğraf', logo: 'Logo', shape: 'Şekil', obj3d: '3D nesne', draw: 'Çizim' }[L.type] || 'Katman';
}
