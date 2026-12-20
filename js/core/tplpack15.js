// Şablon paketi 15 (0.54): 40 yeni düzen, "Dikkat çekici" grubunda (9. parti). Gündelik nesneler ve ekranlar
// (hesap makinesi, trafik ışığı, pil, yükleme çubuğu, asansör paneli, diyafon, dijital saat, LED pano, dizüstü,
// reklam panosu), kâğıt işleri (posta pulu, kartpostal, takvim yaprağı, kopartmalı ilan, ataçlı not, katalog,
// broşür, pasaport, dosya klasörü), tabelalar (asılı tabela, bahçe tabelası, kapı askısı) ve oyunlu düzenler
// (bulmaca, kelime bulutu, oyun kartı, kumbara, dürbün, kamera vizörü, metro hattı, boya kartelası, sayı kartları).
import { kit, SIZES, stilF } from './tplkit.js';
import { makeFx } from './effects.js';

const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], photos: 0, ...o });
const F = (key, label, def, more = {}) => ({ key, label, def, ...more });
const out = (...a) => ({ bg: 'dark', layers: a.flat(6).filter(Boolean) });
const shadow = (L, u, o = 45) => { L.effects = [...(L.effects || []), makeFx('drop', { dx: 0, dy: Math.round(12 * u), blur: Math.round(28 * u), opacity: o, color: '#000000' })]; return L; };
const hexFill = L => { if (L && L.roles) L.roles.fill = null; return L; };
const rot = (r, L) => { L.rot = r; return L; };
const num = (v, d) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : d; };
const fv = (ctx, key, d) => ctx.fields?.[key] ?? d;
const arcPts = (cx, cy, rx, ry, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const norm = (pts, b) => pts.map(([x, y]) => [(x - b[0]) / b[2], (y - b[1]) / b[3]]);
// döndürülmüş kartta fotoğraf (kart merkezi etrafında)
function cardPhoto(k, u, key, b, r, name, pad, bottom) {
  const [x, y, w, h] = b, ch = h + pad + bottom;
  const card = shadow(hexFill(k.rect([x - pad, y - pad, w + pad * 2, ch], { fill: '#ffffff', name: name + ' kartı' })), u); card.rot = r;
  const cx = x + w / 2, cy = y - pad + ch / 2, a = r * Math.PI / 180, dy = (y + h / 2) - cy;
  const P = k.photo(key, [cx - dy * Math.sin(a) - w / 2, cy + dy * Math.cos(a) - h / 2, w, h], { name }); P.rot = r;
  return [card, P];
}

export const PACK15 = [
  // 1) Kelime bulutu
  T('ko9-kelime-bulutu', {
    label: 'Kelime bulutu', desc: 'Ortada daire fotoğraf, çevresinde farklı boy ve yönde özellik kelimeleri', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Bu evde neler var?'), F('kelimeler', 'Kelimeler (her satıra bir)', 'Deniz manzarası\nAsansör\nKapalı otopark\nGüneş\nHavuz\nAkıllı ev\nBahçe\nŞömine')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.4, H * 0.27), cx = W / 2, cy = H * 0.43;
      const top = cy - d / 2 - H * 0.1, bot = cy + d / 2 + H * 0.03;
      const spots = [
        [0.04, top, 0.44, 0.06, 46, 'secondary^dark'], [0.52, top, 0.44, 0.06, 34, 'light'],
        [0.02, cy - d * 0.28, 0.26, 0.05, 30, 'light'], [0.72, cy - d * 0.28, 0.26, 0.05, 40, 'secondary^dark'],
        [0.02, cy + d * 0.12, 0.26, 0.05, 36, 'secondary^dark'], [0.72, cy + d * 0.12, 0.26, 0.05, 30, 'light'],
        [0.04, bot, 0.44, 0.06, 34, 'light'], [0.52, bot, 0.44, 0.06, 46, 'secondary^dark'],
      ];
      return out(K.bg('spot', { y: 0.43 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 72, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.ellipse([cx - d / 2 - 10 * u, cy - d / 2 - 10 * u, d + 20 * u, d + 20 * u], { stroke: 'secondary', sw: 6 * u, name: 'Halka' })),
        k.photo('foto1', [cx - d / 2, cy - d / 2, d, d], { radius: d / 2, name: 'Fotoğraf' }),
        spots.map(([x, y, w, h, size, color], i) => K.plain(`{kelimeler:satir${i}}`, [W * x, y, W * w, H * h], { font: i % 3 === 1 ? 'body' : 'heading', w: i % 2 ? 700 : 900, size, color, name: (i + 1) + '. kelime' })),
        K.foot('split'));
    },
  }),

  // 2) Bulmaca
  T('ko9-bulmaca', {
    label: 'Bulmaca', desc: 'Kare bulmaca ızgarası, vurgulu cevap satırı, soldan sağa ipucu', photos: 0,
    fields: [stilF('Cam'), F('ipucu', 'İpucu', 'Soldan sağa 1: Kirayı bitiren kelime (7 harf)'), F('cevap', 'Cevap', 'TAPUNUZ'), F('alt', 'Alt yazı', 'Doğru cevabı bilenlere ücretsiz ekspertiz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, n = 7, rows = 6, cs = Math.min(W * 0.8 / n, H * 0.5 / rows), gx = (W - cs * n) / 2, gy = H * 0.2, ans = 3;
      const black = new Set(['0,0', '0,5', '1,2', '2,6', '4,1', '4,4', '5,0', '5,6', '1,5', '5,3']);
      const cells = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
        if (r === ans) continue;
        const b = black.has(r + ',' + c);
        cells.push(hexFill(k.rect([gx + c * cs, gy + r * cs, cs, cs], { fill: b ? '#1b1d22' : '#fbfaf6', stroke: '#1b1d22', sw: 2 * u, name: b ? 'Siyah kare' : 'Kare' })));
        if (!b && (r * 7 + c) % 5 === 1) cells.push(hexFill(K.plain(String(((r * 7 + c) % 9) + 1), [gx + c * cs + 4 * u, gy + r * cs + 2 * u, cs * 0.3, cs * 0.3], { size: 14, w: 700, align: 'left', color: '#1b1d22', name: 'Kare numarası' })));
      }
      return out(K.bg('grad', { angle: 135 }),
        K.head('BULMACA', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 90, maxLines: 1, tr: 120, name: 'Başlık' }),
        hexFill(k.rect([gx - 8 * u, gy - 8 * u, cs * n + 16 * u, cs * rows + 16 * u], { fill: '#1b1d22', name: 'Izgara zemini' })),
        cells,
        K.lk.accent(k.rect([gx - 14 * u, gy + ans * cs - 4 * u, cs * n + 28 * u, cs + 8 * u], { fill: 'secondary', radius: 6 * u, name: 'Cevap satırı' })),
        Array.from({ length: n - 1 }, (_, i) => k.rect([gx + (i + 1) * cs - 1 * u, gy + ans * cs, 2 * u, cs], { fill: 'on:secondary@0.35', name: 'Harf ayracı' })),
        K.plain('{cevap}', [gx, gy + ans * cs, cs * n, cs], { font: 'heading', w: 900, size: cs * 0.6 / (ctx.sq ? 0.84 : 1), tr: 950, color: 'on:secondary', key: 'cevap', name: 'Cevap' }),
        K.text('{ipucu}', [W * 0.08, gy + cs * rows + H * 0.03, W * 0.84, H * 0.08], { size: 30, w: 700, maxLines: 2, key: 'ipucu', name: 'İpucu' }),
        K.plain('{alt}', [W * 0.08, gy + cs * rows + H * 0.11, W * 0.84, H * 0.04], { size: 24, color: 'light@0.8', key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 3) Hesap makinesi
  T('ko9-hesap-makinesi', {
    label: 'Hesap makinesi', desc: 'Hesap makinesi gövdesi, ekranda sonuç, tuş takımı, yanında başlık', photos: 0,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Kiranızla ev sahibi olun'), F('sonuc', 'Ekrandaki sonuç', '12.500 ₺/ay'), F('alt', 'Alt yazı', '120 ay vadeli, peşinatsız ödeme planı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = Math.min(W * 0.62, H * 0.42), bh = bw * 1.35, bx = (W - bw) / 2, by = H * 0.2, keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', ',', '=', '+'];
      const ks = bw * 0.19, kg = (bw - ks * 4) / 5, ky = by + bh * 0.33;
      return out(K.bg('spot', { y: 0.5 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        shadow(hexFill(k.rect([bx, by, bw, bh], { fill: '#2a2d34', radius: 36 * u, name: 'Gövde' })), u, 55),
        hexFill(k.rect([bx + bw * 0.08, by + bh * 0.06, bw * 0.84, bh * 0.2], { fill: '#c8d6b9', radius: 14 * u, name: 'Ekran' })),
        hexFill(K.plain('{sonuc}', [bx + bw * 0.1, by + bh * 0.08, bw * 0.8, bh * 0.16], { font: 'Space Mono', w: 700, size: 56, align: 'right', color: '#1f2a1a', key: 'sonuc', name: 'Sonuç' })),
        keys.map((t, i) => {
          const c = i % 4, r = Math.floor(i / 4), x = bx + kg + c * (ks + kg), y = ky + r * (ks + kg * 0.6), op = c === 3 || t === '=';
          const b = op ? K.lk.accent(k.rect([x, y, ks, ks], { fill: 'secondary', radius: ks / 2, name: 'İşlem tuşu' })) : hexFill(k.rect([x, y, ks, ks], { fill: '#4a4e58', radius: ks / 2, name: 'Rakam tuşu' }));
          return [b, op ? K.plain(t, [x, y, ks, ks], { font: 'heading', w: 800, size: 40, color: 'on:secondary', name: 'Tuş' }) : hexFill(K.plain(t, [x, y, ks, ks], { font: 'heading', w: 700, size: 40, color: '#ffffff', name: 'Tuş' }))];
        }),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.02, W * 0.84, H * 0.05], { size: 28, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 4) Posta pulu
  T('ko9-posta-pulu', {
    label: 'Posta pulu', desc: 'Tırtıklı kenarlı pul içinde fotoğraf, damga dalgaları, köşede değer', photos: 1,
    fields: [stilF('Altın'), F('deger', 'Pul üstü değer', '2+1'), F('baslik', 'Başlık', 'Yeni adresiniz hazır'), F('alt', 'Alt yazı', 'Taşınma günü kapıda anahtar teslim')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = Math.min(W * 0.62, H * 0.44), sh = sw * 1.2, sx = (W - sw) / 2, sy = H * 0.08, pr = sw * 0.035, holes = [];
      const nx = Math.round(sw / (pr * 2.6)), ny = Math.round(sh / (pr * 2.6));
      for (let i = 0; i <= nx; i++) for (const yy of [sy, sy + sh]) holes.push(hexFill(k.ellipse([sx + i * sw / nx - pr, yy - pr, pr * 2, pr * 2], { fill: '#efe7d6', name: 'Tırtık' })));
      for (let i = 1; i < ny; i++) for (const xx of [sx, sx + sw]) holes.push(hexFill(k.ellipse([xx - pr, sy + i * sh / ny - pr, pr * 2, pr * 2], { fill: '#efe7d6', name: 'Tırtık' })));
      const wave = []; for (let i = 0; i <= 30; i++) wave.push([i / 30, 0.5 + Math.sin(i / 30 * Math.PI * 5) * 0.5]);
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#efe7d6', name: 'Kâğıt zemin' })),
        shadow(hexFill(k.rect([sx, sy, sw, sh], { fill: '#ffffff', name: 'Pul' })), u, 30),
        holes,
        k.photo('foto1', [sx + sw * 0.08, sy + sh * 0.07, sw * 0.84, sh * 0.72], { name: 'Fotoğraf' }),
        k.rect([sx + sw * 0.08, sy + sh * 0.81, sw * 0.84, sh * 0.13], { fill: 'primary', name: 'Pul bandı' }),
        K.plain('{deger}', [sx + sw * 0.08, sy + sh * 0.81, sw * 0.84, sh * 0.13], { font: 'heading', w: 900, size: 44, color: 'on:primary', key: 'deger', name: 'Değer' }),
        [0, 1, 2].map(i => rot(-8, hexFill(k.poly(wave, [sx + sw * 0.5, sy + sh * (0.12 + i * 0.07), sw * 0.75, sh * 0.04], { stroke: '#3a3a44@0.55', sw: 4 * u, name: 'Damga dalgası' })))),
        rot(-8, hexFill(k.ellipse([sx + sw * 0.62, sy - sh * 0.02, sw * 0.42, sw * 0.42], { stroke: '#3a3a44@0.55', sw: 5 * u, name: 'Damga halkası' }))),
        rot(-8, hexFill(K.plain('{il|yer}', [sx + sw * 0.62, sy - sh * 0.02 + sw * 0.15, sw * 0.42, sw * 0.12], { font: 'heading', w: 800, size: 24, tr: 100, upper: true, color: '#3a3a44@0.7', name: 'Damga yazısı' }))),
        hexFill(K.plain('{baslik}', [W * 0.06, sy + sh + H * 0.05, W * 0.88, H * 0.09], { font: 'heading', w: 900, size: 64, maxLines: 2, color: '#1b1d22', key: 'baslik', name: 'Başlık' })),
        K.lk.accent(k.rect([W * 0.42, sy + sh + H * 0.135, W * 0.16, 5 * u], { fill: 'secondary', name: 'Ayraç' })),
        hexFill(K.plain('{alt}', [W * 0.08, sy + sh + H * 0.145, W * 0.84, H * 0.05], { size: 28, color: '#3a3a44', key: 'alt', name: 'Alt yazı' })),
        hexFill(k.rect([0, H * 0.86, W, H * 0.14], { fill: '#1b1d22', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.885, h: 60 }));
    },
  }),

  // 5) Kartpostal
  T('ko9-kartpostal', {
    label: 'Kartpostal', desc: 'Eğik kartpostal: solda fotoğraf, sağda el yazısı mesaj ve adres çizgileri, pul kutusu', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Selamlar, yeni evinizden!'), F('mesaj', 'Mesaj', 'Sabah kahvenizi bu balkonda içmeye ne dersiniz? Görmeye bekleriz.'), F('imza', 'İmza', 'Sevgiyle')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.9, ch = Math.min(cw * 0.66, H * 0.5), cx = (W - cw) / 2, cy = H * 0.24, r = -4, ink = '#2b2b33';
      const R = L => rot(r, L);
      return out(K.bg('grad', { angle: 200 }),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.12], { size: 62, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        R(shadow(hexFill(k.rect([cx, cy, cw, ch], { fill: '#fbf7ee', name: 'Kartpostal' })), u, 45)),
        R(k.photo('foto1', [cx + cw * 0.04, cy + ch * 0.06, cw * 0.46, ch * 0.88], { name: 'Fotoğraf' })),
        R(hexFill(k.rect([cx + cw * 0.535, cy + ch * 0.08, 2 * u, ch * 0.84], { fill: '#c9bfa8', name: 'Ayırma çizgisi' }))),
        R(K.lk.accent(k.rect([cx + cw * 0.8, cy + ch * 0.07, cw * 0.15, cw * 0.17], { stroke: 'secondary', sw: 4 * u, name: 'Pul kutusu' }))),
        R(K.icon('ev', [cx + cw * 0.825, cy + ch * 0.1, cw * 0.1, cw * 0.1], { name: 'Pul ikonu' })),
        R(hexFill(K.plain('{mesaj}', [cx + cw * 0.56, cy + ch * 0.34, cw * 0.41, ch * 0.44], { font: 'script', size: 36, maxLines: 5, lh: 1.25, align: 'left', color: ink, key: 'mesaj', name: 'Mesaj' }))),
        R(hexFill(K.plain('{imza}', [cx + cw * 0.56, cy + ch * 0.78, cw * 0.4, ch * 0.1], { font: 'script', size: 36, align: 'right', color: ink, key: 'imza', name: 'İmza' }))),
        [0.2, 0.28].map(f => R(hexFill(k.rect([cx + cw * 0.57, cy + ch * f, cw * 0.2, 2 * u], { fill: '#c9bfa8', name: 'Adres çizgisi' })))),
        K.foot('split'));
    },
  }),

  // 6) Trafik ışığı
  T('ko9-trafik-isigi', {
    label: 'Trafik ışığı', desc: 'Dikey trafik lambası, kırmızı-sarı-yeşil ışıkların yanında üç adım', photos: 0,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Ev almak için ışık yeşil'), F('adimlar', 'Üç adım (Başlık: açıklama)', 'Dur: Bütçenizi birlikte çıkaralım\nHazırlan: Kredi onayını alalım\nGeç: Anahtarınızı teslim edelim')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, lw = Math.min(W * 0.26, H * 0.16), lh = lw * 2.9, lx = W * 0.08, ly = H * 0.2, cols = ['#ff3b30', '#ffcc00', '#34c759'], d = lw * 0.72;
      return out(K.bg('spot', { x: 0.25, y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.11], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        hexFill(k.rect([lx + lw * 0.4, ly + lh, lw * 0.2, H * 0.84 - ly - lh], { fill: '#2a2d34', name: 'Direk' })),
        shadow(hexFill(k.rect([lx, ly, lw, lh], { fill: '#1b1d22', radius: lw * 0.2, name: 'Lamba gövdesi' })), u, 50),
        cols.map((c, i) => {
          const cy = ly + lh * (0.06 + i * 0.32), L = hexFill(k.ellipse([lx + (lw - d) / 2, cy, d, d], { fill: c, name: ['Kırmızı', 'Sarı', 'Yeşil'][i] + ' ışık' }));
          L.effects = [makeFx('glow', { size: Math.round(36 * u), opacity: 70, color: c })];
          const tx = lx + lw + W * 0.06, tw = W * 0.92 - tx;
          return [L,
            K.lk.accent(k.rect([tx, cy + d * 0.05, 8 * u, d * 0.9], { fill: 'secondary', name: (i + 1) + '. çizgi' })),
            hexFill(K.plain(`{adimlar:sol${i}}`, [tx + 24 * u, cy, tw - 24 * u, d * 0.45], { font: 'heading', w: 900, size: 46, align: 'left', color: c, name: (i + 1) + '. adım' })),
            K.plain(`{adimlar:sag${i}}`, [tx + 24 * u, cy + d * 0.45, tw - 24 * u, d * 0.5], { size: 26, w: 600, maxLines: 2, align: 'left', name: (i + 1) + '. açıklama' })];
        }),
        K.foot('split'));
    },
  }),

  // 7) Barkodlu fiyat etiketi
  T('ko9-barkod-etiket', {
    label: 'Barkodlu fiyat etiketi', desc: 'Üstte fotoğraf, altta raf etiketi: ürün adı, eski fiyat çizik, büyük fiyat, barkod', photos: 1,
    fields: [stilF('Cam'), F('urun', 'Ürün / ilan', '3+1 Bahçeli Daire'), F('eski', 'Eski fiyat', '4.250.000 ₺'), F('fiyat', 'Yeni fiyat', '3.990.000 ₺'), F('kod', 'Etiket kodu', 'İLAN NO 2041')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tx = W * 0.07, tw = W * 0.86, ty = H * 0.5, th = H * 0.3, bars = [];
      let x = 0, s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      while (x < 1) { const w = 0.008 + rnd() * 0.03; if (rnd() > 0.35) bars.push([x, w]); x += w + 0.01; }
      const bx = tx + tw * 0.62, bw = tw * 0.32, by = ty + th * 0.5, bh = th * 0.32;
      return out(K.bg('grad'),
        k.photo('foto1', [0, 0, W, ty + th * 0.15], { name: 'Fotoğraf' }),
        shadow(hexFill(k.rect([tx, ty, tw, th], { fill: '#ffffff', radius: 10 * u, name: 'Etiket' })), u, 40),
        K.lk.accent(k.rect([tx, ty, tw, th * 0.24], { fill: 'secondary', radius: 10 * u, name: 'Etiket başlığı' })),
        K.plain('{urun}', [tx + tw * 0.04, ty, tw * 0.92, th * 0.24], { font: 'heading', w: 900, size: 40, align: 'left', color: 'on:secondary', key: 'urun', name: 'Ürün' }),
        hexFill(K.plain('{eski}', [tx + tw * 0.04, ty + th * 0.3, tw * 0.5, th * 0.14], { size: 30, w: 600, align: 'left', color: '#8a8f99', key: 'eski', name: 'Eski fiyat' })),
        hexFill(k.line(tx + tw * 0.04, ty + th * 0.37, tw * 0.5, { stroke: '#e53935', sw: 4 * u, strikeOf: 'eski', name: 'Çizgi' })),
        hexFill(K.plain('{fiyat}', [tx + tw * 0.04, ty + th * 0.46, tw * 0.56, th * 0.34], { font: 'heading', w: 900, size: 80, align: 'left', color: '#1b1d22', key: 'fiyat', name: 'Fiyat' })),
        bars.map(([bxx, w]) => hexFill(k.rect([bx + bxx * bw, by, Math.max(2 * u, w * bw), bh], { fill: '#1b1d22', name: 'Barkod çizgisi' }))),
        hexFill(K.plain('{kod}', [bx, by + bh, bw, th * 0.12], { font: 'Space Mono', w: 400, size: 18, color: '#1b1d22', key: 'kod', name: 'Kod' })),
        K.foot('split'));
    },
  }),

  // 8) Pil seviyesi
  T('ko9-pil-seviyesi', {
    label: 'Pil seviyesi', desc: 'Büyük yatay pil, yüzdeye göre dolan bölmeler, şimşek ikonu, kısa uyarı', photos: 0,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Fırsatlar tükeniyor'), F('yuzde', 'Doluluk (%)', '20'), F('alt', 'Alt yazı', 'Projede son 4 daire kaldı, şarjınız bitmeden arayın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, p = Math.max(5, Math.min(100, num(fv(ctx, 'yuzde', 20), 20))) / 100, bw = W * 0.72, bh = Math.min(bw * 0.42, H * 0.2), bx = (W - bw) / 2 - W * 0.02, by = H * 0.34, n = 5, gap = bw * 0.025, cw = (bw - gap * (n + 1)) / n, on = Math.max(1, Math.round(p * n));
      const c = p <= 0.25 ? '#ff3b30' : p <= 0.5 ? '#ffcc00' : '#34c759';
      return out(K.bg('spot', { y: 0.42 }),
        K.head('{baslik}', [W * 0.06, H * 0.08, W * 0.88, H * 0.16], { size: 92, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([bx, by, bw, bh], { stroke: 'light', sw: 10 * u, radius: 26 * u, name: 'Pil gövdesi' })),
        k.rect([bx + bw + 6 * u, by + bh * 0.3, bw * 0.05, bh * 0.4], { fill: 'light', radius: 8 * u, name: 'Pil ucu' }),
        Array.from({ length: n }, (_, i) => { const L = hexFill(k.rect([bx + gap + i * (cw + gap), by + gap, cw, bh - gap * 2], { fill: i < on ? c : '#ffffff@0.08', radius: 10 * u, name: (i + 1) + '. bölme' })); if (i < on) L.effects = [makeFx('glow', { size: Math.round(24 * u), opacity: 55, color: c })]; return L; }),
        K.icon('simsek', [W / 2 - bh * 0.3, by + bh * 0.2, bh * 0.6, bh * 0.6], { fill: 'light', name: 'Şimşek' }),
        hexFill(K.plain('%{yuzde}', [W * 0.06, by + bh + H * 0.03, W * 0.88, H * 0.09], { font: 'heading', w: 900, size: 90, color: c, name: 'Yüzde' })),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.13, W * 0.84, H * 0.08], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 9) Yükleme çubuğu
  T('ko9-yukleme-cubugu', {
    label: 'Yükleniyor çubuğu', desc: 'Karartılmış tam fotoğraf, ortada "yükleniyor" yazısı, yüzdeli ilerleme çubuğu', photos: 1,
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Yeni projemiz yükleniyor…'), F('yuzde', 'İlerleme (%)', '75'), F('baslik', 'Başlık', 'Çok yakında'), F('alt', 'Alt yazı', 'Ön kayıt için hemen yazın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, p = Math.max(3, Math.min(100, num(fv(ctx, 'yuzde', 75), 75))) / 100, bx = W * 0.1, bw = W * 0.8, by = H * 0.5, bh = 40 * u;
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, 0, W, H], { fill: 'dark@0.62', name: 'Karartma' }),
        K.text('{ust}', [W * 0.08, by - H * 0.12, W * 0.84, H * 0.05], { size: 34, w: 700, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.06, by - H * 0.26, W * 0.88, H * 0.13], { size: 110, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        k.rect([bx, by, bw, bh], { fill: 'light@0.18', radius: bh / 2, name: 'Çubuk zemini' }),
        K.lk.accent(k.rect([bx, by, bw * p, bh], { fill: 'secondary', radius: bh / 2, name: 'İlerleme' })),
        K.plain('%{yuzde}', [bx, by + bh + 14 * u, bw, H * 0.05], { font: 'heading', w: 900, size: 40, align: 'right', name: 'Yüzde' }),
        K.pill('{alt}', [W * 0.2, by + H * 0.13, W * 0.6, H * 0.06], { key: 'alt', size: 26, upper: false }),
        K.foot('split'));
    },
  }),

  // 10) Takvim yaprağı
  T('ko9-takvim-yapragi', {
    label: 'Takvim yaprağı', desc: 'Koparmalı günlük takvim: halkalar, dev gün rakamı, ay ve gün adı, altta not', photos: 0,
    fields: [stilF('3D'), F('gun', 'Gün', '15'), F('ay', 'Ay', 'OCAK'), F('gunadi', 'Gün adı', 'Perşembe'), F('baslik', 'Not', 'Anahtar teslim günü'), F('alt', 'Alt yazı', 'Defne Evleri sakinlerine hayırlı olsun')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = Math.min(W * 0.66, H * 0.44), ch = cw * 1.08, cx = (W - cw) / 2, cy = H * 0.1;
      return out(K.bg('spot', { y: 0.35 }),
        [2, 1].map(i => rot(i * 2.5, hexFill(k.rect([cx + i * 6 * u, cy + i * 8 * u, cw, ch], { fill: i === 2 ? '#d9d4c7' : '#e9e4d8', radius: 14 * u, name: 'Alttaki yaprak' })))),
        shadow(hexFill(k.rect([cx, cy, cw, ch], { fill: '#fbfaf6', radius: 14 * u, name: 'Takvim yaprağı' })), u, 40),
        K.lk.accent(k.rect([cx, cy, cw, ch * 0.2], { fill: 'secondary', radius: 14 * u, name: 'Ay bandı' })),
        K.plain('{ay}', [cx, cy + ch * 0.04, cw, ch * 0.16], { font: 'heading', w: 900, size: 52, tr: 200, color: 'on:secondary', key: 'ay', name: 'Ay' }),
        [0.25, 0.5, 0.75].map(f => hexFill(k.rect([cx + cw * f - 8 * u, cy - 22 * u, 16 * u, 44 * u], { fill: '#8a8f99', radius: 8 * u, name: 'Halka' }))),
        hexFill(K.plain('{gun}', [cx, cy + ch * 0.22, cw, ch * 0.52], { font: 'heading', w: 900, size: 300, color: '#1b1d22', key: 'gun', name: 'Gün' })),
        hexFill(K.plain('{gunadi}', [cx, cy + ch * 0.76, cw, ch * 0.12], { font: 'script', size: 54, color: '#5a5f6a', key: 'gunadi', name: 'Gün adı' })),
        K.head('{baslik}', [W * 0.06, cy + ch + H * 0.04, W * 0.88, H * 0.1], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Not' }),
        K.text('{alt}', [W * 0.08, cy + ch + H * 0.14, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
  // 11) Kum saati
  T('ko9-kum-saati', {
    label: 'Kum saati', desc: 'Büyük çizim kum saati, akan kum, yanında son günler uyarısı', photos: 0,
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'Kampanyanın bitmesine'), F('baslik', 'Başlık', 'SON 3 GÜN'), F('alt', 'Alt yazı', 'Peşin alımlarda %10 indirim 31 Ocak’a kadar')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, hw = Math.min(W * 0.4, H * 0.26), hh = hw * 1.55, hx = W * 0.07, hy = (H - hh) / 2 - H * 0.04, sand = '#e8b86d';
      const glass = k.poly([[0, 0], [1, 0], [1, 0.04], [0.56, 0.48], [0.56, 0.52], [1, 0.96], [1, 1], [0, 1], [0, 0.96], [0.44, 0.52], [0.44, 0.48], [0, 0.04]], [hx, hy, hw, hh], { fill: 'light@0.12', stroke: 'light@0.7', sw: 4 * u, name: 'Cam' });
      const tx = hx + hw + W * 0.06, tw = W * 0.94 - tx;
      return out(K.bg('spot', { x: 0.28, y: 0.45 }),
        K.lk.accent(k.rect([hx - hw * 0.08, hy - hh * 0.05, hw * 1.16, hh * 0.05], { fill: 'secondary', radius: 8 * u, name: 'Üst kapak' })),
        K.lk.accent(k.rect([hx - hw * 0.08, hy + hh, hw * 1.16, hh * 0.05], { fill: 'secondary', radius: 8 * u, name: 'Alt kapak' })),
        glass,
        hexFill(k.poly([[0.12, 0.22], [0.88, 0.22], [0.52, 0.47], [0.48, 0.47]], [hx, hy, hw, hh], { fill: sand, name: 'Üst kum' })),
        hexFill(k.rect([hx + hw * 0.49, hy + hh * 0.48, hw * 0.02, hh * 0.38], { fill: sand, name: 'Akan kum' })),
        hexFill(k.poly([[0.5, 0.78], [0.94, 0.97], [0.06, 0.97]], [hx, hy, hw, hh], { fill: sand, name: 'Alt kum' })),
        K.text('{ust}', [tx, H * 0.3, tw, H * 0.06], { size: 32, w: 700, maxLines: 2, align: 'left', key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [tx, H * 0.37, tw, H * 0.2], { size: 92, maxLines: 2, lh: 0.95, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [tx, H * 0.58, tw, H * 0.12], { size: 26, maxLines: 3, align: 'left', key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 12) Dürbün
  T('ko9-durbun', {
    label: 'Dürbünden bakış', desc: 'Siyah zemin üstünde dürbün biçiminde (iki kesişen daire) fotoğraf, mercek halkaları', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Aradığınız ev burada'), F('alt', 'Alt yazı', 'Göl manzaralı 3+1 · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, R = Math.min(W * 0.26, H * 0.2), cx = W / 2, cy = H * 0.38, off = R * 0.85;
      const t0 = Math.atan2(Math.sqrt(R * R - off * off), off), pts = [...arcPts(cx - off, cy, R, R, t0, Math.PI * 2 - t0, 40), ...arcPts(cx + off, cy, R, R, Math.PI + t0, Math.PI * 3 - t0, 40)];
      const box = [cx - off - R, cy - R, (off + R) * 2, R * 2];
      const P = k.photo('foto1', box, { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = norm(pts, box);
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#0b0c10', name: 'Zemin' })),
        P,
        [-1, 1].map(sg => K.lk.accent(k.ellipse([cx + sg * off - R, cy - R, R * 2, R * 2], { stroke: 'secondary', sw: 8 * u, name: 'Mercek halkası' }))),
        hexFill(k.rect([cx - R * 0.18, cy - R * 1.12, R * 0.36, R * 0.3], { fill: '#2a2d34', radius: 8 * u, name: 'Köprü' })),
        K.head('{baslik}', [W * 0.06, cy + R + H * 0.06, W * 0.88, H * 0.13], { size: 76, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + R + H * 0.2, W * 0.84, H * 0.05], { size: 30, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 13) Kamera vizörü
  T('ko9-kamera-vizoru', {
    label: 'Kamera vizörü', desc: 'Tam fotoğraf üstünde köşe işaretleri, kayıt noktası, ortada nişangâh, altta çekim bilgisi şeridi', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Bu kare sizin olabilir'), F('alt', 'Alt yazı', 'Çekim günü ilanınız profesyonel fotoğraflarla yayında'), F('bilgi', 'Çekim bilgisi', '4K · 24 FPS · ISO 100')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, m = W * 0.06, L = W * 0.12, t = 6 * u;
      const corner = (x, y, sx, sy) => [k.rect([sx > 0 ? x : x - L, y - (sy > 0 ? 0 : t), L, t], { fill: 'light', name: 'Köşe' }), k.rect([x - (sx > 0 ? 0 : t), sy > 0 ? y : y - L, t, L], { fill: 'light', name: 'Köşe' })];
      const dot = hexFill(k.ellipse([m + 10 * u, m + 30 * u, 26 * u, 26 * u], { fill: '#ff3b30', name: 'Kayıt noktası' })); dot.effects = [makeFx('glow', { size: Math.round(20 * u), opacity: 70, color: '#ff3b30' })];
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, H * 0.55, W, H * 0.45], { fill: 'dark@0', fill2: 'dark@0.85', angle: 180, name: 'Koyu geçiş' }),
        corner(m, m, 1, 1), corner(W - m, m, -1, 1), corner(m, H * 0.84, 1, -1), corner(W - m, H * 0.84, -1, -1),
        dot,
        K.plain('REC', [m + 46 * u, m + 24 * u, W * 0.2, 40 * u], { font: 'heading', w: 900, size: 30, align: 'left', name: 'REC' }),
        K.plain('{bilgi}', [W * 0.45, m + 24 * u, W * 0.49 - m, 40 * u], { font: 'Space Mono', w: 700, size: 24, align: 'right', key: 'bilgi', name: 'Çekim bilgisi' }),
        K.lk.accent(k.ellipse([W / 2 - 40 * u, H * 0.34 - 40 * u, 80 * u, 80 * u], { stroke: 'secondary', sw: 4 * u, name: 'Nişangâh' })),
        k.rect([W / 2 - 70 * u, H * 0.34 - 1.5 * u, 140 * u, 3 * u], { fill: 'light@0.8', name: 'Nişangâh çizgisi' }),
        k.rect([W / 2 - 1.5 * u, H * 0.34 - 70 * u, 3 * u, 140 * u], { fill: 'light@0.8', name: 'Nişangâh çizgisi' }),
        K.head('{baslik}', [W * 0.08, H * 0.58, W * 0.84, H * 0.12], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, H * 0.7, W * 0.8, H * 0.07], { size: 28, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 14) Kopartmalı ilan
  T('ko9-kopartmali-ilan', {
    label: 'Kopartmalı duvar ilanı', desc: 'Panoya bantlı kâğıt ilan, fotoğraf, büyük başlık, altta kopartmalı telefon şeritleri', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'KİRALIK'), F('alt', 'Detaylar', '2+1 · Eşyalı · Okula 3 dk'), F('serit', 'Şerit yazısı', '{telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.82, px = (W - pw) / 2, py = H * 0.05, ph = H * 0.82, ink = '#1b1d22', n = 7, sh = ph * 0.2, sy = py + ph - sh, sw = pw / n;
      return out(K.bg('grad', { angle: 120 }),
        shadow(hexFill(k.rect([px, py, pw, ph - sh], { fill: '#fdfcf8', name: 'İlan kâğıdı' })), u, 40),
        Array.from({ length: n }, (_, i) => i === 2 ? null : [
          rot(i % 2 ? 1 : -1, hexFill(k.rect([px + i * sw + 2 * u, sy, sw - 4 * u, sh], { fill: '#fdfcf8', name: 'Kopartma şeridi' }))),
          rot(-90 + (i % 2 ? 1 : -1), hexFill(K.plain('{serit}', [px + i * sw + sw / 2 - sh / 2, sy + sh / 2 - sw / 2, sh, sw], { font: 'heading', w: 800, size: 22, color: ink, name: 'Şerit telefonu' })))]),
        hexFill(k.rect([px, sy, pw, 2 * u], { fill: '#c9c4b8', name: 'Kesik çizgi' })),
        rot(-6, hexFill(k.rect([px + pw * 0.38, py - 14 * u, pw * 0.24, 40 * u], { fill: '#f2e8b0@0.85', name: 'Bant' }))),
        K.lk.accent(k.rect([px + pw * 0.06, py + ph * 0.05, pw * 0.88, ph * 0.15], { fill: 'secondary', name: 'Başlık bandı' })),
        K.plain('{baslik}', [px + pw * 0.06, py + ph * 0.05, pw * 0.88, ph * 0.15], { font: 'heading', w: 900, size: 110, tr: 80, color: 'on:secondary', key: 'baslik', name: 'Başlık' }),
        k.photo('foto1', [px + pw * 0.06, py + ph * 0.23, pw * 0.88, ph * 0.4], { name: 'Fotoğraf' }),
        hexFill(K.plain('{alt}', [px + pw * 0.06, py + ph * 0.65, pw * 0.88, ph * 0.08], { font: 'heading', w: 800, size: 36, maxLines: 2, color: ink, key: 'alt', name: 'Detaylar' })),
        k.logo([px + pw * 0.3, py + ph * 0.73, pw * 0.4, ph * 0.06], 'light', { align: 'c' }));
    },
  }),

  // 15) Rota çizgisi
  T('ko9-rota-cizgisi', {
    label: 'Rota çizgisi', desc: 'Sokak ızgarası üstünde noktalı rota, iki konum iğnesi, ortada süre balonu', photos: 0,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'İşe 12 dakika'), F('nokta1', 'Başlangıç', 'Yeni eviniz'), F('nokta2', 'Varış', 'Organize sanayi'), F('sure', 'Süre', '12 dk'), F('alt', 'Alt yazı', 'Trafiğe girmeden, ana yola 2 dakika')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, top = H * 0.2, bot = H * 0.7, grid = [];
      for (let i = 0; i < 6; i++) grid.push(k.rect([0, top + (bot - top) * i / 5, W, 10 * u], { fill: 'light@0.07', name: 'Sokak' }));
      for (let i = 0; i < 6; i++) grid.push(k.rect([W * (0.08 + i * 0.17), top, 10 * u, bot - top], { fill: 'light@0.07', name: 'Sokak' }));
      const a = [W * 0.18, bot - (bot - top) * 0.12], b = [W * 0.82, top + (bot - top) * 0.16], dots = [];
      for (let i = 0; i <= 26; i++) { const t = i / 26, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * (bot - top) * 0.28; dots.push(k.ellipse([x - 7 * u, y - 7 * u, 14 * u, 14 * u], { fill: 'secondary', name: 'Rota noktası' })); }
      const pin = (p, key, al) => [K.icon('konum', [p[0] - 40 * u, p[1] - 86 * u, 80 * u, 80 * u], { name: 'İğne' }), K.plain(`{${key}}`, [al === 'l' ? p[0] - 40 * u : p[0] - W * 0.4 + 40 * u, p[1] + 6 * u, W * 0.4, 40 * u], { font: 'heading', w: 800, size: 26, align: al === 'l' ? 'left' : 'right', key, name: key === 'nokta1' ? 'Başlangıç' : 'Varış' })];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (bot - top) * 0.28];
      return out(K.bg('grad', { angle: 170 }), grid,
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.11], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        dots.map(d => K.lk.accent(d)),
        pin(a, 'nokta1', 'l'), pin(b, 'nokta2', 'r'),
        shadow(k.rect([mid[0] - W * 0.13, mid[1] - H * 0.075, W * 0.26, H * 0.06], { fill: 'light', radius: 18 * u, name: 'Süre balonu' }), u, 40),
        K.plain('{sure}', [mid[0] - W * 0.13, mid[1] - H * 0.075, W * 0.26, H * 0.06], { font: 'heading', w: 900, size: 40, color: 'on:light', key: 'sure', name: 'Süre' }),
        K.text('{alt}', [W * 0.08, bot + H * 0.04, W * 0.84, H * 0.06], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 16) Asansör paneli
  T('ko9-asansor-paneli', {
    label: 'Asansör paneli', desc: 'Metal asansör paneli, kat göstergesi ekranı, numaralı düğmeler, biri yanıyor', photos: 0,
    fields: [stilF('Krom'), F('kat', 'Kat', '7'), F('baslik', 'Başlık', '7. kattan şehir manzarası'), F('alt', 'Alt yazı', 'Asansörlü, 3+1, 145 m²')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = Math.min(W * 0.4, H * 0.3), ph = pw * 1.9, px = W * 0.07, py = (H - ph) / 2 - H * 0.04, lit = Math.max(1, Math.min(10, Math.round(num(fv(ctx, 'kat', 7), 7))));
      const bs = pw * 0.26, gx = (pw - bs * 2) / 3, tx = px + pw + W * 0.06, tw = W * 0.94 - tx;
      return out(K.bg('spot', { x: 0.3 }),
        shadow(hexFill(k.rect([px, py, pw, ph], { fill: '#b8bcc4', fill2: '#e4e7ec', angle: 90, radius: 18 * u, name: 'Panel' })), u, 50),
        hexFill(k.rect([px + pw * 0.12, py + ph * 0.05, pw * 0.76, ph * 0.16], { fill: '#111214', radius: 10 * u, name: 'Gösterge' })),
        (() => { const L = hexFill(K.plain('▲ {kat}', [px + pw * 0.12, py + ph * 0.05, pw * 0.76, ph * 0.16], { font: 'Space Mono', w: 700, size: 54, color: '#ff8a3d', name: 'Kat göstergesi' })); L.effects = [makeFx('glow', { size: Math.round(16 * u), opacity: 70, color: '#ff8a3d' })]; return L; })(),
        Array.from({ length: 10 }, (_, i) => {
          const n = 10 - i, c = i % 2, r = Math.floor(i / 2), x = px + gx + c * (bs + gx), y = py + ph * 0.26 + r * bs * 1.18, on = n === lit;
          return [on ? K.lk.accent(k.ellipse([x, y, bs, bs], { fill: 'secondary', stroke: 'light', sw: 3 * u, name: 'Yanan düğme' })) : hexFill(k.ellipse([x, y, bs, bs], { fill: '#d5d8de', stroke: '#8a8f99', sw: 3 * u, name: 'Düğme' })),
            on ? K.plain(String(n), [x, y, bs, bs], { font: 'heading', w: 900, size: 34, color: 'on:secondary', name: 'Kat no' }) : hexFill(K.plain(String(n), [x, y, bs, bs], { font: 'heading', w: 800, size: 34, color: '#3a3d44', name: 'Kat no' }))];
        }),
        K.head('{baslik}', [tx, H * 0.3, tw, H * 0.26], { size: 70, maxLines: 4, lh: 1.02, upper: false, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [tx, H * 0.57, tw, H * 0.08], { size: 28, maxLines: 2, align: 'left', key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 17) Diyafon
  T('ko9-diyafon', {
    label: 'Kapı diyafonu', desc: 'Apartman diyafonu: hoparlör delikleri, kamera, isimlikli zil satırları, biri vurgulu', photos: 0,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Yeni komşunuz olalım'), F('ziller', 'Zil isimlikleri (her satıra bir)', 'Daire 1 · Yılmaz\nDaire 2 · Kaya\nDaire 3 · SİZİN EVİNİZ\nDaire 4 · Demir\nDaire 5 · Aydın'), F('vurgu', 'Vurgulu satır (1-5)', '3'), F('alt', 'Alt yazı', 'Aynı apartmanda son daire satışta')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = Math.min(W * 0.62, H * 0.42), ph = pw * 1.35, px = (W - pw) / 2, py = H * 0.17, v = Math.max(1, Math.min(5, Math.round(num(fv(ctx, 'vurgu', 3), 3)))) - 1;
      const grill = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) grill.push(hexFill(k.ellipse([px + pw * (0.3 + c * 0.065), py + ph * (0.06 + r * 0.045), 12 * u, 12 * u], { fill: '#1b1d22', name: 'Hoparlör deliği' })));
      const rh = ph * 0.11, ry = py + ph * 0.26;
      return out(K.bg('grad', { angle: 150 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.11], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        shadow(hexFill(k.rect([px, py, pw, ph], { fill: '#c7cbd2', fill2: '#eef0f3', angle: 90, radius: 20 * u, name: 'Diyafon' })), u, 50),
        grill,
        hexFill(k.ellipse([px + pw * 0.1, py + ph * 0.06, pw * 0.13, pw * 0.13], { fill: '#1b1d22', stroke: '#8a8f99', sw: 4 * u, name: 'Kamera' })),
        Array.from({ length: 5 }, (_, i) => {
          const y = ry + i * rh * 1.22, on = i === v;
          return [on ? K.lk.accent(k.rect([px + pw * 0.06, y, pw * 0.66, rh], { fill: 'secondary', radius: 8 * u, name: 'Vurgulu isimlik' })) : hexFill(k.rect([px + pw * 0.06, y, pw * 0.66, rh], { fill: '#fbfaf6', stroke: '#9aa0aa', sw: 2 * u, radius: 8 * u, name: 'İsimlik' })),
            on ? K.plain(`{ziller:satir${i}}`, [px + pw * 0.09, y, pw * 0.6, rh], { font: 'heading', w: 900, size: 26, align: 'left', color: 'on:secondary', name: 'Zil yazısı' }) : hexFill(K.plain(`{ziller:satir${i}}`, [px + pw * 0.09, y, pw * 0.6, rh], { font: 'Space Mono', w: 700, size: 22, align: 'left', color: '#2b2e35', name: 'Zil yazısı' })),
            hexFill(k.ellipse([px + pw * 0.78, y + rh * 0.08, rh * 0.84, rh * 0.84], { fill: on ? '#34c759' : '#9aa0aa', stroke: '#6a6f78', sw: 3 * u, name: 'Zil düğmesi' }))];
        }),
        K.text('{alt}', [W * 0.08, py + ph + H * 0.03, W * 0.84, H * 0.05], { size: 30, w: 700, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 18) Boya kartelası
  T('ko9-boya-kartelasi', {
    label: 'Boya kartelası', desc: 'Yelpaze gibi açılmış renk kartları, her kartta renk adı, üstte başlık', photos: 0,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Evinizin rengini birlikte seçelim'), F('renkler', 'Renk adları (her satıra bir)', 'Kum beji\nAdaçayı\nGece mavisi\nKiremit\nMarka rengi'), F('alt', 'Alt yazı', 'Ücretsiz renk danışmanlığı · {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = Math.min(W * 0.2, H * 0.14), ch = cw * 3.1, ox = W / 2 - cw / 2, oy = H * 0.22, cols = ['#d9c2a0', '#9caf88', '#23395b', '#c0603e', null];
      return out(K.bg('spot', { y: 0.5 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.13], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        cols.map((c, i) => {
          const r = -36 + i * 18, a = r * Math.PI / 180, pivot = [W / 2, oy + ch * 0.95], cx = pivot[0] + Math.sin(a) * ch * 0.45, cy = pivot[1] - Math.cos(a) * ch * 0.45;
          const card = shadow(hexFill(k.rect([cx - cw / 2, cy - ch / 2, cw, ch], { fill: '#fbfaf6', radius: 10 * u, name: (i + 1) + '. kart' })), u, 35); card.rot = r;
          const sw = c ? hexFill(k.rect([cx - cw / 2 + cw * 0.08, cy - ch / 2 + ch * 0.16, cw * 0.84, ch * 0.7], { fill: c, radius: 6 * u, name: (i + 1) + '. renk' })) : K.lk.accent(k.rect([cx - cw / 2 + cw * 0.08, cy - ch / 2 + ch * 0.16, cw * 0.84, ch * 0.7], { fill: 'secondary', radius: 6 * u, name: (i + 1) + '. renk' }));
          sw.rot = r;
          const dy = -ch * 0.42, lx = cx - Math.sin(a) * dy, ly = cy + Math.cos(a) * dy;
          const t = hexFill(K.plain(`{renkler:satir${i}}`, [lx - cw * 0.46, ly - ch * 0.06, cw * 0.92, ch * 0.12], { font: 'heading', w: 800, size: 18, maxLines: 2, color: '#2b2e35', name: (i + 1) + '. renk adı' })); t.rot = r;
          return [card, sw, t];
        }),
        hexFill(k.ellipse([W / 2 - 16 * u, oy + ch * 0.95 - 16 * u, 32 * u, 32 * u], { fill: '#8a8f99', stroke: '#ffffff', sw: 4 * u, name: 'Perçin' })),
        K.text('{alt}', [W * 0.08, oy + ch + H * 0.05, W * 0.84, H * 0.05], { size: 30, w: 700, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 19) Botanik çerçeve
  T('ko9-botanik-cerceve', {
    label: 'Botanik çerçeve', desc: 'Krem zemin, kemer fotoğraf, köşelerden uzanan yaprak dalları, zarif yazı', photos: 1,
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'Bahçe katı'), F('baslik', 'Başlık', 'Yeşilin içinde huzur'), F('alt', 'Alt yazı', '250 m² özel bahçe · Meyve ağaçları')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, aw = Math.min(W * 0.56, H * 0.38), ah = aw * 1.2, ax = (W - aw) / 2, ay = H * 0.12, ink = '#2f3b2c';
      const leaf = (x, y, s, r, c) => rot(r, hexFill(k.ellipse([x - s * 0.22, y - s / 2, s * 0.44, s], { fill: c, name: 'Yaprak' })));
      const branch = (x, y, dir, base) => [rot(base, hexFill(k.rect([x - 3 * u, y - W * 0.2, 6 * u, W * 0.4], { fill: '#5d7a4a', radius: 3 * u, name: 'Dal' }))),
        ...[0, 1, 2, 3, 4].map(i => { const t = (i - 2) / 2.2, a = base * Math.PI / 180, px = x + Math.sin(a) * t * W * 0.2 * -1 * -1, py = y - Math.cos(a) * t * W * 0.2; return leaf(px + dir * (i % 2 ? 1 : -1) * W * 0.035, py, W * 0.1, base + (i % 2 ? 50 : -50), i % 2 ? '#6f8f5a' : '#8fae76'); })];
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#f4efe4', name: 'Krem zemin' })),
        branch(W * 0.12, H * 0.16, 1, 30), branch(W * 0.88, H * 0.16, -1, -30), branch(W * 0.1, ay + ah * 0.95, 1, -20), branch(W * 0.9, ay + ah * 0.95, -1, 20),
        K.lk.accent(k.rect([ax - 12 * u, ay - 12 * u, aw + 24 * u, ah + 24 * u], { stroke: 'secondary', sw: 4 * u, radius: (aw + 24 * u) / 2, name: 'Kemer çizgisi' })),
        k.photo('foto1', [ax, ay, aw, ah], { mask: 'arch', name: 'Fotoğraf' }),
        hexFill(K.plain('{ust}', [W * 0.1, ay + ah + H * 0.03, W * 0.8, H * 0.05], { font: 'heading', w: 700, size: 24, tr: 300, upper: true, color: '#6f8f5a', key: 'ust', name: 'Üst yazı' })),
        hexFill(K.plain('{baslik}', [W * 0.06, ay + ah + H * 0.08, W * 0.88, H * 0.09], { font: 'script', size: 84, color: ink, key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.08, ay + ah + H * 0.17, W * 0.84, H * 0.04], { size: 26, color: ink, key: 'alt', name: 'Alt yazı' })),
        hexFill(k.rect([0, H * 0.87, W, H * 0.13], { fill: '#2f3b2c', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.89, h: 60 }));
    },
  }),

  // 20) Profil kartı
  T('ko9-profil-karti', {
    label: 'Sosyal medya profil kartı', desc: 'Profil fotoğrafı, ad, kullanıcı adı, sayılar, takip et düğmesi ve üç kareli gönderi ızgarası', photos: 3,
    fields: [stilF('Cam'), F('gonderi', 'Gönderi sayısı', '312'), F('takipci', 'Takipçi', '18,4 B'), F('ilan', 'Aktif ilan', '46'), F('dugme', 'Düğme yazısı', 'Takip et'), F('alt', 'Alt yazı', 'Her gün yeni ilan, her hafta canlı yayın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.86, cx = (W - cw) / 2, cy = H * 0.08, av = Math.min(W * 0.2, H * 0.13), card = H * 0.78, gs = (cw - cw * 0.08 - 2 * 6 * u) / 3;
      const stat = (i, key, label) => [K.plain(`{${key}}`, [cx + cw * (0.34 + i * 0.22), cy + H * 0.04, cw * 0.2, H * 0.05], { font: 'heading', w: 900, size: 38, color: 'on:light', key, name: label }), K.plain(label, [cx + cw * (0.34 + i * 0.22), cy + H * 0.085, cw * 0.2, H * 0.03], { size: 20, color: 'on:light@0.7', name: label + ' etiketi' })];
      return out(K.bg('grad', { angle: 140 }),
        shadow(k.rect([cx, cy, cw, card], { fill: 'light', radius: 30 * u, name: 'Profil kartı' }), u, 40),
        K.lk.accent(k.ellipse([cx + cw * 0.05 - 6 * u, cy + H * 0.03 - 6 * u, av + 12 * u, av + 12 * u], { stroke: 'secondary', sw: 6 * u, name: 'Hikâye halkası' })),
        k.logo([cx + cw * 0.05 + av * 0.12, cy + H * 0.03 + av * 0.12, av * 0.76, av * 0.76], 'light', { align: 'c' }),
        stat(0, 'gonderi', 'gönderi'), stat(1, 'takipci', 'takipçi'), stat(2, 'ilan', 'ilan'),
        K.plain('{firma}', [cx + cw * 0.05, cy + H * 0.03 + av + 14 * u, cw * 0.9, H * 0.04], { font: 'heading', w: 900, size: 34, align: 'left', color: 'on:light', name: 'Ad' }),
        K.plain('@{instagram|firma}', [cx + cw * 0.05, cy + H * 0.07 + av + 14 * u, cw * 0.9, H * 0.03], { size: 22, align: 'left', color: 'on:light@0.7', name: 'Kullanıcı adı' }),
        K.pill('{dugme}', [cx + cw * 0.05, cy + H * 0.115 + av + 14 * u, cw * 0.9, H * 0.05], { key: 'dugme', size: 26, upper: false }),
        [0, 1, 2].map(i => k.photo('foto' + (i + 1), [cx + cw * 0.04 + i * (gs + 6 * u), cy + H * 0.19 + av + 14 * u, gs, gs], { name: (i + 1) + '. gönderi' })),
        K.plain('{alt}', [cx + cw * 0.05, cy + H * 0.2 + av + gs + 30 * u, cw * 0.9, H * 0.05], { size: 24, w: 600, maxLines: 2, color: 'on:light', key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
  // 21) Dijital saat
  T('ko9-dijital-saat', {
    label: 'Dijital saat ekranı', desc: 'Koyu çerçeveli dijital saat ekranı, parlayan rakamlar, altında gün şeridi', photos: 0,
    fields: [stilF('Neon'), F('ust', 'Üst yazı', 'Açılış saatimiz'), F('zaman', 'Saat', '09:00'), F('gunler', 'Günler', 'PZT SAL ÇAR PER CUM CMT'), F('baslik', 'Başlık', 'Sabah kahvesiyle ilan turu'), F('alt', 'Alt yazı', 'Hafta içi 09.00 - 19.00, cumartesi 10.00 - 16.00')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.84, bh = Math.min(bw * 0.46, H * 0.28), bx = (W - bw) / 2, by = H * 0.18, c = '#5cf2a0';
      const digits = hexFill(K.plain('{zaman}', [bx + bw * 0.05, by + bh * 0.08, bw * 0.9, bh * 0.66], { font: 'Space Mono', w: 700, size: 190, color: c, key: 'zaman', name: 'Saat' }));
      digits.effects = [makeFx('glow', { size: Math.round(30 * u), opacity: 75, color: c })];
      return out(K.bg('spot', { y: 0.3 }),
        K.text('{ust}', [W * 0.08, H * 0.07, W * 0.84, H * 0.06], { size: 40, w: 700, key: 'ust', name: 'Üst yazı' }),
        shadow(hexFill(k.rect([bx - 16 * u, by - 16 * u, bw + 32 * u, bh + 32 * u], { fill: '#2a2d34', radius: 30 * u, name: 'Saat kasası' })), u, 55),
        hexFill(k.rect([bx, by, bw, bh], { fill: '#06110c', radius: 18 * u, name: 'Ekran' })),
        digits,
        hexFill(K.plain('{gunler}', [bx + bw * 0.05, by + bh * 0.76, bw * 0.9, bh * 0.16], { font: 'Space Mono', w: 700, size: 26, tr: 80, color: '#5cf2a0@0.8', key: 'gunler', name: 'Günler' })),
        K.lk.accent(k.rect([W * 0.4, by + bh + H * 0.05, W * 0.2, 6 * u], { fill: 'secondary', name: 'Ayraç' })),
        K.head('{baslik}', [W * 0.06, by + bh + H * 0.08, W * 0.88, H * 0.12], { size: 62, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [W * 0.08, by + bh + H * 0.21, W * 0.84, H * 0.06], { size: 26, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 22) Konfeti yağmuru
  T('ko9-konfeti', {
    label: 'Konfeti yağmuru', desc: 'Renkli konfeti ve serpantinler, ortada eğik fotoğraf kartı, büyük tebrik yazısı', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'TEBRİKLER!'), F('alt', 'Alt yazı', 'Ailemizin yeni ev sahiplerine mutluluklar'), F('not', 'Kart notu', 'Anahtar teslim günü')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, conf = [], cols = ['#ff5a5f', '#ffc93c', '#2ec4b6', '#7b61ff', '#ff8fab'];
      let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 46; i++) { const w = (10 + rnd() * 14) * u, h = (18 + rnd() * 26) * u, L = hexFill(k.rect([rnd() * W, rnd() * H * 0.9, w, h], { fill: cols[i % 5], radius: 3 * u, name: 'Konfeti' })); L.rot = rnd() * 360; conf.push(L); }
      const wave = []; for (let i = 0; i <= 20; i++) wave.push([i / 20, 0.5 + Math.sin(i / 20 * Math.PI * 4) * 0.5]);
      const pw = Math.min(W * 0.5, H * 0.32);
      return out(K.bg('spot', { y: 0.4 }), conf,
        [[0.02, 0.1, 10], [0.6, 0.06, -12], [0.66, 0.55, 18]].map(([x, y, r], i) => rot(r, hexFill(k.poly(wave, [W * x, H * y, W * 0.34, H * 0.04], { stroke: cols[(i + 1) % 5], sw: 6 * u, name: 'Serpantin' })))),
        cardPhoto(k, u, 'foto1', [(W - pw) / 2, H * 0.14, pw, pw], 5, 'Fotoğraf', pw * 0.05, pw * 0.22),
        rot(5, K.plain('{not}', [(W - pw) / 2 - pw * 0.02, H * 0.14 + pw + pw * 0.04, pw, pw * 0.16], { font: 'script', size: 40, color: 'on:light', key: 'not', name: 'Kart notu' })),
        K.head('{baslik}', [W * 0.04, H * 0.14 + pw * 1.3, W * 0.92, H * 0.13], { size: 130, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.3, H * 0.14 + pw * 1.3 + H * 0.135, W * 0.4, 6 * u], { fill: 'secondary', name: 'Ayraç' })),
        K.text('{alt}', [W * 0.08, H * 0.14 + pw * 1.3 + H * 0.15, W * 0.84, H * 0.07], { size: 32, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 23) Asılı tabela
  T('ko9-asili-tabela', {
    label: 'Zincirle asılı tabela', desc: 'Tam fotoğraf, üstteki kirişten iki zincirle sarkan ahşap tabela', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Tabela yazısı', 'SATILIK'), F('alt', 'Alt satır', 'Bahçeli müstakil ev'), F('fiyat', 'Fiyat', '6.250.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = W * 0.7, sh = Math.min(sw * 0.42, H * 0.22), sx = (W - sw) / 2, sy = H * 0.12, links = [];
      for (const lx of [sx + sw * 0.15, sx + sw * 0.85]) for (let i = 0; i * 34 * u < sy - 30 * u; i++) links.push(hexFill(k.rect([lx - 9 * u, 30 * u + i * 34 * u, 18 * u, 28 * u], { stroke: '#c9ccd2', sw: 5 * u, radius: 9 * u, name: 'Zincir halkası' })));
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, H * 0.5, W, H * 0.5], { fill: 'dark@0', fill2: 'dark@0.85', angle: 180, name: 'Koyu geçiş' }),
        hexFill(k.rect([0, 0, W, 34 * u], { fill: '#3b2a1a', name: 'Kiriş' })),
        links,
        rot(-2, shadow(hexFill(k.rect([sx, sy, sw, sh], { fill: '#8b5e3c', fill2: '#6d4528', angle: 180, radius: 14 * u, name: 'Tabela' })), u, 55)),
        rot(-2, K.lk.accent(k.rect([sx + 12 * u, sy + 12 * u, sw - 24 * u, sh - 24 * u], { stroke: 'secondary', sw: 5 * u, radius: 8 * u, name: 'Tabela çerçevesi' }))),
        rot(-2, K.head('{baslik}', [sx + sw * 0.05, sy + sh * 0.1, sw * 0.9, sh * 0.55], { size: 120, maxLines: 1, tr: 60, key: 'baslik', name: 'Tabela yazısı' })),
        rot(-2, hexFill(K.plain('{alt}', [sx + sw * 0.05, sy + sh * 0.64, sw * 0.9, sh * 0.24], { font: 'script', size: 44, color: '#f4e6d0', key: 'alt', name: 'Alt satır' }))),
        K.pill('{fiyat}', [W * 0.2, H * 0.72, W * 0.6, H * 0.07], { key: 'fiyat', size: 40, upper: false }),
        K.foot('split'));
    },
  }),

  // 24) Bahçe tabelası
  T('ko9-bahce-tabelasi', {
    label: 'Bahçe tabelası', desc: 'Çimenlik önünde direğe asılı emlak tabelası, üstünde ek levha, arkada fotoğraf', photos: 1,
    fields: [stilF('Krom'), F('ek', 'Üst levha', 'AÇIK EV PAZAR'), F('baslik', 'Tabela', 'SATILIK'), F('alt', 'Alt yazı', 'Bahçeli, 4+1 müstakil')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, gy = H * 0.72, px = W * 0.16, sw = W * 0.6, sh = Math.min(sw * 0.62, H * 0.24), sx = px + 20 * u, sy = H * 0.3;
      return out(k.photo('foto1', [0, 0, W, gy], { name: 'Fotoğraf' }),
        hexFill(k.rect([0, gy, W, H - gy], { fill: '#4f7a3a', fill2: '#2f4f22', angle: 180, name: 'Çimen' })),
        hexFill(k.rect([px, H * 0.2, 22 * u, gy - H * 0.2 + H * 0.05], { fill: '#f4f1ea', name: 'Direk' })),
        hexFill(k.rect([px, H * 0.24, sw + 40 * u, 18 * u], { fill: '#f4f1ea', name: 'Kol' })),
        [0.12, 0.88].map(f => hexFill(k.rect([sx + sw * f - 2 * u, H * 0.24 + 18 * u, 4 * u, sy - H * 0.24 - 18 * u], { fill: '#c9ccd2', name: 'Askı' }))),
        K.lk.accent(k.rect([sx + sw * 0.1, sy - sh * 0.36, sw * 0.8, sh * 0.26], { fill: 'secondary', radius: 6 * u, name: 'Üst levha' })),
        K.plain('{ek}', [sx + sw * 0.1, sy - sh * 0.36, sw * 0.8, sh * 0.26], { font: 'heading', w: 900, size: 30, tr: 60, color: 'on:secondary', key: 'ek', name: 'Üst levha yazısı' }),
        shadow(k.rect([sx, sy, sw, sh], { fill: 'primary', radius: 10 * u, name: 'Tabela' }), u, 50),
        K.head('{baslik}', [sx + sw * 0.05, sy + sh * 0.06, sw * 0.9, sh * 0.42], { size: 100, maxLines: 1, key: 'baslik', name: 'Tabela yazısı' }),
        k.logo([sx + sw * 0.1, sy + sh * 0.5, sw * 0.8, sh * 0.24], 'primary', { align: 'c' }),
        K.plain('{telefon}', [sx + sw * 0.05, sy + sh * 0.76, sw * 0.9, sh * 0.18], { font: 'heading', w: 800, size: 30, name: 'Telefon' }),
        K.text('{alt}', [W * 0.08, gy + H * 0.04, W * 0.84, H * 0.06], { size: 34, w: 800, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 25) Dosya klasörü
  T('ko9-dosya-klasor', {
    label: 'Portföy dosyası', desc: 'Sekmeli dosya klasörü, içinden çıkan fotoğraflı kâğıt ve not, sekmede etiket', photos: 1,
    fields: [stilF('Cam'), F('sekme', 'Sekme etiketi', 'PORTFÖY 2027'), F('baslik', 'Başlık', 'Dosyamız yeni ilanlarla dolu'), F('alt', 'Alt yazı', 'Size uygun evi 24 saatte bulalım')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, fw = W * 0.84, fh = Math.min(fw * 0.82, H * 0.5), fx = (W - fw) / 2, fy = H * 0.26;
      return out(K.bg('grad', { angle: 160 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.13], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        hexFill(k.rect([fx, fy - fh * 0.08, fw * 0.4, fh * 0.14], { fill: '#d9a441', radius: 14 * u, name: 'Klasör sekmesi' })),
        hexFill(K.plain('{sekme}', [fx + fw * 0.03, fy - fh * 0.08, fw * 0.34, fh * 0.1], { font: 'heading', w: 900, size: 24, tr: 60, color: '#3b2a1a', key: 'sekme', name: 'Sekme etiketi' })),
        hexFill(k.rect([fx, fy, fw, fh], { fill: '#d9a441', radius: 14 * u, name: 'Klasör arkası' })),
        rot(-4, shadow(hexFill(k.rect([fx + fw * 0.06, fy - fh * 0.14, fw * 0.6, fh * 0.8], { fill: '#ffffff', name: 'Kâğıt' })), u, 30)),
        rot(-4, k.photo('foto1', [fx + fw * 0.1, fy - fh * 0.1, fw * 0.52, fh * 0.42], { name: 'Fotoğraf' })),
        rot(5, shadow(hexFill(k.rect([fx + fw * 0.55, fy - fh * 0.06, fw * 0.38, fh * 0.46], { fill: '#fff4a8', name: 'Not kâğıdı' })), u, 25)),
        rot(5, hexFill(K.plain('{alt}', [fx + fw * 0.58, fy - fh * 0.02, fw * 0.32, fh * 0.38], { font: 'script', size: 34, maxLines: 4, lh: 1.15, color: '#3a3326', key: 'alt', name: 'Not' }))),
        shadow(hexFill(k.rect([fx, fy + fh * 0.32, fw, fh * 0.68], { fill: '#e8b653', fill2: '#d9a441', angle: 180, radius: 14 * u, name: 'Klasör önü' })), u, 35),
        K.lk.accent(k.rect([fx + fw * 0.3, fy + fh * 0.55, fw * 0.4, fh * 0.2], { fill: 'secondary', radius: 10 * u, name: 'Etiket kutusu' })),
        k.logo([fx + fw * 0.32, fy + fh * 0.57, fw * 0.36, fh * 0.16], 'secondary', { align: 'c' }),
        K.foot('split'));
    },
  }),

  // 26) Etiket makinesi bantları
  T('ko9-etiket-bandi', {
    label: 'Etiket makinesi bantları', desc: 'Fotoğraf üstüne yapıştırılmış siyah etiket bantları, kabartma beyaz yazılar', photos: 1,
    fields: [stilF('Krom'), F('satirlar', 'Bant yazıları (her satıra bir)', 'YENİ İLAN\nDENİZE 50 METRE\nHEMEN TESLİM'), F('fiyat', 'Fiyat bandı', '4.750.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tape = (i, x, y, w, r) => [rot(r, shadow(hexFill(k.rect([x, y, w, H * 0.075], { fill: '#151515', radius: 4 * u, name: (i + 1) + '. bant' })), u, 40)),
        rot(r, hexFill(K.plain(`{satirlar:satir${i}}`, [x + 14 * u, y, w - 28 * u, H * 0.075], { font: 'Space Mono', w: 700, size: 40, tr: 60, color: '#f2f2f2', name: (i + 1) + '. bant yazısı' })))];
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, 0, W, H], { fill: 'dark@0.25', name: 'Hafif karartma' }),
        tape(0, W * 0.06, H * 0.08, W * 0.6, -3), tape(1, W * 0.2, H * 0.19, W * 0.74, 2), tape(2, W * 0.08, H * 0.62, W * 0.64, -2),
        rot(3, shadow(K.lk.accent(k.rect([W * 0.3, H * 0.73, W * 0.62, H * 0.085], { fill: 'secondary', radius: 4 * u, name: 'Fiyat bandı' })), u, 40)),
        rot(3, K.plain('{fiyat}', [W * 0.3, H * 0.73, W * 0.62, H * 0.085], { font: 'Space Mono', w: 700, size: 48, color: 'on:secondary', key: 'fiyat', name: 'Fiyat' })),
        K.foot('band'));
    },
  }),

  // 27) LED pano
  T('ko9-led-pano', {
    label: 'LED kayan yazı panosu', desc: 'Noktalı LED pano, parlayan yazı, oklar; altında fotoğraf ve detay', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Pano yazısı', 'SATILIK DAİRE'), F('alt', 'Detaylar', 'Metroya 400 m · 2+1 · Yeni bina')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bx = W * 0.05, bw = W * 0.9, by = H * 0.06, bh = Math.min(H * 0.2, W * 0.3), dots = [], c = '#ffb020', st = 16 * u;
      for (let y = by + st; y < by + bh - st / 2; y += st) for (let x = bx + st; x < bx + bw - st / 2; x += st) dots.push(hexFill(k.ellipse([x - 3 * u, y - 3 * u, 6 * u, 6 * u], { fill: '#ffb020@0.12', name: 'LED' })));
      const txt = hexFill(K.plain('◀ {baslik} ▶', [bx + bw * 0.03, by, bw * 0.94, bh], { font: 'Space Mono', w: 700, size: 70, maxLines: 1, color: c, name: 'Pano yazısı' }));
      txt.effects = [makeFx('glow', { size: Math.round(26 * u), opacity: 80, color: c })];
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#0c0d10', name: 'Zemin' })),
        hexFill(k.rect([bx - 12 * u, by - 12 * u, bw + 24 * u, bh + 24 * u], { fill: '#2a2d34', radius: 14 * u, name: 'Pano kasası' })),
        hexFill(k.rect([bx, by, bw, bh], { fill: '#050505', name: 'Pano' })),
        dots, txt,
        k.photo('foto1', [bx, by + bh + H * 0.05, bw, H * 0.44], { radius: 18 * u, name: 'Fotoğraf' }),
        K.lk.accent(k.rect([bx, by + bh + H * 0.05, bw, H * 0.44], { stroke: 'secondary', sw: 4 * u, radius: 18 * u, name: 'Fotoğraf çerçevesi' })),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.51, W * 0.84, H * 0.06], { size: 32, w: 700, maxLines: 2, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 28) Ataçlı not
  T('ko9-atacli-not', {
    label: 'Ataçlı not kartı', desc: 'Çizgili not kartı, köşesine ataçla tutturulmuş fotoğraf, el yazısı not', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Unutmayın'), F('not', 'Not', 'Cumartesi 11.00’de yer gösterme var, kahveler bizden.'), F('imza', 'İmza', '{firma}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, nw = W * 0.82, nh = Math.min(nw * 1.05, H * 0.66), nx = (W - nw) / 2, ny = H * 0.12, ink = '#2a3550', lines = [];
      for (let i = 0; i < 9; i++) lines.push(hexFill(k.rect([nx + nw * 0.06, ny + nh * (0.5 + i * 0.055), nw * 0.88, 2 * u], { fill: '#b9cde4', name: 'Satır çizgisi' })));
      const pw = nw * 0.52, ph = pw * 0.75;
      return out(K.bg('spot', { y: 0.4 }),
        rot(-2, shadow(hexFill(k.rect([nx, ny, nw, nh], { fill: '#fdfcf8', name: 'Not kartı' })), u, 40)),
        rot(-2, K.lk.accent(k.rect([nx + nw * 0.12, ny, 4 * u, nh], { fill: 'secondary', name: 'Kenar çizgisi' }))),
        lines.map(L => rot(-2, L)),
        cardPhoto(k, u, 'foto1', [nx + nw * 0.4, ny + nh * 0.04, pw, ph], 6, 'Fotoğraf', pw * 0.03, pw * 0.03),
        rot(6, hexFill(k.rect([nx + nw * 0.4 + pw * 0.08, ny + nh * 0.04 - 40 * u, 26 * u, 110 * u], { stroke: '#9aa0aa', sw: 5 * u, radius: 13 * u, name: 'Ataç' }))),
        rot(6, hexFill(k.rect([nx + nw * 0.4 + pw * 0.08 + 6 * u, ny + nh * 0.04 - 26 * u, 14 * u, 76 * u], { stroke: '#9aa0aa', sw: 4 * u, radius: 7 * u, name: 'Ataç içi' }))),
        rot(-2, K.script('{baslik}', [nx + nw * 0.15, ny + nh * 0.1, nw * 0.28, nh * 0.2], { size: 56, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' })),
        rot(-2, hexFill(K.plain('{not}', [nx + nw * 0.15, ny + nh * 0.47, nw * 0.78, nh * 0.36], { font: 'script', size: 44, maxLines: 5, lh: 1.25, align: 'left', color: ink, key: 'not', name: 'Not' }))),
        rot(-2, hexFill(K.plain('— {imza}', [nx + nw * 0.4, ny + nh * 0.86, nw * 0.54, nh * 0.08], { font: 'script', size: 36, align: 'right', color: ink, key: 'imza', name: 'İmza' }))),
        K.foot('split'));
    },
  }),

  // 29) Katalog sayfası
  T('ko9-katalog-sayfa', {
    label: 'Katalog sayfası', desc: 'Dergi kataloğu gibi 2x2 numaralı ürün kareleri, her birinde ad ve fiyat, sayfa numarası', photos: 4,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Haftanın kataloğu'), F('urunler', 'Ürünler (ad - fiyat)', 'Bahçeli villa - 9,8 M ₺\nSite içi 2+1 - 3,4 M ₺\nDükkân - 5,1 M ₺\nArsa 600 m² - 2,2 M ₺'), F('sayfa', 'Sayfa no', 'SAYFA 12')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, m = W * 0.06, g = W * 0.04, cw = (W - m * 2 - g) / 2, top = H * 0.16, ch = Math.min(cw * 0.95, (H * 0.68 - g) / 2);
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#f6f4ef', name: 'Sayfa' })),
        hexFill(K.plain('{baslik}', [m, H * 0.04, W * 0.6, H * 0.08], { font: 'heading', w: 900, size: 60, align: 'left', color: '#16181d', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{sayfa}', [W * 0.6, H * 0.05, W * 0.4 - m, H * 0.06], { font: 'heading', w: 700, size: 22, tr: 150, align: 'right', color: '#7a7f88', key: 'sayfa', name: 'Sayfa no' })),
        hexFill(k.rect([m, H * 0.125, W - m * 2, 3 * u], { fill: '#16181d', name: 'Çizgi' })),
        [0, 1, 2, 3].map(i => {
          const x = m + (i % 2) * (cw + g), y = top + Math.floor(i / 2) * (ch + g), ph = ch * 0.74;
          return [k.photo('foto' + (i + 1), [x, y, cw, ph], { name: (i + 1) + '. ürün' }),
            K.lk.accent(k.ellipse([x + 12 * u, y + 12 * u, 56 * u, 56 * u], { fill: 'secondary', name: 'Numara' })),
            K.plain(String(i + 1).padStart(2, '0'), [x + 12 * u, y + 12 * u, 56 * u, 56 * u], { font: 'heading', w: 900, size: 24, color: 'on:secondary', name: 'Numara yazısı' }),
            hexFill(K.plain(`{urunler:ad${i}}`, [x, y + ph + 6 * u, cw, ch * 0.13], { font: 'heading', w: 800, size: 26, align: 'left', color: '#16181d', name: (i + 1) + '. ad' })),
            hexFill(K.plain(`{urunler:fiyat${i}}`, [x, y + ph + ch * 0.13, cw, ch * 0.12], { size: 24, w: 700, align: 'left', color: '#c0392b', name: (i + 1) + '. fiyat' }))];
        }),
        hexFill(k.rect([0, H * 0.87, W, H * 0.13], { fill: '#16181d', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.89, h: 60 }));
    },
  }),

  // 30) Oyun kartı
  T('ko9-oyun-karti', {
    label: 'Oyun kartı (as)', desc: 'İskambil kartı: köşelerde harf ve kalp, ortada fotoğraf, altta başlık', photos: 1,
    fields: [stilF('Altın'), F('harf', 'Köşe harfi', 'A'), F('baslik', 'Başlık', 'Elinizdeki en güçlü kart'), F('alt', 'Alt yazı', 'Merkezde, otoparklı, 3+1 daire')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = Math.min(W * 0.62, H * 0.4), ch = cw * 1.4, cx = (W - cw) / 2, cy = H * 0.06, red = '#c62828';
      const corner = (x, y, r) => [rot(r, hexFill(K.plain('{harf}', [x, y, cw * 0.18, cw * 0.16], { font: 'heading', w: 900, size: 64, color: red, key: 'harf', name: 'Köşe harfi' }))), rot(r, hexFill(k.icon('kalp', [x + cw * 0.04, y + cw * 0.16, cw * 0.1, cw * 0.1], { fill: red, name: 'Kalp' })))];
      return out(K.bg('spot', { y: 0.35 }),
        rot(6, hexFill(k.rect([cx + 20 * u, cy + 10 * u, cw, ch], { fill: '#e9e4d8', radius: 22 * u, name: 'Arkadaki kart' }))),
        shadow(hexFill(k.rect([cx, cy, cw, ch], { fill: '#ffffff', radius: 22 * u, name: 'Kart' })), u, 45),
        K.lk.accent(k.rect([cx + cw * 0.16, cy + ch * 0.12, cw * 0.68, ch * 0.76], { stroke: 'secondary', sw: 4 * u, radius: 10 * u, name: 'İç çerçeve' })),
        k.photo('foto1', [cx + cw * 0.2, cy + ch * 0.16, cw * 0.6, ch * 0.68], { radius: 6 * u, name: 'Fotoğraf' }),
        corner(cx + cw * 0.01, cy + ch * 0.02, 0), corner(cx + cw * 0.81, cy + ch * 0.78, 180),
        K.head('{baslik}', [W * 0.06, cy + ch + H * 0.03, W * 0.88, H * 0.1], { size: 62, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + ch + H * 0.13, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
  // 31) Kumbara
  T('ko9-kumbara', {
    label: 'Kumbara', desc: 'Çizim domuz kumbara, yukarıdan düşen madeni para, yanında birikim mesajı', photos: 0,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Kira öder gibi birikim'), F('alt', 'Alt yazı', 'Aylık taksitlerle konut sahibi olma planı'), F('para', 'Para üstü', '₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = Math.min(W * 0.62, H * 0.4), bh = bw * 0.72, bx = (W - bw) / 2, by = H * 0.3, pink = '#f4a7b9', dk = '#d97a93';
      return out(K.bg('spot', { y: 0.4 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        [0.2, 0.7].map(f => hexFill(k.rect([bx + bw * f, by + bh * 0.78, bw * 0.12, bh * 0.3], { fill: dk, radius: 10 * u, name: 'Bacak' }))),
        hexFill(k.poly([[0, 1], [0.5, 0], [1, 1]], [bx + bw * 0.2, by - bh * 0.06, bw * 0.16, bh * 0.2], { fill: dk, name: 'Kulak' })),
        shadow(hexFill(k.ellipse([bx, by, bw, bh], { fill: pink, name: 'Gövde' })), u, 35),
        hexFill(k.ellipse([bx - bw * 0.08, by + bh * 0.34, bw * 0.2, bh * 0.28], { fill: dk, name: 'Burun' })),
        [0.34, 0.5].map(f => hexFill(k.ellipse([bx - bw * 0.03, by + bh * f, bw * 0.04, bh * 0.07], { fill: '#8a3d52', name: 'Burun deliği' }))),
        hexFill(k.ellipse([bx + bw * 0.2, by + bh * 0.24, bw * 0.06, bw * 0.06], { fill: '#3a2a30', name: 'Göz' })),
        hexFill(k.rect([bx + bw * 0.42, by + bh * 0.04, bw * 0.26, bh * 0.06], { fill: '#8a3d52', radius: 6 * u, name: 'Para deliği' })),
        K.lk.accent(k.ellipse([bx + bw * 0.46, by - bh * 0.42, bw * 0.18, bw * 0.18], { fill: 'secondary', name: 'Madeni para' })),
        K.plain('{para}', [bx + bw * 0.46, by - bh * 0.42, bw * 0.18, bw * 0.18], { font: 'heading', w: 900, size: 46, color: 'on:secondary', key: 'para', name: 'Para üstü' }),
        hexFill(k.rect([bx + bw * 0.545, by - bh * 0.15, 3 * u, bh * 0.12], { fill: '#ffffff@0.5', name: 'Düşüş çizgisi' })),
        K.text('{alt}', [W * 0.08, by + bh * 1.15 + H * 0.03, W * 0.84, H * 0.07], { size: 32, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 32) Kapı askısı
  T('ko9-kapi-askisi', {
    label: 'Kapı askısı', desc: 'Ahşap kapı önünde, kapı koluna geçirilmiş uzun askı kartı; delik, yazı ve logo', photos: 0,
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Merhaba komşu!'), F('baslik', 'Başlık', 'Evinizin değerini merak ediyor musunuz?'), F('alt', 'Alt yazı', 'Ücretsiz ekspertiz için bizi arayın'), F('dugme', 'Alt hap', '{telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, hw = Math.min(W * 0.5, H * 0.32), hh = H * 0.8, hx = W * 0.4, hy = H * 0.08, hr = hw * 0.2, door = [];
      for (let i = 0; i < 3; i++) door.push(hexFill(k.rect([W * 0.05, H * (0.06 + i * 0.31), W * 0.3, H * 0.27], { stroke: '#4a3220', sw: 6 * u, radius: 6 * u, name: 'Kapı paneli' })));
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#7a5232', fill2: '#5e3d24', angle: 90, name: 'Kapı' })), door,
        hexFill(k.ellipse([hx + hw / 2 - hr * 1.2, hy + hw * 0.04 - hr * 0.1, hr * 2.4, hr * 2.4], { fill: '#d4af37', name: 'Kapı kolu' })),
        shadow(k.rect([hx, hy, hw, hh], { fill: 'light', radius: 24 * u, name: 'Askı kartı' }), u, 50),
        hexFill(k.ellipse([hx + hw / 2 - hr, hy + hw * 0.08, hr * 2, hr * 2], { fill: '#d4af37', name: 'Delik (kol görünür)' })),
        hexFill(k.rect([hx + hw / 2 - 3 * u, hy + hw * 0.08 + hr * 2, 6 * u, hw * 0.12], { fill: '#7a5232', name: 'Kesik' })),
        K.lk.accent(k.rect([hx, hy + hh * 0.3, hw, hh * 0.08], { fill: 'secondary', name: 'Üst bant' })),
        K.plain('{ust}', [hx + hw * 0.05, hy + hh * 0.3, hw * 0.9, hh * 0.08], { font: 'script', size: 44, color: 'on:secondary', key: 'ust', name: 'Üst yazı' }),
        K.plain('{baslik}', [hx + hw * 0.08, hy + hh * 0.41, hw * 0.84, hh * 0.26], { font: 'heading', w: 900, size: 46, maxLines: 5, lh: 1.05, color: 'on:light', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [hx + hw * 0.08, hy + hh * 0.68, hw * 0.84, hh * 0.08], { size: 22, maxLines: 2, color: 'on:light', key: 'alt', name: 'Alt yazı' }),
        K.pill('{dugme}', [hx + hw * 0.08, hy + hh * 0.78, hw * 0.84, hh * 0.055], { key: 'dugme', size: 22, upper: false }),
        k.logo([hx + hw * 0.15, hy + hh * 0.86, hw * 0.7, hh * 0.1], 'light', { align: 'c' }));
    },
  }),

  // 33) Metro hattı
  T('ko9-metro-hatti', {
    label: 'Metro hattı haritası', desc: 'Üstte fotoğraf, altta renkli hat çizgisi üstünde duraklar ve dakikalar, ev durağı vurgulu', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Her yere yakın'), F('duraklar', 'Duraklar (Ad: süre)', 'EVİNİZ: 0 dk\nMetro: 4 dk\nOkul: 7 dk\nHastane: 10 dk\nAVM: 12 dk')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ph = H * 0.34, ly = ph + H * 0.27, n = 5, x0 = W * 0.14, x1 = W * 0.86;
      return out(K.bg('grad', { angle: 180 }),
        k.photo('foto1', [0, 0, W, ph], { name: 'Fotoğraf' }),
        K.head('{baslik}', [W * 0.06, ph + H * 0.03, W * 0.88, H * 0.09], { size: 80, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([x0, ly - 9 * u, x1 - x0, 18 * u], { fill: 'secondary', radius: 9 * u, name: 'Hat çizgisi' })),
        Array.from({ length: n }, (_, i) => {
          const x = x0 + (x1 - x0) * i / (n - 1), home = i === 0, d = home ? 64 * u : 40 * u, up = i % 2 === 0;
          return [home ? K.lk.accent(k.ellipse([x - d / 2, ly - d / 2, d, d], { fill: 'secondary', stroke: 'light', sw: 8 * u, name: 'Ev durağı' })) : k.ellipse([x - d / 2, ly - d / 2, d, d], { fill: 'light', stroke: 'secondary', sw: 8 * u, name: 'Durak' }),
            home ? K.icon('ev', [x - 18 * u, ly - 18 * u, 36 * u, 36 * u], { fill: 'light', name: 'Ev ikonu' }) : null,
            K.plain(`{duraklar:sol${i}}`, [x - W * 0.1, up ? ly - H * 0.115 : ly + H * 0.045, W * 0.2, H * 0.05], { font: 'heading', w: 800, size: 32, name: (i + 1) + '. durak' }),
            K.plain(`{duraklar:sag${i}}`, [x - W * 0.1, up ? ly - H * 0.065 : ly + H * 0.095, W * 0.2, H * 0.04], { size: 28, color: 'secondary^dark', name: (i + 1) + '. süre' })];
        }),
        K.foot('split'));
    },
  }),

  // 34) Üç kırımlı broşür
  T('ko9-brosur', {
    label: 'Üç kırımlı broşür', desc: 'Açılmış üç kırımlı broşür: kenar paneller hafif açılı, ortada fotoğraf, yanlarda yazı ve liste', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Yeni proje tanıtımı'), F('alt', 'Sol panel yazısı', 'Şehrin yeni yaşam alanı: 120 daire, sosyal tesis, kapalı otopark.'), F('liste', 'Sağ panel (her satıra bir)', 'Havuz\nSpor salonu\nOyun parkı\n7/24 güvenlik')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, top = H * 0.2, bh = Math.min(H * 0.52, W * 0.72), pw = W * 0.3, mx = (W - pw) / 2, sk = bh * 0.06;
      return out(K.bg('spot', { y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        shadow(hexFill(k.poly([[0, 0.06], [1, 0], [1, 1], [0, 0.94]], [mx - pw * 0.96, top, pw * 0.96, bh], { fill: '#f1f2f4', name: 'Sol panel' })), u, 35),
        shadow(hexFill(k.poly([[0, 0], [1, 0.06], [1, 0.94], [0, 1]], [mx + pw, top, pw * 0.96, bh], { fill: '#e6e8ec', name: 'Sağ panel' })), u, 35),
        shadow(k.rect([mx, top, pw, bh], { fill: 'primary', name: 'Orta panel' }), u, 40),
        k.photo('foto1', [mx + pw * 0.06, top + bh * 0.05, pw * 0.88, bh * 0.56], { name: 'Fotoğraf' }),
        k.logo([mx + pw * 0.1, top + bh * 0.66, pw * 0.8, bh * 0.14], 'primary', { align: 'c' }),
        K.lk.accent(k.rect([mx + pw * 0.2, top + bh * 0.84, pw * 0.6, 5 * u], { fill: 'secondary', name: 'Orta çizgi' })),
        hexFill(K.plain('{alt}', [mx - pw * 0.88, top + bh * 0.14, pw * 0.8, bh * 0.6], { size: 22, w: 600, maxLines: 8, lh: 1.35, align: 'left', color: '#2b2e35', key: 'alt', name: 'Sol panel yazısı' })),
        hexFill(K.plain('{liste:madde}', [mx + pw * 1.08, top + bh * 0.16, pw * 0.82, bh * 0.6], { size: 24, w: 700, maxLines: 6, lh: 1.6, align: 'left', color: '#2b2e35', name: 'Liste' })),
        K.foot('split'));
    },
  }),

  // 35) Dizüstü ekranı
  T('ko9-dizustu', {
    label: 'Dizüstü bilgisayar ekranı', desc: 'Dizüstü bilgisayar: ekranda fotoğraf ve adres çubuğu, altında klavye gövdesi', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Evi bilgisayardan gezin'), F('link', 'Adres çubuğu', 'sanaltur.com/defne-evleri'), F('alt', 'Alt yazı', '360° sanal tur linki profilimizde')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = W * 0.78, sh = sw * 0.62, sx = (W - sw) / 2, sy = H * 0.22, bezel = sw * 0.035;
      return out(K.bg('spot', { y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.13], { size: 68, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        shadow(hexFill(k.rect([sx, sy, sw, sh], { fill: '#1b1d22', radius: 20 * u, name: 'Ekran kasası' })), u, 50),
        hexFill(k.rect([sx + bezel, sy + bezel, sw - bezel * 2, sh * 0.08], { fill: '#eef0f3', name: 'Tarayıcı çubuğu' })),
        [0, 1, 2].map(i => hexFill(k.ellipse([sx + bezel + 14 * u + i * 22 * u, sy + bezel + sh * 0.02, 14 * u, 14 * u], { fill: ['#ff5f57', '#febc2e', '#28c840'][i], name: 'Pencere düğmesi' }))),
        hexFill(k.rect([sx + sw * 0.2, sy + bezel + sh * 0.012, sw * 0.6, sh * 0.055], { fill: '#ffffff', radius: 12 * u, name: 'Adres kutusu' })),
        hexFill(K.plain('{link}', [sx + sw * 0.22, sy + bezel + sh * 0.012, sw * 0.56, sh * 0.055], { size: 18, color: '#4a4e58', key: 'link', name: 'Adres' })),
        k.photo('foto1', [sx + bezel, sy + bezel + sh * 0.08, sw - bezel * 2, sh - bezel * 2 - sh * 0.08], { name: 'Fotoğraf' }),
        K.lk.accent(k.ellipse([W / 2 - 50 * u, sy + sh * 0.5 - 50 * u, 100 * u, 100 * u], { fill: 'secondary@0.85', name: 'Oynat düğmesi' })),
        K.icon('kure', [W / 2 - 28 * u, sy + sh * 0.5 - 28 * u, 56 * u, 56 * u], { fill: 'light', name: '360 ikonu' }),
        hexFill(k.poly([[0.04, 0], [0.96, 0], [1, 1], [0, 1]], [sx - sw * 0.08, sy + sh, sw * 1.16, sh * 0.07], { fill: '#c7cbd2', name: 'Klavye gövdesi' })),
        hexFill(k.rect([W / 2 - sw * 0.1, sy + sh, sw * 0.2, sh * 0.025], { fill: '#9aa0aa', radius: 6 * u, name: 'Açma oyuğu' })),
        K.text('{alt}', [W * 0.08, sy + sh * 1.07 + H * 0.04, W * 0.84, H * 0.05], { size: 30, w: 700, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 36) Reklam panosu
  T('ko9-reklam-panosu', {
    label: 'Yol kenarı reklam panosu', desc: 'Gökyüzü ve bulutlar, iki direk üstünde dev pano: solda fotoğraf, sağda yazı', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Büyük açılış'), F('alt', 'Alt yazı', 'Yeni şubemiz Cumhuriyet Caddesi’nde')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.92, bh = Math.min(bw * 0.5, H * 0.34), bx = (W - bw) / 2, by = H * 0.14, gy = H * 0.76;
      const cloud = (x, y, s) => [[0, 0.3, 0.5], [0.3, 0, 0.6], [0.65, 0.25, 0.45]].map(([dx, dy, r]) => hexFill(k.ellipse([x + dx * s, y + dy * s, r * s, r * s * 0.8], { fill: '#ffffff@0.9', name: 'Bulut' })));
      return out(hexFill(k.rect([0, 0, W, gy], { fill: '#9fd3f5', fill2: '#e8f6ff', angle: 180, name: 'Gökyüzü' })),
        cloud(W * 0.05, H * 0.05, W * 0.24), cloud(W * 0.7, H * 0.55, W * 0.2),
        hexFill(k.rect([0, gy, W, H - gy], { fill: '#6f9a4e', fill2: '#3f6a2a', angle: 180, name: 'Çimen' })),
        [0.25, 0.75].map(f => hexFill(k.rect([bx + bw * f - 14 * u, by + bh, 28 * u, gy - by - bh + H * 0.03], { fill: '#5a5f68', name: 'Direk' }))),
        hexFill(k.rect([bx + bw * 0.1, by + bh + 20 * u, bw * 0.8, 10 * u], { fill: '#7a7f88', name: 'Bakım yolu' })),
        shadow(hexFill(k.rect([bx, by, bw, bh], { fill: '#2a2d34', name: 'Pano kasası' })), u, 40),
        k.photo('foto1', [bx + 12 * u, by + 12 * u, bw * 0.5, bh - 24 * u], { name: 'Fotoğraf' }),
        k.rect([bx + bw * 0.5 + 12 * u, by + 12 * u, bw * 0.5 - 24 * u, bh - 24 * u], { fill: 'primary', name: 'Yazı alanı' }),
        K.head('{baslik}', [bx + bw * 0.53, by + bh * 0.12, bw * 0.44, bh * 0.44], { size: 60, maxLines: 2, lh: 0.95, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([bx + bw * 0.6, by + bh * 0.6, bw * 0.3, 5 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.plain('{alt}', [bx + bw * 0.53, by + bh * 0.66, bw * 0.44, bh * 0.26], { size: 20, maxLines: 3, name: 'Alt yazı', key: 'alt' }),
        K.foot('split'));
    },
  }),

  // 37) Jaluzi
  T('ko9-jaluzi', {
    label: 'Jaluzi arkasından', desc: 'Tam fotoğrafın üst yarısında yatay jaluzi lamelleri, aralanan boşlukta başlık', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Gün ışığı odalarınızda'), F('alt', 'Alt yazı', 'Güney cephe, gün boyu güneş alan 3+1')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, n = 9, lh = H * 0.045, top = 0, slats = [];
      for (let i = 0; i < n; i++) slats.push(hexFill(k.rect([0, top + i * lh * 1.08, W, lh], { fill: '#f1efe9', fill2: '#cfccc4', angle: 180, name: 'Lamel' })), hexFill(k.rect([0, top + i * lh * 1.08 + lh, W, lh * 0.08], { fill: '#000000@0.2', name: 'Lamel gölgesi' })));
      const by = n * lh * 1.08;
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), slats,
        [0.2, 0.8].map(f => hexFill(k.rect([W * f, 0, 3 * u, by], { fill: '#b9b5ab', name: 'İp' }))),
        hexFill(k.rect([0, by, W, 16 * u], { fill: '#b9b5ab', name: 'Alt çıta' })),
        k.rect([0, H * 0.52, W, H * 0.48], { fill: 'dark@0', fill2: 'dark@0.88', angle: 180, name: 'Koyu geçiş' }),
        K.head('{baslik}', [W * 0.06, H * 0.6, W * 0.88, H * 0.14], { size: 76, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.4, H * 0.745, W * 0.2, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.text('{alt}', [W * 0.08, H * 0.76, W * 0.84, H * 0.05], { size: 30, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 38) Bölünmüş başlık
  T('ko9-bolunmus-baslik', {
    label: 'Fotoğrafla bölünmüş başlık', desc: 'Dev iki kelimelik başlık: üst kelime, araya giren fotoğraf şeridi, alt kelime', photos: 1,
    fields: [stilF('Krom'), F('ust', 'Üst kelime', 'MODERN'), F('altk', 'Alt kelime', 'YAŞAM'), F('alt', 'Detaylar', '1+1’den 4+1’e kadar seçenekler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, y1 = H * 0.06, th = H * 0.17, py = y1 + th + H * 0.015, ph = H * 0.34;
      return out(K.bg('grad', { angle: 160 }),
        K.head('{ust}', [W * 0.03, y1, W * 0.94, th], { size: 220, maxLines: 1, lh: 0.9, key: 'ust', name: 'Üst kelime' }),
        k.photo('foto1', [0, py, W, ph], { name: 'Fotoğraf' }),
        K.lk.accent(k.rect([0, py - 6 * u, W, 6 * u], { fill: 'secondary', name: 'Üst kenar' })),
        K.lk.accent(k.rect([0, py + ph, W, 6 * u], { fill: 'secondary', name: 'Alt kenar' })),
        K.head('{altk}', [W * 0.03, py + ph + H * 0.015, W * 0.94, th], { size: 220, maxLines: 1, lh: 0.9, key: 'altk', name: 'Alt kelime' }),
        K.text('{alt}', [W * 0.08, py + ph + th + H * 0.03, W * 0.84, H * 0.05], { size: 30, w: 700, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 39) Pasaport sayfası
  T('ko9-pasaport', {
    label: 'Pasaport sayfası', desc: 'Guilloş desenli pasaport sayfası: vesikalık yerinde fotoğraf, bilgi satırları, eğik vize damgaları', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Yeni evinize vizeniz hazır'), F('bilgi', 'Bilgiler (Etiket: değer)', 'Tür: 3+1 daire\nKonum: {yer}\nAlan: 140 m²\nTeslim: Hemen'), F('damga', 'Damga yazısı', 'ONAYLANDI')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.88, ph = Math.min(pw * 0.72, H * 0.5), px = (W - pw) / 2, py = H * 0.2, ink = '#2b3340', g = [];
      for (let i = 0; i < 7; i++) g.push(hexFill(k.ellipse([px + pw * (0.1 + i * 0.05), py + ph * (0.12 + i * 0.03), pw * (0.8 - i * 0.1), ph * (0.76 - i * 0.06)], { stroke: '#b9c9d6@0.6', sw: 2 * u, name: 'Guilloş' })));
      const fw = pw * 0.3, fh = fw * 1.3;
      return out(K.bg('grad', { angle: 200 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        shadow(hexFill(k.rect([px, py, pw, ph], { fill: '#eef3f5', radius: 16 * u, name: 'Pasaport sayfası' })), u, 45), g,
        hexFill(K.plain('PASAPORT · PASSPORT', [px + pw * 0.05, py + ph * 0.03, pw * 0.9, ph * 0.08], { font: 'heading', w: 800, size: 20, tr: 200, align: 'left', color: '#6a7a8a', name: 'Sayfa başlığı' })),
        k.photo('foto1', [px + pw * 0.05, py + ph * 0.14, fw, fh], { name: 'Fotoğraf' }),
        [0, 1, 2, 3].map(i => [hexFill(K.plain(`{bilgi:sol${i}}`, [px + pw * 0.4, py + ph * (0.15 + i * 0.17), pw * 0.3, ph * 0.06], { size: 16, w: 700, tr: 100, upper: true, align: 'left', color: '#6a7a8a', name: (i + 1) + '. etiket' })),
          hexFill(K.plain(`{bilgi:sag${i}}`, [px + pw * 0.4, py + ph * (0.21 + i * 0.17), pw * 0.3, ph * 0.08], { font: 'heading', w: 800, size: 28, align: 'left', color: ink, name: (i + 1) + '. değer' }))]),
        hexFill(K.plain('<<<LAYERLINE<<<<<<<<<<<<<<<<<<<<<', [px + pw * 0.05, py + ph * 0.86, pw * 0.9, ph * 0.08], { font: 'Space Mono', w: 400, size: 18, align: 'left', color: '#8a96a3', name: 'Makine satırı' })),
        rot(-14, K.lk.accent(k.rect([px + pw * 0.68, py + ph * 0.36, pw * 0.28, ph * 0.16], { stroke: 'secondary', sw: 6 * u, radius: 12 * u, name: 'Damga' }))),
        rot(-14, K.plain('{damga}', [px + pw * 0.68, py + ph * 0.36, pw * 0.28, ph * 0.16], { font: 'heading', w: 900, size: 30, tr: 80, color: 'secondary^light', key: 'damga', name: 'Damga yazısı' })),
        rot(10, hexFill(k.ellipse([px + pw * 0.05, py + ph * 0.66, pw * 0.22, pw * 0.22], { stroke: '#c0392b@0.6', sw: 5 * u, name: 'Yuvarlak damga' }))),
        rot(10, hexFill(K.plain('{il|yer}', [px + pw * 0.05, py + ph * 0.66 + pw * 0.08, pw * 0.22, pw * 0.06], { font: 'heading', w: 800, size: 18, upper: true, color: '#c0392b@0.7', name: 'Damga şehri' }))),
        K.foot('split'));
    },
  }),

  // 40) Sayı kartları (çevirmeli)
  T('ko9-sayi-kartlari', {
    label: 'Çevirmeli sayı kartları', desc: 'Eski tip çevirmeli saat kartları: iki büyük sayı kartı, orta kırık çizgi, altında etiketler', photos: 0,
    fields: [stilF('3D'), F('ust', 'Üst yazı', 'Teslime kalan'), F('sayi1', '1. sayı', '45'), F('etiket1', '1. etiket', 'GÜN'), F('sayi2', '2. sayı', '12'), F('etiket2', '2. etiket', 'SAAT'), F('alt', 'Alt yazı', 'Erken rezervasyon fiyatları teslimde bitiyor')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = Math.min(W * 0.38, H * 0.26), ch = cw * 1.15, gap = W * 0.06, x0 = (W - cw * 2 - gap) / 2, cy = H * 0.26;
      const card = (i, key, lab) => {
        const x = x0 + i * (cw + gap);
        return [shadow(hexFill(k.rect([x, cy, cw, ch], { fill: '#1d1f24', radius: 22 * u, name: (i + 1) + '. kart' })), u, 55),
          hexFill(k.rect([x, cy, cw, ch / 2], { fill: '#26292f', radius: 22 * u, name: 'Üst yarı' })),
          hexFill(K.plain(`{${key}}`, [x, cy, cw, ch], { font: 'heading', w: 900, size: 230, color: '#f4f4f4', key, name: (i + 1) + '. sayı' })),
          hexFill(k.rect([x, cy + ch / 2 - 3 * u, cw, 6 * u], { fill: '#0b0c0e', name: 'Kırık çizgi' })),
          [0, 1].map(s => hexFill(k.rect([x + (s ? cw - 10 * u : 0), cy + ch / 2 - 18 * u, 10 * u, 36 * u], { fill: '#5a5f68', radius: 4 * u, name: 'Menteşe' }))),
          K.plain(`{${lab}}`, [x, cy + ch + H * 0.02, cw, H * 0.05], { font: 'heading', w: 800, size: 34, tr: 200, key: lab, name: (i + 1) + '. etiket' })];
      };
      return out(K.bg('spot', { y: 0.38 }),
        K.text('{ust}', [W * 0.08, H * 0.1, W * 0.84, H * 0.07], { size: 46, w: 800, key: 'ust', name: 'Üst yazı' }),
        card(0, 'sayi1', 'etiket1'), card(1, 'sayi2', 'etiket2'),
        K.lk.accent(k.rect([W * 0.3, cy + ch + H * 0.1, W * 0.4, 6 * u], { fill: 'secondary', name: 'Ayraç' })),
        K.head('{alt}', [W * 0.08, cy + ch + H * 0.13, W * 0.84, H * 0.1], { size: 44, maxLines: 2, upper: false, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
];
