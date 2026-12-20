// Şablon paketi 17 (0.56): 40 yeni düzen, "Dikkat çekici" grubunda (11. parti). Biçimli fotoğraf maskeleri (halka,
// yıldız, ok, damla, bulut, yaprak, konuşma balonu, fırça darbesi, gün doğumu), çizim nesneler (kar küresi, kuş evi,
// fener, tren, sıcak hava balonu, yelkenli, kâğıt uçak, asma kilit, baret, koni, su terazisi, buzdolabı, rüzgâr
// gülü, güneş paneli, bavul), yaz temaları ve sosyal medya kartları.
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

export const PACK17 = [
  // 1) Halka fotoğraf
  T('ko11-halka-foto', {
    label: 'Halka içinde fotoğraf', desc: 'Kalın halka biçiminde fotoğraf, ortadaki koyu dairede büyük yazı; dışta ince çizgi', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Orta yazı', 'TAM MERKEZDE'), F('alt', 'Alt yazı', 'Çarşıya, okula, hastaneye 5 dakika')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.84, H * 0.56), cx = W / 2, cy = H * 0.38, ri = d * 0.3;
      return out(K.bg('spot', { y: 0.38 }),
        K.lk.accent(k.ellipse([cx - d / 2 - 18 * u, cy - d / 2 - 18 * u, d + 36 * u, d + 36 * u], { stroke: 'secondary', sw: 5 * u, name: 'Dış çizgi' })),
        k.photo('foto1', [cx - d / 2, cy - d / 2, d, d], { radius: d / 2, name: 'Fotoğraf' }),
        shadow(k.ellipse([cx - ri, cy - ri, ri * 2, ri * 2], { fill: 'dark', name: 'Orta daire' }), u, 50),
        K.head('{baslik}', [cx - ri * 0.86, cy - ri * 0.5, ri * 1.72, ri], { size: 60, maxLines: 2, lh: 1, key: 'baslik', name: 'Orta yazı' }),
        K.text('{alt}', [W * 0.08, cy + d / 2 + H * 0.05, W * 0.84, H * 0.06], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 2) Yıldız fotoğraf
  T('ko11-yildiz-foto', {
    label: 'Yıldız biçimli fotoğraf', desc: 'Beş köşeli dev yıldız içinde fotoğraf, yıldız çizgisi, köşede "yıldız ilan" etiketi', photos: 1,
    fields: [stilF('Altın'), F('etiket', 'Etiket', 'YILDIZ İLAN'), F('baslik', 'Başlık', 'Haftanın en çok bakılanı'), F('alt', 'Alt yazı', '3+1 · havuzlu site · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.84, H * 0.54), x = (W - d) / 2, y = H * 0.06, st = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.2 : 0.5; st.push([0.5 + Math.cos(a) * r, 0.53 + Math.sin(a) * r]); }
      const P = k.photo('foto1', [x, y, d, d], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = st.map(p => [...p]);
      return out(K.bg('rays', { y: 0.32 }),
        P, K.lk.accent(k.poly(st, [x, y, d, d], { stroke: 'secondary', sw: 8 * u, name: 'Yıldız çizgisi' })),
        rot(-10, K.pill('{etiket}', [W * 0.05, y + d * 0.06, W * 0.36, H * 0.055], { key: 'etiket', size: 24 })),
        K.head('{baslik}', [W * 0.06, y + d + H * 0.03, W * 0.88, H * 0.12], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, y + d + H * 0.15, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 3) Ok biçimli fotoğraf
  T('ko11-ok-foto', {
    label: 'Ok biçimli fotoğraf', desc: 'Sağa bakan büyük ok içinde fotoğraf, üstte başlık, altta "ileri" mesajı ve düğme', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Bir adım önde'), F('alt', 'Alt yazı', 'Yatırımınızı geleceğe taşıyın'), F('dugme', 'Düğme', 'Detaylar için arayın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, aw = W * 0.92, ah = Math.min(aw * 0.62, H * 0.42), ax = W * 0.04, ay = H * 0.22, A = [[0, 0.18], [0.64, 0.18], [0.64, 0], [1, 0.5], [0.64, 1], [0.64, 0.82], [0, 0.82]];
      const P = k.photo('foto1', [ax, ay, aw, ah], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = A.map(p => [...p]);
      return out(K.bg('diag'),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.13], { size: 96, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        shadow(K.lk.accent(k.poly(A, [ax + 16 * u, ay + 16 * u, aw, ah], { fill: 'secondary', name: 'Ok gölgesi' })), u, 30), P,
        K.text('{alt}', [W * 0.06, ay + ah + H * 0.04, W * 0.88, H * 0.06], { size: 32, w: 700, align: 'left', key: 'alt', name: 'Alt yazı' }),
        K.pill('{dugme}', [W * 0.06, ay + ah + H * 0.11, W * 0.56, H * 0.06], { key: 'dugme', size: 26, upper: false }),
        K.foot('split'));
    },
  }),

  // 4) L düzeni
  T('ko11-l-duzen', {
    label: 'L biçimli fotoğraf', desc: 'Tuvali saran L biçiminde fotoğraf; sağ alttaki boşlukta başlık, fiyat ve logo', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Köşe başı fırsat'), F('alt', 'Detaylar', 'Çift cepheli 3+1, otoparklı'), F('fiyat', 'Fiyat', '3.650.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, L = [[0, 0], [1, 0], [1, 0.46], [0.42, 0.46], [0.42, 1], [0, 1]], bx = W * 0.42 + W * 0.05, by = H * 0.46 + H * 0.04, bw = W * 0.95 - bx;
      const P = k.photo('foto1', [0, 0, W, H], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = L.map(p => [...p]);
      return out(K.bg('grad'), P,
        K.lk.accent(k.rect([W * 0.42, H * 0.46, W * 0.58, 8 * u], { fill: 'secondary', name: 'Köşe çizgisi' })),
        K.lk.accent(k.rect([W * 0.42, H * 0.46, 8 * u, H * 0.54], { fill: 'secondary', name: 'Köşe çizgisi' })),
        K.head('{baslik}', [bx, by, bw, H * 0.16], { size: 64, maxLines: 3, lh: 1, upper: false, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [bx, by + H * 0.17, bw, H * 0.07], { size: 24, maxLines: 2, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.pill('{fiyat}', [bx, by + H * 0.25, bw, H * 0.055], { key: 'fiyat', size: 28, upper: false }),
        k.logo([bx, H * 0.86, bw, H * 0.08], 'dark', { align: 'l' }));
    },
  }),

  // 5) Çeyrek daireler
  T('ko11-ceyrek-daire', {
    label: 'Dört çeyrek daire', desc: 'Artı biçimli boşluklarla dört çeyreğe bölünmüş daire fotoğraf, ortada küçük rozet', photos: 1,
    fields: [stilF('Cam'), F('rozet', 'Orta rozet', '4+1'), F('baslik', 'Başlık', 'Dört mevsim yaşanacak ev'), F('alt', 'Alt yazı', 'Bahçe, teras, şömine ve havuz bir arada')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.78, H * 0.5), cx = W / 2, cy = H * 0.34, g = 18 * u, r = d * 0.16;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [cx - d / 2, cy - d / 2, d, d], { radius: d / 2, name: 'Fotoğraf' }),
        k.rect([cx - g / 2, cy - d / 2 - 4 * u, g, d + 8 * u], { fill: 'dark', name: 'Dikey boşluk' }),
        k.rect([cx - d / 2 - 4 * u, cy - g / 2, d + 8 * u, g], { fill: 'dark', name: 'Yatay boşluk' }),
        k.ellipse([cx - r, cy - r, r * 2, r * 2], { fill: 'secondary', stroke: 'dark', sw: 10 * u, name: 'Rozet' }),
        K.lk.accent(k.ellipse([cx - d / 2 - 14 * u, cy - d / 2 - 14 * u, d + 28 * u, d + 28 * u], { stroke: 'secondary', sw: 5 * u, name: 'Dış halka' })),
        K.plain('{rozet}', [cx - r, cy - r, r * 2, r * 2], { font: 'heading', w: 900, size: 44, color: 'on:secondary', key: 'rozet', name: 'Rozet yazısı' }),
        K.head('{baslik}', [W * 0.06, cy + d / 2 + H * 0.04, W * 0.88, H * 0.12], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + d / 2 + H * 0.16, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 6) Konuşma balonu fotoğraf
  T('ko11-balon-foto', {
    label: 'Konuşma balonu fotoğraf', desc: 'Kuyruklu konuşma balonu biçiminde fotoğraf, balonun altında "ne dersiniz?" sorusu', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Sizce de harika değil mi?'), F('alt', 'Alt yazı', 'Yorumlara görüşünüzü yazın, sorularınızı yanıtlayalım')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.86, bh = Math.min(bw * 0.86, H * 0.52), bx = (W - bw) / 2, by = H * 0.06, B = [[0, 0], [1, 0], [1, 0.84], [0.36, 0.84], [0.16, 1], [0.2, 0.84], [0, 0.84]];
      const P = k.photo('foto1', [bx, by, bw, bh], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = B.map(p => [...p]);
      return out(K.bg('spot', { y: 0.3 }),
        shadow(K.lk.accent(k.poly(B, [bx - 10 * u, by - 10 * u, bw + 20 * u, bh + 20 * u], { fill: 'secondary', name: 'Balon kenarı' })), u, 40), P,
        [0, 1, 2].map(i => K.lk.accent(k.ellipse([bx + bw * (0.72 + i * 0.07), by + bh * 0.88, 22 * u, 22 * u], { fill: 'light', name: 'Yazıyor noktası' }))),
        K.head('{baslik}', [W * 0.06, by + bh + H * 0.05, W * 0.88, H * 0.12], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.17, W * 0.84, H * 0.06], { size: 28, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 7) Eğik kartlar
  T('ko11-egik-kartlar', {
    label: 'Eğik şerit fotoğraflar', desc: 'Yan yana üç eğik paralelkenar fotoğraf, aralarında ince boşluk; altta başlık ve üç etiket', photos: 3,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Üç oda, üç hikâye'), F('etiketler', 'Etiketler (her satıra bir)', 'Salon\nMutfak\nYatak odası')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, top = H * 0.08, ph = H * 0.52, pw = W * 0.4, step = W * 0.3, x0 = -W * 0.06, M = [[0.25, 0], [1, 0], [0.75, 1], [0, 1]];
      return out(K.bg('grad'),
        [0, 1, 2].map(i => { const P = k.photo('foto' + (i + 1), [x0 + i * step, top, pw, ph], { mask: 'poly', name: (i + 1) + '. fotoğraf' }); P.maskPoly = M.map(p => [...p]); return [P,
          K.lk.accent(k.poly([[0.25, 0], [1, 0], [0.75, 1], [0, 1]], [x0 + i * step + pw * 0.3, top + ph - H * 0.06, pw * 0.5, H * 0.05], { fill: 'secondary', name: (i + 1) + '. etiket zemini' })),
          K.plain(`{etiketler:satir${i}}`, [x0 + i * step + pw * 0.34, top + ph - H * 0.06, pw * 0.42, H * 0.05], { font: 'heading', w: 800, size: 22, color: 'on:secondary', name: (i + 1) + '. etiket' })]; }),
        K.head('{baslik}', [W * 0.06, top + ph + H * 0.05, W * 0.88, H * 0.12], { size: 80, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.foot('split'));
    },
  }),

  // 8) Damla fotoğraf
  T('ko11-damla-foto', {
    label: 'Damla biçimli fotoğraf', desc: 'Büyük su damlası biçiminde fotoğraf, yanında küçük damlalar; su ve tesisat vurgusu', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Su kesintisi derdi yok'), F('alt', 'Alt yazı', '20 tonluk depo ve hidrofor sistemi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, dh = Math.min(H * 0.56, W * 0.9 / 0.76), dw = dh * 0.76, dx = (W - dw) / 2, dy = H * 0.05;
      const D = [[0.5, 0], ...arcPts(0.5, 0.62, 0.5, 0.38, -Math.PI / 5.2, Math.PI + Math.PI / 5.2, 36)];
      const P = k.photo('foto1', [dx, dy, dw, dh], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = D.map(p => [...p]);
      return out(K.bg('spot', { y: 0.35 }),
        shadow(K.lk.accent(k.poly(D, [dx - 10 * u, dy - 14 * u, dw + 20 * u, dh + 24 * u], { fill: 'secondary', name: 'Damla kenarı' })), u, 40), P,
        [[0.1, 0.3, 0.08], [0.82, 0.2, 0.06], [0.86, 0.44, 0.05]].map(([x, y, s]) => hexFill(k.poly(D, [W * x, H * y, W * s * 0.76, W * s], { fill: '#bfe6ff@0.7', name: 'Küçük damla' }))),
        K.head('{baslik}', [W * 0.06, dy + dh + H * 0.04, W * 0.88, H * 0.12], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, dy + dh + H * 0.16, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 9) Bulut fotoğraf
  T('ko11-bulut-foto', {
    label: 'Bulut biçimli fotoğraf', desc: 'Kabarık bulut biçiminde fotoğraf, açık mavi gökyüzü, küçük bulutlar; hayal ev mesajı', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Hayallerinizdeki ev'), F('alt', 'Alt yazı', 'Bulutların üstünde, 12. katta manzara')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.92, ch = Math.min(cw * 0.66, H * 0.44), cx = (W - cw) / 2, cy = H * 0.12, C = [];
      for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, r = 0.86 + 0.14 * Math.abs(Math.cos(a * 3.5)); C.push([0.5 + Math.cos(a) * 0.5 * r, 0.5 + Math.sin(a) * 0.5 * r * (a > 0 && a < Math.PI ? 0.8 : 1)]); }
      const P = k.photo('foto1', [cx, cy, cw, ch], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = C.map(p => [...p]);
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#7cc1f0', fill2: '#dff1ff', angle: 180, name: 'Gökyüzü' })),
        [[0.04, 0.66, 0.3], [0.66, 0.7, 0.26]].map(([x, y, s]) => hexFill(k.poly(C, [W * x, H * y, W * s, W * s * 0.6], { fill: '#ffffff@0.85', name: 'Küçük bulut' }))),
        shadow(hexFill(k.poly(C, [cx - 12 * u, cy - 12 * u, cw + 24 * u, ch + 24 * u], { fill: '#ffffff', name: 'Bulut kenarı' })), u, 30), P,
        k.rect([W * 0.2, cy + ch + H * 0.04, W * 0.6, H * 0.1], { fill: 'primary', radius: H * 0.05, name: 'Başlık zemini' }),
        K.lk.accent(k.rect([W * 0.2 + H * 0.05, cy + ch + H * 0.04 - 6 * u, W * 0.6 - H * 0.1, 6 * u], { fill: 'secondary', name: 'Zemin çizgisi' })),
        K.plain('{baslik}', [W * 0.22, cy + ch + H * 0.04, W * 0.56, H * 0.1], { font: 'heading', w: 900, size: 46, maxLines: 2, lh: 1, color: 'on:primary', key: 'baslik', name: 'Başlık' }),
        hexFill(K.plain('{alt}', [W * 0.08, cy + ch + H * 0.16, W * 0.84, H * 0.05], { font: 'heading', w: 700, size: 28, color: '#1d3a5c', key: 'alt', name: 'Alt yazı' })),
        hexFill(k.rect([0, H * 0.87, W, H * 0.13], { fill: '#1d3a5c', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.89, h: 60 }));
    },
  }),

  // 10) Yaprak fotoğraf
  T('ko11-yaprak-foto', {
    label: 'Yaprak biçimli fotoğraf', desc: 'Çapraz duran büyük yaprak biçiminde fotoğraf, orta damar çizgisi, doğa ve bahçe vurgusu', photos: 1,
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'Doğayla iç içe'), F('baslik', 'Başlık', 'Ağaçlar arasında villa'), F('alt', 'Alt yazı', '1 dönüm arazi, meyve bahçesi, dere kenarı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.84, H * 0.52), x = (W - s) / 2, y = H * 0.06, Lf = [];
      for (let i = 0; i <= 24; i++) { const t = i / 24; Lf.push([t, Math.min(1, Math.max(0, 1 - t - 0.36 * Math.sin(Math.PI * t)))]); }
      for (let i = 24; i >= 0; i--) { const t = i / 24; Lf.push([t, Math.min(1, Math.max(0, 1 - t + 0.36 * Math.sin(Math.PI * t)))]); }
      const P = k.photo('foto1', [x, y, s, s], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = Lf.map(p => [...p]);
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#1f3b2a', fill2: '#0f2218', angle: 160, name: 'Zemin' })),
        shadow(K.lk.accent(k.poly(Lf, [x - 10 * u, y - 10 * u, s + 20 * u, s + 20 * u], { fill: 'secondary', name: 'Yaprak kenarı' })), u, 40), P,
        (() => { const pts = [[x + s * 0.02, y + s * 0.98], [x + s * 0.98, y + s * 0.02]], b = [x, y, s, s]; return hexFill(k.poly(norm(pts, b), b, { stroke: '#ffffff@0.55', sw: 4 * u, name: 'Orta damar' })); })(),
        K.script('{ust}', [W * 0.1, y + s + H * 0.02, W * 0.8, H * 0.07], { size: 60, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.06, y + s + H * 0.09, W * 0.88, H * 0.1], { size: 68, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, y + s + H * 0.19, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
  // 11) Gün doğumu
  T('ko11-gundogumu', {
    label: 'Gün doğumu yarım daire', desc: 'Ufuk çizgisinden doğan yarım daire fotoğraf, çevresinde ışınlar; altta sabah mesajı', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Her sabah bu manzara'), F('alt', 'Alt yazı', 'Doğu cepheli, gün doğumuna bakan balkon')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, R = Math.min(W * 0.44, H * 0.3), cx = W / 2, hy = H * 0.5, half = arcPts(0.5, 1, 0.5, 1, Math.PI, Math.PI * 2, 40);
      const P = k.photo('foto1', [cx - R, hy - R, R * 2, R], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = half.map(p => [...p]);
      return out(hexFill(k.rect([0, 0, W, hy], { fill: '#ffb86b', fill2: '#ff7e5f', angle: 180, name: 'Şafak' })),
        k.rect([0, hy, W, H - hy], { fill: 'dark', name: 'Alt alan' }),
        Array.from({ length: 11 }, (_, i) => { const a = Math.PI + (i + 0.5) * Math.PI / 11, r0 = R * 1.12, r1 = R * 1.42, L = hexFill(k.rect([cx + Math.cos(a) * (r0 + r1) / 2 - 5 * u, hy + Math.sin(a) * (r0 + r1) / 2 - (r1 - r0) / 2, 10 * u, r1 - r0], { fill: '#fff1d0', radius: 5 * u, name: 'Işın' })); L.rot = a * 180 / Math.PI + 90; return L; }),
        P, K.lk.accent(k.rect([0, hy - 4 * u, W, 8 * u], { fill: 'secondary', name: 'Ufuk çizgisi' })),
        K.head('{baslik}', [W * 0.06, hy + H * 0.05, W * 0.88, H * 0.12], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, hy + H * 0.17, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 12) Kuş evi
  T('ko11-kus-evi', {
    label: 'Kuş evi', desc: 'Ağaç dalına asılı ahşap kuş evi, yuvarlak girişte fotoğraf, minik kuş; ilk yuva mesajı', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'İlk yuvanız'), F('alt', 'Alt yazı', 'Genç çiftlere özel 1+1 daireler, düşük peşinat')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = Math.min(W * 0.5, H * 0.32), bh = bw * 1.1, bx = (W - bw) / 2, by = H * 0.2, d = bw * 0.56;
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#cfe8d8', fill2: '#9fd0b6', angle: 180, name: 'Zemin' })),
        hexFill(k.rect([0, H * 0.06, W, 26 * u], { fill: '#6b4a2e', radius: 13 * u, name: 'Dal' })),
        [[0.12, 0.02, -30], [0.78, 0.04, 30], [0.3, 0.075, 160]].map(([x, y, r]) => rot(r, hexFill(k.ellipse([W * x, H * y, W * 0.08, W * 0.04], { fill: '#5d8a4a', name: 'Yaprak' })))),
        hexFill(k.rect([W / 2 - 2 * u, H * 0.06 + 20 * u, 4 * u, by - H * 0.06], { fill: '#8a6a44', name: 'İp' })),
        shadow(hexFill(k.rect([bx, by + bh * 0.3, bw, bh * 0.7], { fill: '#d9a066', name: 'Kuş evi gövdesi' })), u, 40),
        K.lk.accent(k.poly([[0.5, 0], [1.08, 0.36], [-0.08, 0.36]], [bx, by, bw, bh], { fill: 'secondary', name: 'Çatı' })),
        hexFill(k.ellipse([bx + (bw - d) / 2 - 8 * u, by + bh * 0.42 - 8 * u, d + 16 * u, d + 16 * u], { fill: '#8a5a33', name: 'Giriş halkası' })),
        k.photo('foto1', [bx + (bw - d) / 2, by + bh * 0.42, d, d], { radius: d / 2, name: 'Fotoğraf' }),
        hexFill(k.rect([bx + bw * 0.44, by + bh * 0.42 + d + 14 * u, bw * 0.12, 12 * u], { fill: '#6b4a2e', radius: 6 * u, name: 'Tünek' })),
        hexFill(k.ellipse([bx + bw * 0.78, by + bh * 0.16, bw * 0.22, bw * 0.16], { fill: '#f4a259', name: 'Kuş' })),
        hexFill(k.ellipse([bx + bw * 0.93, by + bh * 0.13, bw * 0.1, bw * 0.1], { fill: '#f4a259', name: 'Kuş başı' })),
        hexFill(k.poly([[0, 0], [1, 0.5], [0, 1]], [bx + bw * 1.02, by + bh * 0.16, bw * 0.06, bw * 0.04], { fill: '#e76f51', name: 'Gaga' })),
        hexFill(K.plain('{baslik}', [W * 0.06, by + bh + H * 0.04, W * 0.88, H * 0.1], { font: 'heading', w: 900, size: 76, color: '#1d3b2a', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.08, by + bh + H * 0.14, W * 0.84, H * 0.06], { size: 28, w: 700, maxLines: 2, color: '#2f4f3a', key: 'alt', name: 'Alt yazı' })),
        hexFill(k.rect([0, H * 0.87, W, H * 0.13], { fill: '#1d3b2a', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.89, h: 60 }));
    },
  }),

  // 13) Kar küresi
  T('ko11-kar-kuresi', {
    label: 'Kar küresi', desc: 'Cam kar küresi içinde daire fotoğraf, yağan kar taneleri, ahşap kaide üstünde yazı', photos: 1,
    fields: [stilF('Krom'), F('kaide', 'Kaide yazısı', 'Kışa sıcacık girin'), F('baslik', 'Başlık', 'Yerden ısıtmalı evler'), F('alt', 'Alt yazı', 'Doğalgaz kombili, ısı yalıtımlı yeni binalar')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.7, H * 0.44), cx = W / 2, cy = H * 0.07 + d / 2, flakes = [];
      let sd = 8; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 40; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * d * 0.44, s = (5 + rnd() * 6) * u; flakes.push(hexFill(k.ellipse([cx + Math.cos(a) * r, cy + Math.sin(a) * r, s, s], { fill: '#ffffff@0.9', name: 'Kar tanesi' }))); }
      const bw = d * 0.86, bh = d * 0.24, bx = cx - bw / 2, by = cy + d * 0.42;
      return out(K.bg('spot', { y: 0.3 }),
        k.photo('foto1', [cx - d / 2, cy - d / 2, d, d], { radius: d / 2, name: 'Fotoğraf' }), flakes,
        hexFill(k.ellipse([cx - d / 2, cy - d / 2, d, d], { fill: '#ffffff@0.08', stroke: '#ffffff@0.75', sw: 6 * u, name: 'Cam küre' })),
        hexFill(k.ellipse([cx - d * 0.34, cy - d * 0.36, d * 0.2, d * 0.12], { fill: '#ffffff@0.45', name: 'Parlama' })),
        shadow(hexFill(k.poly([[0.08, 0], [0.92, 0], [1, 1], [0, 1]], [bx, by, bw, bh], { fill: '#7a4e2d', name: 'Kaide' })), u, 45),
        K.lk.accent(k.rect([bx + bw * 0.12, by + bh * 0.26, bw * 0.76, bh * 0.48], { fill: 'secondary', radius: 6 * u, name: 'Kaide plakası' })),
        K.plain('{kaide}', [bx + bw * 0.12, by + bh * 0.26, bw * 0.76, bh * 0.48], { font: 'script', size: 34, color: 'on:secondary', key: 'kaide', name: 'Kaide yazısı' }),
        K.head('{baslik}', [W * 0.06, by + bh + H * 0.04, W * 0.88, H * 0.1], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.14, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 14) Fener
  T('ko11-fener', {
    label: 'Işıldayan fener', desc: 'Askılı eski fener, içinde parlayan alev ve ışık halesi; yol gösteren danışman mesajı', photos: 0,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Yolunuzu aydınlatalım'), F('alt', 'Alt yazı', 'Kredi, tapu ve vergi sorularınıza ücretsiz yanıt')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, fw = Math.min(W * 0.36, H * 0.22), fh = fw * 1.5, fx = (W - fw) / 2, fy = H * 0.14, c = '#ffd27a';
      const halo = hexFill(k.ellipse([W / 2 - fw * 1.3, fy + fh * 0.5 - fw * 1.3, fw * 2.6, fw * 2.6], { fill: '#ffd27a@0.35', fill2: '#ffd27a@0', radial: true, name: 'Işık halesi' }));
      const flame = hexFill(k.ellipse([W / 2 - fw * 0.12, fy + fh * 0.34, fw * 0.24, fw * 0.4], { fill: c, name: 'Alev' })); flame.effects = [makeFx('glow', { size: Math.round(40 * u), opacity: 90, color: '#ffb347' })];
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#0c1020', name: 'Gece' })), halo,
        hexFill(k.rect([W / 2 - 3 * u, 0, 6 * u, fy - fw * 0.2], { fill: '#5a5f68', name: 'Zincir' })),
        hexFill(k.ellipse([W / 2 - fw * 0.2, fy - fw * 0.32, fw * 0.4, fw * 0.3], { stroke: '#8a8f99', sw: 6 * u, name: 'Halka' })),
        K.lk.accent(k.poly([[0.5, 0], [1, 0.6], [1, 1], [0, 1], [0, 0.6]], [fx - fw * 0.06, fy - fw * 0.08, fw * 1.12, fh * 0.16], { fill: 'secondary', name: 'Fener çatısı' })),
        hexFill(k.rect([fx, fy + fh * 0.12, fw, fh * 0.72], { fill: '#ffe9b0@0.18', stroke: '#2b2d33', sw: 8 * u, name: 'Cam' })),
        [0.33, 0.66].map(f => hexFill(k.rect([fx + fw * f - 3 * u, fy + fh * 0.12, 6 * u, fh * 0.72], { fill: '#2b2d33', name: 'Kafes' }))),
        flame,
        K.lk.accent(k.rect([fx - fw * 0.08, fy + fh * 0.84, fw * 1.16, fh * 0.1], { fill: 'secondary', radius: 6 * u, name: 'Taban' })),
        K.head('{baslik}', [W * 0.06, fy + fh + H * 0.07, W * 0.88, H * 0.12], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, fy + fh + H * 0.19, W * 0.84, H * 0.06], { size: 28, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 15) Tren
  T('ko11-tren', {
    label: 'Tren vagonları', desc: 'Raylar üstünde lokomotif ve iki vagon, vagon pencerelerinde fotoğraflar; projeler yolda mesajı', photos: 2,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Yeni projeler yolda'), F('alt', 'Alt yazı', '2027’de teslim edilecek 3 proje için ön kayıt açık'), F('loko', 'Lokomotif yazısı', 'EKSPRES')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ty = H * 0.48, vh = Math.min(W * 0.28, H * 0.18), vw = vh * 1.25, gap = 14 * u, lx = W * 0.04, cars = [lx + vw * 0.9 + gap, lx + vw * 0.9 + gap * 2 + vw];
      const wheel = x => hexFill(k.ellipse([x - vh * 0.13, ty - vh * 0.13, vh * 0.26, vh * 0.26], { fill: '#2b2d33', stroke: '#8a8f99', sw: 4 * u, name: 'Tekerlek' }));
      return out(K.bg('grad', { angle: 180 }),
        K.head('{baslik}', [W * 0.06, H * 0.08, W * 0.88, H * 0.12], { size: 84, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        hexFill(k.rect([0, ty + vh * 0.1, W, 10 * u], { fill: '#8a8f99', name: 'Ray' })),
        Array.from({ length: 14 }, (_, i) => hexFill(k.rect([i * W / 13, ty + vh * 0.06, W * 0.025, vh * 0.16], { fill: '#6b4a2e', name: 'Travers' }))),
        shadow(k.rect([lx, ty - vh * 1.05, vw * 0.9, vh * 0.95], { fill: 'primary', radius: 14 * u, name: 'Lokomotif' }), u, 40),
        hexFill(k.rect([lx + vw * 0.52, ty - vh * 1.4, vw * 0.22, vh * 0.4], { fill: '#2b2d33', name: 'Baca' })),
        K.lk.accent(k.rect([lx + vw * 0.06, ty - vh * 0.6, vw * 0.78, vh * 0.26], { fill: 'secondary', radius: 6 * u, name: 'Lokomotif bandı' })),
        K.plain('{loko}', [lx + vw * 0.06, ty - vh * 0.6, vw * 0.78, vh * 0.26], { font: 'heading', w: 900, size: 20, tr: 60, color: 'on:secondary', key: 'loko', name: 'Lokomotif yazısı' }),
        cars.map((x, i) => [shadow(hexFill(k.rect([x, ty - vh * 1.05, vw, vh * 0.95], { fill: '#e9e6df', radius: 14 * u, name: (i + 1) + '. vagon' })), u, 35),
          k.photo('foto' + (i + 1), [x + vw * 0.08, ty - vh * 0.95, vw * 0.84, vh * 0.6], { radius: 8 * u, name: (i + 1) + '. pencere' })]),
        [lx + vw * 0.2, lx + vw * 0.65, ...cars.flatMap(x => [x + vw * 0.2, x + vw * 0.8])].map(wheel),
        K.text('{alt}', [W * 0.08, ty + vh * 0.4 + H * 0.04, W * 0.84, H * 0.08], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 16) Sıcak hava balonu
  T('ko11-hava-balonu', {
    label: 'Sıcak hava balonu', desc: 'Gökyüzünde büyük sıcak hava balonu: balon gövdesinde fotoğraf, ipler ve sepet; uzakta küçük balonlar', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Yükselen değer'), F('alt', 'Alt yazı', 'Yeni yol projesiyle bölgede fiyatlar yükselişte'), F('sepet', 'Sepet yazısı', '+%25')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = Math.min(W * 0.62, H * 0.38), bh = bw * 1.1, bx = (W - bw) / 2, by = H * 0.05, BL = [];
      for (let i = 0; i <= 40; i++) { const a = Math.PI * 0.85 + i / 40 * Math.PI * 1.3; BL.push([0.5 + Math.cos(a) * 0.5, 0.45 + Math.sin(a) * 0.45]); }
      BL.push([0.62, 1], [0.38, 1]);
      const P = k.photo('foto1', [bx, by, bw, bh], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = BL.map(p => [...p]);
      const kw = bw * 0.26, kx = W / 2 - kw / 2, ky = by + bh + H * 0.04;
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#8fd0f7', fill2: '#fde3c8', angle: 180, name: 'Gökyüzü' })),
        [[0.06, 0.2, 0.12, '#ff7b54'], [0.82, 0.32, 0.1, '#7b61ff']].map(([x, y, s, c]) => [hexFill(k.poly(BL, [W * x, H * y, W * s, W * s * 1.1], { fill: c, name: 'Küçük balon' })), hexFill(k.rect([W * x + W * s * 0.35, H * y + W * s * 1.15, W * s * 0.3, W * s * 0.2], { fill: '#8b5e3c', name: 'Küçük sepet' }))]),
        shadow(K.lk.accent(k.poly(BL, [bx - 10 * u, by - 10 * u, bw + 20 * u, bh + 20 * u], { fill: 'secondary', name: 'Balon kenarı' })), u, 30), P,
        [-1, 1].map(sg => { const pts = [[W / 2 + sg * bw * 0.12, by + bh], [W / 2 + sg * kw * 0.45, ky]], xs = pts.map(p => p[0]), b = [Math.min(...xs), by + bh, Math.max(2, Math.abs(xs[1] - xs[0])), ky - by - bh]; return hexFill(k.poly(norm(pts, b), b, { stroke: '#5a3a22', sw: 3 * u, name: 'İp' })); }),
        shadow(hexFill(k.rect([kx, ky, kw, kw * 0.7], { fill: '#8b5e3c', radius: 8 * u, name: 'Sepet' })), u, 35),
        hexFill(K.plain('{sepet}', [kx, ky, kw, kw * 0.7], { font: 'heading', w: 900, size: 34, color: '#ffffff', key: 'sepet', name: 'Sepet yazısı' })),
        k.rect([W * 0.08, ky + kw * 0.7 + H * 0.03, W * 0.84, H * 0.15], { fill: 'primary', radius: 18 * u, name: 'Yazı kartı' }),
        K.lk.accent(k.rect([W * 0.3, ky + kw * 0.7 + H * 0.03, W * 0.4, 6 * u], { fill: 'secondary', name: 'Kart çizgisi' })),
        K.plain('{baslik}', [W * 0.1, ky + kw * 0.7 + H * 0.035, W * 0.8, H * 0.08], { font: 'heading', w: 900, size: 56, color: 'on:primary', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [W * 0.1, ky + kw * 0.7 + H * 0.11, W * 0.8, H * 0.06], { size: 22, maxLines: 2, color: 'on:primary', key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 17) Yelkenli
  T('ko11-yelkenli', {
    label: 'Yelkenli tekne', desc: 'Dalgalar üstünde yelkenli: büyük yelkende fotoğraf, küçük yelkende logo rengi; yeni rota mesajı', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Rotanız deniz kenarı'), F('alt', 'Alt yazı', 'Marinaya yürüme mesafesinde yazlık daireler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, mx = W * 0.5, top = H * 0.06, sh = Math.min(H * 0.46, W * 0.8), wy = top + sh + H * 0.07;
      const S = [[1, 0], [1, 1], [0, 1]];
      const P = k.photo('foto1', [mx - sh * 0.62, top, sh * 0.6, sh], { mask: 'poly', name: 'Fotoğraf (yelken)' }); P.maskPoly = S.map(p => [...p]);
      const wave = (y, c, ph, n) => { const pts = []; for (let i = 0; i <= 24; i++) pts.push([i / 24, 0.3 + Math.sin(i / 24 * Math.PI * 3 + ph) * 0.3]); pts.push([1, 1], [0, 1]); return hexFill(k.poly(pts, [0, y, W, H - y], { fill: c, name: n })); };
      return out(K.bg('spot', { y: 0.3 }),
        hexFill(k.rect([mx - 5 * u, top - 10 * u, 10 * u, sh + H * 0.05], { fill: '#e9e6df', name: 'Direk' })), P,
        K.lk.accent(k.poly([[0, 0], [1, 1], [0, 1]], [mx + 8 * u, top + sh * 0.18, sh * 0.42, sh * 0.82], { fill: 'secondary', name: 'Küçük yelken' })),
        hexFill(k.poly([[0, 0], [1, 0], [0.84, 1], [0.16, 1]], [mx - sh * 0.5, top + sh + H * 0.01, sh, H * 0.06], { fill: '#e9e6df', name: 'Tekne' })),
        wave(wy, '#1f6f99@0.8', 0, 'Dalga'), wave(wy + H * 0.04, '#0f3f57', 1.4, 'Ön dalga'),
        hexFill(k.rect([0, wy + H * 0.12, W, H], { fill: '#0f3f57', name: 'Deniz' })),
        K.head('{baslik}', [W * 0.06, wy + H * 0.08, W * 0.88, H * 0.1], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, wy + H * 0.18, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 18) Kâğıt uçak
  T('ko11-kagit-ucak', {
    label: 'Kâğıt uçak', desc: 'Kesik çizgili rota çizerek uçan kâğıt uçak, başlangıçta zarf ikonu; mesaj atın çağrısı', photos: 0,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Bir mesaj kadar uzağız'), F('alt', 'Alt yazı', 'WhatsApp’tan yazın, 10 dakikada dönüş yapalım'), F('dugme', 'Düğme', '{telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, dash = [];
      for (let i = 0; i < 22; i++) { const t = i / 22, x = W * (0.12 + t * 0.62), y = H * (0.62 - t * 0.38) - Math.sin(t * Math.PI * 1.6) * H * 0.08; dash.push(K.lk.accent(k.rect([x, y, 18 * u, 6 * u], { fill: 'secondary', radius: 3 * u, name: 'Rota çizgisi' }))); }
      const pw = Math.min(W * 0.3, H * 0.2);
      return out(K.bg('spot', { x: 0.7, y: 0.25 }), dash,
        K.icon('zarf', [W * 0.04, H * 0.6, W * 0.12, W * 0.12], { fill: 'light', name: 'Zarf' }),
        rot(-20, shadow(hexFill(k.poly([[0, 0.55], [1, 0], [0.42, 1]], [W * 0.66, H * 0.1, pw, pw * 0.7], { fill: '#ffffff', name: 'Uçak gövdesi' })), u, 35)),
        rot(-20, hexFill(k.poly([[0, 0.55], [1, 0], [0.42, 0.7]], [W * 0.66, H * 0.1, pw, pw * 0.7], { fill: '#d5d8de', name: 'Uçak kanadı' }))),
        K.head('{baslik}', [W * 0.06, H * 0.68, W * 0.88, H * 0.1], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.775, W * 0.84, H * 0.04], { size: 26, key: 'alt', name: 'Alt yazı' }),
        K.pill('{dugme}', [W * 0.25, H * 0.825, W * 0.5, H * 0.05], { key: 'dugme', size: 26, upper: false }),
        K.foot('logo'));
    },
  }),

  // 19) Asma kilit
  T('ko11-asma-kilit', {
    label: 'Açılmış asma kilit', desc: 'Büyük asma kilit, kancası açık; gövdesinde rakam, yanında anahtar; fırsat kilidi açıldı', photos: 0,
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'Kilit açıldı'), F('rakam', 'Kilit üstü', '%15'), F('baslik', 'Başlık', 'Fiyatlar serbest kaldı'), F('alt', 'Alt yazı', 'Seçili dairelerde pazarlık payı arttı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, lw = Math.min(W * 0.46, H * 0.28), lh = lw * 0.9, lx = (W - lw) / 2, ly = H * 0.37;
      return out(K.bg('spot', { y: 0.4 }),
        K.script('{ust}', [W * 0.1, H * 0.06, W * 0.8, H * 0.08], { size: 72, key: 'ust', name: 'Üst yazı' }),
        rot(-18, hexFill(k.rect([lx + lw * 0.16, ly - lh * 0.72, lw * 0.6, lh * 0.9], { stroke: '#c9ccd2', sw: lw * 0.11, radius: lw * 0.3, name: 'Kanca' }))),
        shadow(K.lk.accent(k.rect([lx, ly, lw, lh], { fill: 'secondary', radius: 24 * u, name: 'Kilit gövdesi' })), u, 50),
        K.plain('{rakam}', [lx, ly + lh * 0.1, lw, lh * 0.45], { font: 'heading', w: 900, size: 100, color: 'on:secondary', key: 'rakam', name: 'Kilit üstü' }),
        hexFill(k.ellipse([lx + lw / 2 - lw * 0.07, ly + lh * 0.6, lw * 0.14, lw * 0.14], { fill: '#2b2d33', name: 'Anahtar deliği' })),
        hexFill(k.poly([[0.3, 0], [0.7, 0], [1, 1], [0, 1]], [lx + lw / 2 - lw * 0.05, ly + lh * 0.7, lw * 0.1, lh * 0.16], { fill: '#2b2d33', name: 'Anahtar deliği alt' })),
        rot(30, K.icon('anahtar', [lx + lw * 1.02, ly + lh * 0.5, lw * 0.36, lw * 0.36], { fill: 'light', name: 'Anahtar' })),
        K.head('{baslik}', [W * 0.06, ly + lh + H * 0.05, W * 0.88, H * 0.1], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, ly + lh + H * 0.15, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 20) Baret
  T('ko11-baret', {
    label: 'İnşaat bareti', desc: 'Büyük sarı baret çizimi, alnında logo bandı; inşaat şeridi ve "temel atıldı" duyurusu', photos: 0,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Temel atıldı'), F('alt', 'Alt yazı', 'Defne Evleri’nde inşaat başladı, ön satış fiyatları geçerli'), F('serit', 'Şerit yazısı', 'İNŞAAT ALANI')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, hw = Math.min(W * 0.72, H * 0.46), hh = hw * 0.55, hx = (W - hw) / 2, hy = H * 0.14, yel = '#ffc107', stripes = [];
      const ty = hy + hh + H * 0.08;
      for (let i = -2; i < 14; i++) stripes.push(rot(0, hexFill(k.poly([[0.2, 0], [0.5, 0], [0.3, 1], [0, 1]], [i * W * 0.1, ty, W * 0.2, H * 0.06], { fill: '#1b1d22', name: 'Şerit çizgisi' }))));
      return out(K.bg('spot', { y: 0.3 }),
        shadow(hexFill(k.poly(arcPts(0.5, 1, 0.5, 1, Math.PI, Math.PI * 2, 40), [hx, hy, hw, hh], { fill: yel, name: 'Baret kubbesi' })), u, 45),
        hexFill(k.rect([hx + hw * 0.46, hy, hw * 0.08, hh], { fill: '#e0a800', name: 'Sırt' })),
        hexFill(k.rect([hx - hw * 0.1, hy + hh - 6 * u, hw * 1.2, hh * 0.16], { fill: '#e0a800', radius: 12 * u, name: 'Siper' })),
        K.lk.accent(k.rect([hx + hw * 0.18, hy + hh * 0.55, hw * 0.64, hh * 0.3], { fill: 'secondary', radius: 8 * u, name: 'Logo bandı' })),
        k.logo([hx + hw * 0.22, hy + hh * 0.57, hw * 0.56, hh * 0.26], 'secondary', { align: 'c' }),
        hexFill(k.rect([0, ty, W, H * 0.06], { fill: yel, name: 'Şerit' })), stripes,
        hexFill(k.rect([W * 0.3, ty + H * 0.005, W * 0.4, H * 0.05], { fill: yel, name: 'Şerit etiketi' })),
        hexFill(K.plain('{serit}', [W * 0.3, ty + H * 0.005, W * 0.4, H * 0.05], { font: 'heading', w: 900, size: 26, tr: 80, color: '#1b1d22', key: 'serit', name: 'Şerit yazısı' })),
        K.head('{baslik}', [W * 0.06, ty + H * 0.09, W * 0.88, H * 0.1], { size: 90, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, ty + H * 0.19, W * 0.84, H * 0.07], { size: 28, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
  // 21) Trafik konisi
  T('ko11-trafik-konisi', {
    label: 'Trafik konileri', desc: 'İki çizgili trafik konisi ve uyarı bandı; "çalışma var, yenileniyoruz" duyurusu', photos: 0,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Yenileniyoruz'), F('alt', 'Alt yazı', 'Ofisimiz tadilatta, hizmetimiz sürüyor: {telefon}'), F('bant', 'Bant yazısı', 'DİKKAT · ÇALIŞMA VAR')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = Math.min(W * 0.3, H * 0.2), ch = cw * 1.4, gy = H * 0.56, org = '#ff7a1a';
      const cone = (x, s) => { const w = cw * s, h = ch * s, y = gy - h; return [shadow(hexFill(k.poly([[0.42, 0], [0.58, 0], [0.9, 0.9], [0.1, 0.9]], [x, y, w, h], { fill: org, name: 'Koni' })), u, 35),
        hexFill(k.poly([[0.31, 0.3], [0.69, 0.3], [0.76, 0.46], [0.24, 0.46]], [x, y, w, h], { fill: '#ffffff', name: 'Yansıtıcı şerit' })),
        hexFill(k.poly([[0.2, 0.6], [0.8, 0.6], [0.86, 0.74], [0.14, 0.74]], [x, y, w, h], { fill: '#ffffff', name: 'Yansıtıcı şerit' })),
        hexFill(k.rect([x - w * 0.04, y + h * 0.88, w * 1.08, h * 0.12], { fill: '#2b2d33', radius: 6 * u, name: 'Koni tabanı' }))]; };
      return out(K.bg('grad', { angle: 180 }),
        hexFill(k.rect([0, gy, W, H - gy], { fill: '#3a3d44', name: 'Zemin' })),
        cone(W * 0.12, 1), cone(W * 0.62, 0.8),
        rot(-6, hexFill(k.rect([-W * 0.05, gy - ch * 0.62, W * 1.1, H * 0.06], { fill: '#ffd23f', name: 'Uyarı bandı' }))),
        rot(-6, hexFill(K.plain('{bant}  ·  {bant}', [-W * 0.05, gy - ch * 0.62, W * 1.1, H * 0.06], { font: 'heading', w: 900, size: 26, tr: 80, color: '#1b1d22', name: 'Bant yazısı' }))),
        K.head('{baslik}', [W * 0.06, H * 0.08, W * 0.88, H * 0.14], { size: 110, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.35, H * 0.23, W * 0.3, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.text('{alt}', [W * 0.08, gy + H * 0.05, W * 0.84, H * 0.08], { size: 32, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 22) Boya rulosu
  T('ko11-boya-rulosu', {
    label: 'Boya rulosu', desc: 'Boya rulosu duvara geniş bir şerit çekmiş; şeridin içinde fotoğraf, kenarda boya damlaları', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Baştan yenilendi'), F('alt', 'Alt yazı', 'Boya, parke ve mutfak yenilendi, taşınmaya hazır')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sx = W * 0.06, sy = H * 0.14, sw = W * 0.6, sh = H * 0.56, edge = [];
      for (let i = 0; i <= 20; i++) edge.push([0.03 * Math.sin(i * 1.7), i / 20]);
      const M = [...edge.map(([x, y]) => [Math.abs(x), y]), ...edge.slice().reverse().map(([x, y]) => [1 - Math.abs(x * 0.7), y])];
      const P = k.photo('foto1', [sx, sy, sw, sh], { mask: 'poly', name: 'Fotoğraf (boyalı şerit)' }); P.maskPoly = M.map(p => [...p]);
      const rx = sx - W * 0.02, ry = sy - H * 0.08, rw = sw * 1.04;
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#ece8e1', name: 'Duvar' })), P,
        [0.18, 0.5, 0.82].map((f, i) => hexFill(k.rect([sx + sw * f, sy + sh, 14 * u, H * (0.03 + i * 0.015)], { fill: '#8aa0b8', radius: 7 * u, name: 'Boya damlası' }))),
        shadow(K.lk.accent(k.rect([rx, ry, rw, H * 0.08], { fill: 'secondary', radius: H * 0.04, name: 'Rulo' })), u, 45),
        hexFill(k.rect([rx + rw - 10 * u, ry + H * 0.03, W * 0.2, 12 * u], { fill: '#8a8f99', name: 'Rulo kolu' })),
        hexFill(k.rect([rx + rw + W * 0.18, ry + H * 0.03, 14 * u, H * 0.24], { fill: '#8a8f99', name: 'Sap teli' })),
        hexFill(k.rect([rx + rw + W * 0.16, ry + H * 0.26, 36 * u, H * 0.14], { fill: '#2b2d33', radius: 14 * u, name: 'Sap' })),
        hexFill(K.plain('{baslik}', [W * 0.06, sy + sh + H * 0.07, W * 0.88, H * 0.09], { font: 'heading', w: 900, size: 72, color: '#1b1d22', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.08, sy + sh + H * 0.16, W * 0.84, H * 0.04], { size: 26, color: '#4a4e58', key: 'alt', name: 'Alt yazı' })),
        hexFill(k.rect([0, H * 0.89, W, H * 0.11], { fill: '#1b1d22', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.9, h: 54 }));
    },
  }),

  // 23) Fırça darbesi
  T('ko11-firca-darbesi', {
    label: 'Fırça darbesi fotoğraf', desc: 'Geniş, kenarları dağınık fırça darbesi biçiminde fotoğraf; altında el yazısı ve kalın başlık', photos: 1,
    fields: [stilF('Neon'), F('ust', 'Üst yazı', 'sanatla yaşayın'), F('baslik', 'Başlık', 'Atölyeli loft daire'), F('alt', 'Alt yazı', '5 metre tavan, kuzey ışığı, geniş pencereler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bx = W * 0.02, by = H * 0.12, bw = W * 0.96, bh = Math.min(H * 0.42, W * 0.6), B = [];
      let sd = 17; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i <= 30; i++) B.push([i / 30, 0.06 + rnd() * 0.08 + Math.sin(i / 30 * Math.PI) * -0.04]);
      for (let i = 30; i >= 0; i--) B.push([i / 30 + (rnd() - 0.5) * 0.01, 0.9 + rnd() * 0.09]);
      B[0] = [0.02, 0.3]; B[30] = [0.98, 0.25];
      const P = k.photo('foto1', [bx, by, bw, bh], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = B.map(([x, y]) => [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]);
      return out(K.bg('grad', { angle: 200 }),
        K.lk.accent(k.poly(B.map(([x, y]) => [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]), [bx + 18 * u, by + 22 * u, bw, bh], { fill: 'secondary', name: 'Fırça gölgesi' })), P,
        K.script('{ust}', [W * 0.08, by + bh + H * 0.03, W * 0.84, H * 0.08], { size: 72, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.06, by + bh + H * 0.11, W * 0.88, H * 0.1], { size: 70, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.21, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 24) Su terazisi
  T('ko11-su-terazisi', {
    label: 'Su terazisi', desc: 'Yatay su terazisi: ortada kabarcık tam çizgide; altında "her şey dengede" mesajı ve maddeler', photos: 0,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Fiyat ve kalite dengede'), F('maddeler', 'Maddeler (her satıra bir)', 'Piyasa altı fiyat\nBirinci sınıf işçilik\nŞeffaf sözleşme')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, lw = W * 0.88, lh = Math.min(lw * 0.18, H * 0.11), lx = (W - lw) / 2, ly = H * 0.3, vw = lw * 0.26, vx = W / 2 - vw / 2;
      const bub = hexFill(k.ellipse([W / 2 - vw * 0.18, ly + lh * 0.28, vw * 0.36, lh * 0.44], { fill: '#ffffff@0.85', name: 'Kabarcık' }));
      return out(K.bg('spot', { y: 0.35 }),
        K.head('{baslik}', [W * 0.06, H * 0.07, W * 0.88, H * 0.16], { size: 72, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        shadow(K.lk.accent(k.rect([lx, ly, lw, lh], { fill: 'secondary', radius: 12 * u, name: 'Terazi gövdesi' })), u, 45),
        [0.12, 0.88].map(f => hexFill(k.ellipse([lx + lw * f - lh * 0.22, ly + lh * 0.28, lh * 0.44, lh * 0.44], { fill: '#2b2d33', name: 'Delik' }))),
        hexFill(k.rect([vx, ly + lh * 0.2, vw, lh * 0.6], { fill: '#c8f07a', stroke: '#2b2d33', sw: 4 * u, radius: lh * 0.3, name: 'Su penceresi' })),
        [0.38, 0.62].map(f => hexFill(k.rect([vx + vw * f - 2 * u, ly + lh * 0.2, 4 * u, lh * 0.6], { fill: '#2b2d33', name: 'Ayar çizgisi' }))),
        bub,
        [0, 1, 2].map(i => [K.icon('onay', [W * 0.1, ly + lh + H * (0.07 + i * 0.07), 44 * u, 44 * u], { name: 'Tik' }), K.plain(`{maddeler:satir${i}}`, [W * 0.1 + 60 * u, ly + lh + H * (0.07 + i * 0.07), W * 0.8 - 60 * u, 44 * u], { font: 'heading', w: 700, size: 30, align: 'left', name: (i + 1) + '. madde' })]),
        K.foot('split'));
    },
  }),

  // 25) Buzdolabı kapağı
  T('ko11-buzdolabi', {
    label: 'Buzdolabı kapağı', desc: 'Buzdolabı kapağında mıknatıslarla tutturulmuş fotoğraf, not kâğıdı ve harf mıknatısları', photos: 1,
    fields: [stilF('Cam'), F('not', 'Not', 'Cumartesi: yeni evi gezmeye git!'), F('harfler', 'Harf mıknatısları', 'EV'), F('baslik', 'Başlık', 'Ailecek karar verin'), F('alt', 'Alt yazı', 'Hafta sonu yer gösterme randevusu alın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, fx = W * 0.08, fw = W * 0.84, fy = H * 0.03, fh = H * 0.62, pw = fw * 0.5;
      return out(K.bg('grad', { angle: 180 }),
        shadow(hexFill(k.rect([fx, fy, fw, fh], { fill: '#eef1f4', fill2: '#d8dde3', angle: 90, radius: 30 * u, name: 'Buzdolabı kapağı' })), u, 40),
        hexFill(k.rect([fx + fw * 0.88, fy + fh * 0.2, fw * 0.04, fh * 0.4], { fill: '#b8bec6', radius: 10 * u, name: 'Kapak kolu' })),
        cardPhoto(k, u, 'foto1', [fx + fw * 0.08, fy + fh * 0.08, pw, pw * 0.75], -4, 'Fotoğraf', pw * 0.04, pw * 0.04),
        K.lk.accent(k.ellipse([fx + fw * 0.08 + pw * 0.44, fy + fh * 0.06, 40 * u, 40 * u], { fill: 'secondary', name: 'Mıknatıs' })),
        rot(5, shadow(hexFill(k.rect([fx + fw * 0.5, fy + fh * 0.46, fw * 0.36, fw * 0.34], { fill: '#fff4a8', name: 'Not kâğıdı' })), u, 25)),
        rot(5, hexFill(K.plain('{not}', [fx + fw * 0.53, fy + fh * 0.49, fw * 0.3, fw * 0.28], { font: 'script', size: 34, maxLines: 4, lh: 1.15, color: '#3a3326', key: 'not', name: 'Not' }))),
        rot(5, K.lk.accent(k.ellipse([fx + fw * 0.66, fy + fh * 0.44, 36 * u, 36 * u], { fill: 'secondary', name: 'Mıknatıs' }))),
        rot(-8, K.head('{harfler}', [fx + fw * 0.08, fy + fh * 0.62, fw * 0.38, fh * 0.2], { size: 130, maxLines: 1, tr: 40, key: 'harfler', name: 'Harf mıknatısları' })),
        K.head('{baslik}', [W * 0.06, fy + fh + H * 0.04, W * 0.88, H * 0.09], { size: 64, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, fy + fh + H * 0.13, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 26) Dondurma
  T('ko11-dondurma', {
    label: 'Dondurma külahı', desc: 'Üç top dondurmalı külah, toplarda üç kampanya kelimesi; yaz fırsatı', photos: 0,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Yaza serin başlangıç'), F('toplar', 'Top yazıları (her satıra bir)', 'Klimalı\nHavuzlu\nGölgeli'), F('alt', 'Alt yazı', 'Yazlık sezonu fırsatları başladı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.3, H * 0.14), cx = W / 2, cols = ['#ffb3c7', '#b8f2e6', '#ffe5a5'], by = H * 0.14;
      const balls = [[cx - d * 0.5, by + d * 0.75], [cx + d * 0.5, by + d * 0.75], [cx, by]];
      return out(K.bg('spot', { y: 0.35 }),
        shadow(hexFill(k.poly([[0, 0], [1, 0], [0.5, 1]], [cx - d * 0.95, by + d * 1.45, d * 1.9, d * 1.5], { fill: '#d9a066', name: 'Külah' })), u, 40),
        [0.2, 0.4, 0.6].map(f => hexFill(k.rect([cx - d * 0.95 * (1 - f), by + d * 1.45 + d * 1.5 * f, d * 1.9 * (1 - f), 5 * u], { fill: '#b9803f', name: 'Külah deseni' }))),
        balls.map(([x, y], i) => [shadow(hexFill(k.ellipse([x - d / 2, y, d, d], { fill: cols[i], name: (i + 1) + '. top' })), u, 25),
          hexFill(K.plain(`{toplar:satir${i}}`, [x - d * 0.46, y + d * 0.3, d * 0.92, d * 0.4], { font: 'heading', w: 900, size: 30, color: '#4a2a3a', name: (i + 1) + '. top yazısı' }))]),
        K.lk.accent(k.ellipse([cx - 22 * u, by - 26 * u, 44 * u, 44 * u], { fill: 'secondary', name: 'Kiraz' })),
        K.head('{baslik}', [W * 0.06, by + d * 3.05, W * 0.88, H * 0.1], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, by + d * 3.05 + H * 0.1, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 27) Karpuz dilimi
  T('ko11-karpuz', {
    label: 'Karpuz dilimi', desc: 'Kocaman karpuz dilimi, çekirdekler, dilimin üstünde büyük indirim yazısı; yaz kampanyası', photos: 0,
    fields: [stilF('3D'), F('ust', 'Üst yazı', 'Yaz kampanyası'), F('indirim', 'Dilim yazısı', '%20'), F('alt', 'Alt yazı', 'Haziran’da imzalanan kira sözleşmelerinde komisyon indirimi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, R = Math.min(W * 0.46, H * 0.3), cx = W / 2, cy = H * 0.2, seeds = [];
      for (let i = 0; i < 9; i++) { const a = Math.PI * (0.15 + i * 0.087), r = R * (0.5 + (i % 2) * 0.22); seeds.push(rot(a * 180 / Math.PI - 90, hexFill(k.ellipse([cx + Math.cos(a) * r - 8 * u, cy + Math.sin(a) * r - 13 * u, 16 * u, 26 * u], { fill: '#1b1d22', name: 'Çekirdek' })))); }
      const half = (r, fill, n) => hexFill(k.poly(arcPts(0.5, 0, 0.5, 1, 0, Math.PI, 40), [cx - r, cy, r * 2, r], { fill, name: n }));
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#fff3d6', name: 'Zemin' })),
        hexFill(K.plain('{ust}', [W * 0.08, H * 0.05, W * 0.84, H * 0.08], { font: 'script', size: 70, color: '#2e7d32', key: 'ust', name: 'Üst yazı' })),
        shadow(half(R, '#2e7d32', 'Kabuk'), u, 35), half(R * 0.93, '#c8e6a0', 'Beyaz kısım'), half(R * 0.86, '#ef4b5f', 'Dilim'),
        hexFill(k.rect([cx - R, cy - 2 * u, R * 2, 8 * u], { fill: '#d63a4f', name: 'Kesim çizgisi' })),
        seeds,
        K.lk.accent(k.ellipse([cx - R * 0.3, cy + R * 0.02, R * 0.6, R * 0.6], { fill: 'secondary', stroke: '#ffffff', sw: 6 * u, name: 'İndirim rozeti' })),
        K.plain('{indirim}', [cx - R * 0.3, cy + R * 0.02, R * 0.6, R * 0.6], { font: 'heading', w: 900, size: 64, color: 'on:secondary', key: 'indirim', name: 'Dilim yazısı' }),
        hexFill(K.plain('{alt}', [W * 0.08, cy + R + H * 0.06, W * 0.84, H * 0.1], { font: 'heading', w: 800, size: 36, maxLines: 3, color: '#2b2e35', key: 'alt', name: 'Alt yazı' })),
        hexFill(k.rect([0, H * 0.87, W, H * 0.13], { fill: '#2e7d32', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.89, h: 60 }));
    },
  }),

  // 28) Şemsiye
  T('ko11-semsiye', {
    label: 'Şemsiye', desc: 'Yağmur damlaları altında açık büyük şemsiye, altında korunan ev ikonu; güvence mesajı', photos: 0,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Her havada yanınızdayız'), F('alt', 'Alt yazı', 'Kiracı ve ev sahibine sigorta ve hukuk desteği')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, R = Math.min(W * 0.4, H * 0.26), cx = W / 2, cy = H * 0.3, drops = [];
      let sd = 6; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 34; i++) { const x = rnd() * W, y = rnd() * (cy - R * 0.2); drops.push(rot(15, hexFill(k.rect([x, y, 5 * u, 26 * u], { fill: '#bfe3ff@0.7', radius: 3 * u, name: 'Yağmur' })))); }
      const canopy = []; for (let i = 0; i <= 40; i++) { const a = Math.PI + i / 40 * Math.PI; canopy.push([0.5 + Math.cos(a) * 0.5, 1 + Math.sin(a)]); }
      for (let i = 4; i >= 0; i--) { canopy.push([i / 4 + 0.125, 0.92]); canopy.push([i / 4, 1]); }
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#2f3b52', fill2: '#121826', angle: 180, name: 'Yağmurlu gök' })), drops,
        shadow(K.lk.accent(k.poly(canopy, [cx - R, cy - R, R * 2, R], { fill: 'secondary', name: 'Şemsiye' })), u, 40),
        hexFill(k.rect([cx - 4 * u, cy, 8 * u, R * 0.9], { fill: '#c9ccd2', name: 'Sap' })),
        hexFill(k.rect([cx - R * 0.12, cy + R * 0.86, R * 0.16, 10 * u], { fill: '#c9ccd2', radius: 5 * u, name: 'Sap ucu' })),
        K.icon('ev', [cx + R * 0.12, cy + R * 0.3, R * 0.5, R * 0.5], { fill: 'light', name: 'Ev' }),
        K.head('{baslik}', [W * 0.06, cy + R + H * 0.05, W * 0.88, H * 0.12], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + R + H * 0.17, W * 0.84, H * 0.06], { size: 28, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 29) Çan
  T('ko11-can', {
    label: 'Duyuru çanı', desc: 'Sallanan büyük çan, iki yanında titreşim çizgileri; önemli duyuru başlığı ve tarih', photos: 0,
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'Önemli duyuru'), F('baslik', 'Başlık', 'Fiyat listesi yenileniyor'), F('tarih', 'Tarih', '1 Ocak’tan itibaren'), F('alt', 'Alt yazı', 'Eski fiyatlarla son rezervasyonlar bu hafta')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = Math.min(W * 0.44, H * 0.28), bh = bw * 1.05, bx = (W - bw) / 2, by = H * 0.14;
      return out(K.bg('rays', { y: 0.28 }),
        K.script('{ust}', [W * 0.1, H * 0.03, W * 0.8, H * 0.08], { size: 64, key: 'ust', name: 'Üst yazı' }),
        rot(12, shadow(K.lk.accent(k.poly([[0.3, 0.05], [0.7, 0.05], [0.82, 0.5], [1, 0.86], [1, 0.95], [0, 0.95], [0, 0.86], [0.18, 0.5]], [bx, by, bw, bh], { fill: 'secondary', name: 'Çan' })), u, 45)),
        rot(12, K.lk.accent(k.ellipse([bx + bw * 0.4, by - bh * 0.06, bw * 0.2, bw * 0.2], { stroke: 'secondary', sw: 10 * u, name: 'Çan halkası' }))),
        rot(12, hexFill(k.ellipse([bx + bw * 0.43, by + bh * 0.9, bw * 0.14, bw * 0.14], { fill: '#5a3a22', name: 'Tokmak' }))),
        [-1, 1].map(sg => [0, 1, 2].map(i => hexFill(k.rect([W / 2 + sg * (bw * 0.62 + i * 26 * u) - 4 * u, by + bh * (0.3 + i * 0.06), 8 * u, bh * (0.3 - i * 0.06), ], { fill: '#ffffff@0.6', radius: 4 * u, name: 'Titreşim' })))),
        K.head('{baslik}', [W * 0.06, by + bh + H * 0.05, W * 0.88, H * 0.12], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.pill('{tarih}', [W * 0.25, by + bh + H * 0.18, W * 0.5, H * 0.055], { key: 'tarih', size: 26, upper: false }),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.25, W * 0.84, H * 0.05], { size: 26, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 30) Megafon
  T('ko11-megafon', {
    label: 'Büyük megafon', desc: 'Çapraz duran büyük megafon çizimi, ağzından çıkan ses yayları ve dev duyuru yazısı', photos: 0,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'DUYDUNUZ MU?'), F('alt', 'Alt yazı', 'Merkezde yeni açılan projede ilk 20 daireye özel fiyat')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, mw = Math.min(W * 0.5, H * 0.32), mx = W * 0.06, my = H * 0.42;
      return out(K.bg('spot', { x: 0.3, y: 0.5 }),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.22], { size: 150, maxLines: 2, lh: 0.95, key: 'baslik', name: 'Başlık' }),
        rot(-20, shadow(K.lk.accent(k.poly([[0, 0.35], [0.3, 0.35], [1, 0], [1, 1], [0.3, 0.65], [0, 0.65]], [mx, my, mw, mw * 0.6], { fill: 'secondary', name: 'Megafon' })), u, 45)),
        rot(-20, hexFill(k.rect([mx - mw * 0.06, my + mw * 0.6 * 0.3, mw * 0.1, mw * 0.6 * 0.4], { fill: '#2b2d33', radius: 8 * u, name: 'Arka' }))),
        rot(-20, hexFill(k.rect([mx + mw * 0.18, my + mw * 0.6 * 0.62, mw * 0.1, mw * 0.3], { fill: '#2b2d33', radius: 8 * u, name: 'Tutamak' }))),
        [0, 1, 2].map(i => { const r = mw * (0.25 + i * 0.16), c = [mx + mw * 1.02, my - mw * 0.06], pts = arcPts(0, 0.5, 0.5, 0.5, -Math.PI / 2.8, Math.PI / 2.8, 16); return rot(-20, K.lk.accent(k.poly(pts, [c[0] + i * mw * 0.08, c[1] - r * 0.5 + mw * 0.2, r * 0.5, r], { stroke: 'secondary', sw: 8 * u, name: 'Ses yayı' }))); }),
        K.text('{alt}', [W * 0.08, H * 0.72, W * 0.84, H * 0.08], { size: 32, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
  // 31) Tekrar eden yazı
  T('ko11-tekrar-yazi', {
    label: 'Tekrar eden yazı deseni', desc: 'Arka planda soluk tekrar eden büyük kelime satırları, ortadaki satır dolu ve vurgulu; üstünde fotoğraf kartı', photos: 1,
    fields: [stilF('Krom'), F('kelime', 'Tekrar eden kelime', 'SATILIK'), F('alt', 'Alt yazı', 'Merkezde 3+1 · {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, n = Math.round(H / (W * 0.2)), lh = H / n, mid = Math.floor(n * 0.62), rows = [];
      for (let i = 0; i <= mid; i++) rows.push(i === mid ? K.head('{kelime}', [W * 0.04, i * lh, W * 0.92, lh], { size: 160, maxLines: 1, tr: 40, key: 'kelime', name: 'Vurgulu satır' }) : K.plain('{kelime}', [W * 0.02, i * lh, W * 0.96, lh], { font: 'heading', w: 900, size: 160, maxLines: 1, tr: 40, align: i % 2 ? 'right' : 'left', color: 'light@0.08', name: 'Soluk satır' }));
      const pw = W * 0.6, ph = pw * 0.75;
      return out(K.bg('grad'), rows,
        cardPhoto(k, u, 'foto1', [(W - pw) / 2, H * 0.1, pw, ph], -4, 'Fotoğraf', pw * 0.04, pw * 0.04),
        K.lk.accent(k.rect([0, (mid + 1) * lh, W, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.text('{alt}', [W * 0.08, (mid + 1) * lh + H * 0.02, W * 0.84, H * 0.05], { size: 30, w: 700, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 32) Tepki çubuğu
  T('ko11-tepki-cubugu', {
    label: 'Tepki çubuğu', desc: 'Fotoğrafın altında sosyal medya tepki çubuğu: kalp, gülen yüz, şaşkın yüz, ateş; "tepkiniz?" sorusu', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Bu salona tepkiniz?'), F('alt', 'Alt yazı', 'Yorumda tepkinizi bırakın, en çok beğenilen evi canlı gezelim')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.88, ph = Math.min(pw * 0.72, H * 0.46), px = (W - pw) / 2, py = H * 0.16, bw = W * 0.8, bh = H * 0.09, bx = (W - bw) / 2, by = py + ph - bh / 2, n = 5, d = bh * 0.7, cols = ['#ff4d6d', '#ffcc33', '#ffcc33', '#ff8a3d', '#4dabf7'];
      const face = (x, y, i) => i === 0 ? K.icon('kalp', [x, y, d, d], { fill: '#ff4d6d', name: 'Kalp' }) : i === 4 ? K.icon('onay', [x, y, d, d], { fill: '#4dabf7', name: 'Beğeni' }) : [hexFill(k.ellipse([x, y, d, d], { fill: cols[i], name: 'Yüz' })), hexFill(k.ellipse([x + d * 0.28, y + d * 0.32, d * 0.12, d * 0.16], { fill: '#3a2a10', name: 'Göz' })), hexFill(k.ellipse([x + d * 0.6, y + d * 0.32, d * 0.12, d * 0.16], { fill: '#3a2a10', name: 'Göz' })), i === 3 ? hexFill(k.ellipse([x + d * 0.4, y + d * 0.58, d * 0.2, d * 0.24], { fill: '#3a2a10', name: 'Ağız' })) : hexFill(k.poly(arcPts(0.5, 0, 0.5, 1, 0, Math.PI, 12), [x + d * 0.25, y + d * 0.56, d * 0.5, d * 0.22], { fill: '#3a2a10', name: 'Gülüş' }))];
      return out(K.bg('spot', { y: 0.35 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.1], { size: 64, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        k.photo('foto1', [px, py, pw, ph], { radius: 24 * u, name: 'Fotoğraf' }),
        shadow(hexFill(k.rect([bx, by, bw, bh], { fill: '#ffffff', radius: bh / 2, name: 'Tepki çubuğu' })), u, 40),
        Array.from({ length: n }, (_, i) => face(bx + bw * 0.06 + i * (bw * 0.88 - d) / (n - 1), by + (bh - d) / 2, i)),
        K.lk.accent(k.rect([bx + bw * 0.06 - 6 * u, by + bh + 8 * u, d + 12 * u, 6 * u], { fill: 'secondary', radius: 3 * u, name: 'Seçim çizgisi' })),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.05, W * 0.84, H * 0.08], { size: 28, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 33) Kaydır ipucu
  T('ko11-kaydir-ipucu', {
    label: 'Kaydır ipucu (kapak)', desc: 'Kaydırmalı gönderi kapağı: tam fotoğraf, sağ kenarda kayan ok ve el ikonu, "kaydırın" çağrısı, sayfa noktaları', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'İçeriye bir göz atın'), F('kaydir', 'Kaydır yazısı', 'Kaydırın'), F('sayfa', 'Sayfa sayısı', '6')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, n = Math.max(2, Math.min(10, Math.round(num(fv(ctx, 'sayfa', 6), 6)))), dw = 16 * u, gap = 12 * u, tot = n * dw + (n - 1) * gap;
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, 0, W, H], { fill: 'dark@0', fill2: 'dark@0.85', angle: 180, name: 'Koyu geçiş' }),
        K.head('{baslik}', [W * 0.06, H * 0.56, W * 0.72, H * 0.16], { size: 84, maxLines: 2, lh: 1, upper: false, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.66, H * 0.42, W * 0.34, H * 0.1], { fill: 'secondary', name: 'Kaydır bandı' })),
        K.plain('{kaydir} →', [W * 0.68, H * 0.42, W * 0.3, H * 0.1], { font: 'heading', w: 900, size: 34, color: 'on:secondary', key: 'kaydir', name: 'Kaydır yazısı' }),
        Array.from({ length: n }, (_, i) => i === 0 ? K.lk.accent(k.rect([W * 0.06 + i * (dw + gap), H * 0.76, dw * 2, dw], { fill: 'secondary', radius: dw / 2, name: 'Sayfa noktası' })) : k.ellipse([W * 0.06 + dw + i * (dw + gap), H * 0.76, dw, dw], { fill: 'light@0.5', name: 'Sayfa noktası' })),
        K.foot('split'));
    },
  }),

  // 34) Gönderi kartı
  T('ko11-gonderi-karti', {
    label: 'Sosyal gönderi kartı', desc: 'Beyaz gönderi kartı: üstte profil satırı, kare fotoğraf, beğen-yorum-paylaş ikonları, beğeni sayısı ve açıklama', photos: 1,
    fields: [stilF('Cam'), F('begeni', 'Beğeni satırı', '2.418 beğenme'), F('aciklama', 'Açıklama', 'Bu manzaraya her sabah uyanmak ister misiniz? 🏡'), F('konum', 'Konum satırı', '{il|yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.86, cx = (W - cw) / 2, cy = H * 0.05, ph = Math.min(cw, H * 0.5), ch = ph + H * 0.26, av = H * 0.05;
      return out(K.bg('grad', { angle: 150 }),
        shadow(hexFill(k.rect([cx, cy, cw, ch], { fill: '#ffffff', radius: 22 * u, name: 'Gönderi kartı' })), u, 45),
        K.lk.accent(k.ellipse([cx + cw * 0.04, cy + H * 0.015, av, av], { stroke: 'secondary', sw: 4 * u, name: 'Profil halkası' })),
        k.logo([cx + cw * 0.04 + av * 0.15, cy + H * 0.015 + av * 0.15, av * 0.7, av * 0.7], 'light', { align: 'c' }),
        hexFill(K.plain('{instagram|firma}', [cx + cw * 0.04 + av + 14 * u, cy + H * 0.015, cw * 0.6, av * 0.55], { font: 'heading', w: 800, size: 22, align: 'left', color: '#16181d', name: 'Kullanıcı adı' })),
        hexFill(K.plain('{konum}', [cx + cw * 0.04 + av + 14 * u, cy + H * 0.015 + av * 0.5, cw * 0.6, av * 0.45], { size: 16, align: 'left', color: '#6a6f78', key: 'konum', name: 'Konum' })),
        k.photo('foto1', [cx, cy + H * 0.08, cw, ph], { name: 'Fotoğraf' }),
        K.icon('kalp', [cx + cw * 0.04, cy + H * 0.095 + ph, 44 * u, 44 * u], { fill: '#ff3b5c', name: 'Beğen' }),
        K.icon('mesaj', [cx + cw * 0.04 + 64 * u, cy + H * 0.095 + ph, 44 * u, 44 * u], { fill: '#16181d', name: 'Yorum' }),
        K.icon('zarf', [cx + cw * 0.04 + 128 * u, cy + H * 0.095 + ph, 44 * u, 44 * u], { fill: '#16181d', name: 'Paylaş' }),
        hexFill(K.plain('{begeni}', [cx + cw * 0.04, cy + H * 0.15 + ph, cw * 0.92, H * 0.035], { font: 'heading', w: 800, size: 22, align: 'left', color: '#16181d', key: 'begeni', name: 'Beğeni satırı' })),
        hexFill(K.plain('{aciklama}', [cx + cw * 0.04, cy + H * 0.185 + ph, cw * 0.92, H * 0.06], { size: 20, maxLines: 2, lh: 1.25, align: 'left', color: '#2b2e35', key: 'aciklama', name: 'Açıklama' })),
        K.foot('split'));
    },
  }),

  // 35) Oyuncak bloklar
  T('ko11-oyuncak-blok', {
    label: 'Oyuncak harf blokları', desc: 'Üst üste dizilmiş renkli tahta oyuncak bloklar, her blokta bir harf ya da kısa kelime; çocuk odası vurgusu', photos: 0,
    fields: [stilF('3D'), F('bloklar', 'Blok yazıları (her satıra bir)', 'Y\nU\nV\nA'), F('baslik', 'Başlık', 'Çocuklarınız için en iyisi'), F('alt', 'Alt yazı', 'Okula yürüme mesafesinde, oyun parklı site')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, b = Math.min(W * 0.2, H * 0.12), cols = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2'], base = H * 0.56, pos = [[0.12, 0], [0.12 + 0.22, 0], [0.12 + 0.44, 0], [0.23, 1]];
      return out(K.bg('spot', { y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.12], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        hexFill(k.rect([0, base + b * 0.02, W, 10 * u], { fill: '#ffffff@0.3', name: 'Zemin çizgisi' })),
        pos.map(([fx, row], i) => { const x = W * fx + (row ? W * 0.11 : 0), y = base - b * (row + 1) - row * 6 * u, r = [3, -4, 5, -2][i]; return [
          rot(r, shadow(hexFill(k.rect([x, y, b, b], { fill: cols[i], radius: 10 * u, name: (i + 1) + '. blok' })), u, 35)),
          rot(r, hexFill(k.rect([x + b * 0.1, y + b * 0.1, b * 0.8, b * 0.8], { stroke: '#ffffff@0.7', sw: 4 * u, radius: 6 * u, name: 'Blok kenarı' }))),
          rot(r, hexFill(K.plain(`{bloklar:satir${i}}`, [x, y, b, b], { font: 'heading', w: 900, size: 90, color: '#ffffff', name: (i + 1) + '. blok yazısı' })))]; }),
        K.lk.accent(k.ellipse([W * 0.78, base - b * 0.9, b * 0.8, b * 0.8], { fill: 'secondary', name: 'Top' })),
        K.text('{alt}', [W * 0.08, base + H * 0.05, W * 0.84, H * 0.07], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 36) Ağaç ev
  T('ko11-agac-ev', {
    label: 'Ağaç ev', desc: 'Büyük ağacın dallarında küçük ahşap ev, merdiveni ve salıncağı; çocukluk hayali mesajı', photos: 0,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Bahçede çocukluk hayali'), F('alt', 'Alt yazı', 'Ağaçlı, geniş bahçeli müstakil evler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cx = W * 0.42, cr = Math.min(W * 0.36, H * 0.22), ty = H * 0.08, gy = H * 0.6, hw = cr * 0.9, hx = cx - hw / 2 + cr * 0.15, hy = ty + cr * 0.95;
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#bfe3f5', fill2: '#f2f9ec', angle: 180, name: 'Gökyüzü' })),
        hexFill(k.rect([0, gy, W, H - gy], { fill: '#7cb862', name: 'Çimen' })),
        hexFill(k.rect([cx - cr * 0.14, ty + cr, cr * 0.28, gy - ty - cr + 10 * u], { fill: '#7a5232', name: 'Gövde' })),
        [[-0.7, 0.2, 0.9], [0.5, 0.1, 1], [-0.1, -0.35, 1.05], [-0.3, 0.55, 0.8], [0.55, 0.6, 0.75]].map(([dx, dy, s]) => hexFill(k.ellipse([cx + dx * cr - cr * s / 2 * 1.2, ty + cr * 0.5 + dy * cr - cr * s / 2, cr * s * 1.2, cr * s], { fill: '#4f8f3a', name: 'Yaprak kümesi' }))),
        hexFill(k.rect([hx - cr * 0.1, hy + hw * 0.62, hw + cr * 0.2, 14 * u], { fill: '#6b4a2e', name: 'Platform' })),
        shadow(hexFill(k.rect([hx, hy, hw, hw * 0.62], { fill: '#c98b55', name: 'Ağaç ev' })), u, 35),
        K.lk.accent(k.poly([[0.5, 0], [1.1, 0.6], [-0.1, 0.6]], [hx, hy - hw * 0.5, hw, hw * 0.84], { fill: 'secondary', name: 'Çatı' })),
        hexFill(k.rect([hx + hw * 0.36, hy + hw * 0.18, hw * 0.28, hw * 0.24], { fill: '#fff3c4', stroke: '#6b4a2e', sw: 4 * u, name: 'Pencere' })),
        [0, 1].map(s => hexFill(k.rect([hx + hw * (0.08 + s * 0.14), hy + hw * 0.64, 6 * u, gy - hy - hw * 0.64], { fill: '#8a6a44', name: 'Merdiven' }))),
        Array.from({ length: 6 }, (_, i) => hexFill(k.rect([hx + hw * 0.08, hy + hw * 0.72 + i * (gy - hy - hw * 0.7) / 6, hw * 0.14 + 6 * u, 6 * u], { fill: '#8a6a44', name: 'Basamak' }))),
        [0, 1].map(s => hexFill(k.rect([cx + cr * (0.55 + s * 0.3), ty + cr * 1.3, 3 * u, gy - ty - cr * 1.3 - H * 0.06], { fill: '#5a3a22', name: 'Salıncak ipi' }))),
        hexFill(k.rect([cx + cr * 0.5, gy - H * 0.065, cr * 0.42, 14 * u], { fill: '#6b4a2e', radius: 6 * u, name: 'Salıncak' })),
        hexFill(K.plain('{baslik}', [W * 0.06, gy + H * 0.04, W * 0.88, H * 0.1], { font: 'heading', w: 900, size: 66, maxLines: 2, color: '#1f3b2a', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.08, gy + H * 0.15, W * 0.84, H * 0.05], { size: 28, w: 700, color: '#1f3b2a', key: 'alt', name: 'Alt yazı' })),
        hexFill(k.rect([0, H * 0.87, W, H * 0.13], { fill: '#1f3b2a', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.89, h: 60 }));
    },
  }),

  // 37) Rüzgâr gülü
  T('ko11-ruzgar-gulu', {
    label: 'Rüzgâr türbinleri', desc: 'Yeşil tepeler üstünde üç rüzgâr türbini, en öndeki büyük; enerji verimli konut mesajı', photos: 0,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'A sınıfı enerji'), F('alt', 'Alt yazı', 'Isı yalıtımı ve güneş enerjisiyle düşük faturalar'), F('etiket', 'Etiket', 'YEŞİL BİNA')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, gy = H * 0.62;
      const blades = (x, h, r0) => [0, 120, 240].map(a => { const bl = h * 0.42, ar = (a + r0) * Math.PI / 180, cxp = x + Math.sin(ar) * bl / 2, cyp = gy - h - Math.cos(ar) * bl / 2, L = hexFill(k.poly([[0.3, 1], [0.5, 0], [0.7, 1]], [cxp - bl * 0.06, cyp - bl / 2, bl * 0.12, bl], { fill: '#ffffff', name: 'Kanat' })); L.rot = a + r0; return L; });
      const tw = (x, h, r0) => [hexFill(k.poly([[0.4, 0], [0.6, 0], [1, 1], [0, 1]], [x - h * 0.03, gy - h, h * 0.06, h], { fill: '#f4f6f8', name: 'Kule' })), blades(x, h, r0), hexFill(k.ellipse([x - h * 0.035, gy - h - h * 0.035, h * 0.07, h * 0.07], { fill: '#c9ccd2', name: 'Göbek' }))];
      return out(hexFill(k.rect([0, 0, W, gy], { fill: '#7fb8e6', fill2: '#d9eefc', angle: 180, name: 'Gökyüzü' })),
        hexFill(k.ellipse([-W * 0.2, gy - H * 0.06, W * 0.9, H * 0.2], { fill: '#8cc06c', name: 'Tepe' })), hexFill(k.ellipse([W * 0.4, gy - H * 0.04, W * 0.9, H * 0.2], { fill: '#76ad57', name: 'Tepe' })),
        tw(W * 0.18, H * 0.22, 20), tw(W * 0.36, H * 0.26, 70), tw(W * 0.7, H * 0.42, 40),
        k.rect([0, gy, W, H - gy], { fill: 'dark', name: 'Alt alan' }),
        K.lk.accent(k.rect([W * 0.06, gy + H * 0.035, W * 0.34, H * 0.05], { fill: 'secondary', radius: H * 0.025, name: 'Etiket zemini' })),
        K.plain('{etiket}', [W * 0.06, gy + H * 0.035, W * 0.34, H * 0.05], { font: 'heading', w: 900, size: 22, tr: 80, color: 'on:secondary', key: 'etiket', name: 'Etiket' }),
        K.head('{baslik}', [W * 0.06, gy + H * 0.1, W * 0.88, H * 0.1], { size: 80, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [W * 0.06, gy + H * 0.2, W * 0.88, H * 0.05], { size: 26, align: 'left', key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 38) Güneş paneli
  T('ko11-gunes-paneli', {
    label: 'Güneş panelli çatı', desc: 'Eğik çatı üstünde ızgaralı güneş panelleri, parlayan güneş ve tasarruf rozeti', photos: 0,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Faturayı güneş ödesin'), F('rozet', 'Rozet', '-%60'), F('alt', 'Alt yazı', 'Çatı güneş sistemli, akıllı ev altyapılı villalar')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, rx = W * 0.04, ry = H * 0.3, rw = W * 0.92, rh = H * 0.26, panels = [];
      const sun = hexFill(k.ellipse([W * 0.66, H * 0.04, W * 0.24, W * 0.24], { fill: '#ffd166', name: 'Güneş' })); sun.effects = [makeFx('glow', { size: Math.round(50 * u), opacity: 80, color: '#ffb703' })];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const x0 = 0.18 + c * 0.17 - r * 0.05, y0 = 0.2 + r * 0.22; panels.push(hexFill(k.poly([[x0, y0], [x0 + 0.15, y0], [x0 + 0.15 - 0.045, y0 + 0.2], [x0 - 0.045, y0 + 0.2]], [rx, ry, rw, rh], { fill: '#1d3557', stroke: '#a8dadc', sw: 3 * u, name: 'Güneş paneli' }))); }
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#8ecae6', fill2: '#e8f6fb', angle: 180, name: 'Gökyüzü' })), sun,
        hexFill(k.rect([rx + rw * 0.06, ry + rh, rw * 0.84, H * 0.12], { fill: '#f1e3d3', name: 'Cephe' })),
        shadow(hexFill(k.poly([[0.12, 0], [1, 0], [0.9, 1], [0, 1]], [rx, ry, rw, rh], { fill: '#b5543c', name: 'Çatı' })), u, 40), panels,
        K.lk.accent(k.ellipse([W * 0.06, H * 0.08, W * 0.26, W * 0.26], { fill: 'secondary', stroke: '#ffffff', sw: 6 * u, name: 'Rozet' })),
        K.plain('{rozet}', [W * 0.06, H * 0.08, W * 0.26, W * 0.26], { font: 'heading', w: 900, size: 58, color: 'on:secondary', key: 'rozet', name: 'Rozet yazısı' }),
        k.rect([0, ry + rh + H * 0.12, W, H], { fill: 'dark', name: 'Alt alan' }),
        K.head('{baslik}', [W * 0.06, ry + rh + H * 0.15, W * 0.88, H * 0.1], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, ry + rh + H * 0.25, W * 0.84, H * 0.05], { size: 26, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 39) Bavul
  T('ko11-bavul', {
    label: 'Çıkartmalı bavul', desc: 'Tekerlekli bavul, üstünde çıkartmalar ve el yazısı etiket; taşınmaya hazır mesajı', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Taşınmaya hazır mısınız?'), F('etiket', 'Bavul etiketi', 'Yeni adres'), F('alt', 'Alt yazı', 'Nakliye ve temizlik desteğiyle anahtar teslim')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = Math.min(W * 0.52, H * 0.34), bh = bw * 1.3, bx = (W - bw) / 2, by = H * 0.14;
      return out(K.bg('spot', { y: 0.4 }),
        hexFill(k.rect([bx + bw * 0.3, by - bh * 0.18, bw * 0.4, bh * 0.2], { stroke: '#8a8f99', sw: 12 * u, radius: 14 * u, name: 'Çekme kolu' })),
        shadow(k.rect([bx, by, bw, bh], { fill: 'primary', radius: 30 * u, name: 'Bavul' }), u, 50),
        [0.25, 0.5, 0.75].map(f => k.rect([bx + bw * f - 4 * u, by + 14 * u, 8 * u, bh - 28 * u], { fill: 'dark@0.25', name: 'Bavul çizgisi' })),
        [0.2, 0.8].map(f => hexFill(k.ellipse([bx + bw * f - 22 * u, by + bh - 6 * u, 44 * u, 44 * u], { fill: '#2b2d33', name: 'Tekerlek' }))),
        cardPhoto(k, u, 'foto1', [bx + bw * 0.12, by + bh * 0.1, bw * 0.5, bw * 0.38], -8, 'Fotoğraf çıkartması', 8 * u, 8 * u),
        rot(10, K.lk.accent(k.ellipse([bx + bw * 0.6, by + bh * 0.42, bw * 0.34, bw * 0.34], { fill: 'secondary', name: 'Çıkartma' }))),
        rot(10, K.icon('ev', [bx + bw * 0.67, by + bh * 0.42 + bw * 0.07, bw * 0.2, bw * 0.2], { fill: 'on:secondary', name: 'Çıkartma ikonu' })),
        rot(-6, shadow(hexFill(k.rect([bx + bw * 0.1, by + bh * 0.68, bw * 0.5, bh * 0.16], { fill: '#fdf6e3', radius: 10 * u, name: 'Bavul etiketi' })), u, 30)),
        rot(-6, hexFill(K.plain('{etiket}', [bx + bw * 0.12, by + bh * 0.68, bw * 0.46, bh * 0.16], { font: 'script', size: 36, color: '#2a3550', key: 'etiket', name: 'Bavul etiketi yazısı' }))),
        K.head('{baslik}', [W * 0.06, by + bh + H * 0.06, W * 0.88, H * 0.1], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.16, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 40) Pizza dilimi
  T('ko11-pizza-dilim', {
    label: 'Pizza dilimi', desc: 'Peyniri uzayan dev pizza dilimi: sucuk ve biber dilimleri, kenarda kampanya rozeti', photos: 0,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'İkinci pizza bizden'), F('rozet', 'Rozet', '1+1'), F('alt', 'Alt yazı', 'Salı ve çarşamba akşamları, paket serviste geçerli')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.7, H * 0.44), x = (W - s) / 2, y = H * 0.06, S = [[0.08, 0.06], [0.92, 0.06], [0.5, 1]];
      const tops = [[0.34, 0.22, '#c0392b'], [0.62, 0.24, '#c0392b'], [0.48, 0.44, '#c0392b'], [0.42, 0.64, '#c0392b']].map(([fx, fy, c]) => hexFill(k.ellipse([x + s * fx - s * 0.07, y + s * fy - s * 0.07, s * 0.14, s * 0.14], { fill: c, name: 'Sucuk' })));
      const pep = [[0.5, 0.18], [0.3, 0.38], [0.6, 0.4]].map(([fx, fy]) => hexFill(k.ellipse([x + s * fx, y + s * fy, s * 0.08, s * 0.05], { fill: '#2e7d32', name: 'Biber' })));
      return out(K.bg('spot', { y: 0.3 }),
        shadow(hexFill(k.poly(S, [x, y, s, s], { fill: '#ffcf56', name: 'Dilim' })), u, 45),
        hexFill(k.rect([x + s * 0.04, y, s * 0.92, s * 0.1], { fill: '#d98a3d', radius: s * 0.05, name: 'Kenar' })),
        tops, pep,
        [[0.42, 0.85], [0.56, 0.8]].map(([fx, fy]) => hexFill(k.rect([x + s * fx, y + s * fy, 10 * u, s * 0.16], { fill: '#ffcf56', radius: 5 * u, name: 'Uzayan peynir' }))),
        K.lk.accent(k.ellipse([x + s * 0.78, y + s * 0.34, s * 0.3, s * 0.3], { fill: 'secondary', stroke: '#ffffff', sw: 6 * u, name: 'Rozet' })),
        K.plain('{rozet}', [x + s * 0.78, y + s * 0.34, s * 0.3, s * 0.3], { font: 'heading', w: 900, size: 50, color: 'on:secondary', key: 'rozet', name: 'Rozet yazısı' }),
        K.head('{baslik}', [W * 0.06, y + s * 1.08 + H * 0.02, W * 0.88, H * 0.1], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, y + s * 1.08 + H * 0.12, W * 0.84, H * 0.06], { size: 28, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
];
