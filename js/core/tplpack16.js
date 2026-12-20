// Şablon paketi 16 (0.55): 40 yeni düzen, "Dikkat çekici" grubunda (10. parti). Ürün ve cihaz görünümleri (tablet,
// akıllı saat, kupa, tişört, çanta, kredi kartı, kaset, oyun kolu, fotoğraf makinesi, mikrofon), tabelalar (neon, sokak,
// otoyol, plaka, durak reklamı), semboller (ampul, roket, zirve, satranç, mıknatıs, kalkan, elmas, taç) ve desenli
// zeminler (vitray, mozaik, yorgan, low-poly, origami).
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

export const PACK16 = [
  // 1) Fotokabin şeridi
  T('ko10-fotokabin', {
    label: 'Fotokabin şeridi', desc: 'Eğik duran dikey fotokabin şeridi: üç kare, altta el yazısı tarih; yanda başlık', photos: 3,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Ekipçe bir gün'), F('not', 'Şerit notu', 'Ofis açılışı · 2027'), F('alt', 'Alt yazı', 'Yeni ofisimizde sizi de bekliyoruz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = Math.min(W * 0.4, H * 0.24), pad = sw * 0.07, fh = sw * 0.72, sh = pad + 3 * (fh + pad) + sw * 0.24, sx = W * 0.1, sy = (H - sh) / 2 - H * 0.03, r = -5;
      const a = r * Math.PI / 180, ccx = sx + sw / 2, ccy = sy + sh / 2, place = (yy, hh) => { const dy = yy + hh / 2 - ccy; return [ccx - dy * Math.sin(a), ccy + dy * Math.cos(a)]; };
      const tx = sx + sw + W * 0.08, tw = W * 0.94 - tx;
      return out(K.bg('spot', { x: 0.3 }),
        rot(r, shadow(hexFill(k.rect([sx, sy, sw, sh], { fill: '#ffffff', name: 'Şerit' })), u, 50)),
        [0, 1, 2].map(i => { const y = sy + pad + i * (fh + pad), [px, py] = place(y, fh); return rot(r, k.photo('foto' + (i + 1), [px - (sw - pad * 2) / 2, py - fh / 2, sw - pad * 2, fh], { name: (i + 1) + '. kare' })); }),
        (() => { const y = sy + pad + 3 * (fh + pad), [px, py] = place(y, sw * 0.18); return rot(r, hexFill(K.plain('{not}', [px - sw / 2, py - sw * 0.09, sw, sw * 0.18], { font: 'script', size: 34, color: '#1b1d22', key: 'not', name: 'Şerit notu' }))); })(),
        K.head('{baslik}', [tx, H * 0.3, tw, H * 0.24], { size: 80, maxLines: 3, lh: 0.98, upper: false, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([tx, H * 0.56, tw * 0.4, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.plain('{alt}', [tx, H * 0.58, tw, H * 0.1], { size: 28, maxLines: 3, align: 'left', key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 2) Tarif kartı
  T('ko10-tarif-karti', {
    label: 'Tarif kartı', desc: 'Mutfak tarif kartı: başlık şeridi, malzeme listesi, yapılışı; köşede fotoğraf', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Tarif adı', 'Mutlu Ev Tarifi'), F('malzemeler', 'Malzemeler (her satıra bir)', '1 güneşli salon\n2 geniş balkon\n3 yatak odası\nBolca komşuluk'), F('yapilis', 'Yapılışı', 'Hepsini Defne Evleri’nde birleştirin, ailenizle servis edin.')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.86, ch = Math.min(cw * 1.02, H * 0.74), cx = (W - cw) / 2, cy = H * 0.07, ink = '#3a2e22', pw = cw * 0.38;
      const rows = []; for (let i = 0; i < 8; i++) rows.push(hexFill(k.rect([cx + cw * 0.05, cy + ch * (0.3 + i * 0.075), cw * 0.9, 2 * u], { fill: '#e3d6c2', name: 'Satır' })));
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#d9c3a0', fill2: '#c4a77f', angle: 150, name: 'Masa' })),
        shadow(hexFill(k.rect([cx, cy, cw, ch], { fill: '#fffaf0', radius: 12 * u, name: 'Tarif kartı' })), u, 40), rows,
        K.lk.accent(k.rect([cx, cy + ch * 0.06, cw * 0.62, ch * 0.14], { fill: 'secondary', name: 'Başlık şeridi' })),
        K.plain('{baslik}', [cx + cw * 0.04, cy + ch * 0.06, cw * 0.56, ch * 0.14], { font: 'script', size: 56, color: 'on:secondary', key: 'baslik', name: 'Tarif adı' }),
        cardPhoto(k, u, 'foto1', [cx + cw * 0.6, cy + ch * 0.04, pw, pw * 0.8], 6, 'Fotoğraf', pw * 0.04, pw * 0.04),
        hexFill(K.plain('MALZEMELER', [cx + cw * 0.06, cy + ch * 0.23, cw * 0.5, ch * 0.06], { font: 'heading', w: 900, size: 22, tr: 150, align: 'left', color: '#a0522d', name: 'Malzemeler başlığı' })),
        hexFill(K.plain('{malzemeler:madde}', [cx + cw * 0.06, cy + ch * 0.3, cw * 0.88, ch * 0.32], { font: 'script', size: 36, maxLines: 4, lh: 1.6, align: 'left', color: ink, name: 'Malzemeler' })),
        hexFill(K.plain('YAPILIŞI', [cx + cw * 0.06, cy + ch * 0.64, cw * 0.5, ch * 0.06], { font: 'heading', w: 900, size: 22, tr: 150, align: 'left', color: '#a0522d', name: 'Yapılışı başlığı' })),
        hexFill(K.plain('{yapilis}', [cx + cw * 0.06, cy + ch * 0.71, cw * 0.88, ch * 0.2], { font: 'script', size: 34, maxLines: 3, lh: 1.3, align: 'left', color: ink, key: 'yapilis', name: 'Yapılışı' })),
        K.foot('split'));
    },
  }),

  // 3) Skorbord
  T('ko10-skorbord', {
    label: 'Maç skorbordu', desc: 'Stadyum skorbordu: iki takım adı, dev skor, devre ve süre; ışıklı noktalı çerçeve', photos: 0,
    fields: [stilF('3D'), F('takim1', '1. taraf', 'EV SAHİBİ'), F('skor1', '1. skor', '1'), F('takim2', '2. taraf', 'KİRA'), F('skor2', '2. skor', '0'), F('baslik', 'Başlık', 'Bu maçı kazanın'), F('alt', 'Alt yazı', 'Kira öder gibi taksitle ev sahibi olun')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.9, bh = Math.min(bw * 0.6, H * 0.36), bx = (W - bw) / 2, by = H * 0.08, c = '#ffd23f', bulbs = [];
      for (let i = 0; i < 22; i++) for (const y of [by + 10 * u, by + bh - 22 * u]) bulbs.push(hexFill(k.ellipse([bx + 14 * u + i * (bw - 40 * u) / 21, y, 12 * u, 12 * u], { fill: '#ffe9a8', name: 'Ampul' })));
      const sc = (key, x) => { const L = hexFill(K.plain(`{${key}}`, [x, by + bh * 0.32, bw * 0.3, bh * 0.5], { font: 'Space Mono', w: 700, size: 170, color: c, key, name: key === 'skor1' ? '1. skor' : '2. skor' })); L.effects = [makeFx('glow', { size: Math.round(24 * u), opacity: 70, color: c })]; return L; };
      return out(K.bg('spot', { y: 0.25 }),
        shadow(hexFill(k.rect([bx, by, bw, bh], { fill: '#111317', radius: 16 * u, name: 'Skorbord' })), u, 55), bulbs,
        hexFill(K.plain('{takim1}', [bx + bw * 0.04, by + bh * 0.12, bw * 0.4, bh * 0.16], { font: 'heading', w: 900, size: 36, color: '#ffffff', key: 'takim1', name: '1. taraf' })),
        hexFill(K.plain('{takim2}', [bx + bw * 0.56, by + bh * 0.12, bw * 0.4, bh * 0.16], { font: 'heading', w: 900, size: 36, color: '#ffffff', key: 'takim2', name: '2. taraf' })),
        sc('skor1', bx + bw * 0.09), sc('skor2', bx + bw * 0.61),
        K.lk.accent(k.rect([bx + bw * 0.44, by + bh * 0.42, bw * 0.12, bh * 0.28], { fill: 'secondary', radius: 10 * u, name: 'Orta kutu' })),
        K.plain('90+', [bx + bw * 0.44, by + bh * 0.42, bw * 0.12, bh * 0.28], { font: 'Space Mono', w: 700, size: 26, color: 'on:secondary', name: 'Süre' }),
        K.head('{baslik}', [W * 0.06, by + bh + H * 0.05, W * 0.88, H * 0.12], { size: 80, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.18, W * 0.84, H * 0.06], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 4) Tablet
  T('ko10-tablet', {
    label: 'Tablet ekranı', desc: 'Dik tablet: ekranda fotoğraf, altında ilan kartı ve düğme; yanda başlık şeridi', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Katalog cebinizde'), F('ilan', 'Ekrandaki ilan', 'Bahçeli 3+1 · 4,2 M ₺'), F('dugme', 'Ekran düğmesi', 'Randevu al'), F('alt', 'Alt yazı', 'Tüm ilanlarımız tek dokunuşla')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, th = H * 0.66, tw = Math.min(th * 0.62, W * 0.5), tx = W * 0.06, ty = (H - th) / 2 - H * 0.05, b = tw * 0.05, sx = tx + b, sy = ty + b, sw = tw - b * 2, sh = th - b * 2, rx = tx + tw + W * 0.05, rw = W * 0.95 - rx;
      return out(K.bg('spot', { x: 0.3 }),
        shadow(hexFill(k.rect([tx, ty, tw, th], { fill: '#1b1d22', radius: 34 * u, name: 'Tablet kasası' })), u, 55),
        hexFill(k.rect([sx, sy, sw, sh], { fill: '#f4f5f7', radius: 14 * u, name: 'Ekran' })),
        k.photo('foto1', [sx, sy, sw, sh * 0.58], { radius: 14 * u, name: 'Fotoğraf' }),
        hexFill(K.plain('{ilan}', [sx + sw * 0.06, sy + sh * 0.62, sw * 0.88, sh * 0.1], { font: 'heading', w: 900, size: 30, maxLines: 2, align: 'left', color: '#1b1d22', key: 'ilan', name: 'Ekrandaki ilan' })),
        [0, 1, 2].map(i => hexFill(k.rect([sx + sw * 0.06, sy + sh * (0.75 + i * 0.035), sw * (0.8 - i * 0.2), 8 * u], { fill: '#d5d8de', radius: 4 * u, name: 'Yazı satırı' }))),
        K.pill('{dugme}', [sx + sw * 0.06, sy + sh * 0.87, sw * 0.88, sh * 0.08], { key: 'dugme', size: 24, upper: false }),
        K.head('{baslik}', [rx, H * 0.28, rw, H * 0.26], { size: 54, maxLines: 4, lh: 1, upper: false, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [rx, H * 0.56, rw, H * 0.12], { size: 26, maxLines: 3, align: 'left', key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 5) Akıllı saat
  T('ko10-akilli-saat', {
    label: 'Akıllı saat bildirimi', desc: 'Kayışlı akıllı saat, ekranda bildirim balonu ve saat; altında büyük başlık', photos: 0,
    fields: [stilF('Neon'), F('zaman', 'Saat', '10:30'), F('bildirim', 'Bildirim', 'Yeni ilan: deniz manzaralı 2+1'), F('baslik', 'Başlık', 'İlk siz haberdar olun'), F('alt', 'Alt yazı', 'Bildirimleri açın, fırsatı kaçırmayın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, fw = Math.min(W * 0.48, H * 0.3), fh = fw * 1.18, fx = (W - fw) / 2, fy = H * 0.14;
      return out(K.bg('spot', { y: 0.3 }),
        hexFill(k.rect([fx + fw * 0.18, 0, fw * 0.64, fy + 10 * u], { fill: '#2a2d34', name: 'Kayış' })),
        hexFill(k.rect([fx + fw * 0.18, fy + fh - 10 * u, fw * 0.64, H * 0.12], { fill: '#2a2d34', name: 'Kayış' })),
        [0, 1, 2].map(i => hexFill(k.ellipse([fx + fw / 2 - 6 * u, fy + fh + H * (0.02 + i * 0.03), 12 * u, 12 * u], { fill: '#15171b', name: 'Kayış deliği' }))),
        shadow(hexFill(k.rect([fx, fy, fw, fh], { fill: '#3a3d44', radius: fw * 0.24, name: 'Saat kasası' })), u, 55),
        hexFill(k.rect([fx + fw, fy + fh * 0.3, fw * 0.05, fh * 0.16], { fill: '#5a5f68', radius: 6 * u, name: 'Kurma kolu' })),
        hexFill(k.rect([fx + fw * 0.06, fy + fh * 0.05, fw * 0.88, fh * 0.9], { fill: '#000000', radius: fw * 0.2, name: 'Ekran' })),
        hexFill(K.plain('{zaman}', [fx + fw * 0.1, fy + fh * 0.1, fw * 0.8, fh * 0.12], { font: 'heading', w: 800, size: 30, align: 'right', color: '#ffffff', key: 'zaman', name: 'Saat' })),
        K.lk.accent(k.rect([fx + fw * 0.12, fy + fh * 0.3, fw * 0.76, fh * 0.52], { fill: 'secondary', radius: 22 * u, name: 'Bildirim balonu' })),
        K.icon('zil', [fx + fw * 0.18, fy + fh * 0.34, fw * 0.12, fw * 0.12], { fill: 'on:secondary', name: 'Zil' }),
        K.plain('{bildirim}', [fx + fw * 0.17, fy + fh * 0.46, fw * 0.66, fh * 0.32], { font: 'heading', w: 800, size: 22, maxLines: 4, lh: 1.15, align: 'left', color: 'on:secondary', key: 'bildirim', name: 'Bildirim' }),
        K.head('{baslik}', [W * 0.06, fy + fh + H * 0.13, W * 0.88, H * 0.1], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, fy + fh + H * 0.23, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 6) Otobüs durağı reklamı
  T('ko10-durak-reklami', {
    label: 'Otobüs durağı reklamı', desc: 'Cam durak: çatı, yan direkler, ışıklı reklam kutusunda fotoğraf ve yazı; önde bank', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Durağa 1 dakika'), F('alt', 'Alt yazı', 'Toplu taşımaya yürüme mesafesinde 2+1'), F('durak', 'Durak adı', 'ÇARŞI DURAĞI')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, top = H * 0.08, gy = H * 0.8, aw = W * 0.5, ax = W * 0.42, ah = (gy - top) * 0.78, ay = top + H * 0.06;
      return out(hexFill(k.rect([0, 0, W, gy], { fill: '#2b3447', fill2: '#11151d', angle: 180, name: 'Gece' })),
        hexFill(k.rect([0, gy, W, H - gy], { fill: '#555b66', name: 'Kaldırım' })),
        hexFill(k.rect([W * 0.04, top, W * 0.92, H * 0.035], { fill: '#8a919c', name: 'Çatı' })),
        [0.06, 0.92].map(f => hexFill(k.rect([W * f, top, 14 * u, gy - top], { fill: '#8a919c', name: 'Direk' }))),
        hexFill(k.rect([W * 0.08, top + H * 0.04, W * 0.32, gy - top - H * 0.1], { fill: '#ffffff@0.08', stroke: '#ffffff@0.2', sw: 3 * u, name: 'Cam panel' })),
        K.lk.accent(k.rect([W * 0.08, top + H * 0.06, W * 0.32, H * 0.06], { fill: 'secondary', name: 'Durak levhası' })),
        K.plain('{durak}', [W * 0.08, top + H * 0.06, W * 0.32, H * 0.06], { font: 'heading', w: 900, size: 22, tr: 60, color: 'on:secondary', key: 'durak', name: 'Durak adı' }),
        (() => { const L = hexFill(k.rect([ax - 10 * u, ay - 10 * u, aw + 20 * u, ah + 20 * u], { fill: '#d0d4da', name: 'Reklam kutusu' })); L.effects = [makeFx('glow', { size: Math.round(40 * u), opacity: 45, color: '#fff5d6' })]; return L; })(),
        k.photo('foto1', [ax, ay, aw, ah * 0.6], { name: 'Fotoğraf' }),
        k.rect([ax, ay + ah * 0.6, aw, ah * 0.4], { fill: 'primary', name: 'Reklam yazı alanı' }),
        K.head('{baslik}', [ax + aw * 0.05, ay + ah * 0.62, aw * 0.9, ah * 0.18], { size: 52, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [ax + aw * 0.05, ay + ah * 0.8, aw * 0.9, ah * 0.12], { size: 20, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        hexFill(k.rect([W * 0.1, gy - H * 0.06, W * 0.28, H * 0.018], { fill: '#6b4a2e', name: 'Bank' })),
        [0.12, 0.34].map(f => hexFill(k.rect([W * f, gy - H * 0.045, 8 * u, H * 0.045], { fill: '#5a5f68', name: 'Bank ayağı' }))),
        K.foot('split'));
    },
  }),

  // 7) Neon tabela
  T('ko10-neon-tabela', {
    label: 'Neon tabela', desc: 'Koyu tuğla duvar önünde el yazısı neon tabela, kablolar, altında sade bilgi', photos: 0,
    fields: [stilF('Neon'), F('baslik', 'Neon yazı', 'Yuvanız burada'), F('ust', 'Küçük neon', 'açık'), F('alt', 'Alt yazı', 'Cumartesi açık ofis, çay ve sohbet bizden')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bricks = [], bh = H * 0.045, bw = W * 0.2;
      for (let r = 0; r * bh < H; r++) for (let c = -1; c < 6; c++) bricks.push(hexFill(k.rect([c * bw + (r % 2 ? bw / 2 : 0) + 3 * u, r * bh + 3 * u, bw - 6 * u, bh - 6 * u], { fill: (r + c) % 3 ? '#3a2522' : '#432a26', radius: 3 * u, name: 'Tuğla' })));
      const pink = '#ff4fa3', neon = hexFill(K.plain('{baslik}', [W * 0.05, H * 0.3, W * 0.9, H * 0.2], { font: 'script', size: 130, maxLines: 2, lh: 1, color: '#ffe4f2', key: 'baslik', name: 'Neon yazı' }));
      neon.effects = [makeFx('glow', { size: Math.round(36 * u), opacity: 90, color: pink })];
      const small = K.lk.head(K.plain('{ust}', [W * 0.6, H * 0.18, W * 0.3, H * 0.07], { font: 'heading', w: 800, size: 46, tr: 120, upper: true, color: 'secondary', key: 'ust', name: 'Küçük neon' }));
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#2a1b19', name: 'Duvar' })), bricks,
        k.rect([0, 0, W, H], { fill: 'dark@0.35', name: 'Gölge' }),
        [0.2, 0.8].map(f => hexFill(k.rect([W * f, 0, 3 * u, H * 0.3], { fill: '#111111', name: 'Kablo' }))),
        K.lk.accent(k.rect([W * 0.58, H * 0.17, W * 0.34, H * 0.09], { stroke: 'secondary', sw: 4 * u, radius: 14 * u, name: 'Küçük neon çerçeve' })),
        small, neon,
        K.text('{alt}', [W * 0.08, H * 0.56, W * 0.84, H * 0.08], { size: 32, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 8) Origami ev
  T('ko10-origami-ev', {
    label: 'Origami ev', desc: 'Katlanmış kâğıt görünümlü ev: farklı tonlu yüzeyler, gölgeli kıvrımlar, sade yazı', photos: 0,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Hayalinizi birlikte katlayalım'), F('alt', 'Alt yazı', 'Projeden konut, esnek ödeme seçenekleri')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.66, H * 0.42), x = (W - s) / 2, y = H * 0.12, B = [x, y, s, s];
      const face = (pts, fill, n) => hexFill(k.poly(pts, B, { fill, name: n }));
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#f3efe7', name: 'Kâğıt zemin' })),
        hexFill(k.ellipse([x + s * 0.05, y + s * 0.92, s * 0.9, s * 0.1], { fill: '#000000@0.13', name: 'Gölge' })),
        face([[0.08, 0.45], [0.5, 0.08], [0.5, 0.95], [0.08, 0.95]], '#e6dccb', 'Sol duvar'),
        face([[0.5, 0.08], [0.92, 0.45], [0.92, 0.95], [0.5, 0.95]], '#cbbda5', 'Sağ duvar'),
        K.lk.accent(k.poly([[0, 0.5], [0.5, 0.02], [0.5, 0.2], [0.12, 0.56]], B, { fill: 'secondary', name: 'Çatı sol' })),
        hexFill(k.poly([[0.5, 0.02], [1, 0.5], [0.88, 0.56], [0.5, 0.2]], B, { fill: '#8a6e4b', name: 'Çatı sağ' })),
        face([[0.38, 0.95], [0.38, 0.68], [0.5, 0.62], [0.5, 0.95]], '#a68b66', 'Kapı'),
        face([[0.62, 0.6], [0.8, 0.52], [0.8, 0.7], [0.62, 0.78]], '#f7f3ea', 'Pencere'),
        face([[0.16, 0.56], [0.3, 0.62], [0.3, 0.78], [0.16, 0.72]], '#f7f3ea', 'Pencere'),
        hexFill(k.poly([[0.5, 0.08], [0.5, 0.95]], B, { stroke: '#000000@0.2', sw: 2 * u, name: 'Kıvrım' })),
        hexFill(K.plain('{baslik}', [W * 0.06, y + s + H * 0.05, W * 0.88, H * 0.12], { font: 'heading', w: 900, size: 64, maxLines: 2, color: '#2b2e35', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.08, y + s + H * 0.17, W * 0.84, H * 0.05], { size: 28, color: '#5a5f6a', key: 'alt', name: 'Alt yazı' })),
        hexFill(k.rect([0, H * 0.87, W, H * 0.13], { fill: '#2b2e35', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.89, h: 60 }));
    },
  }),

  // 9) Yorgan yamaları
  T('ko10-yorgan-yama', {
    label: 'Yama işi yorgan', desc: 'Dikişli kumaş yamalardan ızgara: renkli desen yamaları, ortada fotoğraf yaması, yazı yaması', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Sıcacık bir yuva'), F('alt', 'Alt yazı', 'Doğalgazlı, yerden ısıtmalı 3+1')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, n = 4, cs = W / n, rows = Math.max(2, Math.floor(H * 0.62 / cs)), cols = ['#e07a5f', '#f2cc8f', '#81b29a', '#3d405b', '#f4f1de', '#e9a6a6'], P = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
        if ((r === 0 || r === 1) && (c === 1 || c === 2)) continue;
        const x = c * cs, y = r * cs, f = cols[(r * 3 + c * 5) % 6];
        P.push(hexFill(k.rect([x + 3 * u, y + 3 * u, cs - 6 * u, cs - 6 * u], { fill: f, name: 'Yama' })));
        if ((r + c) % 2) for (let d = 0; d < 3; d++) P.push(hexFill(k.ellipse([x + cs * (0.2 + d * 0.25), y + cs * 0.4, cs * 0.12, cs * 0.12], { fill: '#ffffff@0.33', name: 'Puantiye' })));
        else P.push(hexFill(k.rect([x + cs * 0.1, y + cs * 0.45, cs * 0.8, cs * 0.1], { fill: '#000000@0.13', name: 'Çizgi deseni' })));
        P.push(hexFill(k.rect([x + 10 * u, y + 10 * u, cs - 20 * u, cs - 20 * u], { stroke: '#ffffff@0.6', sw: 2 * u, name: 'Dikiş' })));
      }
      const ty = rows * cs;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }), P,
        k.photo('foto1', [cs + 3 * u, 3 * u, cs * 2 - 6 * u, cs * 2 - 6 * u], { name: 'Fotoğraf yaması' }),
        hexFill(k.rect([cs + 12 * u, 12 * u, cs * 2 - 24 * u, cs * 2 - 24 * u], { stroke: '#ffffff@0.66', sw: 2 * u, name: 'Dikiş' })),
        k.rect([3 * u, ty + 3 * u, W - 6 * u, H - ty - 6 * u], { fill: 'primary', name: 'Yazı yaması' }),
        K.lk.accent(k.rect([3 * u, ty + 3 * u, W - 6 * u, 8 * u], { fill: 'secondary', name: 'Yama şeridi' })),
        K.head('{baslik}', [W * 0.06, ty + H * 0.02, W * 0.88, H * 0.09], { size: 72, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, ty + H * 0.1, W * 0.84, H * 0.04], { size: 26, key: 'alt', name: 'Alt yazı' }),
        K.foot('split', { h: 60 }));
    },
  }),

  // 10) Vitray
  T('ko10-vitray', {
    label: 'Vitray pencere', desc: 'Kemerli vitray: kurşun çizgili renkli cam parçaları, ortada kemer fotoğraf, altta yazı', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Tarihi dokuda yaşam'), F('alt', 'Alt yazı', 'Restore edilmiş taş konak, 5+1')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, aw = Math.min(W * 0.74, H * 0.48), ah = aw * 1.25, ax = (W - aw) / 2, ay = H * 0.06, cols = ['#2e86ab', '#e4572e', '#f3a712', '#29335c', '#669bbc', '#a8c686'], glass = [];
      let sd = 3; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) { const x = ax + c * aw / 6, y = ay + r * ah / 7; glass.push(hexFill(k.poly([[rnd() * 0.2, 0], [1, rnd() * 0.2], [1 - rnd() * 0.15, 1], [0, 1 - rnd() * 0.2]], [x, y, aw / 6, ah / 7], { fill: cols[(r * 2 + c * 3 + (rnd() > 0.5 ? 1 : 0)) % 6] + '@0.85', stroke: '#1a1a1a', sw: 4 * u, name: 'Cam parçası' }))); }
      const P = k.photo('foto1', [ax + aw * 0.2, ay + ah * 0.16, aw * 0.6, ah * 0.6], { mask: 'arch', name: 'Fotoğraf' });
      const Mk = k.rect([ax, ay, aw, ah], { fill: '#1a1a1a', radius: aw / 2, name: 'Vitray zemini' }); hexFill(Mk);
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#14161c', name: 'Zemin' })),
        Mk, glass,
        [-1, 1].map(sg => { const cx = ax + aw / 2, cy0 = ay + aw / 2, R = aw / 2 + 2 * u, ex = sg < 0 ? ax - 40 * u : ax + aw + 40 * u;
          const pts = [[ex, ay - 40 * u], [cx, ay - 40 * u], ...arcPts(cx, cy0, R, R, -Math.PI / 2, sg < 0 ? -Math.PI : 0, 24), [ex, cy0]];
          const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), b = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
          return hexFill(k.poly(norm(pts, b), b, { fill: '#14161c', name: 'Köşe dolgusu' })); }),
        K.lk.accent(k.rect([ax - 14 * u, ay - 14 * u, aw + 28 * u, ah + 28 * u], { stroke: 'secondary', sw: 14 * u, radius: (aw + 28 * u) / 2, name: 'Kemer çerçeve' })),
        k.rect([ax + aw * 0.2 - 8 * u, ay + ah * 0.16 - 8 * u, aw * 0.6 + 16 * u, ah * 0.6 + 16 * u], { fill: 'dark', radius: (aw * 0.6 + 16 * u) / 2, name: 'Fotoğraf zemini' }),
        P,
        K.head('{baslik}', [W * 0.06, ay + ah + H * 0.04, W * 0.88, H * 0.1], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, ay + ah + H * 0.14, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
  // 11) Mozaik karolar
  T('ko10-mozaik-karo', {
    label: 'Mozaik karo zemin', desc: 'Küçük renkli karolardan mozaik zemin, ortada beyaz derzli fotoğraf panosu, yazı plakası', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Her köşesi özenle'), F('alt', 'Alt yazı', 'Banyo ve mutfakta İtalyan seramik')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, t = W / 14, tiles = [], cols = ['#1d6f8c', '#2a9db5', '#7fc7d9', '#e8f4f7', '#155269'];
      let sd = 9; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let y = 0; y < H; y += t) for (let x = 0; x < W; x += t) tiles.push(hexFill(k.rect([x + 2 * u, y + 2 * u, t - 4 * u, t - 4 * u], { fill: cols[Math.floor(rnd() * 5)], radius: 3 * u, name: 'Karo' })));
      const pw = W * 0.76, ph = Math.min(pw * 0.8, H * 0.44), px = (W - pw) / 2, py = H * 0.1;
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#e8eef0', name: 'Derz' })), tiles,
        shadow(hexFill(k.rect([px - 16 * u, py - 16 * u, pw + 32 * u, ph + 32 * u], { fill: '#ffffff', name: 'Pano kenarı' })), u, 45),
        k.photo('foto1', [px, py, pw, ph], { name: 'Fotoğraf' }),
        shadow(k.rect([W * 0.1, py + ph + H * 0.06, W * 0.8, H * 0.18], { fill: 'primary', radius: 12 * u, name: 'Yazı plakası' }), u, 45),
        K.lk.accent(k.rect([W * 0.1, py + ph + H * 0.06, W * 0.8, 8 * u], { fill: 'secondary', name: 'Plaka çizgisi' })),
        K.head('{baslik}', [W * 0.14, py + ph + H * 0.075, W * 0.72, H * 0.1], { size: 62, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [W * 0.14, py + ph + H * 0.17, W * 0.72, H * 0.05], { size: 26, key: 'alt', name: 'Alt yazı' }),
        K.foot('band'));
    },
  }),

  // 12) Low-poly zemin
  T('ko10-low-poly', {
    label: 'Üçgen yüzeyli zemin', desc: 'Marka renginin tonlarında üçgen yüzeylerden zemin, ortada beyaz kart üstünde fotoğraf ve yazı', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Keskin fırsat'), F('alt', 'Alt yazı', 'Sadece bu ay, ilk 10 alıcıya özel fiyat'), F('fiyat', 'Fiyat', '2.890.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, nx = 5, ny = Math.round(nx * H / W), tri = [];
      let sd = 21; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const pt = []; for (let j = 0; j <= ny; j++) { pt.push([]); for (let i = 0; i <= nx; i++) pt[j].push([i / nx * W + (i > 0 && i < nx ? (rnd() - 0.5) * W / nx * 0.6 : 0), j / ny * H + (j > 0 && j < ny ? (rnd() - 0.5) * H / ny * 0.6 : 0)]); }
      const tp = (a, b, c, t) => { const pts = [a, b, c], xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), bx = [Math.min(...xs), Math.min(...ys), Math.max(1, Math.max(...xs) - Math.min(...xs)), Math.max(1, Math.max(...ys) - Math.min(...ys))]; return k.poly(norm(pts, bx), bx, { fill: (t > 0.5 ? 'primary@' : 'secondary@') + (0.15 + t * 0.6).toFixed(2), name: 'Üçgen' }); };
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { tri.push(tp(pt[j][i], pt[j][i + 1], pt[j + 1][i], rnd()), tp(pt[j][i + 1], pt[j + 1][i + 1], pt[j + 1][i], rnd())); }
      const cw = W * 0.74, cx = (W - cw) / 2, cy = H * 0.1, ch = Math.min(H * 0.66, cw * 1.05);
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }), tri,
        shadow(k.rect([cx, cy, cw, ch], { fill: 'light', radius: 18 * u, name: 'Kart' }), u, 50),
        k.photo('foto1', [cx + cw * 0.05, cy + cw * 0.05, cw * 0.9, ch * 0.5], { radius: 10 * u, name: 'Fotoğraf' }),
        K.plain('{baslik}', [cx + cw * 0.05, cy + ch * 0.56, cw * 0.9, ch * 0.14], { font: 'heading', w: 900, size: 64, maxLines: 1, color: 'on:light', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [cx + cw * 0.08, cy + ch * 0.7, cw * 0.84, ch * 0.1], { size: 24, maxLines: 2, color: 'on:light', key: 'alt', name: 'Alt yazı' }),
        K.pill('{fiyat}', [cx + cw * 0.15, cy + ch * 0.83, cw * 0.7, ch * 0.1], { key: 'fiyat', size: 34, upper: false }),
        K.foot('split'));
    },
  }),

  // 13) Kapı paspası
  T('ko10-kapi-paspasi', {
    label: 'Kapı paspası', desc: 'Kapı önü: hasır doku paspas üstünde "hoş geldiniz" yazısı, arkada kapı alt kısmı ve saksı', photos: 0,
    fields: [stilF('3D'), F('paspas', 'Paspas yazısı', 'HOŞ GELDİNİZ'), F('baslik', 'Başlık', 'Yeni evinize'), F('alt', 'Alt yazı', 'Anahtar teslim töreninde görüşmek üzere')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, fy = H * 0.5, mw = W * 0.8, mh = Math.min(mw * 0.5, H * 0.24), mx = (W - mw) / 2, my = fy + H * 0.06, dots = [];
      let sd = 4; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 160; i++) dots.push(hexFill(k.rect([mx + rnd() * mw, my + rnd() * mh, 10 * u, 3 * u], { fill: '#7a5a34@0.5', name: 'Hasır lifi' })));
      return out(hexFill(k.rect([0, 0, W, fy], { fill: '#e9e4da', name: 'Duvar' })),
        hexFill(k.rect([W * 0.22, 0, W * 0.56, fy], { fill: '#2f4a3a', name: 'Kapı' })),
        [0, 1].map(i => hexFill(k.rect([W * (0.27 + i * 0.25), fy * 0.1, W * 0.21, fy * 0.8], { stroke: '#24392d', sw: 6 * u, name: 'Kapı paneli' }))),
        hexFill(k.ellipse([W * 0.71, fy * 0.5, 30 * u, 30 * u], { fill: '#d4af37', name: 'Kapı kolu' })),
        hexFill(k.rect([0, fy, W, H - fy], { fill: '#9a8f80', fill2: '#7a7064', angle: 180, name: 'Zemin' })),
        hexFill(k.poly([[0.1, 0], [0.9, 0], [1, 1], [0, 1]], [W * 0.82, fy - H * 0.1, W * 0.14, H * 0.1], { fill: '#b5643c', name: 'Saksı' })),
        hexFill(k.ellipse([W * 0.8, fy - H * 0.2, W * 0.18, H * 0.12], { fill: '#4f7a3a', name: 'Bitki' })),
        shadow(hexFill(k.rect([mx, my, mw, mh], { fill: '#c9a46b', radius: 10 * u, name: 'Paspas' })), u, 40), dots,
        hexFill(k.rect([mx + 14 * u, my + 14 * u, mw - 28 * u, mh - 28 * u], { stroke: '#3b2a1a', sw: 5 * u, radius: 6 * u, name: 'Paspas kenarı' })),
        hexFill(K.plain('{paspas}', [mx + mw * 0.06, my + mh * 0.2, mw * 0.88, mh * 0.6], { font: 'heading', w: 900, size: 76, maxLines: 2, lh: 1, color: '#3b2a1a', key: 'paspas', name: 'Paspas yazısı' })),
        K.head('{baslik}', [W * 0.06, H * 0.1, W * 0.88, H * 0.12], { size: 84, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.3, H * 0.23, W * 0.4, H * 0.06], { fill: 'secondary', radius: H * 0.03, name: 'Alt yazı zemini' })),
        K.plain('{alt}', [W * 0.08, my + mh + H * 0.03, W * 0.84, H * 0.05], { size: 28, w: 700, key: 'alt', name: 'Alt yazı' }),
        K.plain('{il|yer}', [W * 0.3, H * 0.23, W * 0.4, H * 0.06], { font: 'heading', w: 800, size: 26, upper: true, tr: 100, color: 'on:secondary', name: 'Şehir' }),
        K.foot('split'));
    },
  }),

  // 14) Kitap ayracı
  T('ko10-kitap-ayraci', {
    label: 'Kitap ayracı', desc: 'Açık kitap sayfaları üstünde uzun dikey ayraç: tepede püskül, içinde fotoğraf ve başlık', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Yeni bir sayfa'), F('alt', 'Alt yazı', 'Hayatınızın yeni bölümü bu evde başlasın'), F('sayfa', 'Sayfa yazısı', 'Bölüm 1: Taşınma')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, lines = [];
      for (let i = 0; i < 14; i++) for (const sx of [0.08, 0.56]) lines.push(hexFill(k.rect([W * sx, H * (0.18 + i * 0.045), W * (0.34 - (i % 4 === 3 ? 0.12 : 0)), 6 * u], { fill: '#cfc6b4', radius: 3 * u, name: 'Yazı satırı' })));
      const bw = W * 0.3, bx = W * 0.35, by = H * 0.02, bh = H * 0.8;
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#f6f0e2', name: 'Sayfalar' })),
        hexFill(k.rect([W / 2 - 3 * u, 0, 6 * u, H], { fill: '#d8cdb6', name: 'Cilt kıvrımı' })),
        hexFill(K.plain('{sayfa}', [W * 0.08, H * 0.08, W * 0.34, H * 0.06], { font: 'script', size: 36, align: 'left', color: '#6b5d45', key: 'sayfa', name: 'Sayfa yazısı' })),
        lines,
        shadow(k.poly([[0, 0], [1, 0], [1, 1], [0.5, 0.94], [0, 1]], [bx, by, bw, bh], { fill: 'primary', name: 'Ayraç' }), u, 50),
        K.lk.accent(k.rect([bx + bw * 0.08, by + bh * 0.03, bw * 0.84, bh * 0.86], { stroke: 'secondary', sw: 3 * u, name: 'Ayraç çizgisi' })),
        hexFill(k.ellipse([bx + bw / 2 - 16 * u, by + 30 * u, 32 * u, 32 * u], { fill: '#f6f0e2', stroke: '#c9a227', sw: 4 * u, name: 'Delik' })),
        k.photo('foto1', [bx + bw * 0.14, by + bh * 0.12, bw * 0.72, bh * 0.36], { radius: 8 * u, name: 'Fotoğraf' }),
        K.head('{baslik}', [bx + bw * 0.1, by + bh * 0.5, bw * 0.8, bh * 0.18], { size: 52, maxLines: 3, lh: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [bx + bw * 0.12, by + bh * 0.69, bw * 0.76, bh * 0.14], { size: 18, maxLines: 4, key: 'alt', name: 'Alt yazı' }),
        k.logo([bx + bw * 0.12, by + bh * 0.82, bw * 0.76, bh * 0.06], 'primary', { align: 'c' }),
        hexFill(k.rect([0, H * 0.87, W, H * 0.13], { fill: '#2b2e35', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.89, h: 60 }));
    },
  }),

  // 15) Folyo balon rakam
  T('ko10-folyo-balon', {
    label: 'Folyo balon rakamı', desc: 'Dev parlak folyo balon rakamları ipleriyle, etrafta küçük balonlar, yıl dönümü yazısı', photos: 0,
    fields: [stilF('Altın'), F('sayi', 'Rakam', '10'), F('ust', 'Üst yazı', 'Birlikte'), F('baslik', 'Başlık', 'yıl!'), F('alt', 'Alt yazı', 'Bize güvenen yüzlerce aileye teşekkürler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cols = ['#ff6b8a', '#6bc5ff', '#ffd166'];
      const small = [[0.08, 0.1, 0.16], [0.78, 0.08, 0.14], [0.84, 0.38, 0.12], [0.06, 0.42, 0.12]].map(([x, y, s], i) => [hexFill(k.ellipse([W * x, H * y, W * s, W * s * 1.15], { fill: cols[i % 3], name: 'Balon' })), hexFill(k.ellipse([W * x + W * s * 0.2, H * y + W * s * 0.15, W * s * 0.2, W * s * 0.3], { fill: '#ffffff@0.45', name: 'Parlama' })), hexFill(k.rect([W * x + W * s / 2, H * y + W * s * 1.15, 2 * u, H * 0.25], { fill: '#ffffff@0.6', name: 'İp' }))]);
      const big = K.head('{sayi}', [W * 0.1, H * 0.06, W * 0.8, H * 0.4], { size: 420, maxLines: 1, lh: 0.9, key: 'sayi', name: 'Balon rakam' });
      return out(K.bg('spot', { y: 0.3 }), small,
        [0.42, 0.58].map(f => hexFill(k.rect([W * f, H * 0.42, 2 * u, H * 0.12], { fill: '#ffffff@0.6', name: 'İp' }))),
        big,
        K.script('{ust}', [W * 0.1, H * 0.5, W * 0.8, H * 0.08], { size: 80, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.1, H * 0.57, W * 0.8, H * 0.1], { size: 100, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.35, H * 0.68, W * 0.3, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.text('{alt}', [W * 0.08, H * 0.7, W * 0.84, H * 0.07], { size: 28, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 16) Ampul
  T('ko10-ampul', {
    label: 'Fikir ampulü', desc: 'Büyük çizim ampul: cam gövde içinde ışıklı yazı, duy, ışık çizgileri; altta açıklama', photos: 0,
    fields: [stilF('Neon'), F('icyazi', 'Ampul içi yazı', 'Akıllı yatırım'), F('baslik', 'Başlık', 'Parlak bir fikir: arsa'), F('alt', 'Alt yazı', 'İmarlı arsalarda ücretsiz danışmanlık')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.56, H * 0.36), cx = W / 2, cy = H * 0.3, c = '#ffe27a';
      const bulb = hexFill(k.ellipse([cx - d / 2, cy - d / 2, d, d], { fill: '#fff6cf@0.18', stroke: c, sw: 6 * u, name: 'Ampul camı' })); bulb.effects = [makeFx('glow', { size: Math.round(50 * u), opacity: 70, color: c })];
      const rays = Array.from({ length: 9 }, (_, i) => { const a = Math.PI + i * Math.PI / 8, r0 = d * 0.62, r1 = d * 0.78; const L = hexFill(k.rect([cx + Math.cos(a) * (r0 + r1) / 2 - 3 * u, cy + Math.sin(a) * (r0 + r1) / 2 - (r1 - r0) / 2, 6 * u, r1 - r0], { fill: c, radius: 3 * u, name: 'Işık çizgisi' })); L.rot = a * 180 / Math.PI + 90; return L; });
      return out(K.bg('spot', { y: 0.3 }), rays, bulb,
        hexFill(k.poly([[0, 0], [1, 0], [0.8, 1], [0.2, 1]], [cx - d * 0.3, cy + d * 0.42, d * 0.6, d * 0.18], { fill: '#fff6cf@0.18', stroke: c, sw: 4 * u, name: 'Ampul boynu' })),
        [0, 1, 2].map(i => K.lk.accent(k.rect([cx - d * 0.2, cy + d * (0.62 + i * 0.07), d * 0.4, d * 0.055], { fill: 'secondary', radius: 8 * u, name: 'Duy' }))),
        hexFill(k.rect([cx - d * 0.08, cy + d * 0.83, d * 0.16, d * 0.05], { fill: '#5a5f68', radius: 6 * u, name: 'Uç' })),
        (() => { const L = hexFill(K.plain('{icyazi}', [cx - d * 0.38, cy - d * 0.22, d * 0.76, d * 0.44], { font: 'script', size: 64, maxLines: 2, lh: 1, color: '#fff3b0', key: 'icyazi', name: 'Ampul içi yazı' })); L.effects = [makeFx('glow', { size: Math.round(20 * u), opacity: 80, color: c })]; return L; })(),
        K.head('{baslik}', [W * 0.06, cy + d * 0.95 + H * 0.03, W * 0.88, H * 0.1], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + d * 0.95 + H * 0.13, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 17) Roket
  T('ko10-roket', {
    label: 'Roket kalkışı', desc: 'Çapraz yükselen çizim roket, alevli egzoz ve duman bulutları, yıldızlı gece, büyük yazı', photos: 0,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Satışlar uçuşta'), F('alt', 'Alt yazı', 'Projenin %80’i ilk ayda satıldı, son daireler için acele edin'), F('etiket', 'Roket üstü yazı', '%80')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, rw = Math.min(W * 0.16, H * 0.1), rh = rw * 2.6, rx = W * 0.66, ry = H * 0.06, r = 35, stars = [];
      let sd = 2; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 40; i++) { const s = (3 + rnd() * 5) * u; stars.push(hexFill(k.ellipse([rnd() * W, rnd() * H * 0.8, s, s], { fill: '#ffffff@' + (0.3 + rnd() * 0.6).toFixed(2), name: 'Yıldız' }))); }
      const R = L => rot(r, L), a = r * Math.PI / 180, cx = rx + rw / 2, cy = ry + rh / 2, at = (dx, dy) => [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
      const [fx, fy] = at(0, rh * 0.62), [sx0, sy0] = at(0, rh * 0.95);
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#0d1330', fill2: '#25184a', angle: 180, name: 'Gece' })), stars,
        [0, 1, 2, 3].map(i => hexFill(k.ellipse([sx0 - W * 0.14 - i * W * 0.1, sy0 + i * H * 0.03 - W * 0.06, W * (0.2 + i * 0.03), W * (0.14 + i * 0.02)], { fill: '#e9e4f5@' + (0.85 - i * 0.15).toFixed(2), name: 'Duman' }))),
        (() => { const L = hexFill(k.poly([[0.2, 0], [0.8, 0], [0.5, 1]], [fx - rw * 0.35, fy - rw * 0.1, rw * 0.7, rh * 0.42], { fill: '#ff9f1c', name: 'Alev' })); L.rot = r; L.effects = [makeFx('glow', { size: Math.round(36 * u), opacity: 80, color: '#ff6b1c' })]; return L; })(),
        R(hexFill(k.poly([[0, 0.65], [0.3, 0.55], [0.3, 0.85], [0, 0.95]], [rx - rw * 0.3, ry, rw * 0.6, rh], { fill: '#e4572e', name: 'Kanat' }))),
        R(hexFill(k.poly([[1, 0.65], [0.7, 0.55], [0.7, 0.85], [1, 0.95]], [rx + rw * 0.7, ry, rw * 0.6, rh], { fill: '#c0392b', name: 'Kanat' }))),
        R(shadow(hexFill(k.poly([[0.5, 0], [0.85, 0.22], [0.9, 0.9], [0.1, 0.9], [0.15, 0.22]], [rx, ry, rw, rh], { fill: '#eef0f3', name: 'Roket gövdesi' })), u, 40)),
        R(K.lk.accent(k.ellipse([rx + rw * 0.25, ry + rh * 0.3, rw * 0.5, rw * 0.5], { fill: 'secondary', stroke: '#5a5f68', sw: 6 * u, name: 'Lombar' }))),
        R(K.plain('{etiket}', [rx + rw * 0.25, ry + rh * 0.3, rw * 0.5, rw * 0.5], { font: 'heading', w: 900, size: 30, color: 'on:secondary', key: 'etiket', name: 'Roket üstü yazı' })),
        K.head('{baslik}', [W * 0.06, H * 0.56, W * 0.88, H * 0.12], { size: 92, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [W * 0.06, H * 0.69, W * 0.7, H * 0.08], { size: 28, maxLines: 2, align: 'left', key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 18) Zirve bayrağı
  T('ko10-zirve-bayrak', {
    label: 'Zirvede bayrak', desc: 'Karlı dağ zirvesine dikilmiş logolu bayrak, aşağıda tırmanış basamakları ve başarı yazısı', photos: 0,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Bölgede 1 numara'), F('alt', 'Alt yazı', '2026’da en çok satış yapan ofis'), F('rakam', 'Bayrak rakamı', '#1')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, mw = W * 1.1, mh = H * 0.6, mx = -W * 0.05, my = H * 0.3, peak = [W * 0.5, my];
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#8ec5e8', fill2: '#e7f4fb', angle: 180, name: 'Gökyüzü' })),
        hexFill(k.poly([[0, 1], [0.5, 0], [1, 1]], [mx, my, mw, mh], { fill: '#5b6b7f', name: 'Dağ' })),
        hexFill(k.poly([[0.5, 0], [1, 1], [0.62, 1]], [mx, my, mw, mh], { fill: '#43505f', name: 'Dağ gölgesi' })),
        hexFill(k.poly([[0.35, 0.3], [0.5, 0], [0.65, 0.3], [0.58, 0.26], [0.52, 0.33], [0.45, 0.25], [0.4, 0.32]], [mx, my, mw, mh], { fill: '#ffffff', name: 'Kar' })),
        hexFill(k.rect([peak[0] - 4 * u, my - H * 0.2, 8 * u, H * 0.2 + 10 * u], { fill: '#3b3f47', name: 'Bayrak direği' })),
        shadow(K.lk.accent(k.poly([[0, 0], [1, 0.1], [0.85, 0.5], [1, 0.9], [0, 1]], [peak[0] + 4 * u, my - H * 0.2, W * 0.28, H * 0.1], { fill: 'secondary', name: 'Bayrak' })), u, 30),
        K.plain('{rakam}', [peak[0] + 4 * u, my - H * 0.2, W * 0.22, H * 0.1], { font: 'heading', w: 900, size: 54, color: 'on:secondary', key: 'rakam', name: 'Bayrak rakamı' }),
        k.rect([0, H * 0.62, W, H * 0.38], { fill: 'dark@0.92', name: 'Koyu alan' }),
        K.head('{baslik}', [W * 0.06, H * 0.66, W * 0.88, H * 0.11], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.77, W * 0.84, H * 0.05], { size: 30, w: 700, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 19) Satranç
  T('ko10-satranc', {
    label: 'Satranç hamlesi', desc: 'Dama tahtası perspektifi üstünde büyük şah figürü silueti, devrilmiş piyon, strateji yazısı', photos: 0,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Doğru hamle'), F('alt', 'Alt yazı', 'Yatırımlık daireler için uzman görüşü alın'), F('ust', 'Üst yazı', 'Şah ve mat')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, by = H * 0.56, sq = [], n = 8;
      for (let r = 0; r < 5; r++) for (let c = 0; c < n; c++) { const y0 = by + r * H * 0.045, y1 = y0 + H * 0.045, sp0 = 1 + r * 0.25, sp1 = 1 + (r + 1) * 0.25, w0 = W * sp0 / n, w1 = W * sp1 / n, x0 = W / 2 + (c - n / 2) * w0, x1 = W / 2 + (c - n / 2) * w1;
        const pts = [[x0, y0], [x0 + w0, y0], [x1 + w1, y1], [x1, y1]], xs = pts.map(p => p[0]), b = [Math.min(...xs), y0, Math.max(...xs) - Math.min(...xs), y1 - y0];
        sq.push(hexFill(k.poly(norm(pts, b), b, { fill: (r + c) % 2 ? '#1d1f24' : '#e9e6df', name: 'Kare' }))); }
      const kw = Math.min(W * 0.3, H * 0.2), kx = W * 0.56, ky = by - kw * 2.1;
      return out(K.bg('spot', { x: 0.65, y: 0.3 }), sq,
        shadow(K.lk.accent(k.poly([[0.42, 0], [0.58, 0], [0.58, 0.06], [0.66, 0.06], [0.66, 0.12], [0.58, 0.12], [0.58, 0.18], [0.78, 0.22], [0.7, 0.42], [0.82, 0.86], [1, 0.9], [1, 1], [0, 1], [0, 0.9], [0.18, 0.86], [0.3, 0.42], [0.22, 0.22], [0.42, 0.18], [0.42, 0.12], [0.34, 0.12], [0.34, 0.06], [0.42, 0.06]], [kx, ky, kw, kw * 2.2], { fill: 'secondary', name: 'Şah' })), u, 50),
        rot(-70, hexFill(k.poly([[0.35, 0], [0.65, 0], [0.7, 0.3], [0.6, 0.4], [0.8, 0.9], [1, 1], [0, 1], [0.2, 0.9], [0.4, 0.4], [0.3, 0.3]], [W * 0.2, by - kw * 0.55, kw * 0.45, kw * 0.9], { fill: '#e9e6df', name: 'Devrilmiş piyon' }))),
        K.script('{ust}', [W * 0.06, H * 0.1, W * 0.5, H * 0.08], { size: 64, align: 'left', key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.06, H * 0.18, W * 0.5, H * 0.2], { size: 96, maxLines: 2, lh: 0.95, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, by + H * 0.25, W * 0.84, H * 0.05], { size: 28, w: 700, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 20) Mıknatıs
  T('ko10-miknatis', {
    label: 'Mıknatıs', desc: 'Büyük U mıknatıs, kutuplarına doğru çekilen küçük ev ikonları ve çekim çizgileri', photos: 0,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Alıcıları çeken ilanlar'), F('alt', 'Alt yazı', 'Profesyonel fotoğraf ve video ile evinizi 2 kat hızlı satın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, mw = Math.min(W * 0.5, H * 0.32), mh = mw * 1.1, mx = W * 0.08, my = H * 0.24, t = mw * 0.3;
      return out(K.bg('spot', { x: 0.3 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.14], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        (() => { const R = mw / 2, cx = mx + R, cy = my + R, pts = [...arcPts(cx, cy, R, R, Math.PI / 2, Math.PI * 1.5, 30), ...arcPts(cx, cy, R - t, R - t, Math.PI * 1.5, Math.PI / 2, 30)], b = [mx, my, R, mw];
          return [shadow(K.lk.accent(k.poly(norm(pts, b), b, { fill: 'secondary', name: 'Mıknatıs yayı' })), u, 45),
            K.lk.accent(k.rect([cx - 1 * u, my, mw * 0.4, t], { fill: 'secondary', name: 'Mıknatıs kolu' })), K.lk.accent(k.rect([cx - 1 * u, my + mw - t, mw * 0.4, t], { fill: 'secondary', name: 'Mıknatıs kolu' })),
            hexFill(k.rect([cx + mw * 0.4, my, mw * 0.16, t], { fill: '#e8e8ea', name: 'Kutup' })), hexFill(k.rect([cx + mw * 0.4, my + mw - t, mw * 0.16, t], { fill: '#e8e8ea', name: 'Kutup' }))]; })(),
        [[0.72, 0.28, 0.12, -10], [0.82, 0.4, 0.1, 12], [0.7, 0.5, 0.09, -6]].map(([x, y, s, r]) => rot(r, K.icon('ev', [W * x, H * y, W * s, W * s], { fill: 'light', name: 'Ev' }))),
        [0, 1, 2].map(i => hexFill(k.rect([W * (0.6 + i * 0.03), H * (0.33 + i * 0.07), W * 0.06, 4 * u], { fill: '#ffffff@0.5', radius: 2 * u, name: 'Çekim çizgisi' }))),
        K.text('{alt}', [W * 0.08, H * 0.66, W * 0.84, H * 0.08], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
  // 21) Kalkan
  T('ko10-kalkan', {
    label: 'Güven kalkanı', desc: 'Büyük kalkan biçiminde fotoğraf, kalın kenar, altta onay rozeti ve güvence maddeleri', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Güvenli yatırım'), F('maddeler', 'Güvenceler (her satıra bir)', 'Tapu kontrolü\nEkspertiz raporu\nSözleşme desteği')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = Math.min(W * 0.56, H * 0.38), sh = sw * 1.2, sx = W * 0.06, sy = (H - sh) / 2 - H * 0.05, SH = [[0, 0.08], [0.5, 0], [1, 0.08], [1, 0.5], [0.5, 1], [0, 0.5]];
      const sm = [[0, 0.08], [0.5, 0], [1, 0.08], [1, 0.48], [0.96, 0.6], [0.88, 0.7], [0.76, 0.8], [0.62, 0.9], [0.5, 1], [0.38, 0.9], [0.24, 0.8], [0.12, 0.7], [0.04, 0.6], [0, 0.48]];
      const P = k.photo('foto1', [sx + 14 * u, sy + 14 * u, sw - 28 * u, sh - 28 * u], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = sm.map(p => [...p]);
      const tx = sx + sw + W * 0.05, tw = W * 0.95 - tx;
      return out(K.bg('spot', { x: 0.3 }),
        shadow(K.lk.accent(k.poly(sm, [sx, sy, sw, sh], { fill: 'secondary', name: 'Kalkan kenarı' })), u, 50), P,
        K.lk.accent(k.ellipse([sx + sw / 2 - sw * 0.14, sy + sh - sw * 0.2, sw * 0.28, sw * 0.28], { fill: 'secondary', stroke: 'light', sw: 6 * u, name: 'Onay rozeti' })),
        K.icon('onay', [sx + sw / 2 - sw * 0.08, sy + sh - sw * 0.14, sw * 0.16, sw * 0.16], { fill: 'on:secondary', name: 'Onay' }),
        K.head('{baslik}', [tx, H * 0.2, tw, H * 0.2], { size: 70, maxLines: 3, lh: 1, upper: false, align: 'left', key: 'baslik', name: 'Başlık' }),
        [0, 1, 2].map(i => [K.icon('onay', [tx, H * (0.43 + i * 0.075), 40 * u, 40 * u], { name: 'Tik' }), K.plain(`{maddeler:satir${i}}`, [tx + 54 * u, H * (0.43 + i * 0.075), tw - 54 * u, 40 * u], { font: 'heading', w: 700, size: 26, align: 'left', name: (i + 1) + '. güvence' })]),
        K.foot('split'));
    },
  }),

  // 22) Elmas
  T('ko10-elmas', {
    label: 'Elmas kesim', desc: 'Faset çizgili dev elmas biçiminde fotoğraf, parıltılar, "nadir" vurgusu', photos: 1,
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'Nadir bulunan'), F('baslik', 'Başlık', 'Bir mücevher gibi'), F('alt', 'Alt yazı', 'Boğaz manzaralı dubleks, tek sahibinden')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, dw = Math.min(W * 0.74, H * 0.46), dh = dw * 0.86, dx = (W - dw) / 2, dy = H * 0.1, G = [[0.2, 0], [0.8, 0], [1, 0.3], [0.5, 1], [0, 0.3]];
      const P = k.photo('foto1', [dx, dy, dw, dh], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = G.map(p => [...p]);
      const L = (a, b, n) => { const pts = [[dx + a[0] * dw, dy + a[1] * dh], [dx + b[0] * dw, dy + b[1] * dh]], xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), bx = [Math.min(...xs), Math.min(...ys), Math.max(2, Math.max(...xs) - Math.min(...xs)), Math.max(2, Math.max(...ys) - Math.min(...ys))]; return k.poly(norm(pts, bx), bx, { stroke: 'light@0.55', sw: 3 * u, name: n }); };
      const sp = [[0.5, 0], [0.6, 0.4], [1, 0.5], [0.6, 0.6], [0.5, 1], [0.4, 0.6], [0, 0.5], [0.4, 0.4]];
      return out(K.bg('spot', { y: 0.3 }),
        P,
        K.lk.accent(k.poly(G, [dx, dy, dw, dh], { stroke: 'secondary', sw: 8 * u, name: 'Elmas kenarı' })),
        L([0, 0.3], [1, 0.3], 'Faset'), L([0.2, 0], [0.35, 0.3], 'Faset'), L([0.8, 0], [0.65, 0.3], 'Faset'), L([0.5, 0], [0.35, 0.3], 'Faset'), L([0.5, 0], [0.65, 0.3], 'Faset'), L([0.35, 0.3], [0.5, 1], 'Faset'), L([0.65, 0.3], [0.5, 1], 'Faset'),
        [[0.08, 0.08, 0.1], [0.82, 0.14, 0.07], [0.86, 0.46, 0.06]].map(([x, y, s]) => K.lk.accent(k.poly(sp, [W * x, H * y, W * s, W * s], { fill: 'light', name: 'Parıltı' }))),
        K.script('{ust}', [W * 0.1, dy + dh + H * 0.03, W * 0.8, H * 0.07], { size: 64, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.06, dy + dh + H * 0.1, W * 0.88, H * 0.1], { size: 76, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, dy + dh + H * 0.2, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 23) Taç
  T('ko10-tac', {
    label: 'Taçlı fotoğraf', desc: 'Yuvarlak köşeli fotoğrafın tepesine oturmuş büyük taç, mücevher noktaları, "kral" vurgusu', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Dairelerin kralı'), F('alt', 'Alt yazı', '220 m², 4+1, çatı terası ve jakuzi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.72, ph = Math.min(pw * 0.9, H * 0.42), px = (W - pw) / 2, py = H * 0.2, cw = pw * 0.6, ch = cw * 0.5, cx = (W - cw) / 2, cy = py - ch * 0.78;
      return out(K.bg('spot', { y: 0.35 }),
        k.photo('foto1', [px, py, pw, ph], { radius: 30 * u, name: 'Fotoğraf' }),
        K.lk.accent(k.rect([px - 10 * u, py - 10 * u, pw + 20 * u, ph + 20 * u], { stroke: 'secondary', sw: 8 * u, radius: 38 * u, name: 'Çerçeve' })),
        rot(-6, shadow(K.lk.accent(k.poly([[0, 1], [0, 0.25], [0.25, 0.6], [0.5, 0], [0.75, 0.6], [1, 0.25], [1, 1]], [cx, cy, cw, ch], { fill: 'secondary', name: 'Taç' })), u, 45)),
        [[0, 0.22], [0.5, 0], [1, 0.22]].map(([fx, fy]) => rot(-6, hexFill(k.ellipse([cx + fx * cw - 16 * u, cy + fy * ch - 16 * u, 32 * u, 32 * u], { fill: '#ffffff', name: 'Taç ucu' })))),
        [0.25, 0.5, 0.75].map((fx, i) => rot(-6, hexFill(k.ellipse([cx + fx * cw - 14 * u, cy + ch * 0.74, 28 * u, 28 * u], { fill: ['#e0245e', '#1da1f2', '#17bf63'][i], name: 'Mücevher' })))),
        K.head('{baslik}', [W * 0.06, py + ph + H * 0.04, W * 0.88, H * 0.11], { size: 80, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, py + ph + H * 0.15, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 24) Kaset
  T('ko10-kaset', {
    label: 'Kaset (nostalji)', desc: 'Büyük çizim kaset: etiket kısmında el yazısı başlık, iki makara, alt pencere; retro renkler', photos: 0,
    fields: [stilF('3D'), F('baslik', 'Etiket yazısı', 'Eski mahalle, yeni ev'), F('yan', 'Yan yazı', 'A YÜZÜ'), F('alt', 'Alt yazı', 'Çocukluğunuzun sokağında yeni yapılmış 2+1')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.86, ch = Math.min(cw * 0.64, H * 0.4), cx = (W - cw) / 2, cy = H * 0.14, ink = '#2a2420';
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#f2d0a4', fill2: '#e89f71', angle: 160, name: 'Zemin' })),
        shadow(hexFill(k.rect([cx, cy, cw, ch], { fill: '#2b2d33', radius: 24 * u, name: 'Kaset gövdesi' })), u, 50),
        [0, 1, 2, 3].map(i => hexFill(k.ellipse([cx + (i % 2 ? cw - 40 * u : 16 * u), cy + (i < 2 ? 16 * u : ch - 40 * u), 24 * u, 24 * u], { fill: '#5a5f68', name: 'Vida' }))),
        hexFill(k.rect([cx + cw * 0.07, cy + ch * 0.08, cw * 0.86, ch * 0.62], { fill: '#fbf3e4', radius: 12 * u, name: 'Etiket' })),
        K.lk.accent(k.rect([cx + cw * 0.07, cy + ch * 0.08, cw * 0.86, ch * 0.1], { fill: 'secondary', radius: 12 * u, name: 'Etiket şeridi' })),
        K.plain('{yan}', [cx + cw * 0.09, cy + ch * 0.08, cw * 0.3, ch * 0.1], { font: 'heading', w: 900, size: 22, tr: 100, align: 'left', color: 'on:secondary', key: 'yan', name: 'Yan yazı' }),
        hexFill(K.plain('{baslik}', [cx + cw * 0.1, cy + ch * 0.19, cw * 0.8, ch * 0.16], { font: 'script', size: 50, maxLines: 1, color: ink, key: 'baslik', name: 'Etiket yazısı' })),
        hexFill(k.rect([cx + cw * 0.25, cy + ch * 0.38, cw * 0.5, ch * 0.24], { fill: '#2b2d33', radius: ch * 0.12, name: 'Makara penceresi' })),
        [0.33, 0.67].map(f => [hexFill(k.ellipse([cx + cw * f - ch * 0.1, cy + ch * 0.4, ch * 0.2, ch * 0.2], { fill: '#fbf3e4', name: 'Makara' })), hexFill(k.ellipse([cx + cw * f - ch * 0.05, cy + ch * 0.45, ch * 0.1, ch * 0.1], { fill: '#2b2d33', name: 'Makara göbeği' }))]),
        hexFill(k.poly([[0.1, 0], [0.9, 0], [1, 1], [0, 1]], [cx + cw * 0.2, cy + ch * 0.76, cw * 0.6, ch * 0.24], { fill: '#3a3d44', name: 'Alt pencere' })),
        hexFill(K.plain('{alt}', [W * 0.08, cy + ch + H * 0.05, W * 0.84, H * 0.08], { font: 'heading', w: 800, size: 34, maxLines: 2, color: ink, key: 'alt', name: 'Alt yazı' })),
        hexFill(k.rect([0, H * 0.86, W, H * 0.14], { fill: '#2a2420', name: 'Alt bant' })),
        K.foot('split', { y: H * 0.885, h: 60 }));
    },
  }),

  // 25) Oyun kolu
  T('ko10-oyun-kolu', {
    label: 'Oyun kolu', desc: 'Büyük oyun kolu çizimi: yön tuşu, renkli düğmeler, ortada küçük ekran yazısı; oyun odası vurgusu', photos: 0,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Oyun odası dahil'), F('ekran', 'Ekran yazısı', 'BAŞLA'), F('alt', 'Alt yazı', 'Çatı katında 30 m² hobi ve oyun odası')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, gw = W * 0.86, gh = Math.min(gw * 0.52, H * 0.32), gx = (W - gw) / 2, gy = H * 0.24, d = gh * 0.2;
      return out(K.bg('spot', { y: 0.38 }),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.12], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        [0.02, 0.7].map(f => shadow(hexFill(k.ellipse([gx + gw * f, gy + gh * 0.2, gw * 0.28, gh * 0.95], { fill: '#2b2d33', name: 'Tutamak' })), u, 40)),
        shadow(hexFill(k.rect([gx + gw * 0.08, gy, gw * 0.84, gh * 0.8], { fill: '#2b2d33', radius: gh * 0.4, name: 'Gövde' })), u, 50),
        hexFill(k.rect([gx + gw * 0.14, gy + gh * 0.3, d * 2.6, d * 0.85], { fill: '#111214', radius: 6 * u, name: 'Yön tuşu' })),
        hexFill(k.rect([gx + gw * 0.14 + d * 0.88, gy + gh * 0.3 - d * 0.88, d * 0.85, d * 2.6], { fill: '#111214', radius: 6 * u, name: 'Yön tuşu' })),
        [[0.8, 0.22, '#ffcc00'], [0.86, 0.36, '#ff3b30'], [0.74, 0.36, '#34c759'], [0.8, 0.5, '#1da1f2']].map(([fx, fy, c]) => { const L = hexFill(k.ellipse([gx + gw * fx - d / 2, gy + gh * fy, d, d], { fill: c, name: 'Düğme' })); L.effects = [makeFx('glow', { size: Math.round(16 * u), opacity: 60, color: c })]; return L; }),
        K.lk.accent(k.rect([gx + gw * 0.38, gy + gh * 0.22, gw * 0.24, gh * 0.26], { fill: 'secondary', radius: 10 * u, name: 'Ekran' })),
        K.plain('{ekran}', [gx + gw * 0.38, gy + gh * 0.22, gw * 0.24, gh * 0.26], { font: 'Space Mono', w: 700, size: 30, color: 'on:secondary', key: 'ekran', name: 'Ekran yazısı' }),
        [0.42, 0.52].map(f => hexFill(k.rect([gx + gw * f, gy + gh * 0.58, gw * 0.06, gh * 0.05], { fill: '#5a5f68', radius: 4 * u, name: 'Seç düğmesi' }))),
        K.text('{alt}', [W * 0.08, gy + gh * 1.2 + H * 0.04, W * 0.84, H * 0.07], { size: 32, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 26) Şişede mesaj
  T('ko10-sise-mesaj', {
    label: 'Şişede mesaj', desc: 'Dalgaların üstünde yüzen cam şişe, içinde dürülmüş mektup; denizden gelen mesaj yazısı', photos: 0,
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Denizden bir mesaj'), F('baslik', 'Başlık', 'Yazlığınız sizi bekliyor'), F('alt', 'Alt yazı', 'Plaja 100 m, bahçeli 2+1 · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = Math.min(W * 0.6, H * 0.36), bh = bw * 0.34, bx = (W - bw) / 2, by = H * 0.5, wave = (y, c, ph, n) => { const pts = []; for (let i = 0; i <= 24; i++) pts.push([i / 24, 0.3 + Math.sin(i / 24 * Math.PI * 4 + ph) * 0.3]); pts.push([1, 1], [0, 1]); return hexFill(k.poly(pts, [0, y, W, H - y], { fill: c, name: n })); };
      return out(hexFill(k.rect([0, 0, W, H], { fill: '#ffd8a8', fill2: '#ff9e7a', angle: 180, name: 'Gökyüzü' })),
        hexFill(k.ellipse([W * 0.62, H * 0.18, W * 0.22, W * 0.22], { fill: '#fff3d6', name: 'Güneş' })),
        wave(H * 0.52, '#3aa6c4', 0, 'Arka dalga'),
        rot(-14, shadow(hexFill(k.rect([bx, by, bw * 0.78, bh], { fill: '#bfe9e3@0.75', stroke: '#ffffff@0.7', sw: 4 * u, radius: bh / 2, name: 'Şişe' })), u, 30)),
        rot(-14, hexFill(k.rect([bx + bw * 0.74, by + bh * 0.3, bw * 0.2, bh * 0.4], { fill: '#bfe9e3@0.75', stroke: '#ffffff@0.7', sw: 4 * u, radius: 6 * u, name: 'Şişe boynu' }))),
        rot(-14, hexFill(k.rect([bx + bw * 0.92, by + bh * 0.28, bw * 0.08, bh * 0.44], { fill: '#8b5e3c', radius: 4 * u, name: 'Mantar' }))),
        rot(-14, K.lk.accent(k.rect([bx + bw * 0.12, by + bh * 0.22, bw * 0.5, bh * 0.56], { fill: 'secondary', radius: bh * 0.2, name: 'Mektup rulosu' }))),
        wave(H * 0.6, '#0f3f57', 1.6, 'Ön dalga'),
        hexFill(k.rect([0, H * 0.67, W, H * 0.33], { fill: '#0f3f57', name: 'Deniz' })),
        hexFill(K.plain('{ust}', [W * 0.08, H * 0.06, W * 0.84, H * 0.07], { font: 'script', size: 66, color: '#7a3b2e', key: 'ust', name: 'Üst yazı' })),
        K.head('{baslik}', [W * 0.06, H * 0.69, W * 0.88, H * 0.1], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.79, W * 0.84, H * 0.05], { size: 28, w: 700, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 27) İmza satırı
  T('ko10-imza-satiri', {
    label: 'Sözleşme imzası', desc: 'Sözleşme kâğıdı köşesi, el yazısı imza çizgisi, dolma kalem, "imzalar atıldı" kutlaması', photos: 0,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'İmzalar atıldı!'), F('imza', 'İmza yazısı', 'Mutlu Aile'), F('alt', 'Alt yazı', 'Yeni ev sahiplerimize hayırlı olsun')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.9, px = (W - pw) / 2, py = H * 0.3, ph = H * 0.42, ink = '#1d2b4f', lines = [];
      for (let i = 0; i < 6; i++) lines.push(hexFill(k.rect([px + pw * 0.06, py + ph * (0.08 + i * 0.07), pw * (0.84 - (i === 5 ? 0.3 : 0)), 6 * u], { fill: '#d9dbe0', radius: 3 * u, name: 'Madde satırı' })));
      return out(K.bg('spot', { y: 0.2 }),
        K.head('{baslik}', [W * 0.06, H * 0.07, W * 0.88, H * 0.13], { size: 96, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        rot(-3, shadow(hexFill(k.rect([px, py, pw, ph], { fill: '#ffffff', name: 'Sözleşme' })), u, 40)),
        lines.map(L => rot(-3, L)),
        rot(-3, hexFill(k.rect([px + pw * 0.06, py + ph * 0.78, pw * 0.5, 3 * u], { fill: '#1b1d22', name: 'İmza çizgisi' }))),
        rot(-3, hexFill(K.plain('İmza', [px + pw * 0.06, py + ph * 0.8, pw * 0.3, ph * 0.08], { size: 18, align: 'left', color: '#8a8f99', name: 'İmza etiketi' }))),
        rot(-3, hexFill(K.plain('{imza}', [px + pw * 0.06, py + ph * 0.6, pw * 0.5, ph * 0.18], { font: 'script', size: 66, align: 'left', color: ink, key: 'imza', name: 'İmza' }))),
        rot(-3, K.lk.accent(k.ellipse([px + pw * 0.68, py + ph * 0.58, pw * 0.24, pw * 0.24], { stroke: 'secondary', sw: 6 * u, name: 'Mühür halkası' }))),
        rot(-3, K.icon('onay', [px + pw * 0.74, py + ph * 0.58 + pw * 0.06, pw * 0.12, pw * 0.12], { name: 'Mühür onayı' })),
        rot(-40, shadow(hexFill(k.rect([px + pw * 0.48, py + ph * 0.42, pw * 0.08, pw * 0.48], { fill: '#1b1d22', radius: 14 * u, name: 'Dolma kalem' })), u, 40)),
        rot(-40, hexFill(k.rect([px + pw * 0.48, py + ph * 0.42, pw * 0.08, pw * 0.08], { fill: '#d4af37', radius: 6 * u, name: 'Kalem başı' }))),
        K.text('{alt}', [W * 0.08, py + ph + H * 0.04, W * 0.84, H * 0.05], { size: 30, w: 700, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 28) Sokak tabelası
  T('ko10-sokak-tabelasi', {
    label: 'Mavi sokak tabelası', desc: 'Tam fotoğraf üstünde duvara çakılı mavi sokak levhası ve kapı numarası plakası', photos: 1,
    fields: [stilF('Krom'), F('sokak', 'Sokak adı', 'Mutluluk Sokağı'), F('no', 'Kapı no', '5'), F('baslik', 'Başlık', 'Yeni adresiniz burası'), F('alt', 'Alt yazı', 'Sakin sokakta, köşe başı 3+1')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = W * 0.7, sh = Math.min(sw * 0.24, H * 0.12), sx = W * 0.06, sy = H * 0.08, blue = '#1d4e9e';
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, H * 0.5, W, H * 0.5], { fill: 'dark@0', fill2: 'dark@0.85', angle: 180, name: 'Koyu geçiş' }),
        shadow(hexFill(k.rect([sx, sy, sw, sh], { fill: blue, stroke: '#ffffff', sw: 6 * u, radius: 10 * u, name: 'Sokak levhası' })), u, 50),
        hexFill(k.rect([sx + 14 * u, sy + 14 * u, sw - 28 * u, sh - 28 * u], { stroke: '#ffffff', sw: 2 * u, radius: 6 * u, name: 'İç çizgi' })),
        hexFill(K.plain('{sokak}', [sx + sw * 0.05, sy, sw * 0.9, sh], { font: 'heading', w: 800, size: 54, color: '#ffffff', key: 'sokak', name: 'Sokak adı' })),
        shadow(hexFill(k.rect([sx + sw + W * 0.04, sy, sh * 1.1, sh], { fill: blue, stroke: '#ffffff', sw: 6 * u, radius: 10 * u, name: 'Kapı no plakası' })), u, 50),
        hexFill(K.plain('{no}', [sx + sw + W * 0.04, sy, sh * 1.1, sh], { font: 'heading', w: 900, size: 60, color: '#ffffff', key: 'no', name: 'Kapı no' })),
        K.head('{baslik}', [W * 0.06, H * 0.6, W * 0.88, H * 0.12], { size: 74, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.4, H * 0.725, W * 0.2, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.text('{alt}', [W * 0.08, H * 0.74, W * 0.84, H * 0.05], { size: 30, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 29) Otoyol tabelası
  T('ko10-otoyol-tabelasi', {
    label: 'Otoyol yön tabelası', desc: 'Yeşil otoyol tabelası: çıkış numarası, yön oku, varış yeri ve mesafe; direkler ve yol', photos: 0,
    fields: [stilF('3D'), F('cikis', 'Çıkış etiketi', 'ÇIKIŞ 12'), F('baslik', 'Tabela yazısı', 'Yeni Eviniz'), F('mesafe', 'Mesafe', '2 km'), F('alt', 'Alt yazı', 'Çevre yoluna 2 dakika, şehir merkezine 10 dakika')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = W * 0.86, sh = Math.min(sw * 0.5, H * 0.28), sx = (W - sw) / 2, sy = H * 0.1, g = '#0b6e3b', gy = H * 0.58;
      return out(hexFill(k.rect([0, 0, W, gy], { fill: '#9fc8e8', fill2: '#e2f0fa', angle: 180, name: 'Gökyüzü' })),
        hexFill(k.rect([0, gy, W, H - gy], { fill: '#4a4d52', name: 'Yol' })),
        [0.06, 0.92].map(f => hexFill(k.rect([W * f, gy, W * 0.02, H * 0.84 - gy], { fill: '#f2f2f2', name: 'Yol kenar çizgisi' }))),
        [0.2, 0.8].map(f => hexFill(k.rect([sx + sw * f - 10 * u, sy + sh, 20 * u, gy - sy - sh], { fill: '#8a919c', name: 'Direk' }))),
        shadow(hexFill(k.rect([sx, sy, sw, sh], { fill: g, stroke: '#ffffff', sw: 6 * u, radius: 16 * u, name: 'Tabela' })), u, 45),
        K.lk.accent(k.rect([sx + sw * 0.62, sy - sh * 0.16, sw * 0.32, sh * 0.2], { fill: 'secondary', stroke: '#ffffff', sw: 4 * u, radius: 8 * u, name: 'Çıkış etiketi' })),
        K.plain('{cikis}', [sx + sw * 0.62, sy - sh * 0.16, sw * 0.32, sh * 0.2], { font: 'heading', w: 900, size: 26, color: 'on:secondary', key: 'cikis', name: 'Çıkış etiketi yazısı' }),
        hexFill(K.plain('{baslik}', [sx + sw * 0.06, sy + sh * 0.18, sw * 0.6, sh * 0.34], { font: 'heading', w: 800, size: 64, maxLines: 1, align: 'left', color: '#ffffff', key: 'baslik', name: 'Tabela yazısı' })),
        hexFill(K.plain('{mesafe}', [sx + sw * 0.06, sy + sh * 0.54, sw * 0.5, sh * 0.28], { font: 'heading', w: 700, size: 52, align: 'left', color: '#ffffff', key: 'mesafe', name: 'Mesafe' })),
        hexFill(k.poly([[0, 0.35], [0.55, 0.35], [0.55, 0], [1, 0.5], [0.55, 1], [0.55, 0.65], [0, 0.65]], [sx + sw * 0.68, sy + sh * 0.3, sw * 0.26, sh * 0.48], { fill: '#ffffff', name: 'Yön oku' })),
        K.head('{alt}', [W * 0.06, gy + H * 0.04, W * 0.88, H * 0.14], { size: 50, maxLines: 3, upper: false, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 30) Plaka
  T('ko10-plaka', {
    label: 'Araç plakası', desc: 'Beyaz araç plakası: solda mavi şerit, büyük karakterler; arkada araç arkası ve garaj yazısı', photos: 0,
    fields: [stilF('Krom'), F('plaka', 'Plaka yazısı', '45 EV 2027'), F('baslik', 'Başlık', 'Garajı da sizin'), F('alt', 'Alt yazı', 'Kapalı otoparklı, iki araçlık garajlı villa')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.84, ph = pw * 0.22, px = (W - pw) / 2, py = H * 0.38, cw = W * 0.96, ch = H * 0.36;
      return out(K.bg('grad', { angle: 180 }),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.12], { size: 90, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        hexFill(k.rect([(W - cw) / 2, H * 0.24, cw, ch], { fill: '#c0392b', fill2: '#8e1f14', angle: 180, radius: 60 * u, name: 'Araç arkası' })),
        [0.06, 0.78].map(f => hexFill(k.rect([(W - cw) / 2 + cw * f, H * 0.29, cw * 0.16, ch * 0.16], { fill: '#ff6b5e', radius: 12 * u, name: 'Stop lambası' }))),
        hexFill(k.rect([(W - cw) / 2 + cw * 0.1, H * 0.24 + ch * 0.82, cw * 0.8, ch * 0.18], { fill: '#2b2d33', radius: 20 * u, name: 'Tampon' })),
        shadow(hexFill(k.rect([px, py, pw, ph], { fill: '#ffffff', stroke: '#1b1d22', sw: 6 * u, radius: 14 * u, name: 'Plaka' })), u, 45),
        hexFill(k.rect([px + 6 * u, py + 6 * u, pw * 0.09, ph - 12 * u], { fill: '#1d4e9e', radius: 8 * u, name: 'Mavi şerit' })),
        hexFill(K.plain('TR', [px + 6 * u, py + ph * 0.55, pw * 0.09, ph * 0.35], { font: 'heading', w: 800, size: 22, color: '#ffffff', name: 'Ülke kodu' })),
        hexFill(K.plain('{plaka}', [px + pw * 0.11, py, pw * 0.86, ph], { font: 'heading', w: 900, size: 100, tr: 40, color: '#111111', key: 'plaka', name: 'Plaka yazısı' })),
        K.lk.accent(k.rect([W * 0.3, H * 0.65, W * 0.4, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.text('{alt}', [W * 0.08, H * 0.67, W * 0.84, H * 0.07], { size: 32, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
  // 31) Kredi kartı
  T('ko10-kredi-karti', {
    label: 'Kredi kartı', desc: 'Eğik duran parlak kart: çip, temassız işareti, kart üstünde taksit yazısı; arkada ikinci kart', photos: 0,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Peşin fiyatına 12 taksit'), F('kart', 'Kart üstü yazı', '12 TAKSİT'), F('alt', 'Alt yazı', 'Eşya ve tadilat paketinde tüm kartlara')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.74, ch = cw * 0.63, cx = (W - cw) / 2, cy = H * 0.26;
      return out(K.bg('spot', { y: 0.38 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.15], { size: 76, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        rot(12, shadow(hexFill(k.rect([cx + W * 0.06, cy - H * 0.02, cw, ch], { fill: '#2b2d33', fill2: '#4a4e58', angle: 135, radius: 30 * u, name: 'Arka kart' })), u, 40)),
        rot(-8, shadow(k.rect([cx, cy, cw, ch], { fill: 'primary', fill2: 'dark', angle: 135, radius: 30 * u, name: 'Kart' }), u, 55)),
        rot(-8, hexFill(k.rect([cx + cw * 0.08, cy + ch * 0.3, cw * 0.15, ch * 0.22], { fill: '#d4af37', radius: 8 * u, name: 'Çip' }))),
        rot(-8, K.icon('wifi', [cx + cw * 0.27, cy + ch * 0.32, cw * 0.09, cw * 0.09], { fill: 'light', name: 'Temassız' })),
        rot(-8, K.head('{kart}', [cx + cw * 0.08, cy + ch * 0.58, cw * 0.84, ch * 0.18], { size: 48, maxLines: 1, tr: 80, align: 'left', key: 'kart', name: 'Kart üstü yazı' })),
        rot(-8, K.plain('{firma}', [cx + cw * 0.08, cy + ch * 0.8, cw * 0.6, ch * 0.1], { font: 'heading', w: 700, size: 20, tr: 100, upper: true, align: 'left', color: 'light@0.8', name: 'Kart sahibi' })),
        rot(-8, K.lk.accent(k.ellipse([cx + cw * 0.72, cy + ch * 0.74, cw * 0.12, cw * 0.12], { fill: 'secondary', name: 'Daire' }))),
        rot(-8, k.ellipse([cx + cw * 0.8, cy + ch * 0.74, cw * 0.12, cw * 0.12], { fill: 'light@0.6', name: 'Daire' })),
        K.text('{alt}', [W * 0.08, cy + ch + H * 0.1, W * 0.84, H * 0.07], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 32) Alışveriş çantası
  T('ko10-alisveris-cantasi', {
    label: 'Alışveriş çantası', desc: 'Kâğıt alışveriş çantası, ip saplar, ön yüzde logo ve kampanya; yanında küçük çanta', photos: 0,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Yeni sezon geldi'), F('canta', 'Çanta yazısı', '%30'), F('alt', 'Alt yazı', 'Tüm vitrin ürünlerinde hafta sonuna kadar')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = Math.min(W * 0.5, H * 0.32), bh = bw * 1.15, bx = W * 0.14, by = H * 0.3, sw2 = bw * 0.6, sh2 = sw2 * 1.15, sx2 = bx + bw * 0.86, sy2 = by + bh - sh2;
      const handle = (x, w, y) => hexFill(k.rect([x + w * 0.28, y - w * 0.26, w * 0.44, w * 0.4], { stroke: '#7a5a34', sw: 8 * u, radius: w * 0.2, name: 'Sap' }));
      return out(K.bg('spot', { y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 84, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        handle(bx, bw, by), shadow(hexFill(k.rect([bx, by, bw, bh], { fill: '#d8b98a', name: 'Çanta' })), u, 50),
        hexFill(k.rect([bx, by, bw, bh * 0.08], { fill: '#c9a873', name: 'Çanta kıvrımı' })),
        K.lk.accent(k.ellipse([bx + bw * 0.18, by + bh * 0.2, bw * 0.64, bw * 0.64], { fill: 'secondary', name: 'Etiket dairesi' })),
        K.plain('{canta}', [bx + bw * 0.18, by + bh * 0.2, bw * 0.64, bw * 0.64], { font: 'heading', w: 900, size: 90, color: 'on:secondary', key: 'canta', name: 'Çanta yazısı' }),
        k.logo([bx + bw * 0.15, by + bh * 0.8, bw * 0.7, bh * 0.12], 'light', { align: 'c' }),
        handle(sx2, sw2, sy2), shadow(k.rect([sx2, sy2, sw2, sh2], { fill: 'primary', name: 'Küçük çanta' }), u, 40),
        K.icon('etiket', [sx2 + sw2 * 0.3, sy2 + sh2 * 0.3, sw2 * 0.4, sw2 * 0.4], { fill: 'light', name: 'Etiket ikonu' }),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.05, W * 0.84, H * 0.06], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 33) Kupa bardak
  T('ko10-kupa-bardak', {
    label: 'Logolu kupa', desc: 'Buharı tüten büyük kupa: üstünde logo bandı; tabak, kahve çekirdekleri, sohbet daveti', photos: 0,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Kahveler bizden'), F('alt', 'Alt yazı', 'Ofisimize uğrayın, ilanları birlikte inceleyelim'), F('kupa', 'Kupa yazısı', 'Merhaba!')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, mw = Math.min(W * 0.46, H * 0.3), mh = mw * 1.05, mx = (W - mw) / 2 - mw * 0.1, my = H * 0.3;
      const steam = [0.3, 0.5, 0.7].map(f => { const pts = []; for (let i = 0; i <= 12; i++) pts.push([0.5 + Math.sin(i / 12 * Math.PI * 2) * 0.5, i / 12]); return hexFill(k.poly(pts, [mx + mw * f - mw * 0.05, my - mh * 0.5, mw * 0.1, mh * 0.4], { stroke: '#ffffff@0.55', sw: 5 * u, name: 'Buhar' })); });
      return out(K.bg('spot', { y: 0.45 }), steam,
        hexFill(k.ellipse([mx - mw * 0.2, my + mh * 0.9, mw * 1.6, mh * 0.24], { fill: '#e9e4da', name: 'Tabak' })),
        hexFill(k.rect([mx + mw * 0.82, my + mh * 0.2, mw * 0.34, mh * 0.46], { stroke: '#f4f1ea', sw: mw * 0.08, radius: mw * 0.16, name: 'Kulp' })),
        shadow(hexFill(k.rect([mx, my, mw, mh], { fill: '#f4f1ea', radius: 18 * u, name: 'Kupa' })), u, 45),
        K.lk.accent(k.rect([mx, my + mh * 0.3, mw, mh * 0.4], { fill: 'secondary', name: 'Kupa bandı' })),
        K.plain('{kupa}', [mx + mw * 0.06, my + mh * 0.3, mw * 0.88, mh * 0.4], { font: 'script', size: 50, color: 'on:secondary', key: 'kupa', name: 'Kupa yazısı' }),
        hexFill(k.ellipse([mx, my - mh * 0.04, mw, mh * 0.1], { fill: '#5a3a22', stroke: '#f4f1ea', sw: 6 * u, name: 'Kahve' })),
        [[0.12, 0.8], [0.84, 0.86], [0.9, 0.7]].map(([x, y]) => rot(30, hexFill(k.ellipse([W * x, H * y, 30 * u, 44 * u], { fill: '#5a3a22', name: 'Çekirdek' })))),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.12], { size: 84, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, my + mh * 1.2 + H * 0.03, W * 0.84, H * 0.07], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 34) Tişört
  T('ko10-tisort', {
    label: 'Logolu tişört', desc: 'Askıda logolu tişört çizimi, göğüste yazı; ekip alımı ya da kampanya duyurusu', photos: 0,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Ekibimize katılın'), F('gogus', 'Tişört yazısı', 'EKİP'), F('alt', 'Alt yazı', 'Emlak danışmanı arıyoruz · Başvuru: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tw = Math.min(W * 0.64, H * 0.4), th = tw * 1.05, tx = (W - tw) / 2, ty = H * 0.24, TS = [[0.32, 0], [0.42, 0.06], [0.58, 0.06], [0.68, 0], [1, 0.16], [0.88, 0.36], [0.78, 0.3], [0.78, 1], [0.22, 1], [0.22, 0.3], [0.12, 0.36], [0, 0.16]];
      return out(K.bg('spot', { y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 80, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        hexFill(k.rect([W / 2 - 3 * u, ty - H * 0.06, 6 * u, H * 0.05], { fill: '#c9ccd2', name: 'Askı çubuğu' })),
        hexFill(k.poly([[0.5, 0], [1, 1], [0, 1]], [tx + tw * 0.2, ty - H * 0.02, tw * 0.6, H * 0.04], { stroke: '#c9ccd2', sw: 5 * u, name: 'Askı' })),
        shadow(k.poly(TS, [tx, ty, tw, th], { fill: 'primary', name: 'Tişört' }), u, 50),
        hexFill(k.poly([[0.42, 0.06], [0.58, 0.06], [0.5, 0.12]], [tx, ty, tw, th], { fill: '#000000@0.25', name: 'Yaka' })),
        K.head('{gogus}', [tx + tw * 0.26, ty + th * 0.3, tw * 0.48, th * 0.22], { size: 80, maxLines: 1, tr: 60, key: 'gogus', name: 'Tişört yazısı' }),
        K.lk.accent(k.rect([tx + tw * 0.3, ty + th * 0.53, tw * 0.4, 5 * u], { fill: 'secondary', name: 'Göğüs çizgisi' })),
        k.logo([tx + tw * 0.3, ty + th * 0.56, tw * 0.4, th * 0.14], 'primary', { align: 'c' }),
        K.text('{alt}', [W * 0.08, ty + th + H * 0.04, W * 0.84, H * 0.07], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 35) Katlanmış harita
  T('ko10-katlanmis-harita', {
    label: 'Katlanmış kâğıt harita', desc: 'Üç kat katlanmış kâğıt harita: yollar, yeşil alanlar, nehir; üstte iğne ve konum kartı', photos: 0,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Konum her şeydir'), F('yerAdi', 'İğne etiketi', 'Defne Evleri'), F('alt', 'Alt yazı', 'Okul, park ve çarşı yürüme mesafesinde')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, mw = W * 0.86, mh = Math.min(mw * 0.8, H * 0.5), mx = (W - mw) / 2, my = H * 0.2, pw = mw / 3;
      const panel = i => hexFill(k.poly(i % 2 ? [[0, 0.04], [1, 0], [1, 1], [0, 0.96]] : [[0, 0], [1, 0.04], [1, 0.96], [0, 1]], [mx + i * pw, my, pw, mh], { fill: i % 2 ? '#ece6d6' : '#f6f1e4', name: (i + 1) + '. kat' }));
      return out(K.bg('grad', { angle: 160 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 80, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        shadow(hexFill(k.rect([mx, my, mw, mh], { fill: '#f6f1e4', name: 'Harita gölgesi' })), u, 45),
        [0, 1, 2].map(panel),
        hexFill(k.ellipse([mx + mw * 0.06, my + mh * 0.1, mw * 0.24, mh * 0.28], { fill: '#b7d9a8', name: 'Park' })),
        hexFill(k.ellipse([mx + mw * 0.68, my + mh * 0.62, mw * 0.24, mh * 0.26], { fill: '#b7d9a8', name: 'Park' })),
        hexFill(k.poly([[0, 0.7], [0.3, 0.55], [0.6, 0.75], [1, 0.5], [1, 0.6], [0.6, 0.85], [0.3, 0.65], [0, 0.8]], [mx, my, mw, mh], { fill: '#9fc9e8', name: 'Nehir' })),
        hexFill(k.rect([mx, my + mh * 0.38, mw, 14 * u], { fill: '#ffffff', stroke: '#d9cfb8', sw: 2 * u, name: 'Cadde' })),
        hexFill(k.rect([mx + mw * 0.45, my, 14 * u, mh], { fill: '#ffffff', stroke: '#d9cfb8', sw: 2 * u, name: 'Cadde' })),
        hexFill(k.rect([mx + mw * 0.2, my, 8 * u, mh], { fill: '#ffffff', name: 'Sokak' })), hexFill(k.rect([mx, my + mh * 0.18, mw, 8 * u], { fill: '#ffffff', name: 'Sokak' })),
        K.icon('konum', [mx + mw * 0.45 - 50 * u, my + mh * 0.38 - 110 * u, 100 * u, 100 * u], { name: 'İğne' }),
        shadow(K.lk.accent(k.rect([mx + mw * 0.53, my + mh * 0.2, mw * 0.4, mh * 0.13], { fill: 'secondary', radius: 12 * u, name: 'Konum kartı' })), u, 30),
        K.plain('{yerAdi}', [mx + mw * 0.53, my + mh * 0.2, mw * 0.4, mh * 0.13], { font: 'heading', w: 900, size: 30, color: 'on:secondary', key: 'yerAdi', name: 'İğne etiketi' }),
        K.text('{alt}', [W * 0.08, my + mh + H * 0.04, W * 0.84, H * 0.06], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 36) Mikrofon
  T('ko10-mikrofon', {
    label: 'Podcast mikrofonu', desc: 'Stüdyo mikrofonu ve ayağı, ses dalgası çubukları, bölüm numarası ve yayın başlığı', photos: 0,
    fields: [stilF('Neon'), F('bolum', 'Bölüm', 'BÖLÜM 07'), F('baslik', 'Başlık', 'Emlak sohbetleri'), F('alt', 'Alt yazı', 'Bu hafta: kira artışları ve haklarınız'), F('canli', 'Rozet', 'YAYINDA')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, mw = Math.min(W * 0.26, H * 0.17), mh = mw * 1.7, mx = W * 0.12, my = H * 0.18, bars = [];
      for (let i = 0; i < 12; i++) { const h = H * (0.03 + Math.abs(Math.sin(i * 1.3)) * 0.09); bars.push(K.lk.accent(k.rect([W * 0.5 + i * W * 0.036, H * 0.42 - h / 2, W * 0.02, h], { fill: 'secondary', radius: 6 * u, name: 'Ses çubuğu' }))); }
      const grill = []; for (let r = 0; r < 6; r++) grill.push(hexFill(k.rect([mx + mw * 0.15, my + mh * (0.1 + r * 0.1), mw * 0.7, 4 * u], { fill: '#1b1d22', name: 'Izgara' })));
      return out(K.bg('spot', { x: 0.3 }),
        hexFill(k.rect([mx + mw / 2 - 8 * u, my + mh, 16 * u, H * 0.18], { fill: '#5a5f68', name: 'Ayak' })),
        hexFill(k.rect([mx + mw * 0.1, my + mh + H * 0.18, mw * 0.8, 16 * u], { fill: '#5a5f68', radius: 8 * u, name: 'Taban' })),
        hexFill(k.rect([mx - mw * 0.1, my + mh * 0.45, mw * 1.2, mh * 0.5], { stroke: '#8a8f99', sw: 8 * u, radius: mw * 0.6, name: 'Askı halkası' })),
        shadow(hexFill(k.rect([mx, my, mw, mh * 0.8], { fill: '#c7cbd2', fill2: '#8a8f99', angle: 90, radius: mw / 2, name: 'Mikrofon başlığı' })), u, 50), grill,
        bars,
        K.lk.accent(k.rect([W * 0.5, H * 0.18, W * 0.24, H * 0.05], { fill: 'secondary', radius: H * 0.025, name: 'Rozet' })),
        K.plain('● {canli}', [W * 0.5, H * 0.18, W * 0.24, H * 0.05], { font: 'heading', w: 900, size: 22, tr: 100, color: 'on:secondary', key: 'canli', name: 'Rozet yazısı' }),
        K.plain('{bolum}', [W * 0.5, H * 0.25, W * 0.44, H * 0.05], { font: 'Space Mono', w: 700, size: 26, align: 'left', key: 'bolum', name: 'Bölüm' }),
        K.head('{baslik}', [W * 0.06, H * 0.6, W * 0.88, H * 0.12], { size: 84, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.72, W * 0.84, H * 0.06], { size: 30, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 37) Fotoğraf makinesi
  T('ko10-fotograf-makinesi', {
    label: 'Fotoğraf makinesi', desc: 'Retro fotoğraf makinesi gövdesi, büyük objektifin içinde fotoğraf, flaş ve deklanşör', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Profesyonel çekim hediye'), F('alt', 'Alt yazı', 'Portföyümüze eklenen her eve drone ve iç mekân çekimi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.86, ch = Math.min(cw * 0.66, H * 0.42), cx = (W - cw) / 2, cy = H * 0.2, d = ch * 0.78, lx = W / 2 - d / 2, ly = cy + ch * 0.14;
      return out(K.bg('spot', { y: 0.4 }),
        hexFill(k.rect([cx + cw * 0.12, cy - ch * 0.12, cw * 0.22, ch * 0.16], { fill: '#2b2d33', radius: 10 * u, name: 'Flaş yuvası' })),
        hexFill(k.rect([cx + cw * 0.15, cy - ch * 0.09, cw * 0.16, ch * 0.08], { fill: '#f4f4f4', radius: 6 * u, name: 'Flaş' })),
        K.lk.accent(k.rect([cx + cw * 0.74, cy - ch * 0.08, cw * 0.12, ch * 0.1], { fill: 'secondary', radius: 10 * u, name: 'Deklanşör' })),
        shadow(hexFill(k.rect([cx, cy, cw, ch], { fill: '#2b2d33', radius: 30 * u, name: 'Gövde' })), u, 55),
        hexFill(k.rect([cx, cy + ch * 0.2, cw, ch * 0.6], { fill: '#8b5e3c', name: 'Deri kaplama' })),
        hexFill(k.ellipse([lx - d * 0.12, ly - d * 0.12, d * 1.24, d * 1.24], { fill: '#c7cbd2', name: 'Objektif halkası' })),
        hexFill(k.ellipse([lx - d * 0.05, ly - d * 0.05, d * 1.1, d * 1.1], { fill: '#111214', name: 'Objektif' })),
        k.photo('foto1', [lx, ly, d, d], { radius: d / 2, name: 'Fotoğraf' }),
        hexFill(k.ellipse([lx + d * 0.18, ly + d * 0.14, d * 0.18, d * 0.12], { fill: '#ffffff@0.45', name: 'Yansıma' })),
        hexFill(k.rect([cx + cw * 0.06, cy + ch * 0.06, cw * 0.1, ch * 0.08], { fill: '#111214', radius: 6 * u, name: 'Vizör' })),
        K.head('{baslik}', [W * 0.06, cy + ch + H * 0.05, W * 0.88, H * 0.12], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + ch + H * 0.17, W * 0.84, H * 0.06], { size: 28, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 38) Saksıda fidan
  T('ko10-saksi-bitki', {
    label: 'Büyüyen fidan', desc: 'Saksıda büyüyen fidan, yapraklar ve büyüme oku; yatırımın büyümesi mesajı', photos: 0,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Yatırımınız büyüsün'), F('oran', 'Artış etiketi', '+%38'), F('alt', 'Alt yazı', 'Bölgede son bir yılda konut değeri artışı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = Math.min(W * 0.36, H * 0.22), ph = pw * 0.8, px = W * 0.12, py = H * 0.6 - ph, sx = px + pw / 2;
      const leaf = (x, y, s, r) => rot(r, hexFill(k.ellipse([x - s * 0.25, y - s / 2, s * 0.5, s], { fill: '#6fae5b', name: 'Yaprak' })));
      return out(K.bg('spot', { x: 0.3, y: 0.45 }),
        hexFill(k.rect([sx - 5 * u, py - H * 0.28, 10 * u, H * 0.28], { fill: '#4f7a3a', name: 'Gövde' })),
        leaf(sx - pw * 0.25, py - H * 0.08, pw * 0.5, -50), leaf(sx + pw * 0.25, py - H * 0.13, pw * 0.5, 50), leaf(sx - pw * 0.22, py - H * 0.2, pw * 0.42, -40), leaf(sx + pw * 0.2, py - H * 0.26, pw * 0.4, 40), leaf(sx, py - H * 0.3, pw * 0.36, 0),
        shadow(hexFill(k.poly([[0, 0], [1, 0], [0.86, 1], [0.14, 1]], [px, py, pw, ph], { fill: '#c0603e', name: 'Saksı' })), u, 40),
        hexFill(k.rect([px - pw * 0.04, py, pw * 1.08, ph * 0.18], { fill: '#a84f31', radius: 6 * u, name: 'Saksı ağzı' })),
        K.lk.accent(k.poly([[0, 0.85], [0.6, 0.35], [0.75, 0.5], [1, 0], [0.92, 0.42], [0.78, 0.2], [0.62, 0.55], [0.08, 1]], [W * 0.5, H * 0.24, W * 0.42, H * 0.22], { fill: 'secondary', name: 'Büyüme oku' })),
        K.head('{oran}', [W * 0.5, H * 0.47, W * 0.44, H * 0.1], { size: 110, maxLines: 1, align: 'left', key: 'oran', name: 'Artış etiketi' }),
        K.head('{baslik}', [W * 0.06, H * 0.64, W * 0.88, H * 0.11], { size: 76, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.75, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 39) Posta kutusu
  T('ko10-posta-kutusu', {
    label: 'Posta kutusu', desc: 'Direğe takılı kemerli posta kutusu, bayrağı kalkık, içinden çıkan zarf; yeni ilan bildirimi', photos: 0,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'Yeni ilanlar kutunuzda'), F('zarf', 'Zarf yazısı', 'Size özel 3 ilan'), F('alt', 'Alt yazı', 'Aradığınız evi tarif edin, uygun ilanları size gönderelim')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = Math.min(W * 0.56, H * 0.34), bh = bw * 0.62, bx = W * 0.1, by = H * 0.3;
      return out(K.bg('spot', { x: 0.35 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.14], { size: 74, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        hexFill(k.rect([bx + bw * 0.42, by + bh, bw * 0.12, H * 0.68 - by - bh], { fill: '#6b4a2e', name: 'Direk' })),
        hexFill(k.rect([bx + bw * 0.88, by - bh * 0.4, 12 * u, bh * 0.6], { fill: '#5a5f68', name: 'Bayrak sapı' })),
        K.lk.accent(k.rect([bx + bw * 0.88, by - bh * 0.4, bw * 0.2, bh * 0.2], { fill: 'secondary', name: 'Bayrak' })),
        shadow(k.rect([bx, by, bw, bh], { fill: 'primary', radius: bh * 0.5, name: 'Posta kutusu' }), u, 50),
        hexFill(k.rect([bx, by + bh * 0.5, bw, bh * 0.5], { fill: '#000000@0.15', name: 'Gölge' })),
        rot(-12, shadow(hexFill(k.rect([bx + bw * 0.5, by - bh * 0.05, bw * 0.62, bh * 0.62], { fill: '#fbfaf6', name: 'Zarf' })), u, 35)),
        rot(-12, hexFill(k.poly([[0, 0], [0.5, 0.55], [1, 0]], [bx + bw * 0.5, by - bh * 0.05, bw * 0.62, bh * 0.4], { fill: '#e8e3d6', stroke: '#c9c2b0', sw: 2 * u, name: 'Zarf kapağı' }))),
        rot(-12, hexFill(K.plain('{zarf}', [bx + bw * 0.52, by + bh * 0.28, bw * 0.58, bh * 0.26], { font: 'script', size: 32, maxLines: 2, color: '#2a3550', key: 'zarf', name: 'Zarf yazısı' }))),
        K.text('{alt}', [W * 0.08, H * 0.7, W * 0.84, H * 0.08], { size: 30, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 40) Dönme dolap
  T('ko10-donme-dolap', {
    label: 'Dönme dolap', desc: 'Lunapark dönme dolabı: tekerlek, kollar, renkli kabinler, ortada daire fotoğraf; eğlenceli duyuru', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Hafta sonu şenliği'), F('alt', 'Alt yazı', 'Açık evde çocuklara pamuk şeker ve balon')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, R = Math.min(W * 0.36, H * 0.24), cx = W / 2, cy = H * 0.34, n = 8, cols = ['#ff5a5f', '#ffc93c', '#2ec4b6', '#7b61ff'];
      return out(K.bg('spot', { y: 0.34 }),
        [-1, 1].map(sg => { const pts = [[cx, cy], [cx + sg * R * 0.7, cy + R * 1.35]], b = [Math.min(cx, cx + sg * R * 0.7), cy, Math.abs(R * 0.7), R * 1.35]; return hexFill(k.poly(norm(pts, b), b, { stroke: '#c9ccd2', sw: 10 * u, name: 'Ayak' })); }),
        Array.from({ length: n }, (_, i) => { const a = i * Math.PI * 2 / n, L = hexFill(k.rect([cx - 2 * u, cy - R, 4 * u, R * 2], { fill: '#c9ccd2@0.8', name: 'Kol' })); L.rot = a * 180 / Math.PI; return L; }).slice(0, n / 2),
        K.lk.accent(k.ellipse([cx - R, cy - R, R * 2, R * 2], { stroke: 'secondary', sw: 8 * u, name: 'Tekerlek' })),
        Array.from({ length: n }, (_, i) => { const a = i * Math.PI * 2 / n - Math.PI / 2, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, s = R * 0.26; return [hexFill(k.rect([x - 2 * u, y, 4 * u, s * 0.3], { fill: '#c9ccd2', name: 'Kabin askısı' })), hexFill(k.rect([x - s / 2, y + s * 0.3, s, s * 0.8], { fill: cols[i % 4], radius: s * 0.3, name: 'Kabin' }))]; }),
        K.lk.accent(k.ellipse([cx - R * 0.48, cy - R * 0.48, R * 0.96, R * 0.96], { fill: 'secondary', name: 'Göbek' })),
        k.photo('foto1', [cx - R * 0.44, cy - R * 0.44, R * 0.88, R * 0.88], { radius: R * 0.44, name: 'Fotoğraf' }),
        K.head('{baslik}', [W * 0.06, cy + R * 1.45 + H * 0.02, W * 0.88, H * 0.11], { size: 76, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + R * 1.45 + H * 0.13, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),
];
