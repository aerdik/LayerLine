// Şablon paketi 14 (0.53): 40 yeni düzen, "Dikkat çekici" grubunda (8. parti). Tasarım akımları (Bauhaus, Memphis,
// İsviçre ızgarası, Art Deco, sade beyaz, kalın kutulu, 70'ler kemerleri, parıltılı krom, çift ton), çizimli sahneler
// (şehir silueti, gece, dağ, deniz, orman, izometrik ev, mavi kopya, piksel ev, ışıklı ev çizgisi) ve nesne
// görünümleri (mantar pano, ahşap masa, altın tablo, duvar afişi, vitrin, tente, kraft etiket, ayna, kitap, plak, saat).
import { kit, SIZES, stilF, personF } from './tplkit.js';
import { makeFx } from './effects.js';

const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], photos: 0, ...o });
const F = (key, label, def, more = {}) => ({ key, label, def, ...more });
const out = (...a) => ({ bg: 'dark', layers: a.flat(6).filter(Boolean) });
const shadow = (L, u, o = 45) => { L.effects = [...(L.effects || []), makeFx('drop', { dx: 0, dy: Math.round(12 * u), blur: Math.round(28 * u), opacity: o, color: '#000000' })]; return L; };
const hexFill = L => { if (L.roles) L.roles.fill = null; return L; };
const rot = (r, L) => { L.rot = r; return L; };
const arc = (cx, cy, r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const polyAbs = (k, pts, o) => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(1, Math.max(...xs) - x0), h = Math.max(1, Math.max(...ys) - y0); return k.poly(pts.map(([x, y]) => [(x - x0) / w, (y - y0) / h]), [x0, y0, w, h], o); };
// döndürülmüş kartta fotoğraf (kart merkezi etrafında)
function cardPhoto(k, u, key, b, r, name, pad, bottom) {
  const [x, y, w, h] = b, ch = h + pad + bottom;
  const card = shadow(hexFill(k.rect([x - pad, y - pad, w + pad * 2, ch], { fill: '#ffffff', name: name + ' kartı' })), u); card.rot = r;
  const cx = x + w / 2, cy = y - pad + ch / 2, a = r * Math.PI / 180, dy = (y + h / 2) - cy;
  const P = k.photo(key, [cx - dy * Math.sin(a) - w / 2, cy + dy * Math.cos(a) - h / 2, w, h], { name }); P.rot = r;
  return [card, P];
}

export const PACK14 = [
  // 1) Bauhaus
  T('ko8-bauhaus', {
    label: 'Bauhaus (geometrik)', desc: 'Daire, kare ve yarım daire bloklarından kompozisyon, daire fotoğraf, kalın yazı', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'FORM VE FONKSİYON'), F('alt', 'Alt yazı', 'Mimarisiyle öne çıkan 3+1'), F('fiyat', 'Fiyat', '5.300.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.56, H * 0.36);
      return out(k.rect([0, 0, W, H], { fill: '#efe9dd', name: 'Zemin' }),
        K.lk.accent(k.rect([0, 0, W * 0.38, H * 0.5], { fill: 'secondary', name: 'Kare blok' })),
        k.rect([W * 0.38, H * 0.5, W * 0.62, H * 0.08], { fill: 'primary', name: 'Şerit blok' }),
        hexFill(k.poly(arc(0.5, 1, 0.5, Math.PI, Math.PI * 2, 20).concat([[1, 1], [0, 1]]), [W * 0.06, H * 0.58, W * 0.32, H * 0.13], { fill: '#1b1d22', name: 'Yarım daire' })),
        k.photo('foto1', [W * 0.94 - d, H * 0.08, d, d], { radius: d / 2, name: 'Fotoğraf' }),
        hexFill(k.ellipse([W * 0.3, H * 0.42, W * 0.14, W * 0.14], { fill: '#d7263d', name: 'Kırmızı daire' })),
        hexFill(K.plain('{baslik}', [W * 0.06, H * 0.72, W * 0.88, H * 0.12], { font: 'heading', w: 900, size: 80, maxLines: 2, lh: 0.95, align: 'left', color: '#1b1d22', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.42, H * 0.6, W * 0.52, H * 0.05], { size: 26, w: 700, align: 'left', color: '#1b1d22', key: 'alt', name: 'Alt yazı' })),
        K.plain('{fiyat}', [W * 0.4, H * 0.5, W * 0.56, H * 0.08], { font: 'heading', w: 900, size: 40, align: 'right', color: 'on:primary', key: 'fiyat', name: 'Fiyat' }),
        hexFill(k.rect([0, H * 0.86, W, H * 0.14], { fill: '#1b1d22', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.885, h: 60 }));
    },
  }),

  // 2) Memphis
  T('ko8-memphis', {
    label: 'Memphis (eğlenceli desen)', desc: 'Zikzaklar, üçgenler, noktalar ve kıvrımlar; ortada eğik fotoğraf kartı', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Renkli hayatlar için renkli evler'), F('etiket', 'Etiket', 'YENİ')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, zig = [], dots = [];
      for (let i = 0; i <= 10; i++) zig.push([i / 10, i % 2 ? 0 : 1]);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) dots.push(k.ellipse([W * (0.62 + c * 0.07), H * (0.78 + r * 0.045), 10 * u, 10 * u], { fill: 'light@0.7', name: 'Nokta' }));
      const wave = []; for (let i = 0; i <= 24; i++) wave.push([i / 24, 0.5 + Math.sin(i / 24 * Math.PI * 4) * 0.5]);
      return out(k.rect([0, 0, W, H], { fill: 'primary', name: 'Zemin' }),
        K.lk.accent(rot(-10, k.poly(zig, [W * 0.05, H * 0.06, W * 0.4, H * 0.05], { stroke: 'secondary', sw: 8 * u, name: 'Zikzak' }))),
        K.lk.accent(rot(20, k.poly([[0.5, 0], [1, 1], [0, 1]], [W * 0.78, H * 0.05, W * 0.14, W * 0.14], { fill: 'secondary', name: 'Üçgen' }))),
        hexFill(k.ellipse([W * 0.04, H * 0.68, W * 0.18, W * 0.18], { stroke: '#ffd400', sw: 10 * u, name: 'Halka' })),
        rot(-6, k.poly(wave, [W * 0.27, H * 0.77, W * 0.3, H * 0.035], { stroke: 'light', sw: 6 * u, name: 'Kıvrım' })),
        dots,
        cardPhoto(k, u, 'foto1', [W * 0.16, H * 0.17, W * 0.68, H * 0.38], 4, 'Fotoğraf', 14 * u, 14 * u),
        K.stamp('{etiket}', [W * 0.62, H * 0.13, W * 0.3, H * 0.08], 12),
        K.head('{baslik}', [W * 0.06, H * 0.6, W * 0.88, H * 0.14], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.foot('logo', { y: H * 0.86 }));
    },
  }),

  // 3) İsviçre ızgarası
  T('ko8-isvicre', {
    label: 'İsviçre ızgarası (tipografi)', desc: 'Görünür ızgara çizgileri, sola yaslı dev yazı, küçük fotoğraf ve numaralı bilgi', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'YAŞAM ALANI'), F('no', 'Numara', '01'), F('alt', 'Bilgi', '3+1 · 140 m²\nGüney cephe\n{yer}', { type: 'area' }), F('fiyat', 'Fiyat', '4.450.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, gl = [];
      for (let i = 1; i < 6; i++) gl.push(k.rect([W * i / 6, 0, 1.5 * u, H], { fill: 'light@0.1', name: 'Izgara' }));
      for (let i = 1; i < 8; i++) gl.push(k.rect([0, H * i / 8, W, 1.5 * u], { fill: 'light@0.1', name: 'Izgara' }));
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }), gl,
        K.lk.accent(k.rect([0, 0, W / 6, H / 8], { fill: 'secondary', name: 'Köşe kare' })),
        K.plain('{no}', [0, 0, W / 6, H / 8], { font: 'heading', w: 900, size: 44, color: 'on:secondary', key: 'no', name: 'Numara' }),
        K.head('{baslik}', [W / 6, H / 8, W * 5 / 6, H * 3 / 8], { size: 170, maxLines: 2, lh: 0.88, align: 'left', key: 'baslik', name: 'Başlık' }),
        k.photo('foto1', [W * 3 / 6, H * 4 / 8, W * 3 / 6, H * 3 / 8], { name: 'Fotoğraf' }),
        K.plain('{alt:satir}', [W / 6 + 10 * u, H * 4 / 8 + 10 * u, W * 2 / 6 - 20 * u, H * 2 / 8], { size: 24, w: 700, maxLines: 4, lh: 1.4, align: 'left', key: 'alt', name: 'Bilgi' }),
        K.plain('{fiyat}', [W / 6 + 10 * u, H * 6 / 8, W * 2 / 6 - 20 * u, H / 8], { font: 'heading', w: 900, size: 34, align: 'left', color: 'secondary^dark', key: 'fiyat', name: 'Fiyat' }),
        k.logo([W / 6 + 10 * u, H * 7 / 8 + 10 * u, W * 2 / 6, H / 8 - 20 * u], 'photo', { align: 'l' }));
    },
  }),

  // 4) Art Deco
  T('ko8-art-deco', {
    label: 'Art Deco (altın yelpaze)', desc: 'Simetrik altın yelpaze ışınları, basamaklı çerçeve, ortada kemer fotoğraf', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'ZARAFET'), F('alt', 'Alt yazı', 'Tarihi dokuda restore edilmiş konak'), F('fiyat', 'Fiyat', '12.000.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cx = W / 2, pw = W * 0.5, ph = H * 0.42, py = H * 0.16, fan = [];
      for (let i = 0; i < 13; i++) { const a = Math.PI + i / 12 * Math.PI; fan.push(K.lk.accent(rot(a * 180 / Math.PI, k.rect([cx + Math.cos(a) * W * 0.32 - W * 0.32, py + ph * 0.3 + Math.sin(a) * W * 0.32 - 1.5 * u, W * 0.64, 3 * u], { fill: 'secondary@0.6', name: 'Yelpaze çizgisi' })))); }
      return out(k.rect([0, 0, W, H], { fill: '#0d1b1e', fill2: 'dark', angle: 180, name: 'Zemin' }),
        [0.03, 0.05].map((f, i) => K.lk.accent(k.rect([W * f, H * f * 0.8, W * (1 - 2 * f), H * (1 - 1.6 * f)], { stroke: 'secondary', sw: (3 - i) * u, name: 'Çerçeve' }))),
        fan,
        K.lk.accent(k.rect([cx - pw / 2 - 10 * u, py - 10 * u, pw + 20 * u, ph + 20 * u], { stroke: 'secondary', sw: 6 * u, radius: (pw + 20 * u) / 2, name: 'Kemer çerçeve' })),
        k.photo('foto1', [cx - pw / 2, py, pw, ph], { mask: 'arch', name: 'Fotoğraf' }),
        K.head('{baslik}', [W * 0.08, py + ph + H * 0.04, W * 0.84, H * 0.1], { size: 120, maxLines: 1, tr: 200, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, py + ph + H * 0.14, W * 0.8, H * 0.04], { size: 26, key: 'alt', name: 'Alt yazı' }),
        K.lk.accent(k.poly([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]], [cx - W * 0.03, py + ph + H * 0.19, W * 0.06, W * 0.06], { fill: 'secondary', name: 'Elmas' })),
        K.plain('{fiyat}', [W * 0.1, py + ph + H * 0.19 + W * 0.07, W * 0.8, H * 0.05], { font: 'heading', w: 800, size: 34, tr: 100, color: 'secondary^dark', key: 'fiyat', name: 'Fiyat' }),
        K.foot('center', { h: 40, y: H * 0.89 }));
    },
  }),

  // 5) Sade beyaz
  T('ko8-sade-beyaz', {
    label: 'Sade beyaz (bol boşluk)', desc: 'Beyaz zemin, ince çizgiler, küçük fotoğraf ve çok yalın yazı', photos: 1,
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'satılık'), F('baslik', 'Başlık', 'Sessiz bir sokakta, sakin bir ev.'), F('fiyat', 'Fiyat', '3.750.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ink = '#1b1d22', P = (b, bx, o) => hexFill(K.plain(b, bx, { color: ink, ...o }));
      return out(k.rect([0, 0, W, H], { fill: '#fafaf7', name: 'Zemin' }),
        k.photo('foto1', [W * 0.3, H * 0.14, W * 0.4, H * 0.36], { name: 'Fotoğraf' }),
        P('{ust}', [W * 0.1, H * 0.06, W * 0.8, H * 0.04], { size: 22, w: 500, tr: 600, key: 'ust', name: 'Üst yazı' }),
        P('{baslik}', [W * 0.12, H * 0.56, W * 0.76, H * 0.14], { font: 'heading', w: 500, size: 46, maxLines: 3, lh: 1.25, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.46, H * 0.73, W * 0.08, 2 * u], { fill: 'secondary', name: 'İnce çizgi' })),
        P('{fiyat}', [W * 0.1, H * 0.75, W * 0.8, H * 0.05], { size: 28, w: 600, tr: 100, key: 'fiyat', name: 'Fiyat' }),
        k.logo([W * 0.38, H * 0.88, W * 0.24, H * 0.06], 'light', { align: 'c' }));
    },
  }),

  // 6) Kalın kutular (brütal)
  T('ko8-kalin-kutu', {
    label: 'Kalın kutular (sert çizgi)', desc: 'Kalın siyah çerçeveli kutular, gölgeli bloklar, büyük düz yazı', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'BU FIRSAT KAÇMAZ'), F('fiyat', 'Fiyat', '1.990.000 ₺'), F('alt', 'Detaylar', 'Stüdyo daire · Üniversiteye 5 dk')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, b = 8 * u, ink = '#111111';
      const box = (bx, fill, name) => [hexFill(k.rect([bx[0] + 14 * u, bx[1] + 14 * u, bx[2], bx[3]], { fill: ink, name: name + ' gölgesi' })), k.rect(bx, { fill, stroke: '#111111', sw: b, name })];
      return out(k.rect([0, 0, W, H], { fill: '#f2f0ea', name: 'Zemin' }),
        box([W * 0.06, H * 0.05, W * 0.86, H * 0.18], 'secondary', 'Başlık kutusu'),
        hexFill(K.plain('{baslik}', [W * 0.09, H * 0.06, W * 0.8, H * 0.16], { font: 'heading', w: 900, size: 76, maxLines: 2, lh: 0.95, align: 'left', color: ink, key: 'baslik', name: 'Başlık' })),
        hexFill(k.rect([W * 0.06 + 14 * u, H * 0.27 + 14 * u, W * 0.86, H * 0.38], { fill: ink, name: 'Fotoğraf gölgesi' })),
        k.photo('foto1', [W * 0.06, H * 0.27, W * 0.86, H * 0.38], { name: 'Fotoğraf' }),
        hexFill(k.rect([W * 0.06, H * 0.27, W * 0.86, H * 0.38], { stroke: '#111111', sw: b, name: 'Fotoğraf çerçevesi' })),
        box([W * 0.4, H * 0.62, W * 0.52, H * 0.1], 'light', 'Fiyat kutusu'),
        hexFill(K.plain('{fiyat}', [W * 0.42, H * 0.62, W * 0.48, H * 0.1], { font: 'heading', w: 900, size: 48, color: ink, key: 'fiyat', name: 'Fiyat' })),
        K.lk.accent(k.rect([W * 0.06, H * 0.765, 10 * u, H * 0.04], { fill: 'primary', name: 'Detay çizgisi' })),
        hexFill(K.plain('{alt}', [W * 0.06 + 22 * u, H * 0.76, W * 0.86 - 22 * u, H * 0.05], { size: 28, w: 800, align: 'left', color: ink, key: 'alt', name: 'Detaylar' })),
        hexFill(k.rect([0, H * 0.86, W, H * 0.14], { fill: ink, name: 'Alt bant' })),
        K.foot('split', { y: H * 0.885, h: 60 }));
    },
  }),

  // 7) 70'ler kemerleri
  T('ko8-yetmisler', {
    label: "70'ler gökkuşağı kemerleri", desc: 'Köşeden yükselen iç içe renkli kemerler, yuvarlak yazı, sıcak tonlar',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Eski usul samimiyet'), F('alt', 'Alt yazı', 'Aile şirketi olarak 1978’den beri'), F('etiket', 'Etiket', 'BİZİ ARAYIN')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cols = ['#e85d2a', '#f29e2e', '#f6c745', '#8cb369'], R = W * 0.9, cx = W * 0.5, cy = H * 0.62;
      return out(k.rect([0, 0, W, H], { fill: '#f6ead2', name: 'Zemin' }),
        cols.map((c, i) => { const r = R - i * W * 0.1; return hexFill(k.poly(arc(0.5, 1, 0.5, Math.PI, Math.PI * 2, 30).concat([[1, 1], [0, 1]]), [cx - r / 2, cy - r / 2, r, r / 2], { fill: c, name: (i + 1) + '. kemer' })); }),
        hexFill(k.poly(arc(0.5, 1, 0.5, Math.PI, Math.PI * 2, 30).concat([[1, 1], [0, 1]]), [cx - (R - 4 * W * 0.1) / 2, cy - (R - 4 * W * 0.1) / 2, R - 4 * W * 0.1, (R - 4 * W * 0.1) / 2], { fill: '#f6ead2', name: 'İç boşluk' })),
        hexFill(k.rect([0, cy, W, H - cy], { fill: '#5c3d2e', name: 'Alt alan' })),
        hexFill(K.plain('{baslik}', [W * 0.06, cy + H * 0.03, W * 0.88, H * 0.12], { font: 'script', size: 90, maxLines: 1, color: '#f6ead2', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.08, cy + H * 0.15, W * 0.84, H * 0.05], { size: 28, w: 700, color: '#f6ead2', key: 'alt', name: 'Alt yazı' })),
        K.pill('{etiket}', [W * 0.3, cy + H * 0.22, W * 0.4, H * 0.05], { key: 'etiket', size: 24 }),
        k.logo([W * 0.32, H * 0.08, W * 0.36, H * 0.1], 'light', { align: 'c' }));
    },
  }),

  // 8) Parıltılı krom
  T('ko8-parilti', {
    label: 'Parıltılı yıldızlar', desc: 'Dört köşeli parıltılar, ortada büyük parlak yazı, altta fotoğraf şeridi', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'PARLAYAN FIRSAT'), F('alt', 'Alt yazı', 'Sadece bu hafta, peşin alana özel fiyat')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sp = [[0.5, 0], [0.6, 0.4], [1, 0.5], [0.6, 0.6], [0.5, 1], [0.4, 0.6], [0, 0.5], [0.4, 0.4]];
      return out(K.bg('grad', { angle: 160 }),
        [[0.08, 0.06, 0.16], [0.78, 0.1, 0.12], [0.84, 0.42, 0.08], [0.1, 0.42, 0.1], [0.46, 0.02, 0.07]].map(([x, y, s], i) => K.lk.accent(k.poly(sp, [W * x, H * y, W * s, W * s], { fill: i % 2 ? 'light' : 'secondary', name: (i + 1) + '. parıltı' }))),
        K.head('{baslik}', [W * 0.04, H * 0.18, W * 0.92, H * 0.24], { size: 150, maxLines: 2, lh: 0.95, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, H * 0.43, W * 0.8, H * 0.07], { size: 30, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        k.photo('foto1', [0, H * 0.54, W, H * 0.3], { name: 'Fotoğraf' }),
        K.lk.accent(k.rect([0, H * 0.54, W, 6 * u], { fill: 'secondary', name: 'Üst çizgi' })),
        K.foot('split'));
    },
  }),

  // 9) Çift ton fotoğraf
  T('ko8-cift-ton', {
    label: 'Çift ton fotoğraf', desc: 'Fotoğrafın üstünde marka renginde yarı saydam ton, büyük kontur yazı', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'ŞEHRİN KALBİNDE'), F('alt', 'Detaylar', 'Ofis ve konut bir arada · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx;
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, 0, W, H], { fill: 'primary@0.55', name: 'Renk tonu' }),
        k.rect([0, H * 0.5, W, H * 0.5], { fill: 'secondary@0', fill2: 'secondary@0.55', angle: 180, name: 'İkinci ton' }),
        K.head('{baslik}', [W * 0.04, H * 0.3, W * 0.92, H * 0.3], { size: 190, maxLines: 2, lh: 0.9, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.35, H * 0.62, W * 0.3, 6 * u], { fill: 'light', name: 'Çizgi' })),
        K.text('{alt}', [W * 0.08, H * 0.65, W * 0.84, H * 0.05], { size: 32, w: 700, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 10) Kesik kâğıt kolaj
  T('ko8-kagit-kolaj', {
    label: 'Kesik kâğıt kolaj', desc: 'Eğri kesilmiş renkli kâğıt parçaları, üst üste iki fotoğraf, el yazısı not', photos: 2,
    fields: [stilF('Cam'), F('ust', 'El yazısı', 'Evin her köşesi'), F('baslik', 'Başlık', 'Işık, ferahlık ve huzur'), F('alt', 'Detaylar', '3+1 · Teraslı · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, blob = (n, seed) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, r = 0.42 + ((i * 37 + seed) % 9) / 100; return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]; });
      return out(k.rect([0, 0, W, H], { fill: '#f3ede2', name: 'Zemin' }),
        K.lk.accent(rot(-8, k.poly(blob(14, 3), [W * 0.02, H * 0.06, W * 0.6, H * 0.44], { fill: 'secondary', name: '1. kâğıt' }))),
        rot(10, k.poly(blob(12, 7), [W * 0.42, H * 0.28, W * 0.56, H * 0.4], { fill: 'primary', name: '2. kâğıt' })),
        cardPhoto(k, u, 'foto1', [W * 0.1, H * 0.1, W * 0.44, H * 0.3], -5, '1. fotoğraf', 10 * u, 10 * u),
        cardPhoto(k, u, 'foto2', [W * 0.46, H * 0.32, W * 0.44, H * 0.3], 6, '2. fotoğraf', 10 * u, 10 * u),
        hexFill(K.plain('{ust}', [W * 0.06, H * 0.66, W * 0.88, H * 0.07], { font: 'script', size: 60, color: '#8a6d3b', key: 'ust', name: 'El yazısı' })),
        hexFill(K.plain('{baslik}', [W * 0.06, H * 0.73, W * 0.88, H * 0.07], { font: 'heading', w: 900, size: 50, color: '#1b1d22', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.06, H * 0.8, W * 0.88, H * 0.04], { size: 24, w: 600, color: '#555555', key: 'alt', name: 'Detaylar' })),
        k.logo([W * 0.36, H * 0.88, W * 0.28, H * 0.07], 'light', { align: 'c' }));
    },
  }),

  // 11) Dergi iki sayfa: büyük baş harf
  T('ko8-dergi-yazi', {
    label: 'Dergi yazısı (büyük baş harf)', desc: 'Üstte fotoğraf, altta büyük baş harfle başlayan dergi paragrafı ve başlık', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Bir evin hikâyesi'), F('metin', 'Paragraf', 'Bu ev, 1960’larda bir öğretmen ailesi tarafından yapıldı. Bahçesindeki zeytin ağacı hâlâ meyve veriyor. Yeni sahibini bekliyor.', { type: 'area' }), F('imza', 'İmza', '— {firma}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ink = '#1b1d22', txt = String(ctx.fields?.metin ?? 'Bu ev').trim(), first = (txt[0] || 'B').toLocaleUpperCase('tr-TR');
      return out(k.rect([0, 0, W, H], { fill: '#faf7f0', name: 'Sayfa' }),
        k.photo('foto1', [0, 0, W, H * 0.42], { name: 'Fotoğraf' }),
        hexFill(K.plain('{baslik}', [W * 0.06, H * 0.45, W * 0.88, H * 0.08], { font: 'heading', w: 900, size: 64, align: 'left', color: ink, key: 'baslik', name: 'Başlık' })),
        K.lk.accent(k.rect([W * 0.06, H * 0.54, W * 0.14, 5 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.lk.head(K.plain(first, [W * 0.04, H * 0.56, W * 0.2, H * 0.14], { font: 'heading', w: 900, size: 180, color: 'secondary^dark', name: 'Baş harf' })),
        hexFill(K.plain('{metin}', [W * 0.24, H * 0.57, W * 0.7, H * 0.2], { size: 26, w: 500, maxLines: 7, lh: 1.4, align: 'left', color: ink, key: 'metin', name: 'Paragraf' })),
        hexFill(K.plain('{imza}', [W * 0.24, H * 0.79, W * 0.7, H * 0.04], { font: 'script', size: 40, align: 'right', color: '#8a6d3b', key: 'imza', name: 'İmza' })),
        hexFill(k.rect([0, H * 0.86, W, H * 0.14], { fill: '#1b1d22', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.885, h: 60 }));
    },
  }),

  // 12) Yumuşak lekeler
  T('ko8-yumusak-leke', {
    label: 'Yumuşak renk lekeleri', desc: 'Bulanık renk lekeleri üzerinde cam kart, yalın başlık ve fiyat',
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Yeni ilan'), F('baslik', 'Başlık', 'Bahçe içinde 2+1'), F('fiyat', 'Fiyat', '2.700.000 ₺'), F('alt', 'Detaylar', '90 m² · Site içi · Havuz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, blob = (x, y, r, fill, n) => { const L = k.ellipse([x - r, y - r, r * 2, r * 2], { fill, fill2: fill.split('@')[0] + '@0', radial: true, name: n }); return L; };
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        K.lk.accent(blob(W * 0.2, H * 0.2, W * 0.6, 'secondary@0.8', '1. leke')), blob(W * 0.85, H * 0.45, W * 0.6, 'primary@0.9', '2. leke'), blob(W * 0.3, H * 0.85, W * 0.5, 'light@0.35', '3. leke'),
        K.lk.panel(k.rect([W * 0.1, H * 0.28, W * 0.8, H * 0.42], { fill: 'light@0.12', stroke: 'light@0.35', sw: 2 * u, radius: 40 * u, name: 'Cam kart' })),
        K.text('{ust}', [W * 0.14, H * 0.32, W * 0.72, H * 0.04], { size: 24, w: 800, upper: true, tr: 300, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.14, H * 0.37, W * 0.72, H * 0.14], { size: 76, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [W * 0.14, H * 0.52, W * 0.72, H * 0.08], { size: 66, maxLines: 1, upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.text('{alt}', [W * 0.14, H * 0.61, W * 0.72, H * 0.04], { size: 24, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 13) Işıklı ev çizgisi
  T('ko8-isikli-ev', {
    label: 'Işıklı ev çizgisi', desc: 'Tek çizgiyle çizilmiş ışıklı ev silueti, içinde yazı, karanlık zemin',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'EVİNİZ'), F('alt', 'Alt yazı', 'Değerini öğrenin, ücretsiz ekspertiz'), F('cta', 'Çağrı', '{telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, hw = Math.min(W * 0.76, H * 0.5), hh = hw * 0.9, hx = (W - hw) / 2, hy = H * 0.1;
      const house = K.fx(k.poly([[0, 0.4], [0.5, 0], [1, 0.4], [0.9, 0.4], [0.9, 1], [0.1, 1], [0.1, 0.4]], [hx, hy, hw, hh], { stroke: 'secondary', sw: 10 * u, name: 'Ev çizgisi' }), [['glow', { size: Math.round(36 * u), opacity: 80, color: K.hex('secondary') }]]);
      return out(k.rect([0, 0, W, H], { fill: '#0a0c12', name: 'Zemin' }),
        K.lk.accent(house),
        K.fx(k.rect([hx + hw * 0.42, hy + hh * 0.66, hw * 0.16, hh * 0.34], { stroke: 'light', sw: 6 * u, name: 'Kapı' }), [['glow', { size: Math.round(20 * u), opacity: 60, color: '#ffffff' }]]),
        K.head('{baslik}', [hx + hw * 0.14, hy + hh * 0.38, hw * 0.72, hh * 0.24], { size: 120, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, hy + hh + H * 0.05, W * 0.84, H * 0.08], { size: 32, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.pill('{cta}', [W * 0.2, hy + hh + H * 0.15, W * 0.6, H * 0.06], { key: 'cta', size: 30, upper: false }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 14) İzometrik ev
  T('ko8-izometrik-ev', {
    label: 'İzometrik ev çizimi', desc: 'Üç boyutlu görünen izometrik ev (çatı, iki duvar, pencereler), yanında bilgiler',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'PROJEDEN SATIŞ'), F('alt', 'Detaylar', 'Temel atma fiyatlarıyla\nTeslim 2028\nKredi imkânı', { type: 'area' }), F('fiyat', 'Fiyat', '2.400.000 ₺’den')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.32, H * 0.2), cx = W * 0.5, cy = H * 0.34, dx = s * 0.87, dy = s * 0.5;
      const P = (pts, fill, n) => polyAbs(k, pts.map(([a, b]) => [cx + a, cy + b]), { fill, name: n });
      const L = [[-dx, -dy * 0.2], [0, dy * 0.8], [0, dy * 0.8 + s], [-dx, -dy * 0.2 + s]], R = [[0, dy * 0.8], [dx, -dy * 0.2], [dx, -dy * 0.2 + s], [0, dy * 0.8 + s]];
      const roofL = [[-dx, -dy * 0.2], [-dx * 0.1, -dy * 1.6], [dx * 0.1, -dy * 0.6], [0, dy * 0.8]], roofR = [[0, dy * 0.8], [dx * 0.1, -dy * 0.6], [-dx * 0.1, -dy * 1.6], [dx, -dy * 0.2]];
      const win = (pts, n) => P(pts, 'light@0.85', n);
      return out(K.bg('spot', { y: 0.35 }),
        P(L, 'primary', 'Sol duvar'), P(R, 'dark@0.9', 'Sağ duvar'),
        K.lk.accent(P(roofL, 'secondary', 'Çatı sol')), P(roofR, 'secondary@0.7', 'Çatı sağ'),
        win([[-dx * 0.75, s * 0.2], [-dx * 0.45, s * 0.37], [-dx * 0.45, s * 0.6], [-dx * 0.75, s * 0.43]], 'Pencere'),
        win([[dx * 0.3, s * 0.48], [dx * 0.6, s * 0.31], [dx * 0.6, s * 0.54], [dx * 0.3, s * 0.71]], 'Pencere'),
        P([[-dx * 0.35, s * 0.62], [-dx * 0.15, s * 0.73], [-dx * 0.15, s * 1.21], [-dx * 0.35, s * 1.1]], 'secondary@0.9', 'Kapı'),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.1], { size: 90, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.plain('{alt:madde}', [W * 0.14, cy + s + dy + H * 0.03, W * 0.72, H * 0.1], { size: 28, w: 700, maxLines: 3, lh: 1.4, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.pill('{fiyat}', [W * 0.2, Math.min(cy + s + dy + H * 0.14, H * 0.8), W * 0.6, H * 0.06], { key: 'fiyat', size: 28, upper: false }),
        K.foot('split'));
    },
  }),

  // 15) Gece şehir silueti
  T('ko8-sehir-silueti', {
    label: 'Gece şehir silueti', desc: 'Altta pencereleri yanan bina siluetleri, ay, yıldızlar ve başlık',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Şehrin ışıkları sizi bekliyor'), F('alt', 'Detaylar', 'Merkezde yeni rezidans · Satışlar başladı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, base = H, bs = [[0, 0.3, 0.12], [0.11, 0.42, 0.1], [0.2, 0.26, 0.14], [0.33, 0.5, 0.12], [0.44, 0.34, 0.1], [0.53, 0.58, 0.14], [0.66, 0.38, 0.1], [0.75, 0.46, 0.13], [0.87, 0.3, 0.13]], blds = [], wins = [];
      bs.forEach(([x, h, w], i) => { const bx = W * x, bw = W * w, bh = H * h; blds.push(hexFill(k.rect([bx, base - bh, bw, bh], { fill: '#0f1420', name: 'Bina' })));
        for (let r = 0; r < Math.floor(bh / (H * 0.04)); r++) for (let c = 0; c < 3; c++) if ((r * 3 + c + i) % 3) { const L = k.rect([bx + bw * (0.15 + c * 0.27), base - bh + H * 0.02 + r * H * 0.04, bw * 0.16, H * 0.018], { fill: (r + c + i) % 4 ? 'secondary@0.8' : 'light@0.3', name: 'Pencere' }); wins.push((r + c + i) % 4 ? K.lk.accent(L) : L); } });
      return out(k.rect([0, 0, W, H], { fill: '#141b33', fill2: '#05070d', angle: 180, name: 'Gökyüzü' }),
        K.bg('dots', { n: 40 }).slice(1),
        hexFill(k.ellipse([W * 0.74, H * 0.06, W * 0.16, W * 0.16], { fill: '#f6efd6', name: 'Ay' })),
        K.head('{baslik}', [W * 0.06, H * 0.1, W * 0.66, H * 0.2], { size: 70, maxLines: 3, upper: false, align: 'left', lh: 1.05, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.06, H * 0.31, W * 0.7, H * 0.05], { size: 26, maxLines: 2, align: 'left', key: 'alt', name: 'Detaylar' }),
        blds, wins,
        k.rect([0, H * 0.88, W, H * 0.12], { fill: 'dark@0.85', name: 'Alt bant' }),
        K.foot('split', { y: H * 0.895, h: 60 }));
    },
  }),

  // 16) Dağ evi: katmanlı dağlar
  T('ko8-dag-evi', {
    label: 'Dağ evi (katmanlı dağlar)', desc: 'Üç katman dağ silueti, güneş, küçük ev ikonu; doğa evi ilanı',
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Doğanın içinde'), F('baslik', 'Başlık', 'Yayla evi'), F('alt', 'Detaylar', '2 dönüm arazi · Kaynak suyu · Manzara'), F('fiyat', 'Fiyat', '1.850.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, m = (pts, y, h, fill, n) => k.poly(pts, [0, y, W, h], { fill, name: n });
      return out(k.rect([0, 0, W, H], { fill: '#f7d9a8', fill2: '#e9967a', angle: 180, name: 'Gökyüzü' }),
        hexFill(k.ellipse([W * 0.6, H * 0.12, W * 0.22, W * 0.22], { fill: '#fff4d6', name: 'Güneş' })),
        m([[0, 0.6], [0.18, 0.15], [0.35, 0.55], [0.55, 0], [0.75, 0.5], [0.9, 0.25], [1, 0.45], [1, 1], [0, 1]], H * 0.26, H * 0.4, 'primary@0.45', 'Uzak dağlar'),
        m([[0, 0.4], [0.25, 0], [0.45, 0.5], [0.7, 0.1], [1, 0.55], [1, 1], [0, 1]], H * 0.4, H * 0.35, 'primary@0.75', 'Orta dağlar'),
        m([[0, 0.3], [0.3, 0.38], [0.6, 0.1], [1, 0.36], [1, 1], [0, 1]], H * 0.55, H * 0.45, 'dark', 'Yakın tepe'),
        k.rect([0, H * 0.72, W, H * 0.28], { fill: 'dark', name: 'Ön zemin' }),
        K.lk.accent(K.icon('ev', [W * 0.55, H * 0.55, W * 0.12, W * 0.12], { name: 'Ev' })),
        K.script('{ust}', [W * 0.06, H * 0.04, W * 0.6, H * 0.08], { size: 64, align: 'left', key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.06, H * 0.66, W * 0.88, H * 0.09], { size: 90, maxLines: 1, upper: false, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.06, H * 0.75, W * 0.88, H * 0.04], { size: 24, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.plain('{fiyat}', [W * 0.06, H * 0.79, W * 0.88, H * 0.05], { font: 'heading', w: 900, size: 36, align: 'left', color: 'secondary^dark', key: 'fiyat', name: 'Fiyat' }),
        K.foot('split'));
    },
  }),

  // 17) Deniz dalgaları
  T('ko8-deniz-dalga', {
    label: 'Deniz kenarı (dalgalar)', desc: 'Katman katman dalgalar, batan güneş, yazlık ilanı için büyük başlık',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Denize sıfır'), F('alt', 'Detaylar', 'Yazlık 2+1 · Bahçeli · Özel plaj'), F('fiyat', 'Fiyat', '3.200.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, wave = (y, h, fill, ph, n) => { const pts = []; for (let i = 0; i <= 24; i++) pts.push([i / 24, 0.3 + Math.sin(i / 24 * Math.PI * 3 + ph) * 0.3]); pts.push([1, 1], [0, 1]); return k.poly(pts, [0, y, W, h], { fill, name: n }); };
      return out(k.rect([0, 0, W, H], { fill: '#ffcf8a', fill2: '#ff8a65', angle: 180, name: 'Gökyüzü' }),
        hexFill(k.rect([0, 0, W, H * 0.34], { fill: '#2e1f4f', fill2: '#2e1f4f@0', angle: 90, name: 'Akşam gölgesi' })),
        hexFill(k.ellipse([W * 0.3, H * 0.28, W * 0.4, W * 0.4], { fill: '#fff3c4', name: 'Güneş' })),
        wave(H * 0.42, H * 0.6, 'primary@0.55', 0, '1. dalga'), K.lk.accent(wave(H * 0.5, H * 0.5, 'secondary@0.7', 1.5, '2. dalga')), wave(H * 0.58, H * 0.42, 'primary', 3, '3. dalga'), wave(H * 0.68, H * 0.32, 'dark', 4.5, '4. dalga'),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.14], { size: 120, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.72, W * 0.84, H * 0.05], { size: 30, w: 700, key: 'alt', name: 'Detaylar' }),
        K.pill('{fiyat}', [W * 0.25, H * 0.78, W * 0.5, H * 0.06], { key: 'fiyat', size: 30, upper: false }),
        K.foot('center', { h: 44, y: H * 0.89 }));
    },
  }),

  // 18) Orman: üçgen ağaçlar
  T('ko8-orman', {
    label: 'Orman içinde (ağaçlar)', desc: 'Farklı boy üçgen ağaçlar, aralarında ev, sakin başlık',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Ormanın kıyısında'), F('alt', 'Detaylar', 'Kütük ev · 1 dönüm · Şehre 20 dk'), F('fiyat', 'Fiyat', '2.950.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, base = H * 0.7, trees = [[0.02, 0.3, 0.18], [0.14, 0.4, 0.2], [0.3, 0.24, 0.14], [0.66, 0.36, 0.18], [0.8, 0.28, 0.16], [0.88, 0.42, 0.2]];
      return out(k.rect([0, 0, W, H], { fill: '#0f2a2a', fill2: '#07130f', angle: 180, name: 'Zemin' }),
        K.bg('dots', { n: 25 }).slice(1),
        hexFill(k.rect([0, base, W, H - base], { fill: '#0a1a14', name: 'Toprak' })),
        trees.map(([x, h, w], i) => [hexFill(k.rect([W * (x + w / 2) - 4 * u, base - H * 0.03, 8 * u, H * 0.03], { fill: '#4a3424', name: 'Gövde' })), k.poly([[0.5, 0], [1, 1], [0, 1]], [W * x, base - H * h - H * 0.03, W * w, H * h], { fill: i % 2 ? 'primary' : 'secondary@0.75', name: 'Ağaç' })]),
        K.lk.accent(K.icon('ev', [W * 0.43, base - W * 0.17, W * 0.16, W * 0.16], { name: 'Ev' })),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.12], { size: 90, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, base + H * 0.03, W * 0.84, H * 0.04], { size: 26, w: 700, key: 'alt', name: 'Detaylar' }),
        K.plain('{fiyat}', [W * 0.08, base + H * 0.08, W * 0.84, H * 0.05], { font: 'heading', w: 900, size: 40, color: 'secondary^dark', key: 'fiyat', name: 'Fiyat' }),
        K.foot('split'));
    },
  }),

  // 19) Mavi kopya (teknik çizim)
  T('ko8-mavi-kopya', {
    label: 'Mavi kopya (teknik çizim)', desc: 'Mavi ızgaralı kâğıt, beyaz çizgiyle ev cephesi, ölçü okları ve etiket kutusu',
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'PROJE: DEFNE EVLERİ'), F('olcu', 'Ölçü', '12,40 m'), F('alt', 'Detaylar', '3 kat · 6 daire · Otoparklı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, grid = [], bx = W * 0.14, by = H * 0.22, bw = W * 0.72, bh = H * 0.4;
      for (let i = 1; i < 12; i++) grid.push(k.rect([W * i / 12, 0, 1.5 * u, H], { fill: 'light@0.12', name: 'Izgara' }));
      for (let i = 1; i < 15; i++) grid.push(k.rect([0, H * i / 15, W, 1.5 * u], { fill: 'light@0.12', name: 'Izgara' }));
      const ln = { stroke: 'light', sw: 4 * u };
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#1c4f8a', name: 'Mavi kâğıt' })), grid,
        k.poly([[0, 0.3], [0.5, 0], [1, 0.3], [1, 1], [0, 1]], [bx, by, bw, bh], { ...ln, name: 'Cephe' }),
        [0, 1, 2].map(r => [0, 1].map(c => k.rect([bx + bw * (0.15 + c * 0.45), by + bh * (0.38 + r * 0.2), bw * 0.25, bh * 0.12], { ...ln, name: 'Pencere' }))),
        k.rect([bx, by + bh + H * 0.03, bw, 3 * u], { fill: 'light', name: 'Ölçü çizgisi' }),
        k.poly([[0, 0.5], [1, 0], [1, 1]], [bx, by + bh + H * 0.03 - 10 * u, 20 * u, 20 * u], { fill: 'light', name: 'Ok' }), k.poly([[1, 0.5], [0, 0], [0, 1]], [bx + bw - 20 * u, by + bh + H * 0.03 - 10 * u, 20 * u, 20 * u], { fill: 'light', name: 'Ok' }),
        K.plain('{olcu}', [bx, by + bh + H * 0.04, bw, H * 0.04], { size: 24, w: 700, key: 'olcu', name: 'Ölçü' }),
        K.lk.panel(k.rect([W * 0.46, H * 0.72, W * 0.5, H * 0.12], { stroke: 'light', sw: 3 * u, name: 'Etiket kutusu' })),
        K.plain('{baslik}', [W * 0.48, H * 0.725, W * 0.46, H * 0.06], { font: 'heading', w: 800, size: 22, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [W * 0.48, H * 0.78, W * 0.46, H * 0.05], { size: 18, w: 600, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.lk.accent(k.rect([W * 0.46, H * 0.78, W * 0.5, 2 * u], { fill: 'secondary', name: 'Etiket çizgisi' })),
        K.foot('logo', { y: H * 0.88 }));
    },
  }),

  // 20) Piksel ev
  T('ko8-piksel-ev', {
    label: 'Piksel ev (oyun görünümü)', desc: 'Kare piksellerden ev çizimi, oyun yazısı gibi başlık ve puan çubuğu',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'YENİ SEVİYE: EV SAHİBİ'), F('alt', 'Alt yazı', 'Kiradan kurtulma görevini birlikte bitirelim'), F('puan', 'Puan', 'PUAN 9999')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, map = ['....RR....', '...RRRR...', '..RRRRRR..', '.RRRRRRRR.', 'RRRRRRRRRR', '.WWWWWWWW.', '.WBBWWBBW.', '.WBBWWBBW.', '.WWWDDWWW.', '.WWWDDWWW.'], ps = Math.min(W * 0.06, H * 0.04), x0 = (W - 10 * ps) / 2, y0 = H * 0.2, px = [];
      map.forEach((row, r) => [...row].forEach((c, ci) => { if (c === '.') return; const fill = c === 'R' ? 'secondary' : c === 'W' ? 'light' : c === 'B' ? 'primary' : 'dark'; const L = k.rect([x0 + ci * ps, y0 + r * ps, ps - 2 * u, ps - 2 * u], { fill, name: 'Piksel' }); px.push(c === 'R' ? K.lk.accent(L) : L); }));
      return out(k.rect([0, 0, W, H], { fill: '#1d1b3a', name: 'Zemin' }), K.bg('dots', { n: 30 }).slice(1),
        K.plain('{puan}', [W * 0.06, H * 0.04, W * 0.88, H * 0.05], { font: 'heading', w: 900, size: 30, tr: 100, align: 'right', color: 'secondary^dark', key: 'puan', name: 'Puan' }),
        px,
        K.head('{baslik}', [W * 0.06, y0 + 10 * ps + H * 0.04, W * 0.88, H * 0.14], { size: 70, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, y0 + 10 * ps + H * 0.18, W * 0.84, H * 0.07], { size: 28, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 21) Mantar pano
  T('ko8-mantar-pano', {
    label: 'Mantar pano (iğneli)', desc: 'Mantar panoya iğneyle tutturulmuş iki fotoğraf ve iki not kâğıdı', photos: 2,
    fields: [stilF('Cam'), F('n1', '1. not', 'Bahçeli · 4+1'), F('n2', '2. not', 'Okula 5 dk!'), F('baslik', 'Başlık', 'Bu haftanın favorisi'), F('fiyat', 'Fiyat', '5.600.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cork = [];
      for (let i = 0; i < 160; i++) { const x = (i * 97 % 100) / 100, y = (i * 61 % 100) / 100; cork.push(hexFill(k.ellipse([W * x, H * 0.04 + H * 0.74 * y, 5 * u, 5 * u], { fill: '#8a5a32', name: 'Doku' }))); }
      const pin = (x, y, n) => K.lk.accent(k.ellipse([x - 12 * u, y - 12 * u, 24 * u, 24 * u], { fill: 'secondary', name: n }));
      const note = (key, x, y, r, n) => { const N = shadow(hexFill(k.rect([x, y, W * 0.36, W * 0.24], { fill: '#fff176', name: n })), u, 35); N.rot = r; const t = hexFill(K.plain(`{${key}}`, [x + W * 0.02, y, W * 0.32, W * 0.24], { font: 'script', size: 44, maxLines: 3, lh: 1, color: '#2b2310', key, name: n + ' yazısı' })); t.rot = r; return [N, t]; };
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#c49a6c', name: 'Mantar pano' })), cork,
        hexFill(k.rect([0, 0, W, H * 0.04], { fill: '#6b4426', name: 'Çerçeve' })), hexFill(k.rect([0, H * 0.78, W, H * 0.02], { fill: '#6b4426', name: 'Çerçeve' })),
        (() => { const [c, P] = (function () { const b = [W * 0.06, H * 0.1, W * 0.5, H * 0.3], pad = 10 * u; const C = shadow(hexFill(k.rect([b[0] - pad, b[1] - pad, b[2] + pad * 2, b[3] + pad * 3], { fill: '#ffffff', name: '1. kart' })), u); C.rot = -4; const Q = k.photo('foto1', b, { name: '1. fotoğraf' }); Q.rot = -4; return [C, Q]; })(); return [c, P, pin(W * 0.31, H * 0.1, 'İğne')]; })(),
        (() => { const b = [W * 0.5, H * 0.38, W * 0.44, H * 0.26], pad = 10 * u; const C = shadow(hexFill(k.rect([b[0] - pad, b[1] - pad, b[2] + pad * 2, b[3] + pad * 3], { fill: '#ffffff', name: '2. kart' })), u); C.rot = 5; const Q = k.photo('foto2', b, { name: '2. fotoğraf' }); Q.rot = 5; return [C, Q, pin(W * 0.72, H * 0.38, 'İğne')]; })(),
        note('n1', W * 0.6, H * 0.1, 6, '1. not'), pin(W * 0.78, H * 0.1, 'İğne'),
        note('n2', W * 0.06, H * 0.46, -5, '2. not'), pin(W * 0.24, H * 0.46, 'İğne'),
        k.rect([0, H * 0.8, W, H * 0.2], { fill: 'dark', name: 'Alt alan' }),
        K.head('{baslik}', [W * 0.06, H * 0.81, W * 0.6, H * 0.06], { size: 44, maxLines: 1, upper: false, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plain('{fiyat}', [W * 0.6, H * 0.81, W * 0.34, H * 0.06], { font: 'heading', w: 900, size: 36, align: 'right', color: 'secondary^dark', key: 'fiyat', name: 'Fiyat' }),
        K.foot('split', { y: H * 0.88, h: 56 }));
    },
  }),

  // 22) Ahşap masa üstü: dağınık polaroidler
  T('ko8-ahsap-masa', {
    label: 'Ahşap masa üstü (polaroidler)', desc: 'Ahşap tahta zemin üzerinde dağınık üç polaroid ve bir kahve fincanı', photos: 3,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Ev gezisinden kareler'), F('alt', 'Detaylar', 'Müstakil 3+1 · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, planks = [], pw = W * 0.38;
      for (let i = 0; i < 7; i++) planks.push(hexFill(k.rect([0, H * i / 7, W, H / 7 - 3 * u], { fill: i % 2 ? '#8b5e3c' : '#9c6b45', name: 'Tahta' })));
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#5d3a22', name: 'Zemin' })), planks,
        cardPhoto(k, u, 'foto1', [W * 0.06, H * 0.08, pw, pw], -10, '1. polaroid', pw * 0.05, pw * 0.2),
        cardPhoto(k, u, 'foto2', [W * 0.52, H * 0.12, pw, pw], 8, '2. polaroid', pw * 0.05, pw * 0.2),
        cardPhoto(k, u, 'foto3', [W * 0.28, H * 0.38, pw, pw], -2, '3. polaroid', pw * 0.05, pw * 0.2),
        hexFill(shadow(k.ellipse([W * 0.74, H * 0.56, W * 0.2, W * 0.2], { fill: '#f5f1ea', name: 'Fincan' }), u)), hexFill(k.ellipse([W * 0.765, H * 0.56 + W * 0.025, W * 0.15, W * 0.15], { fill: '#4a2c17', name: 'Kahve' })),
        k.rect([0, H * 0.74, W, H * 0.26], { fill: 'dark@0.85', name: 'Alt alan' }),
        K.lk.accent(k.rect([0, H * 0.74, W, 6 * u], { fill: 'secondary', name: 'Alt çizgi' })),
        K.script('{baslik}', [W * 0.06, H * 0.76, W * 0.88, H * 0.07], { size: 60, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.83, W * 0.84, H * 0.04], { size: 24, key: 'alt', name: 'Detaylar' }),
        K.foot('center', { h: 40, y: H * 0.9 }));
    },
  }),

  // 23) Altın tablo çerçevesi
  T('ko8-altin-tablo', {
    label: 'Altın tablo çerçevesi', desc: 'Müzede asılı gibi süslü altın çerçeve içinde fotoğraf, altında pirinç etiket', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Eserin adı', 'Bahar Konağı'), F('alt', 'Alt satır', '2026 · Bahçeli 5+1 · {yer}'), F('fiyat', 'Fiyat', '14.500.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, fw = W * 0.8, fh = H * 0.5, fx = (W - fw) / 2, fy = H * 0.08, b = W * 0.05;
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#3b1f2b', fill2: '#1d0f15', angle: 180, name: 'Duvar' })),
        hexFill(k.ellipse([W * 0.15, -H * 0.1, W * 0.7, H * 0.5], { fill: '#ffffff@0.18', fill2: '#ffffff@0', radial: true, name: 'Spot ışığı' })),
        shadow(K.lk.accent(k.rect([fx, fy, fw, fh], { fill: 'secondary', name: 'Çerçeve' })), u, 60),
        K.lk.accent(k.rect([fx + b * 0.3, fy + b * 0.3, fw - b * 0.6, fh - b * 0.6], { stroke: 'dark@0.4', sw: 3 * u, name: 'Çerçeve oyması' })),
        [[0, 0], [1, 0], [0, 1], [1, 1]].map(([cx, cy]) => K.lk.accent(k.star([fx + cx * fw - b * 0.8, fy + cy * fh - b * 0.8, b * 1.6, b * 1.6], { fill: 'secondary', points: 8, name: 'Köşe süsü' }))),
        k.photo('foto1', [fx + b, fy + b, fw - 2 * b, fh - 2 * b], { name: 'Fotoğraf' }),
        K.lk.accent(k.rect([W * 0.25, fy + fh + H * 0.05, W * 0.5, H * 0.11], { fill: 'secondary', radius: 6 * u, name: 'Pirinç etiket' })),
        K.plain('{baslik}', [W * 0.26, fy + fh + H * 0.055, W * 0.48, H * 0.05], { font: 'heading', w: 900, size: 34, color: 'on:secondary', key: 'baslik', name: 'Eserin adı' }),
        K.plain('{alt}', [W * 0.26, fy + fh + H * 0.105, W * 0.48, H * 0.04], { size: 18, w: 600, color: 'on:secondary', key: 'alt', name: 'Alt satır' }),
        K.plain('{fiyat}', [W * 0.1, fy + fh + H * 0.18, W * 0.8, H * 0.05], { font: 'heading', w: 800, size: 36, tr: 100, color: 'secondary^dark', key: 'fiyat', name: 'Fiyat' }),
        K.foot('center', { h: 40, y: H * 0.9 }));
    },
  }),

  // 24) Duvara yapıştırılmış afiş
  T('ko8-duvar-afisi', {
    label: 'Duvara yapıştırılmış afiş', desc: 'Beton duvarda bantla yapıştırılmış eğik afiş: büyük başlık, fotoğraf, tarih', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'SATILIK!'), F('alt', 'Detaylar', 'Çarşıya 2 dk, köşe dükkân'), F('tel', 'Telefon', '{telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.72, ph = H * 0.68, px = (W - pw) / 2, py = H * 0.07, r = -3, ink = '#111111';
      const R = L => { L.rot = r; return L; };
      const conc = []; for (let i = 0; i < 60; i++) conc.push(hexFill(k.ellipse([W * ((i * 53) % 100) / 100, H * ((i * 29) % 100) / 100, (4 + i % 6) * u, (4 + i % 6) * u], { fill: '#5d6066', name: 'Beton dokusu' })));
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#7b7f86', fill2: '#4a4d52', angle: 160, name: 'Beton duvar' })), conc,
        R(shadow(hexFill(k.rect([px, py, pw, ph], { fill: '#f4efe4', name: 'Afiş' })), u)),
        R(K.lk.accent(k.rect([px, py, pw, ph * 0.22], { fill: 'secondary', name: 'Afiş başlığı' }))),
        R(K.plain('{baslik}', [px, py, pw, ph * 0.22], { font: 'heading', w: 900, size: 110, color: 'on:secondary', key: 'baslik', name: 'Başlık' })),
        R(k.photo('foto1', [px + pw * 0.06, py + ph * 0.26, pw * 0.88, ph * 0.45], { name: 'Fotoğraf' })),
        R(hexFill(K.plain('{alt}', [px + pw * 0.06, py + ph * 0.74, pw * 0.88, ph * 0.08], { font: 'heading', w: 800, size: 32, maxLines: 2, color: ink, key: 'alt', name: 'Detaylar' }))),
        R(hexFill(K.plain('{tel}', [px + pw * 0.06, py + ph * 0.84, pw * 0.88, ph * 0.1], { font: 'heading', w: 900, size: 44, color: ink, key: 'tel', name: 'Telefon' }))),
        [[px - pw * 0.06, py - H * 0.01, -30], [px + pw * 0.84, py - H * 0.02, 25], [px + pw * 0.82, py + ph - H * 0.02, -25]].map(([x, y, a]) => rot(a, hexFill(k.rect([x, y, pw * 0.22, H * 0.035], { fill: '#e8e2d0', name: 'Bant' })))),
        k.logo([W * 0.32, H * 0.86, W * 0.36, H * 0.08], 'photo', { align: 'c' }));
    },
  }),

  // 25) Mağaza vitrini: çizgili tente
  T('ko8-vitrin-tente', {
    label: 'Mağaza vitrini (çizgili tente)', desc: 'Dalgalı kenarlı çizgili tente, altında vitrin camı içinde fotoğraf, dükkân adı', photos: 1,
    fields: [stilF('Neon'), F('dukkan', 'Dükkân adı', '{firma}'), F('baslik', 'Başlık', 'Yeni sezon vitrinde'), F('alt', 'Alt yazı', 'Hafta içi 09.00 – 20.00 açığız')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, th = H * 0.14, n = 8, sw = W / n, wy = th + H * 0.12;
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#e9e3d8', name: 'Cephe' })),
        Array.from({ length: n }, (_, i) => i % 2 ? hexFill(k.rect([i * sw, 0, sw, th], { fill: '#ffffff', name: 'Tente şeridi' })) : K.lk.accent(k.rect([i * sw, 0, sw, th], { fill: 'secondary', name: 'Tente şeridi' }))),
        Array.from({ length: n }, (_, i) => i % 2 ? hexFill(k.ellipse([i * sw, th - sw / 2, sw, sw], { fill: '#ffffff', name: 'Tente ucu' })) : K.lk.accent(k.ellipse([i * sw, th - sw / 2, sw, sw], { fill: 'secondary', name: 'Tente ucu' }))),
        k.rect([0, th + sw / 2, W, H * 0.07], { fill: 'primary', name: 'Tabela' }),
        K.plain('{dukkan}', [W * 0.05, th + sw / 2, W * 0.9, H * 0.07], { font: 'heading', w: 900, size: 40, tr: 150, upper: true, color: 'on:primary', key: 'dukkan', name: 'Dükkân adı' }),
        hexFill(k.rect([W * 0.06, wy + sw / 2, W * 0.88, H * 0.44], { fill: '#2b2f36', name: 'Vitrin kasası' })),
        k.photo('foto1', [W * 0.08, wy + sw / 2 + W * 0.02, W * 0.84, H * 0.44 - W * 0.04], { name: 'Vitrin' }),
        hexFill(k.poly([[0.1, 0], [0.3, 0], [0.05, 1], [0, 1], [0, 0.7]], [W * 0.08, wy + sw / 2 + W * 0.02, W * 0.84, H * 0.44 - W * 0.04], { fill: '#ffffff@0.18', name: 'Cam yansıması' })),
        hexFill(K.plain('{baslik}', [W * 0.06, wy + sw / 2 + H * 0.46, W * 0.88, H * 0.07], { font: 'heading', w: 900, size: 50, maxLines: 1, color: '#1b1d22', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.06, wy + sw / 2 + H * 0.53, W * 0.88, H * 0.04], { size: 24, w: 600, color: '#555555', key: 'alt', name: 'Alt yazı' })),
        hexFill(k.rect([0, H * 0.89, W, H * 0.11], { fill: '#1b1d22', name: 'Kaldırım' })),
        K.foot('split', { y: H * 0.905, h: 54 }));
    },
  }),

  // 26) Kraft etiket ve sicim
  T('ko8-kraft-etiket', {
    label: 'Kraft kâğıt etiket', desc: 'Kraft kâğıt zemin, sicimle bağlı etiket, damga mürekkebi görünümlü yazılar',
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'El yapımı'), F('baslik', 'Başlık', 'Doğal sabun atölyesi'), F('alt', 'Alt yazı', 'Siparişleriniz için mesaj atın'), F('fiyat', 'Fiyat', '3 al 2 öde')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tw = Math.min(W * 0.6, H * 0.5), th = tw * 1.15, tx = (W - tw) / 2, ty = H * 0.18, ink = '#3b2a1a', R = L => rot(-4, L);
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#c9a273', fill2: '#b18a5c', angle: 160, name: 'Kraft zemin' })),
        hexFill(rot(-30, k.rect([W * 0.2, H * 0.12, W * 0.4, 4 * u], { fill: '#efe3c8', name: 'Sicim' }))), hexFill(rot(25, k.rect([W * 0.42, H * 0.12, W * 0.4, 4 * u], { fill: '#efe3c8', name: 'Sicim' }))),
        R(shadow(hexFill(k.poly([[0.15, 0], [0.85, 0], [1, 0.12], [1, 1], [0, 1], [0, 0.12]], [tx, ty, tw, th], { fill: '#e8d7b5', name: 'Etiket' })), u, 35)),
        R(hexFill(k.ellipse([tx + tw * 0.44, ty + th * 0.05, tw * 0.12, tw * 0.12], { fill: '#c9a273', stroke: '#efe3c8', sw: 4 * u, name: 'Delik' }))),
        R(hexFill(k.rect([tx + tw * 0.08, ty + th * 0.2, tw * 0.84, th * 0.74], { stroke: ink, sw: 3 * u, name: 'Etiket çerçevesi' }))),
        R(hexFill(K.plain('{ust}', [tx, ty + th * 0.24, tw, th * 0.1], { font: 'script', size: 50, color: ink, key: 'ust', name: 'Üst yazı' }))),
        R(hexFill(K.plain('{baslik}', [tx + tw * 0.1, ty + th * 0.36, tw * 0.8, th * 0.26], { font: 'heading', w: 900, size: 50, maxLines: 3, lh: 1.05, color: ink, key: 'baslik', name: 'Başlık' }))),
        R(K.lk.accent(k.rect([tx + tw * 0.2, ty + th * 0.66, tw * 0.6, th * 0.12], { fill: 'secondary', radius: 8 * u, name: 'Fiyat damgası' }))),
        R(K.plain('{fiyat}', [tx + tw * 0.2, ty + th * 0.66, tw * 0.6, th * 0.12], { font: 'heading', w: 900, size: 34, color: 'on:secondary', key: 'fiyat', name: 'Fiyat' })),
        hexFill(K.plain('{alt}', [W * 0.08, ty + th + H * 0.05, W * 0.84, H * 0.05], { size: 28, w: 700, color: ink, key: 'alt', name: 'Alt yazı' })),
        k.logo([W * 0.35, H * 0.88, W * 0.3, H * 0.07], 'light', { align: 'c' }));
    },
  }),

  // 27) Ayna
  T('ko8-ayna', {
    label: 'Oval ayna (kendinizi görün)', desc: 'Duvarda oval çerçeveli ayna içinde fotoğraf, “kendinizi burada görün” başlığı', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Kendinizi bu evde görün'), F('alt', 'Detaylar', '3+1 · Yeni dekorasyon · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, mw = Math.min(W * 0.62, H * 0.42), mh = mw * 1.35, mx = (W - mw) / 2, my = H * 0.07;
      return out(K.bg('split', { at: 0.72, fill: 'dark@0.4' }),
        shadow(K.lk.accent(k.ellipse([mx - 18 * u, my - 18 * u, mw + 36 * u, mh + 36 * u], { fill: 'secondary', name: 'Ayna çerçevesi' })), u, 55),
        k.photo('foto1', [mx, my, mw, mh], { mask: 'ellipse', radius: mw / 2, name: 'Yansıma' }),
        hexFill(rot(-30, k.rect([mx + mw * 0.15, my + mh * 0.2, mw * 0.08, mh * 0.35], { fill: '#ffffff@0.22', radius: mw * 0.04, name: 'Parlama' }))),
        K.head('{baslik}', [W * 0.06, my + mh + H * 0.05, W * 0.88, H * 0.12], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, my + mh + H * 0.17, W * 0.84, H * 0.04], { size: 26, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 28) Kitap kapağı
  T('ko8-kitap-kapak', {
    label: 'Kitap kapağı', desc: 'Sırtı görünen kalın kitap: kapakta fotoğraf, başlık, yazar yerine firma',
    fields: [stilF('Krom'), F('baslik', 'Kitap adı', 'Evinizin Hikâyesi'), F('alt', 'Alt başlık', 'Yeni bölüm sizinle başlıyor'), F('yazar', 'Yazar satırı', '{firma}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.6, bh = H * 0.66, bx = W * 0.26, by = H * 0.08, sp = W * 0.08;
      return out(K.bg('spot', { y: 0.4 }),
        shadow(K.lk.accent(k.rect([bx - sp, by, sp, bh], { fill: 'secondary', name: 'Kitap sırtı' })), u),
        rot(-90, K.plain('{baslik}', [bx - sp / 2 - bh / 2, by + bh / 2 - sp / 2, bh, sp], { font: 'heading', w: 800, size: 26, tr: 100, upper: true, color: 'on:secondary', name: 'Sırt yazısı' })),
        shadow(k.rect([bx, by, bw, bh], { fill: 'primary', name: 'Ön kapak' }), u),
        k.rect([bx, by, 6 * u, bh], { fill: 'dark@0.35', name: 'Cilt çizgisi' }),
        K.plain('{baslik}', [bx + bw * 0.08, by + bh * 0.05, bw * 0.84, bh * 0.22], { font: 'heading', w: 900, size: 54, maxLines: 2, lh: 1, color: 'on:primary', key: 'baslik', name: 'Kitap adı' }),
        K.lk.accent(k.rect([bx + bw * 0.1, by + bh * 0.275, bw * 0.3, 5 * u], { fill: 'secondary', name: 'Başlık çizgisi' })),
        k.photo('foto1', [bx + bw * 0.1, by + bh * 0.3, bw * 0.8, bh * 0.42], { name: 'Kapak fotoğrafı' }),
        K.plain('{alt}', [bx + bw * 0.08, by + bh * 0.75, bw * 0.84, bh * 0.08], { font: 'script', size: 40, color: 'on:primary', key: 'alt', name: 'Alt başlık' }),
        K.plain('{yazar}', [bx + bw * 0.08, by + bh * 0.88, bw * 0.84, bh * 0.06], { font: 'heading', w: 800, size: 20, tr: 200, upper: true, color: 'on:primary', key: 'yazar', name: 'Yazar satırı' }),
        hexFill(k.rect([bx + bw - 4 * u, by + 6 * u, 8 * u, bh - 12 * u], { fill: '#f4efe4', name: 'Sayfalar' })),
        K.foot('split'));
    },
  }),

  // 29) Plak ve kapağı
  T('ko8-plak', {
    label: 'Plak ve kapağı', desc: 'Kare plak kapağı fotoğraf, yanından çıkan siyah plak, şarkı listesi gibi özellikler', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Albüm adı', 'Huzur Sokağı'), F('liste', 'Özellikler', '4+1\nŞömine\nBahçe\nGaraj', { type: 'area' }), F('fiyat', 'Fiyat', '6.800.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.58, H * 0.4), sx = W * 0.06, sy = H * 0.08, rd = s * 0.96, rx = sx + s * 0.42, ry = sy + s * 0.02, grooves = [];
      for (let i = 1; i < 7; i++) grooves.push(hexFill(k.ellipse([rx + rd * i * 0.045, ry + rd * i * 0.045, rd * (1 - i * 0.09), rd * (1 - i * 0.09)], { stroke: '#2a2a2a', sw: 2 * u, name: 'Oluk' })));
      return out(K.bg('grad', { angle: 140 }),
        hexFill(k.ellipse([rx, ry, rd, rd], { fill: '#0b0b0b', name: 'Plak' })), grooves,
        K.lk.accent(k.ellipse([rx + rd * 0.35, ry + rd * 0.35, rd * 0.3, rd * 0.3], { fill: 'secondary', name: 'Plak etiketi' })),
        hexFill(k.ellipse([rx + rd * 0.48, ry + rd * 0.48, rd * 0.04, rd * 0.04], { fill: '#0b0b0b', name: 'Mil deliği' })),
        shadow(k.rect([sx, sy, s, s], { fill: 'dark', name: 'Kapak gölgesi' }), u, 55), k.photo('foto1', [sx, sy, s, s], { name: 'Plak kapağı' }),
        K.head('{baslik}', [W * 0.06, sy + s + H * 0.04, W * 0.88, H * 0.09], { size: 80, maxLines: 1, upper: false, align: 'left', key: 'baslik', name: 'Albüm adı' }),
        [0, 1, 2, 3].map(i => [K.plain(`0${i + 1}`, [W * 0.06, sy + s + H * 0.14 + i * H * 0.045, W * 0.08, H * 0.04], { font: 'heading', w: 900, size: 24, align: 'left', color: 'secondary^dark', name: 'Sıra' }),
          K.plain(`{liste:satir${i}}`, [W * 0.15, sy + s + H * 0.14 + i * H * 0.045, W * 0.5, H * 0.04], { size: 24, w: 600, align: 'left', key: i ? undefined : 'liste', name: (i + 1) + '. özellik' })]),
        K.plain('{fiyat}', [W * 0.55, sy + s + H * 0.2, W * 0.39, H * 0.06], { font: 'heading', w: 900, size: 40, align: 'right', key: 'fiyat', name: 'Fiyat' }),
        K.foot('split'));
    },
  }),

  // 30) Duvar saati
  T('ko8-duvar-saati', {
    label: 'Duvar saati (zaman)', desc: 'Büyük duvar saati, rakam çizgileri ve akrep yelkovan; zamanla ilgili mesaj',
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Doğru zaman şimdi'), F('alt', 'Alt yazı', 'Faizler düşmeden önce ev sahibi olun'), F('cta', 'Çağrı', 'Bize ulaşın: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, R = Math.min(W * 0.36, H * 0.24), cx = W / 2, cy = H * 0.34;
      const hand = (a, len, wd, n) => { const L = k.rect([cx - len / 2 + Math.cos(a) * len / 2, cy - wd / 2 + Math.sin(a) * len / 2, len, wd], { fill: 'dark', radius: wd / 2, name: n }); L.rot = a * 180 / Math.PI; return L; };
      return out(K.bg('spot', { y: 0.34 }),
        shadow(K.lk.accent(k.ellipse([cx - R - 14 * u, cy - R - 14 * u, (R + 14 * u) * 2, (R + 14 * u) * 2], { fill: 'secondary', name: 'Saat kasası' })), u, 55),
        hexFill(k.ellipse([cx - R, cy - R, R * 2, R * 2], { fill: '#fbfaf6', name: 'Kadran' })),
        Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, L = hexFill(k.rect([cx + Math.cos(a) * R * 0.84 - R * (i % 3 ? 0.04 : 0.07), cy + Math.sin(a) * R * 0.84 - 3 * u, R * (i % 3 ? 0.08 : 0.14), 6 * u], { fill: '#1b1d22', name: 'Çizgi' })); L.rot = a * 180 / Math.PI; return L; }),
        hand(-Math.PI / 2 + Math.PI / 3, R * 0.5, 14 * u, 'Akrep'), hand(-Math.PI / 2 + Math.PI * 1.6, R * 0.75, 9 * u, 'Yelkovan'),
        K.lk.accent(k.ellipse([cx - R * 0.06, cy - R * 0.06, R * 0.12, R * 0.12], { fill: 'secondary', name: 'Merkez' })),
        k.logo([cx - R * 0.3, cy + R * 0.3, R * 0.6, R * 0.2], 'light', { align: 'c' }),
        K.head('{baslik}', [W * 0.06, cy + R + H * 0.06, W * 0.88, H * 0.1], { size: 80, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + R + H * 0.16, W * 0.84, H * 0.05], { size: 30, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.pill('{cta}', [W * 0.14, cy + R + H * 0.23, W * 0.72, H * 0.055], { key: 'cta', size: 26, upper: false }),
        K.foot('center', { h: 40, y: H * 0.9 }));
    },
  }),

  // 31) Gece ve ay: ev silueti
  T('ko8-ay-isigi', {
    label: 'Ay ışığında ev', desc: 'Dolunay önünde ev ve ağaç silueti, yıldızlar, huzur mesajı',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Huzurlu geceler'), F('alt', 'Alt yazı', 'Sakin bir mahallede, sessiz bir ev')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.7, H * 0.46), cx = W / 2, cy = H * 0.36, base = cy + d * 0.38;
      return out(k.rect([0, 0, W, H], { fill: '#0b1026', fill2: '#1d2b59', angle: 180, name: 'Gece' }),
        K.bg('dots', { n: 50 }).slice(1),
        K.lk.accent(K.fx(hexFill(k.ellipse([cx - d / 2, cy - d / 2, d, d], { fill: '#f6efd6', name: 'Dolunay' })), [['glow', { size: Math.round(60 * u), opacity: 60, color: '#f6efd6' }]])),
        hexFill(k.poly([[0, 0.45], [0.35, 0], [0.7, 0.45], [0.62, 0.45], [0.62, 1], [0.08, 1], [0.08, 0.45]], [cx - d * 0.32, base - d * 0.42, d * 0.5, d * 0.42], { fill: '#05070f', name: 'Ev silueti' })),
        hexFill(k.rect([cx - d * 0.15, base - d * 0.18, d * 0.06, d * 0.06], { fill: '#f6c945', name: 'Yanan pencere' })),
        hexFill(k.ellipse([cx + d * 0.18, base - d * 0.46, d * 0.22, d * 0.3], { fill: '#05070f', name: 'Ağaç tacı' })), hexFill(k.rect([cx + d * 0.28, base - d * 0.2, d * 0.03, d * 0.2], { fill: '#05070f', name: 'Ağaç gövdesi' })),
        hexFill(k.rect([0, base, W, H - base], { fill: '#05070f', name: 'Toprak' })),
        K.script('{baslik}', [W * 0.04, base + H * 0.04, W * 0.92, H * 0.11], { size: 110, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, base + H * 0.15, W * 0.84, H * 0.05], { size: 30, key: 'alt', name: 'Alt yazı' }),
        K.foot('center', { h: 44, y: H * 0.89 }));
    },
  }),

  // 32) Balonlarla uçan ev
  T('ko8-ucan-ev', {
    label: 'Balonlarla uçan ev', desc: 'Renkli balon demetine bağlı ev, bulutlar; hayallerinize uçun mesajı',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Hayallerinize uçun'), F('alt', 'Alt yazı', 'İlk evinizi almak sandığınızdan kolay')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, hx = W * 0.4, hy = H * 0.46, hs = W * 0.2, bal = [];
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.22, r = H * (0.22 + (i % 3) * 0.04), x = hx + hs / 2 + Math.cos(a) * r * 0.9, y = hy + Math.sin(a) * r, s = W * 0.1;
        bal.push(hexFill(rot(Math.atan2(y - hy, x - hx - hs / 2) * 180 / Math.PI - 90, k.rect([(x + hx + hs / 2) / 2 - 1 * u, (y + hy) / 2 - Math.hypot(x - hx - hs / 2, y - hy) / 2, 2 * u, Math.hypot(x - hx - hs / 2, y - hy)], { fill: '#e8eef5', name: 'İp' }))));
        bal.push(K.lk.accent(K.icon('balon-uc', [x - s / 2, y - s * 1.2, s, s * 1.3], { fill: ['secondary', 'light', 'primary'][i % 3], name: 'Balon' }))); }
      const cloud = (x, y, s) => [0, 1, 2].map(i => hexFill(k.ellipse([x + i * s * 0.35, y - (i === 1 ? s * 0.2 : 0), s * 0.6, s * 0.5], { fill: '#ffffff', name: 'Bulut' })));
      return out(k.rect([0, 0, W, H], { fill: '#7cc4f0', fill2: '#e8f6ff', angle: 180, name: 'Gökyüzü' }),
        cloud(W * 0.02, H * 0.16, W * 0.3), cloud(W * 0.66, H * 0.3, W * 0.28), cloud(W * 0.1, H * 0.56, W * 0.22),
        bal, K.icon('ev', [hx, hy, hs, hs], { fill: 'primary', name: 'Ev' }),
        hexFill(K.plain('{baslik}', [W * 0.04, H * 0.68, W * 0.92, H * 0.1], { font: 'script', size: 100, color: '#14325a', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.08, H * 0.78, W * 0.84, H * 0.05], { size: 30, w: 700, color: '#14325a', key: 'alt', name: 'Alt yazı' })),
        k.logo([W * 0.35, H * 0.88, W * 0.3, H * 0.07], 'light', { align: 'c' }));
    },
  }),

  // 33) Düşünce bulutu: hayalinizdeki ev
  T('ko8-dusunce-bulutu', {
    label: 'Düşünce bulutu (hayal)', desc: 'Kesik kişi yanında düşünce bulutu içinde fotoğraf, hayalinizdeki ev başlığı', photos: 1,
    fields: [stilF('Cam'), personF(), F('baslik', 'Başlık', 'Hayalinizdeki ev bu mu?'), F('alt', 'Alt yazı', 'Anlatın, birlikte bulalım')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.66, bh = H * 0.34, bx = W * 0.3, by = H * 0.06;
      const puff = [[0.1, 0.3, 0.35], [0.3, 0.05, 0.4], [0.58, 0.02, 0.38], [0.78, 0.25, 0.3], [0.65, 0.55, 0.35], [0.35, 0.6, 0.35], [0.05, 0.55, 0.3]];
      return out(K.bg('grad', { angle: 160 }),
        puff.map(([x, y, s]) => K.lk.panel(k.ellipse([bx + bw * x - bw * 0.05, by + bh * y - bh * 0.05, bw * s, bw * s], { fill: 'light', name: 'Bulut' }))),
        K.lk.panel(k.rect([bx + bw * 0.08, by + bh * 0.15, bw * 0.84, bh * 0.75], { fill: 'light', radius: bh * 0.3, name: 'Bulut gövdesi' })),
        k.photo('foto1', [bx + bw * 0.14, by + bh * 0.18, bw * 0.72, bh * 0.7], { radius: bh * 0.25, name: 'Hayal' }),
        [[0.32, 0.43, 0.06], [0.26, 0.5, 0.04], [0.22, 0.55, 0.03]].map(([x, y, s]) => K.lk.panel(k.ellipse([W * x, H * y, W * s, W * s], { fill: 'light', name: 'Düşünce noktası' }))),
        K.person('kisi', [-W * 0.04, H * 0.42, W * 0.5, H * 0.45], 'cut'),
        K.head('{baslik}', [W * 0.46, H * 0.5, W * 0.5, H * 0.18], { size: 60, maxLines: 3, upper: false, align: 'left', lh: 1.05, key: 'baslik', name: 'Başlık' }),
        K.script('{alt}', [W * 0.46, H * 0.69, W * 0.5, H * 0.07], { size: 46, align: 'left', key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 34) Cepteki kart: zarf cebinden fotoğraf
  T('ko8-cep-kart', {
    label: 'Cepteki kart', desc: 'Dikişli kumaş cep içinden yarısı çıkmış fotoğraf kartı, cep üstünde etiket', photos: 1,
    fields: [stilF('Krom'), F('etiket', 'Cep etiketi', 'CEBİNİZE UYGUN'), F('baslik', 'Başlık', 'Peşinatsız 1+1'), F('fiyat', 'Fiyat', 'Aylık 14.900 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.8, ph = H * 0.4, px = (W - pw) / 2, py = H * 0.42, stitch = [];
      for (let i = 0; i < 26; i++) stitch.push(hexFill(k.rect([px + pw * 0.04 + i * pw * 0.036, py + ph * 0.06, pw * 0.02, 3 * u], { fill: '#e6dfd2', name: 'Dikiş' })));
      const card = cardPhoto(k, u, 'foto1', [W * 0.18, H * 0.1, W * 0.64, H * 0.4], -6, 'Kart', 12 * u, 12 * u);
      return out(K.bg('grad', { angle: 150 }), card,
        shadow(k.poly([[0, 0], [1, 0], [1, 0.8], [0.5, 1], [0, 0.8]], [px, py, pw, ph], { fill: 'primary', name: 'Cep' }), u, 50),
        stitch,
        K.lk.accent(k.rect([W * 0.3, py + ph * 0.16, W * 0.4, H * 0.05], { fill: 'secondary', radius: 6 * u, name: 'Etiket' })),
        K.plain('{etiket}', [W * 0.3, py + ph * 0.16, W * 0.4, H * 0.05], { font: 'heading', w: 900, size: 20, tr: 150, color: 'on:secondary', key: 'etiket', name: 'Cep etiketi' }),
        K.head('{baslik}', [px + pw * 0.06, py + ph * 0.34, pw * 0.88, ph * 0.2], { size: 64, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.plain('{fiyat}', [px + pw * 0.06, py + ph * 0.55, pw * 0.88, ph * 0.14], { font: 'heading', w: 900, size: 40, color: 'secondary^dark', key: 'fiyat', name: 'Fiyat' }),
        K.foot('split'));
    },
  }),

  // 35) Daktilo kâğıdı
  T('ko8-daktilo', {
    label: 'Daktilo yazısı', desc: 'Daktiloda yazılmış gibi eşit aralıklı yazı, kâğıt ve silindir, imleç',
    fields: [stilF('Krom'), F('metin', 'Metin', 'Sevgili alıcı,\nBu ev 20 yıldır mutlu bir aileye yuva oldu.\nŞimdi sıra sizde.', { type: 'area' }), F('imza', 'İmza', '{firma}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.74, px = (W - pw) / 2, ink = '#22242a';
      return out(K.bg('grad', { angle: 180 }),
        hexFill(shadow(k.rect([px, H * 0.04, pw, H * 0.62], { fill: '#f8f5ec', name: 'Kâğıt' }), u)),
        hexFill(K.plain('{metin}', [px + pw * 0.08, H * 0.1, pw * 0.84, H * 0.44], { font: 'Space Mono', w: 500, size: 32, maxLines: 9, lh: 1.5, align: 'left', color: ink, key: 'metin', name: 'Metin' })),
        hexFill(K.plain('— {imza}', [px + pw * 0.08, H * 0.56, pw * 0.84, H * 0.05], { font: 'Space Mono', w: 700, size: 26, align: 'right', color: ink, key: 'imza', name: 'İmza' })),
        K.lk.accent(k.rect([px + pw * 0.86, H * 0.56, 4 * u, H * 0.04], { fill: 'secondary', name: 'İmleç' })),
        hexFill(k.rect([W * 0.04, H * 0.62, W * 0.92, H * 0.08], { fill: '#2a2c31', radius: H * 0.04, name: 'Silindir' })),
        hexFill(k.rect([W * 0.08, H * 0.7, W * 0.84, H * 0.12], { fill: '#1c1e22', radius: 20 * u, name: 'Daktilo gövdesi' })),
        Array.from({ length: 10 }, (_, i) => hexFill(k.ellipse([W * (0.12 + i * 0.077), H * 0.73, W * 0.055, W * 0.055], { fill: '#e8e3d6', stroke: '#444', sw: 2 * u, name: 'Tuş' }))),
        K.foot('split'));
    },
  }),

  // 36) Dama desenli zemin
  T('ko8-dama-desen', {
    label: 'Dama desenli zemin', desc: 'İki renkli dama deseni, ortada eğik kalın kart; kampanya başlığı',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'HAFTA SONU İNDİRİMİ'), F('indirim', 'İndirim', '%40'), F('alt', 'Alt yazı', 'Cumartesi ve pazar, tüm mağazada')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, n = 8, s = W / n, sq = [];
      for (let r = 0; r * s < H; r++) for (let c = 0; c < n; c++) if ((r + c) % 2) sq.push(k.rect([c * s, r * s, s, s], { fill: 'light@0.12', name: 'Kare' }));
      const card = shadow(K.lk.accent(k.rect([W * 0.12, H * 0.22, W * 0.76, H * 0.44], { fill: 'secondary', radius: 30 * u, name: 'Kart' })), u, 55); card.rot = -4;
      return out(k.rect([0, 0, W, H], { fill: 'primary', name: 'Zemin' }), sq, card,
        rot(-4, K.plain('{baslik}', [W * 0.16, H * 0.25, W * 0.68, H * 0.1], { font: 'heading', w: 900, size: 44, maxLines: 2, color: 'on:secondary', key: 'baslik', name: 'Başlık' })),
        rot(-4, K.plain('{indirim}', [W * 0.16, H * 0.35, W * 0.68, H * 0.2], { font: 'heading', w: 900, size: 220, color: 'on:secondary', key: 'indirim', name: 'İndirim' })),
        rot(-4, K.plain('{alt}', [W * 0.16, H * 0.56, W * 0.68, H * 0.06], { size: 26, w: 700, maxLines: 2, color: 'on:secondary', key: 'alt', name: 'Alt yazı' })),
        k.rect([0, H * 0.86, W, H * 0.14], { fill: 'dark', name: 'Alt bant' }),
        K.foot('split', { y: H * 0.885, h: 60 }));
    },
  }),

  // 37) Cetvel: metrekare
  T('ko8-cetvel', {
    label: 'Cetvel ve metrekare', desc: 'Kenar boyunca cetvel çizgileri, dev metrekare sayısı, fotoğraf ve bilgi', photos: 1,
    fields: [stilF('Krom'), F('m2', 'Metrekare', '240'), F('baslik', 'Başlık', 'METREKARE YAŞAM'), F('alt', 'Detaylar', 'Dubleks · 5+1 · Teras')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, rw = W * 0.1, ticks = [];
      for (let i = 0; i <= 40; i++) ticks.push(hexFill(k.rect([rw - (i % 5 ? rw * 0.3 : rw * 0.6), H * 0.03 + i * H * 0.0235, i % 5 ? rw * 0.3 : rw * 0.6, 2 * u], { fill: '#1b1d22', name: 'Çentik' })));
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        K.lk.accent(k.rect([0, 0, rw, H], { fill: 'secondary', name: 'Cetvel' })), ticks,
        k.photo('foto1', [rw, 0, W - rw, H * 0.46], { name: 'Fotoğraf' }),
        K.head('{m2}', [rw + W * 0.04, H * 0.47, W * 0.6, H * 0.22], { size: 300, maxLines: 1, upper: false, align: 'left', key: 'm2', name: 'Metrekare' }),
        K.plain('m²', [rw + W * 0.66, H * 0.5, W * 0.2, H * 0.1], { font: 'heading', w: 900, size: 80, align: 'left', color: 'secondary^dark', name: 'Birim' }),
        K.head('{baslik}', [rw + W * 0.04, H * 0.69, W * 0.8, H * 0.07], { size: 54, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [rw + W * 0.04, H * 0.76, W * 0.8, H * 0.04], { size: 26, align: 'left', key: 'alt', name: 'Detaylar' }),
        k.logo([rw + W * 0.04, H * 0.87, W * 0.36, H * 0.08], 'photo', { align: 'l' }));
    },
  }),

  // 38) Tek film karesi
  T('ko8-film-karesi', {
    label: 'Tek film karesi (35 mm)', desc: 'Dikey 35 mm film karesi, kenar delikleri ve kare numarası; sinematik ilan', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Sahne: Yeni hayat'), F('alt', 'Detaylar', 'Manzaralı 2+1 · {yer}'), F('kare', 'Kare yazısı', 'KARE 24')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, fx = W * 0.14, fw = W * 0.72, holes = [];
      for (let i = 0; i < 12; i++) for (const x of [fx + fw * 0.03, fx + fw * 0.91]) holes.push(hexFill(k.rect([x, H * (0.04 + i * 0.065), fw * 0.06, H * 0.035], { fill: '#e8e3d6', radius: 4 * u, name: 'Delik' })));
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        hexFill(k.rect([fx, 0, fw, H * 0.82], { fill: '#1a120b', name: 'Film şeridi' })), holes,
        k.photo('foto1', [fx + fw * 0.12, H * 0.06, fw * 0.76, H * 0.68], { name: 'Kare' }),
        K.lk.accent(rot(-90, K.plain('{kare}', [fx + fw * 0.94 - H * 0.15, H * 0.4, H * 0.3, fw * 0.06], { font: 'Space Mono', w: 700, size: 18, tr: 200, color: 'secondary^dark', key: 'kare', name: 'Kare yazısı' }))),
        K.head('{baslik}', [W * 0.06, H * 0.83, W * 0.88, H * 0.07], { size: 56, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.9, W * 0.84, H * 0.04], { size: 24, key: 'alt', name: 'Detaylar' }));
    },
  }),

  // 39) Instax ikili
  T('ko8-anlik-ikili', {
    label: 'Anlık fotoğraf ikilisi', desc: 'Yan yana iki geniş anlık fotoğraf kartı, el yazısı notlar, ortada başlık', photos: 2,
    fields: [stilF('Cam'), F('n1', '1. not', 'önce'), F('n2', '2. not', 'sonra'), F('baslik', 'Başlık', 'Tadilat bitti, ev yenilendi'), F('alt', 'Detaylar', 'Mutfak ve banyo baştan yapıldı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.42, ph = pw * 0.75, pad = pw * 0.05, bot = pw * 0.22;
      const cap = (key, x, y, r) => rot(r, hexFill(K.plain(`{${key}}`, [x, y, pw, bot * 0.8], { font: 'script', size: 50, color: '#1b1d22', key, name: key === 'n1' ? '1. not' : '2. not' })));
      return out(K.bg('spot', { y: 0.35 }),
        cardPhoto(k, u, 'foto1', [W * 0.05, H * 0.14, pw, ph], -5, '1. fotoğraf', pad, pad + bot),
        cap('n1', W * 0.05, H * 0.14 + ph + pad * 1.5, -5),
        cardPhoto(k, u, 'foto2', [W * 0.53, H * 0.18, pw, ph], 5, '2. fotoğraf', pad, pad + bot),
        cap('n2', W * 0.53, H * 0.18 + ph + pad * 1.5, 5),
        K.lk.accent(k.poly([[0, 0.3], [0.6, 0.3], [0.6, 0], [1, 0.5], [0.6, 1], [0.6, 0.7], [0, 0.7]], [W * 0.44, H * 0.26, W * 0.12, W * 0.08], { fill: 'secondary', name: 'Ok' })),
        K.head('{baslik}', [W * 0.06, H * 0.56, W * 0.88, H * 0.13], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.69, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 40) Mühürlü mektup: balmumu mühür
  T('ko8-muhur', {
    label: 'Balmumu mühürlü duyuru', desc: 'Krem kâğıt üzerinde kırmızı balmumu mühür, resmî duyuru yazısı',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Resmî duyuru'), F('metin', 'Metin', 'Değerli müşterilerimiz, ofisimiz yeni yılda daha geniş bir ekiple hizmet verecektir.', { type: 'area' }), F('harf', 'Mühür harfi', 'M')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, px = W * 0.08, py = H * 0.06, pw = W * 0.84, ph = H * 0.76, s = Math.min(W * 0.26, H * 0.17), ink = '#2a2420';
      const blob = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2, r = 0.46 + (i % 2) * 0.04; return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]; });
      return out(K.bg('grad', { angle: 160 }),
        shadow(hexFill(k.rect([px, py, pw, ph], { fill: '#f6efdf', name: 'Kâğıt' })), u),
        K.lk.accent(k.rect([px + 16 * u, py + 16 * u, pw - 32 * u, ph - 32 * u], { stroke: 'secondary', sw: 3 * u, name: 'Kenar' })),
        hexFill(K.plain('{baslik}', [px + pw * 0.08, py + ph * 0.08, pw * 0.84, ph * 0.1], { font: 'script', size: 80, color: ink, key: 'baslik', name: 'Başlık' })),
        hexFill(k.rect([px + pw * 0.3, py + ph * 0.2, pw * 0.4, 2 * u], { fill: '#b9b0a2', name: 'Çizgi' })),
        hexFill(K.plain('{metin}', [px + pw * 0.1, py + ph * 0.24, pw * 0.8, ph * 0.36], { size: 32, w: 500, maxLines: 7, lh: 1.45, color: ink, key: 'metin', name: 'Metin' })),
        shadow(hexFill(k.poly(blob, [W / 2 - s / 2, py + ph * 0.66, s, s], { fill: '#a3161f', name: 'Balmumu' })), u, 40),
        hexFill(k.ellipse([W / 2 - s * 0.32, py + ph * 0.66 + s * 0.18, s * 0.64, s * 0.64], { stroke: '#7a0f16', sw: 5 * u, name: 'Mühür halkası' })),
        hexFill(K.plain('{harf}', [W / 2 - s * 0.3, py + ph * 0.66 + s * 0.2, s * 0.6, s * 0.6], { font: 'heading', w: 900, size: 90, color: '#7a0f16', key: 'harf', name: 'Mühür harfi' })),
        K.foot('center', { h: 44, y: H * 0.88 }));
    },
  }),
];
