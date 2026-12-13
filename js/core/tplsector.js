// Sektör şablon paketi (0.34): 26 meslek dalının her biri için ~28 düzen × 2 çeşit. Düzenler ortak, yazılar dalın
// kendi örnek yazılarından (sectorcopy.js) gelir; renk, font, logo ve iletişim bilgisi müşteri kartından.
// Düzenler popüler gönderi tiplerinden esinlenip baştan çizildi; başka bir hesabın yazısı, logosu, fotoğrafı yok.
// Sağlık ve kurum: fiyat, indirim, "en iyi", önce/sonra ve hasta yorumu yok (reklam kuralları).
import { SECTOR_COPY } from './sectorcopy.js';
import { TRADES } from './trades.js';

const P = ['post45', 'post11', 'post34', 'story'];
const SERI = ['post45', 'post11', 'post34'];
const TEL = '{kisi.telefon|telefon}';
const DAR = 'Anton', SERIF = 'DM Serif Display';
const kisiF = { key: 'kisi', label: 'Kişi / çalışan', type: 'person' };

// "Ad - 0" satırı fiyatsızdır: şablona fiyatsız yazılır
const cleanList = s => String(s || '').split('\n').map(r => r.replace(/\s*[-–]\s*0\s*$/, '').trim()).filter(Boolean).join('\n');
const priced = s => cleanList(s).split('\n').some(r => /[-–]\s*[\d.]+\s*$/.test(r));
// Silik fotoğraf: kit saydamlık almaz, katmana sonradan yazılır
const dim = (L, a) => { L.opacity = a; return L; };
const fmt = v => String(v ?? '');
// Story'de şablon güvenli alana kurulur ve kenara değen zemin uzatılır; ince kenar şeritleri gerçek kenarda
// kalsın diye story'de güvenli alan payı kadar dışarıdan başlatılır (motor kenara oturtur, uzatmaz)
const sT = c => (c.preset?.id === 'story' ? 220 * c.u : 0), sB = c => (c.preset?.id === 'story' ? 300 * c.u : 0);

// ——— ortak parçalar ———
function foot(c, k, ink, bg, o = {}) {
  const { W, H, u } = c, p = o.pad ?? 60 * u, h = 96 * u, y = o.y ?? H - h - 44 * u;
  return [
    k.logo([p, y, 230 * u, h], bg, { align: 'l' }),
    k.text(TEL, [W * 0.42, y + 4 * u, W * 0.58 - p, 48 * u], { size: 32, w: 700, color: ink, align: 'right', maxLines: 1, minSize: 20, name: 'Telefon' }),
    k.text('{instagram|web}', [W * 0.42, y + 54 * u, W * 0.58 - p, 40 * u], { size: 26, w: 500, color: ink + '@0.78', align: 'right', maxLines: 1, minSize: 16, name: 'Instagram / web' }),
  ];
}
const fadeB = (k, W, y, h, tok = 'dark') => k.rect([0, y, W, h], { fill: tok + '@0', fill2: tok + '@0.86', angle: 90, name: 'Alt karartma' });
const fadeT = (k, W, h, tok = 'dark') => k.rect([0, 0, W, h], { fill: tok + '@0.6', fill2: tok + '@0', angle: 90, name: 'Üst karartma' });
const kicker = (k, b, bind, color, o = {}) => k.text(bind, b, { size: 26, w: 700, tr: 160, upper: true, color, maxLines: 1, minSize: 16, name: 'Üst etiket', ...o });
const stars = (k, x, y, sz, gap, fill, n = 5) => Array.from({ length: n }, (_, i) => k.star([x + i * (sz + gap), y, sz, sz], { fill, name: `Yıldız ${i + 1}` }));

// ——— düzenler: key, group, label, desc, photos, fields(C), build(ctx, k, v, C) ———
const LAYOUTS = [
  {
    key: 'kapak', group: 'tanitim', label: ['Tam fotoğraf kapak', 'Çerçeveli kapak'], desc: 'Büyük fotoğraf, iddialı başlık', photos: 1,
    fields: C => [{ key: 'ust', label: 'Üst etiket', def: '{firma}' }, { key: 'baslik', label: 'Başlık', def: C.h[0] }, { key: 'alt', label: 'Alt yazı', def: C.s[0] }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.84 : 1;
      if (!v) return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Kapak fotoğrafı' }), fadeT(k, W, 260 * u), fadeB(k, W, H * 0.38, H * 0.62),
        kicker(k, [p, 60 * u, W - 2 * p, 40 * u], '{ust}', 'light@0.9'),
        k.rect([p, H - 520 * u * s, 90 * u, 8 * u], { fill: 'secondary', name: 'Vurgu çizgisi' }),
        k.text('{baslik}', [p, H - 490 * u * s, W - 2 * p, 230 * u * s], { font: 'heading', size: 92 * s, color: 'light', maxLines: 3, lh: 1.02, anchor: 'b', minSize: 48, shadow: true, name: 'Başlık' }),
        k.text('{alt}', [p, H - 250 * u * s, W - 2 * p, 60 * u], { size: 34 * s, color: 'light@0.88', maxLines: 2, minSize: 20, anchor: 't', name: 'Alt yazı' }),
        ...foot(c, k, 'light', 'photo'),
      ] };
      const m = 46 * u, cy = H * 0.62;
      return { bg: 'paper', layers: [
        k.photo('foto1', [m, m, W - 2 * m, cy - m], { radius: 28 * u, name: 'Kapak fotoğrafı' }),
        kicker(k, [m + 40 * u, cy + 34 * u, W - 2 * m, 36 * u], '{ust}', 'primary'),
        k.text('{baslik}', [m + 40 * u, cy + 78 * u, W - 2 * m - 80 * u, (sq ? 120 : 190) * u], { font: 'heading', size: 74 * s, color: 'dark', maxLines: 2, lh: 1.04, anchor: 't', minSize: 40, name: 'Başlık' }),
        k.text('{alt}', [m + 40 * u, cy + (sq ? 200 : 270) * u, W - 2 * m - 80 * u, 50 * u], { size: 30 * s, color: 'dark@0.7', maxLines: 1, minSize: 18, name: 'Alt yazı' }),
        k.rect([0, H - 14 * u + sB(c), W, 14 * u], { fill: 'primary', name: 'Alt şerit' }),
        ...foot(c, k, 'dark', 'light', { y: H - 150 * u }),
      ] };
    },
  },
  {
    key: 'bant', group: 'tanitim', label: ['Renk bantlı', 'Üst bantlı'], desc: 'Fotoğraf ve marka renginde bilgi bandı', photos: 1,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.h[1] }, { key: 'alt', label: 'Alt yazı', def: C.s[1] }, { key: 'cagri', label: 'Çağrı', def: C.cta }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 64 * u, bh = H * (sq ? 0.42 : 0.38), s = sq ? 0.86 : 1;
      const by = v ? 0 : H - bh, py = v ? bh : 0;
      return { bg: 'primary', layers: [
        k.photo('foto1', [0, py, W, H - bh], { name: 'Fotoğraf' }),
        k.rect([0, by, W, bh], { fill: 'primary', name: 'Renk bandı' }),
        k.path('M0 0 L100 0 L100 100 L0 60 Z', [0, v ? bh - 2 : by - 60 * u, W, 62 * u], { fill: 'primary', name: 'Eğik geçiş', vb: [100, 100] , ...(v ? {} : {}) }),
        k.text('{baslik}', [p, by + 50 * u, W - 2 * p, 150 * u * s], { font: 'heading', size: 78 * s, color: 'on:primary', maxLines: 2, lh: 1.02, minSize: 40, anchor: 't', name: 'Başlık' }),
        k.text('{alt}', [p, by + 50 * u + 160 * u * s, W - 2 * p, 50 * u], { size: 32 * s, color: 'on:primary@0.85', maxLines: 1, minSize: 18, name: 'Alt yazı' }),
        k.rect([p, by + bh - 116 * u, 420 * u, 70 * u], { fill: 'secondary', radius: 35 * u, hug: 'cagri', pad: [30 * u, 14 * u], name: 'Çağrı kutusu' }),
        k.text('{cagri}', [p + 30 * u, by + bh - 102 * u, W * 0.55, 42 * u], { size: 28, w: 700, color: 'on:secondary', maxLines: 1, minSize: 16, key: 'cagri', name: 'Çağrı' }),
        k.logo([W - 300 * u, by + bh - 130 * u, 240 * u, 96 * u], 'primary', { align: 'r' }),
      ] };
    },
  },
  {
    key: 'ikifoto', group: 'tanitim', label: ['İki fotoğraf + özellikler', 'Üst üste iki fotoğraf'], desc: 'İki fotoğraf ve 4 öne çıkan özellik', photos: 2,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.h[2] }, { key: 'ozellik', label: 'Özellikler (her satır bir madde)', type: 'area', def: C.feat.join('\n') }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 56 * u, s = sq ? 0.84 : 1;
      if (!v) {
        const ph = H * 0.5;
        return { bg: 'dark', layers: [
          k.photo('foto1', [0, 0, W / 2 - 4 * u, ph], { name: 'Fotoğraf 1' }), k.photo('foto2', [W / 2 + 4 * u, 0, W / 2 - 4 * u, ph], { name: 'Fotoğraf 2' }),
          k.rect([0, ph - 8 * u, W, 16 * u], { fill: 'secondary', name: 'Ayraç' }),
          k.text('{baslik}', [p, ph + 50 * u, W - 2 * p, 110 * u * s], { font: 'heading', size: 64 * s, color: 'light', maxLines: 2, lh: 1.04, minSize: 34, anchor: 't', name: 'Başlık' }),
          k.text('{ozellik:madde}', [p, ph + 50 * u + 130 * u * s, W - 2 * p, H - ph - 330 * u * s], { size: 32 * s, color: 'light@0.9', maxLines: 4, lh: 1.32, minSize: 18, anchor: 't', name: 'Özellikler' }),
          ...foot(c, k, 'light', 'dark'),
        ] };
      }
      const cw = W * 0.5, ph = (H - 3 * p) / 2;
      return { bg: 'paper', layers: [
        k.photo('foto1', [W - cw - p, p, cw, ph], { radius: 24 * u, name: 'Fotoğraf 1' }), k.photo('foto2', [W - cw - p, 2 * p + ph, cw, ph], { radius: 24 * u, name: 'Fotoğraf 2' }),
        k.rect([0, 0, 18 * u, H], { fill: 'primary', name: 'Kenar şeridi' }),
        k.text('{baslik}', [p, p + 10 * u, W - cw - 3 * p, 300 * u * s], { font: 'heading', size: 60 * s, color: 'primary^dark', maxLines: 4, lh: 1.04, minSize: 30, anchor: 't', name: 'Başlık' }),
        k.text('{ozellik:madde}', [p, p + 340 * u * s, W - cw - 3 * p, H * 0.42], { size: 30 * s, color: 'dark@0.85', maxLines: 6, lh: 1.35, minSize: 17, anchor: 't', name: 'Özellikler' }),
        k.logo([p, H - 150 * u, 220 * u, 96 * u], 'light', { align: 'l' }),
      ] };
    },
  },
  {
    key: 'liste', group: 'urun', label: ['Fiyat / hizmet listesi', 'Açık zeminli liste'], desc: 'Satır satır hizmetler ve fiyatlar', photos: 1,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.noPrice || !priced(C.liste) ? 'Hizmetlerimiz' : 'Fiyat listesi' }, { key: 'liste', label: 'Liste (Ad - fiyat, her satır bir kalem)', type: 'area', def: cleanList(C.liste) }, { key: 'not', label: 'Alt not', def: C.cta }],
    build(c, k, v, C) {
      const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.8 : 1, hasP = !C.noPrice && priced(C.liste);
      const dark = !v, ink = dark ? 'light' : 'dark', top = (sq ? 250 : 330) * u, lh = sq ? 1.38 : 1.55;
      const listH = H - top - 220 * u;
      const L = [];
      if (dark) L.push(k.photo('foto1', [0, 0, W, H], { name: 'Arka fotoğraf' }), k.rect([0, 0, W, H], { fill: 'dark@0.82', name: 'Koyu perde' }));
      else L.push(k.photo('foto1', [W - 300 * u, sT(c) ? -sT(c) : -60 * u, 360 * u, 360 * u], { mask: 'ellipse', name: 'Köşe fotoğrafı' }), k.rect([0, -sT(c), W, 16 * u], { fill: 'primary', name: 'Üst şerit' }));
      L.push(
        k.text('{baslik}', [p, (sq ? 80 : 110) * u, W - 2 * p - (dark ? 0 : 300 * u), 110 * u], { font: 'heading', size: 80 * s, color: dark ? 'light' : 'primary^dark', maxLines: 1, minSize: 40, name: 'Başlık' }),
        k.rect([p, top - 40 * u, 120 * u, 8 * u], { fill: 'secondary', name: 'Vurgu çizgisi' }),
      );
      if (hasP) L.push(
        k.text('{liste:ad}', [p, top, W * 0.6, listH], { size: 44 * s, color: ink, maxLines: 7, lh, minSize: 20, anchor: 't', group: 'liste', name: 'Kalemler' }),
        k.text('{liste:fiyat}', [W * 0.6, top, W * 0.4 - p, listH], { font: 'heading', size: 44 * s, color: dark ? 'secondary^dark' : 'primary^paper', align: 'right', maxLines: 7, lh, minSize: 20, anchor: 't', group: 'liste', name: 'Fiyatlar' }),
      );
      else L.push(k.text('{liste:madde}', [p, top, W - 2 * p, listH], { size: 46 * s, color: ink, maxLines: 7, lh, minSize: 20, anchor: 't', name: 'Hizmetler' }));
      L.push(k.text('{not}', [p, H - 230 * u, W - 2 * p, 44 * u], { size: 28, w: 600, color: ink + '@0.8', maxLines: 1, minSize: 16, name: 'Alt not' }), ...foot(c, k, ink, dark ? 'dark' : 'light', { y: H - 150 * u }));
      return { bg: dark ? 'dark' : 'paper', layers: L };
    },
  },
  {
    key: 'urun', group: 'urun', label: ['Ürün + fiyat etiketi', 'Kartlı ürün vitrini'], desc: 'Öne çıkan ürün, açıklama ve fiyat rozeti', photos: 1,
    fields: C => [{ key: 'ad', label: 'Ürün / hizmet adı', def: C.urun[0] }, { key: 'aciklama', label: 'Açıklama', def: C.urun[1] }, ...(C.noPrice ? [] : [{ key: 'fiyat', label: 'Fiyat', type: 'price', def: C.urun[2] }, { key: 'eski', label: 'Eski fiyat (boş bırakılabilir)', type: 'price', def: C.urun[3] || '' }])],
    build(c, k, v, C) {
      const { W, H, u, sq } = c, p = 64 * u, s = sq ? 0.84 : 1, np = C.noPrice;
      if (!v) return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Ürün fotoğrafı' }), fadeB(k, W, H * 0.45, H * 0.55),
        k.text('{ad}', [p, H - 380 * u * s, W * 0.62, 160 * u * s], { font: 'heading', size: 72 * s, color: 'light', maxLines: 2, lh: 1.02, minSize: 36, anchor: 'b', shadow: true, name: 'Ürün adı' }),
        k.text('{aciklama}', [p, H - 210 * u * s, W * 0.62, 50 * u], { size: 30 * s, color: 'light@0.85', maxLines: 2, minSize: 18, anchor: 't', name: 'Açıklama' }),
        ...(np ? [] : [
          k.mat('fiyat-sadece-fiyat-etiketi-yuvarlak', [W - 380 * u, H - 470 * u * s, 320 * u, 320 * u], { texts: ['SADECE', '{fiyat}'], showIf: '{fiyat}', name: 'Fiyat rozeti' }),
          k.text('{eski}', [W - 380 * u, H - 140 * u * s, 320 * u, 46 * u], { size: 30, color: 'light@0.7', align: 'center', maxLines: 1, key: 'old', name: 'Eski fiyat' }),
          k.line(W - 320 * u, H - 117 * u * s, 200 * u, { color: 'secondary', width: 5 * u, strikeOf: 'old', name: 'Üstü çizili' }),
        ]),
        k.logo([p, 50 * u, 220 * u, 90 * u], 'photo', { align: 'l' }),
      ] };
      const m = 60 * u, ch = H * 0.6;
      return { bg: 'primary', layers: [
        k.rect([m, m, W - 2 * m, H - 2 * m], { fill: 'paper', radius: 36 * u, name: 'Kart' }),
        k.photo('foto1', [m + 24 * u, m + 24 * u, W - 2 * m - 48 * u, ch], { radius: 24 * u, name: 'Ürün fotoğrafı' }),
        ...(np ? [] : [k.mat('rozet-ozel-patlama', [W - m - 250 * u, m - 30 * u, 230 * u, 230 * u], { texts: ['FIRSAT'], rot: 12, showIf: '{eski}' })]),
        k.text('{ad}', [m + 50 * u, m + ch + 50 * u, W - 2 * m - 100 * u, 80 * u * s], { font: 'heading', size: 58 * s, color: 'dark', maxLines: 1, minSize: 30, anchor: 't', name: 'Ürün adı' }),
        k.text('{aciklama}', [m + 50 * u, m + ch + 50 * u + 86 * u * s, W * 0.5, 80 * u], { size: 28 * s, color: 'dark@0.7', maxLines: 2, minSize: 16, anchor: 't', name: 'Açıklama' }),
        ...(np ? [] : [k.text('{fiyat}', [W * 0.55, H - m - 140 * u * s, W * 0.45 - m - 50 * u, 90 * u], { font: 'heading', size: 70 * s, color: 'primary^paper', align: 'right', maxLines: 1, minSize: 30, name: 'Fiyat' })]),
        k.logo([m + 50 * u, H - m - 110 * u, 190 * u, 80 * u], 'light', { align: 'l' }),
      ] };
    },
  },
  {
    key: 'kampanya', group: 'kampanya', label: ['Patlama rozetli kampanya', 'Bantlı kampanya'], desc: 'Büyük indirim rozeti, koşul ve fotoğraf', photos: 1, needPrice: true,
    fields: C => [{ key: 'yuzde', label: 'İndirim (%30, 1+1…)', def: C.camp[0] }, { key: 'baslik', label: 'Başlık', def: C.camp[1] }, { key: 'kosul', label: 'Koşul / tarih', def: C.camp[2] }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 64 * u, s = sq ? 0.82 : 1;
      if (!v) return { bg: 'primary', layers: [
        k.photo('foto1', [W * 0.38, 0, W * 0.62, H], { name: 'Fotoğraf' }),
        k.poly([[0, 0], [0.68, 0], [0.572, 1], [0, 1]], [0, 0, W, H], { fill: 'primary', name: 'Renk alanı' }),
        k.mat('indirim-30-indirim-patlama-sivri', [p - 10 * u, (sq ? 60 : 110) * u, 440 * u * s, 440 * u * s], { texts: ['İNDİRİM', '{yuzde}'], color: 'secondary', rot: -8 }),
        k.text('{baslik}', [p, H * 0.5, W * 0.48, 220 * u * s], { font: 'heading', size: 70 * s, color: 'on:primary', maxLines: 3, lh: 1.02, minSize: 34, anchor: 't', name: 'Başlık' }),
        k.text('{kosul}', [p, H * 0.5 + 240 * u * s, W * 0.44, 90 * u], { size: 28 * s, color: 'on:primary@0.85', maxLines: 2, minSize: 16, anchor: 't', name: 'Koşul' }),
        k.logo([p, H - 150 * u, 220 * u, 96 * u], 'primary', { align: 'l' }),
      ] };
      const bh = 300 * u * s, by = H * 0.56;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), k.rect([0, 0, W, H], { fill: 'dark@0.3', name: 'Ton' }),
        k.path('M0 18 L100 0 L100 82 L0 100 Z', [0, by, W, bh], { fill: 'secondary', vb: [100, 100], name: 'Eğik bant' }),
        k.text('{yuzde}', [p, by + 30 * u, W * 0.42, bh - 60 * u], { font: DAR, w: 400, size: 190 * s, color: 'on:secondary', maxLines: 1, minSize: 70, name: 'İndirim' }),
        k.text('{baslik}', [W * 0.45, by + 50 * u, W * 0.55 - p, 130 * u * s], { font: 'heading', size: 50 * s, color: 'on:secondary', maxLines: 2, lh: 1.02, minSize: 26, anchor: 't', name: 'Başlık' }),
        k.text('{kosul}', [W * 0.45, by + 50 * u + 140 * u * s, W * 0.55 - p, 60 * u], { size: 24 * s, color: 'on:secondary@0.85', maxLines: 2, minSize: 14, anchor: 't', name: 'Koşul' }),
        ...foot(c, k, 'light', 'photo'),
      ] };
    },
  },
  {
    key: 'oncesonra', group: 'tanitim', label: ['Önce / sonra yan yana', 'Önce / sonra üst alt'], desc: 'İki fotoğraf, etiketli karşılaştırma', photos: 2,
    noBA: { label: ['İki fotoğraf yan yana', 'İki fotoğraf üst alta'], desc: 'İki fotoğraf, etiketli' },
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.noBA ? C.h[1] : 'Farkı görün' }, { key: 'sol', label: '1. etiket', def: C.noBA ? C.feat[0] : 'ÖNCE' }, { key: 'sag', label: '2. etiket', def: C.noBA ? C.feat[1] : 'SONRA' }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 50 * u, s = sq ? 0.84 : 1, top = 190 * u * s;
      const tag = (b, key, fill) => [k.rect(b, { fill, radius: 30 * u, hug: key, pad: [28 * u, 10 * u], name: 'Etiket zemini' }), k.text(`{${key}}`, [b[0] + 28 * u, b[1] + 10 * u, b[2], 40 * u], { size: 28, w: 800, tr: 120, upper: true, color: fill === 'light' ? 'dark' : 'on:primary', maxLines: 1, minSize: 14, key, name: 'Etiket' })];
      const L = [k.text('{baslik}', [p, 60 * u, W - 2 * p, 100 * u * s], { font: 'heading', size: 64 * s, color: 'light', align: 'center', maxLines: 1, minSize: 32, name: 'Başlık' })];
      if (!v) {
        const pw = (W - 3 * p) / 2, ph = H - top - 200 * u;
        L.push(k.photo('foto1', [p, top, pw, ph], { radius: 22 * u, name: '1. fotoğraf' }), k.photo('foto2', [2 * p + pw, top, pw, ph], { radius: 22 * u, name: '2. fotoğraf' }),
          ...tag([p + 24 * u, top + 24 * u, pw * 0.7, 60 * u], 'sol', 'light'), ...tag([2 * p + pw + 24 * u, top + 24 * u, pw * 0.7, 60 * u], 'sag', 'primary'));
      } else {
        const ph = (H - top - 200 * u - p) / 2;
        L.push(k.photo('foto1', [p, top, W - 2 * p, ph], { radius: 22 * u, name: '1. fotoğraf' }), k.photo('foto2', [p, top + ph + p, W - 2 * p, ph], { radius: 22 * u, name: '2. fotoğraf' }),
          ...tag([p + 24 * u, top + 24 * u, 400 * u, 60 * u], 'sol', 'light'), ...tag([p + 24 * u, top + ph + p + 24 * u, 400 * u, 60 * u], 'sag', 'primary'));
      }
      L.push(...foot(c, k, 'light', 'dark', { y: H - 150 * u }));
      return { bg: 'dark', layers: L };
    },
  },
  {
    key: 'yorum', group: 'yorum', label: ['Müşteri yorumu', 'Büyük tırnaklı yorum'], desc: 'Beş yıldız, yorum ve yazan', photos: 1, noRev: true,
    fields: C => [{ key: 'yorum', label: 'Yorum', type: 'area', def: C.rev[0] }, { key: 'yazan', label: 'Yazan', def: C.rev[1] }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 80 * u, s = sq ? 0.82 : 1;
      if (!v) return { bg: 'paper', layers: [
        k.rect([0, 0, W, H * 0.36], { fill: 'primary', name: 'Üst renk' }),
        k.photo('foto1', [W / 2 - 150 * u, H * 0.36 - 150 * u, 300 * u, 300 * u], { mask: 'ellipse', name: 'Müşteri / mekân fotoğrafı' }),
        k.ellipse([W / 2 - 160 * u, H * 0.36 - 160 * u, 320 * u, 320 * u], { stroke: 'paper', sw: 10 * u, name: 'Fotoğraf halkası' }),
        k.text('Sizden gelenler', [p, 70 * u, W - 2 * p, 60 * u], { size: 34, w: 700, tr: 120, upper: true, color: 'on:primary', align: 'center', maxLines: 1, hideEmpty: false, name: 'Üst yazı' }),
        ...stars(k, W / 2 - 170 * u, H * 0.36 + 190 * u, 56 * u, 15 * u, 'secondary^paper'),
        k.text('“{yorum}”', [p, H * 0.36 + 280 * u, W - 2 * p, H * 0.3], { font: SERIF, size: 44 * s, color: 'dark', align: 'center', maxLines: 5, lh: 1.25, minSize: 24, anchor: 't', name: 'Yorum' }),
        k.text('— {yazan}', [p, H - 230 * u, W - 2 * p, 50 * u], { size: 30, w: 700, color: 'primary^paper', align: 'center', maxLines: 1, minSize: 18, name: 'Yazan' }),
        k.logo([W / 2 - 110 * u, H - 150 * u, 220 * u, 90 * u], 'light'),
      ] };
      return { bg: 'primary', layers: [
        dim(k.photo('foto1', [0, 0, W, H], { name: 'Silik fotoğraf' }), 0.18),
        k.text('“', [p - 20 * u, 30 * u, 300 * u, 300 * u], { font: SERIF, size: 360, color: 'secondary', maxLines: 1, hideEmpty: false, name: 'Tırnak' }),
        k.text('{yorum}', [p, Math.max(H * 0.24, 320 * u), W - 2 * p, H * 0.68 - Math.max(H * 0.24, 320 * u)], { font: 'heading', size: 54 * s, color: 'on:primary', maxLines: 6, lh: 1.18, minSize: 26, anchor: 't', name: 'Yorum' }),
        ...stars(k, p, H * 0.72, 46 * u, 12 * u, 'secondary'),
        k.text('{yazan}', [p, H * 0.72 + 70 * u, W - 2 * p, 50 * u], { size: 30, w: 700, color: 'on:primary@0.9', maxLines: 1, minSize: 18, name: 'Yazan' }),
        ...foot(c, k, 'on:primary', 'primary'),
      ] };
    },
  },
  {
    key: 'ipucu', group: 'bilgi', label: ['Numaralı ipuçları', 'Kenar şeritli ipuçları'], desc: 'Başlık ve 5 madde: bilgi veren gönderi', photos: 0,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.tipT }, { key: 'maddeler', label: 'Maddeler (her satır bir madde)', type: 'area', def: C.tips.join('\n') }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.8 : 1, dark = !v, ink = dark ? 'light' : 'dark';
      const top = (sq ? 300 : 400) * u, step = (H - top - 220 * u) / 5, L = [];
      if (!dark) L.push(k.rect([0, 0, 22 * u, H], { fill: 'primary', name: 'Kenar şeridi' }));
      L.push(
        kicker(k, [p, 70 * u, W - 2 * p, 40 * u], '{firma}', dark ? 'secondary^dark' : 'primary^paper'),
        k.text('{baslik}', [p, 120 * u, W - 2 * p, top - 170 * u], { font: 'heading', size: 74 * s, color: ink, maxLines: 2, lh: 1.04, minSize: 36, anchor: 't', name: 'Başlık' }),
      );
      for (let i = 0; i < 5; i++) {
        const y = top + i * step, d = Math.min(step * 0.7, 76 * u);
        L.push(k.ellipse([p, y + (step - d) / 2, d, d], { fill: dark ? 'secondary^dark' : 'primary', name: `${i + 1}. numara zemini` }),
          k.text(String(i + 1), [p, y + (step - d) / 2, d, d], { font: 'heading', size: 36 * s, color: dark ? 'on:secondary^dark' : 'on:primary', align: 'center', maxLines: 1, hideEmpty: false, name: `${i + 1}. numara` }),
          k.text(`{maddeler:satir${i}}`, [p + d + 30 * u, y, W - 2 * p - d - 30 * u, step], { size: 40 * s, color: ink, maxLines: 2, lh: 1.1, minSize: 18, name: `${i + 1}. madde` }));
      }
      L.push(...foot(c, k, ink, dark ? 'dark' : 'light', { y: H - 150 * u }));
      return { bg: dark ? 'dark' : 'paper', layers: L };
    },
  },
  {
    key: 'sss', group: 'bilgi', label: ['Sık sorulan sorular', 'Soru kartları'], desc: '3 soru ve cevabı', photos: 0,
    fields: C => C.faq.flatMap((q, i) => [{ key: 'soru' + (i + 1), label: `${i + 1}. soru`, def: q[0] }, { key: 'cevap' + (i + 1), label: `${i + 1}. cevap`, def: q[1] }]),
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 64 * u, s = sq ? 0.78 : 1, top = (sq ? 210 : 260) * u, step = (H - top - 190 * u) / 3, L = [];
      L.push(k.text('Sık sorulan sorular', [p, 80 * u, W - 2 * p, 110 * u * s], { font: 'heading', size: 72 * s, color: v ? 'dark' : 'on:primary', maxLines: 1, minSize: 34, hideEmpty: false, name: 'Başlık' }));
      for (let i = 0; i < 3; i++) {
        const y = top + i * step;
        if (v) L.push(k.rect([p, y, W - 2 * p, step - 26 * u], { fill: 'light', radius: 26 * u, stroke: 'primary@0.25', sw: 3 * u, name: `${i + 1}. kart` }));
        else L.push(k.rect([p, y + step - 14 * u, W - 2 * p, 2 * u], { fill: 'on:primary@0.3', name: `${i + 1}. ayraç` }));
        L.push(
          k.text(`{soru${i + 1}}`, [p + (v ? 36 : 0) * u, y + 26 * u, W - 2 * p - (v ? 72 : 0) * u, step * 0.36], { font: 'heading', size: 40 * s, color: v ? 'primary^light' : 'secondary^primary', maxLines: 2, lh: 1.05, minSize: 22, anchor: 't', name: `${i + 1}. soru` }),
          k.text(`{cevap${i + 1}}`, [p + (v ? 36 : 0) * u, y + 26 * u + step * 0.38, W - 2 * p - (v ? 72 : 0) * u, step * 0.45], { size: 30 * s, color: v ? 'dark@0.8' : 'on:primary@0.9', maxLines: 3, lh: 1.2, minSize: 16, anchor: 't', name: `${i + 1}. cevap` }),
        );
      }
      L.push(...foot(c, k, v ? 'dark' : 'on:primary', v ? 'light' : 'primary', { y: H - 140 * u }));
      return { bg: v ? 'paper' : 'primary', layers: L };
    },
  },
  {
    key: 'rakam', group: 'tanitim', label: ['Rakamlarla biz', 'Fotoğraflı rakamlar'], desc: '3 büyük rakam ile güven', photos: 1,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: 'Rakamlarla {firma}' }, ...C.stat.flatMap((st, i) => [{ key: 'r' + (i + 1), label: `${i + 1}. rakam`, def: st[0] }, { key: 'e' + (i + 1), label: `${i + 1}. açıklama`, def: st[1] }])],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 64 * u, s = sq ? 0.8 : 1, L = [];
      if (!v) {
        const top = H * 0.3, step = (H - top - 200 * u) / 3;
        L.push(k.text('{baslik}', [p, 90 * u, W - 2 * p, top - 140 * u], { font: 'heading', size: 70 * s, color: 'light', maxLines: 2, lh: 1.04, minSize: 34, anchor: 't', name: 'Başlık' }));
        for (let i = 0; i < 3; i++) {
          const y = top + i * step;
          L.push(k.rect([p, y, 8 * u, step - 30 * u], { fill: 'secondary', name: `${i + 1}. çizgi` }),
            k.text(`{r${i + 1}}`, [p + 40 * u, y - 6 * u, W - 2 * p - 40 * u, (step - 30 * u) * 0.66], { font: DAR, w: 400, size: 150 * s, color: 'secondary^dark', maxLines: 1, minSize: 60, anchor: 't', lh: 1, name: `${i + 1}. rakam` }),
            k.text(`{e${i + 1}}`, [p + 40 * u, y + (step - 30 * u) * 0.64, W - 2 * p - 40 * u, (step - 30 * u) * 0.36], { size: 36 * s, w: 600, color: 'light', maxLines: 1, minSize: 20, name: `${i + 1}. açıklama` }));
        }
        L.push(...foot(c, k, 'light', 'dark', { y: H - 150 * u }));
        return { bg: 'dark', layers: L };
      }
      const ph = H * 0.48, cw = (W - 2 * p) / 3;
      L.push(k.photo('foto1', [0, 0, W, ph], { name: 'Fotoğraf' }), fadeB(k, W, ph * 0.4, ph * 0.6, 'primary'),
        k.text('{baslik}', [p, ph - 160 * u, W - 2 * p, 120 * u], { font: 'heading', size: 64 * s, color: 'light', maxLines: 2, lh: 1.02, minSize: 30, anchor: 'b', shadow: true, name: 'Başlık' }));
      for (let i = 0; i < 3; i++) {
        const x = p + i * cw;
        L.push(k.text(`{r${i + 1}}`, [x, ph + 60 * u, cw - 20 * u, 160 * u * s], { font: DAR, w: 400, size: 120 * s, color: 'secondary^primary', align: 'center', maxLines: 1, minSize: 44, name: `${i + 1}. rakam` }),
          k.text(`{e${i + 1}}`, [x, ph + 60 * u + 170 * u * s, cw - 20 * u, 100 * u], { size: 28 * s, color: 'on:primary', align: 'center', maxLines: 2, minSize: 16, anchor: 't', name: `${i + 1}. açıklama` }));
      }
      L.push(...foot(c, k, 'on:primary', 'primary', { y: H - 150 * u }));
      return { bg: 'primary', layers: L };
    },
  },
  {
    key: 'adim', group: 'bilgi', label: ['3 adımda', 'Yol çizgili adımlar'], desc: 'Nasıl çalışıyoruz: 3 adım', photos: 0,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.steps[0] }, ...C.steps.slice(1).map((t, i) => ({ key: 'a' + (i + 1), label: `${i + 1}. adım`, def: t })), { key: 'cagri', label: 'Çağrı', def: C.cta }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.8 : 1, top = (sq ? 280 : 360) * u, step = (H - top - 280 * u) / 3, d = Math.min(step * 0.72, 130 * u), L = [];
      const bg = v ? 'paper' : 'primary', ink = v ? 'dark' : 'on:primary';
      L.push(k.text('{baslik}', [p, 90 * u, W - 2 * p, top - 140 * u], { font: 'heading', size: 72 * s, color: ink, maxLines: 2, lh: 1.04, minSize: 34, anchor: 't', name: 'Başlık' }));
      if (v) L.push(k.rect([p + d / 2 - 3 * u, top + step / 2, 6 * u, step * 2], { fill: 'primary@0.35', name: 'Yol çizgisi' }));
      for (let i = 0; i < 3; i++) {
        const y = top + i * step + (step - d) / 2;
        L.push(k.ellipse([p, y, d, d], { fill: v ? 'primary' : 'secondary', name: `${i + 1}. adım zemini` }),
          k.text(String(i + 1), [p, y, d, d], { font: 'heading', size: 64 * s, color: v ? 'on:primary' : 'on:secondary', align: 'center', maxLines: 1, hideEmpty: false, name: `${i + 1}. adım no` }),
          k.text(`{a${i + 1}}`, [p + d + 40 * u, top + i * step, W - 2 * p - d - 40 * u, step], { font: 'heading', size: 46 * s, color: ink, maxLines: 2, lh: 1.06, minSize: 22, name: `${i + 1}. adım` }));
      }
      L.push(k.text('{cagri}', [p, H - 272 * u, W * 0.5, 104 * u], { font: 'heading', size: 38 * s, color: ink, maxLines: 2, lh: 1.05, minSize: 20, name: 'Çağrı' }),
        k.mat('iletisim-hemen-ara', [W * 0.56, H - 262 * u, W * 0.44 - p, 84 * u], { align: 'r', color: v ? null : 'secondary' }),
        ...foot(c, k, ink, bg === 'paper' ? 'light' : bg, { y: H - 140 * u }));
      return { bg, layers: L };
    },
  },
  {
    key: 'iletisim', group: 'profil', label: ['İletişim kartı', 'Fotoğraflı iletişim'], desc: 'Adres, telefon, saat ve sosyal hesaplar', photos: 1,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: 'Bize ulaşın' }, { key: 'saatT', label: 'Çalışma saati (boşsa kart)', def: '' }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.8 : 1, L = [];
      const rows = [['ahize', TEL], ['konum', '{adres|yer}'], ['saat', '{saatT|saat}'], ['kamera', '{instagram}'], ['kure', '{web|eposta}']];
      const x0 = p, top = v ? H * 0.4 + (sq ? 130 : 160) * u : (sq ? 300 : 380) * u, step = (H - top - 200 * u) / rows.length, ink = v ? 'dark' : 'light';
      if (v) L.push(k.photo('foto1', [0, 0, W, H * 0.4], { name: 'Mekân fotoğrafı' }), k.rect([0, H * 0.4 - 8 * u, W, 16 * u], { fill: 'primary', name: 'Ayraç' }));
      else L.push(dim(k.photo('foto1', [0, 0, W, H], { name: 'Silik fotoğraf' }), 0.22), k.rect([0, 0, W, H], { fill: 'dark@0.35', name: 'Perde' }));
      L.push(k.text('{baslik}', [p, v ? H * 0.4 + 30 * u : 100 * u, W - 2 * p, 100 * u * s], { font: 'heading', size: 70 * s, color: v ? 'primary^paper' : 'light', maxLines: 1, minSize: 34, anchor: 't', name: 'Başlık' }));
      if (!v) L.push(k.logo([p, 220 * u * s, 260 * u, 100 * u], 'dark', { align: 'l' }));
      rows.forEach(([ic, bind], i) => {
        const y = top + i * step, d = Math.min(step * 0.66, 64 * u), row = { g: 'il', i, step, key: bind };
        L.push(k.ellipse([x0, y + (step - d) / 2, d, d], { fill: v ? 'primary' : 'secondary', row, name: `${i + 1}. ikon zemini` }),
          k.icon(ic, [x0 + d * 0.22, y + (step - d) / 2 + d * 0.22, d * 0.56, d * 0.56], { fill: v ? 'on:primary' : 'on:secondary', row, name: `${i + 1}. ikon` }),
          k.text(bind, [x0 + d + 30 * u, y, W - 2 * p - d - 30 * u, step], { size: 34 * s, color: ink, maxLines: 2, minSize: 18, row, name: `${i + 1}. satır` }));
      });
      if (v) L.push(k.logo([W - 290 * u, H - 140 * u, 230 * u, 90 * u], 'light', { align: 'r' }));
      return { bg: v ? 'paper' : 'dark', layers: L };
    },
  },
  {
    key: 'saat', group: 'duyuru', label: ['Çalışma saatleri', 'Saat kartı'], desc: 'Gün gün açılış saatleri', photos: 1,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: 'Çalışma saatlerimiz' }, { key: 'saatler', label: 'Saatler (Gün - saat)', type: 'area', def: C.hours || 'Pazartesi–Cuma - 09.00–19.00\nCumartesi - 10.00–18.00\nPazar - Kapalı' }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 80 * u, s = sq ? 0.82 : 1, ink = v ? 'dark' : 'on:primary';
      const L = [];
      if (v) L.push(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), k.rect([p - 20 * u, H * 0.2, W - 2 * p + 40 * u, H * 0.6], { fill: 'paper@0.95', radius: 40 * u, name: 'Kart' }));
      else L.push(k.rect([0, 0, W, H], { fill: 'primary', fill2: 'primary^dark', angle: 135, name: 'Zemin' }), k.photo('foto1', [W - 360 * u, -80 * u, 440 * u, 440 * u], { mask: 'ellipse', name: 'Köşe fotoğrafı' }));
      const y0 = v ? H * 0.2 + 50 * u : H * 0.3;
      L.push(k.icon('saat', [W / 2 - 50 * u, y0, 100 * u, 100 * u], { fill: v ? 'primary' : 'secondary', name: 'Saat ikonu' }),
        k.text('{baslik}', [p, y0 + 120 * u, W - 2 * p, 90 * u * s], { font: 'heading', size: 60 * s, color: v ? 'primary^paper' : ink, align: 'center', maxLines: 1, minSize: 30, name: 'Başlık' }),
        k.text('{saatler:sol}', [p + 20 * u, y0 + 240 * u, (W - 2 * p) / 2, H * 0.32], { size: 40 * s, w: 600, color: ink, maxLines: 5, lh: 1.6, minSize: 18, anchor: 't', group: 'saat', name: 'Günler' }),
        k.text('{saatler:sag}', [W / 2, y0 + 240 * u, (W - 2 * p) / 2 - 20 * u, H * 0.32], { size: 40 * s, color: ink, align: 'right', maxLines: 5, lh: 1.6, minSize: 18, anchor: 't', group: 'saat', name: 'Saatler' }),
        ...(v ? [k.logo([W / 2 - 110 * u, H - 170 * u, 220 * u, 100 * u], 'photo')] : foot(c, k, 'on:primary', 'primary')));
      return { bg: 'primary', layers: L };
    },
  },
  {
    key: 'ekip', group: 'tanitim', label: ['Ekibimizden', 'Uzman kartı'], desc: 'Çalışanın arka planı ayrılmış fotoğrafı ve sözü', photos: 0, cutout: true,
    fields: C => [kisiF, { key: 'soz', label: 'Kısa söz', def: C.s[2] }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 64 * u, s = sq ? 0.8 : 1;
      if (!v) return { bg: 'primary', layers: [
        k.ellipse([W * 0.38, H * 0.14, W * 0.84, W * 0.84], { fill: 'secondary@0.9', name: 'Arka daire' }),
        k.photo('kisi', [W * 0.42, H * 0.16, W * 0.58, H * 0.84 - 170 * u], { cutout: true, name: 'Çalışan (arka planı ayrılmış)' }),
        kicker(k, [p, 90 * u, W * 0.36, 40 * u], 'Ekibimizden', 'on:primary@0.85', { hideEmpty: false }),
        k.text('{kisi}', [p, 150 * u, W * 0.36, 200 * u * s], { font: 'heading', size: 70 * s, color: 'on:primary', maxLines: 3, lh: 1.02, minSize: 30, anchor: 't', name: 'Ad' }),
        k.text('{kisi.unvan}', [p, 150 * u + 210 * u * s, W * 0.34, 50 * u], { size: 30 * s, w: 600, color: 'secondary^primary', maxLines: 2, minSize: 16, anchor: 't', name: 'Unvan' }),
        k.text('“{soz}”', [p, H * 0.46, W * 0.34, H * 0.3], { font: SERIF, size: 40 * s, color: 'on:primary', maxLines: 6, lh: 1.2, minSize: 20, anchor: 't', name: 'Söz' }),
        k.rect([0, H - 170 * u, W, 170 * u], { fill: 'dark@0.85', name: 'Alt bant' }),
        ...foot(c, k, 'light', 'dark', { y: H - 135 * u }),
      ] };
      const ch = H * 0.62;
      return { bg: 'paper', layers: [
        k.rect([p, p, W - 2 * p, ch], { fill: 'primary', radius: 40 * u, name: 'Fotoğraf zemini' }),
        k.photo('kisi', [p + W * 0.1, p + 30 * u, W - 2 * p - W * 0.2, ch - 30 * u], { cutout: true, name: 'Çalışan (arka planı ayrılmış)' }),
        k.text('{kisi}', [p, p + ch + 40 * u, W - 2 * p, 90 * u * s], { font: 'heading', size: 64 * s, color: 'dark', align: 'center', maxLines: 1, minSize: 30, name: 'Ad' }),
        k.text('{kisi.unvan}', [p, p + ch + 40 * u + 92 * u * s, W - 2 * p, 46 * u], { size: 30 * s, color: 'primary^paper', align: 'center', maxLines: 1, minSize: 16, name: 'Unvan' }),
        ...foot(c, k, 'dark', 'light', { y: H - 140 * u, pad: p }),
      ] };
    },
  },
  {
    key: 'yeni', group: 'duyuru', label: ['Yeni kurdeleli', 'Yeni patlamalı'], desc: 'Yeni ürün / hizmet duyurusu, kurdele ve rozet', photos: 1,
    fields: C => [{ key: 'etiket', label: 'Rozet yazısı', def: C.yeni }, { key: 'baslik', label: 'Başlık', def: C.urun[0] }, { key: 'alt', label: 'Alt yazı', def: C.urun[1] }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 64 * u, s = sq ? 0.82 : 1;
      if (!v) return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), fadeB(k, W, H * 0.5, H * 0.5),
        k.mat('kurdele-kurdele-yeni-kurdele-bant', [p, 80 * u, W * 0.6, 120 * u], { texts: ['{etiket}'], align: 'l', color: 'secondary' }),
        k.text('{baslik}', [p, H - 360 * u * s, W - 2 * p, 150 * u * s], { font: 'heading', size: 76 * s, color: 'light', maxLines: 2, lh: 1.02, minSize: 36, anchor: 'b', shadow: true, name: 'Başlık' }),
        k.text('{alt}', [p, H - 200 * u * s, W - 2 * p, 50 * u], { size: 32 * s, color: 'light@0.85', maxLines: 1, minSize: 18, name: 'Alt yazı' }),
        k.logo([W - 290 * u, H - 130 * u, 230 * u, 90 * u], 'photo', { align: 'r' }),
      ] };
      const m = 56 * u;
      return { bg: 'primary', layers: [
        k.photo('foto1', [m, m, W - 2 * m, H * 0.66], { radius: 30 * u, name: 'Fotoğraf' }),
        k.mat('guzellik-yeni-hizmet-patlama', [W - 380 * u, H * 0.66 - 230 * u, 330 * u, 330 * u], { texts: ['{etiket}'], rot: 10, color: 'secondary' }),
        k.text('{baslik}', [m + 10 * u, H * 0.66 + m + 40 * u, W * 0.8, 100 * u * s], { font: 'heading', size: 66 * s, color: 'on:primary', maxLines: 2, lh: 1.02, minSize: 30, anchor: 't', name: 'Başlık' }),
        k.text('{alt}', [m + 10 * u, H - 150 * u, W * 0.6, 50 * u], { size: 30 * s, color: 'on:primary@0.85', maxLines: 1, minSize: 16, name: 'Alt yazı' }),
        k.logo([W - 270 * u, H - 150 * u, 210 * u, 90 * u], 'primary', { align: 'r' }),
      ] };
    },
  },
  {
    key: 'kolaj3', group: 'tanitim', label: ['Üçlü kolaj', 'Büyük + iki küçük'], desc: 'Üç fotoğraf ve başlık', photos: 3,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.h[0] }, { key: 'alt', label: 'Alt yazı', def: C.s[1] }],
    build(c, k, v) {
      const { W, H, u, sq } = c, g = 12 * u, s = sq ? 0.82 : 1, th = 260 * u * s, ph = H - th;
      const L = [];
      if (!v) { const cw = (W - 2 * g) / 3; for (let i = 0; i < 3; i++) L.push(k.photo('foto' + (i + 1), [i * (cw + g), 0, cw, ph], { name: `Fotoğraf ${i + 1}` })); }
      else { const bw = W * 0.62; L.push(k.photo('foto1', [0, 0, bw, ph], { name: 'Büyük fotoğraf' }), k.photo('foto2', [bw + g, 0, W - bw - g, (ph - g) / 2], { name: 'Fotoğraf 2' }), k.photo('foto3', [bw + g, (ph + g) / 2, W - bw - g, (ph - g) / 2], { name: 'Fotoğraf 3' })); }
      L.push(k.rect([0, ph, W, th], { fill: v ? 'dark' : 'primary', name: 'Alt bant' }),
        k.text('{baslik}', [60 * u, ph + 34 * u, W * 0.64, 110 * u * s], { font: 'heading', size: 58 * s, color: v ? 'light' : 'on:primary', maxLines: 2, lh: 1.02, minSize: 28, anchor: 't', name: 'Başlık' }),
        k.text('{alt}', [60 * u, ph + th - 76 * u, W * 0.64, 44 * u], { size: 28 * s, color: v ? 'light@0.8' : 'on:primary@0.85', maxLines: 1, minSize: 16, name: 'Alt yazı' }),
        k.logo([W - 300 * u, ph + (th - 100 * u) / 2, 240 * u, 100 * u], v ? 'dark' : 'primary', { align: 'r' }));
      return { bg: v ? 'dark' : 'primary', layers: L };
    },
  },
  {
    key: 'cekilis', group: 'kampanya', label: ['Çekiliş duyurusu', 'Hediye kutulu çekiliş'], desc: 'Ödül ve katılım adımları', photos: 1, needGift: true,
    fields: C => [{ key: 'odul', label: 'Ödül', def: C.cekilis }, { key: 'adimlar', label: 'Katılım adımları', type: 'area', def: '{firma} hesabını takip et\nGönderiyi beğen\nYoruma 2 arkadaşını etiketle' }, { key: 'tarih', label: 'Sonuç tarihi', def: 'Sonuçlar cuma akşamı açıklanacak' }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 64 * u, s = sq ? 0.8 : 1, L = [];
      const bg = v ? 'secondary' : 'primary', ink = v ? 'on:secondary' : 'on:primary';
      L.push(k.photo('foto1', [W * 0.5, 0, W * 0.5, H * 0.5], { radius: 0, name: 'Ödül fotoğrafı' }),
        k.text('ÇEKİLİŞ', [p, 80 * u, W * 0.46, 150 * u * s], { font: DAR, w: 400, size: 150 * s, color: ink, maxLines: 1, minSize: 60, hideEmpty: false, name: 'ÇEKİLİŞ' }),
        k.text('Ödül:', [p, 250 * u * s, W * 0.44, 50 * u], { size: 32, w: 700, color: ink + '@0.8', maxLines: 1, hideEmpty: false, name: 'Ödül etiketi' }),
        k.text('{odul}', [p, 310 * u * s, W * 0.42, H * 0.5 - 330 * u * s], { font: 'heading', size: 52 * s, color: ink, maxLines: 4, lh: 1.05, minSize: 24, anchor: 't', name: 'Ödül' }),
        k.rect([p, H * 0.54, W - 2 * p, H * 0.3], { fill: v ? 'dark@0.9' : 'paper', radius: 30 * u, name: 'Adım kartı' }),
        k.text('{adimlar:madde}', [p + 40 * u, H * 0.54 + 30 * u, W - 2 * p - 80 * u, H * 0.3 - 60 * u], { size: 34 * s, w: 600, color: v ? 'light' : 'dark', maxLines: 4, lh: 1.4, minSize: 18, name: 'Adımlar' }),
        k.text('{tarih}', [p, H * 0.86, W - 2 * p, 46 * u], { size: 28 * s, color: ink, maxLines: 1, minSize: 16, name: 'Sonuç tarihi' }),
        k.mat('rozet-ozel-patlama', [W * 0.5 - 150 * u, H * 0.38, 240 * u, 240 * u], { texts: ['HEDİYE'], rot: -10, color: v ? 'primary' : 'secondary' }),
        k.logo([W - 270 * u, H - 120 * u, 210 * u, 80 * u], bg, { align: 'r' }));
      return { bg, layers: L };
    },
  },
  {
    key: 'duyuru', group: 'duyuru', label: ['Duyuru balonlu', 'Büyük yazılı duyuru'], desc: 'Haber, açılış, değişiklik duyurusu', photos: 1,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.duyuru[0] }, { key: 'metin', label: 'Metin', type: 'area', def: C.duyuru[1] }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.82 : 1;
      if (!v) return { bg: 'paper', layers: [
        k.photo('foto1', [0, H * 0.5, W, H * 0.5], { name: 'Fotoğraf' }),
        k.mat('balon-balon-yeni-balon-bagir', [p - 10 * u, 40 * u, 440 * u, 200 * u * s], { texts: ['DUYURU'], align: 'l', color: 'secondary' }),
        k.text('{baslik}', [p, 250 * u * s, W - 2 * p, 140 * u * s], { font: 'heading', size: 72 * s, color: 'primary^paper', maxLines: 2, lh: 1.02, minSize: 34, anchor: 't', name: 'Başlık' }),
        k.text('{metin}', [p, 250 * u * s + 150 * u * s, W - 2 * p, H * 0.5 - 420 * u * s], { size: 32 * s, color: 'dark@0.8', maxLines: 3, lh: 1.25, minSize: 18, anchor: 't', name: 'Metin' }),
        k.logo([W - 290 * u, H - 140 * u, 230 * u, 90 * u], 'photo', { align: 'r' }),
      ] };
      return { bg: 'primary', layers: [
        dim(k.photo('foto1', [0, 0, W, H], { name: 'Silik fotoğraf' }), 0.2),
        k.text('DUYURU', [p, 80 * u, W - 2 * p, 60 * u], { size: 34, w: 800, tr: 400, color: 'secondary', align: 'center', maxLines: 1, hideEmpty: false, name: 'Üst yazı' }),
        k.text('{baslik}', [p, H * 0.26, W - 2 * p, H * 0.3], { font: 'heading', size: 104 * s, color: 'on:primary', align: 'center', maxLines: 3, lh: 1.0, minSize: 44, name: 'Başlık' }),
        k.text('{metin}', [p, H * 0.58, W - 2 * p, H * 0.16], { size: 34 * s, color: 'on:primary@0.88', align: 'center', maxLines: 3, lh: 1.25, minSize: 18, anchor: 't', name: 'Metin' }),
        ...foot(c, k, 'on:primary', 'primary'),
      ] };
    },
  },
  {
    key: 'polaroid', group: 'tanitim', label: ['Polaroid', 'Üst üste polaroidler'], desc: 'Eğik fotoğraf kartı ve el yazısı not', photos: 2,
    fields: C => [{ key: 'not', label: 'El yazısı not', def: C.h[2] }, { key: 'alt', label: 'Alt yazı', def: C.s[0] }],
    build(c, k, v) {
      const { W, H, u, sq } = c, s = sq ? 0.78 : 1, y = H * 0.07, room = H - 250 * u - y - 150 * u * s - 30 * u - (v ? 20 * u : 0);
      const fh = Math.min(W * 0.7 * 1.12 * s, room), fw = Math.min(W * 0.7, fh / (1.12 * s)), x = (W - fw) / 2;
      const card = (dx, dy, rot, slot, nm) => {
        const F = k.rect([x + dx, y + dy, fw, fh + 150 * u * s], { fill: 'light', radius: 6 * u, name: nm + ' çerçeve' }), I = k.photo(slot, [x + dx + 30 * u, y + dy + 30 * u, fw - 60 * u, fh - 30 * u], { name: nm });
        F.rot = rot; I.rot = rot; F.shadow = { on: true, color: '#000000', blur: 30 * u, dx: 0, dy: 10 * u, opacity: 0.3 };
        return [F, I];
      };
      return { bg: v ? 'primary' : 'paper', layers: [
        ...(v ? card(-60 * u, 20 * u, -7, 'foto2', 'Alttaki fotoğraf') : []),
        ...card(v ? 60 * u : 0, 0, v ? 5 : -3, 'foto1', 'Fotoğraf'),
        k.text('{not}', [x + (v ? 60 : 0) * u, y + fh + 20 * u, fw, 110 * u * s], { font: 'script', size: 62 * s, color: 'dark', align: 'center', maxLines: 1, minSize: 28, rot: v ? 5 : -3, name: 'El yazısı not' }),
        k.text('{alt}', [70 * u, H - 220 * u, W - 140 * u, 50 * u], { size: 32 * s, color: v ? 'on:primary' : 'dark@0.75', align: 'center', maxLines: 1, minSize: 16, name: 'Alt yazı' }),
        k.logo([W / 2 - 110 * u, H - 150 * u, 220 * u, 90 * u], v ? 'primary' : 'light'),
      ] };
    },
  },
  {
    key: 'dergi', group: 'tanitim', label: ['Dergi kapağı', 'Editoryal kapak'], desc: 'Firma adı başlıkta, kapak yazıları yanda', photos: 1,
    fields: C => [{ key: 'manset', label: 'Ana başlık', def: C.h[1] }, { key: 'satirlar', label: 'Kapak satırları', type: 'area', def: C.feat.slice(0, 3).join('\n') }, { key: 'sayi', label: 'Sayı / tarih', def: 'Sezon özel' }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 56 * u, s = sq ? 0.8 : 1;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Kapak fotoğrafı' }), fadeT(k, W, 420 * u, 'dark'), fadeB(k, W, H * 0.55, H * 0.45),
        k.text('{firma}', [p, 40 * u, W - 2 * p, 170 * u * s], { font: v ? SERIF : DAR, w: 400, size: 150 * s, color: v ? 'light' : 'secondary', align: v ? 'center' : 'left', maxLines: 1, minSize: 60, upper: !v, tr: v ? 0 : 20, shadow: true, name: 'Dergi adı (firma)' }),
        k.text('{sayi}', [p, 40 * u + 175 * u * s, W - 2 * p, 36 * u], { size: 24, w: 700, tr: 200, upper: true, color: 'light@0.85', align: v ? 'center' : 'left', maxLines: 1, minSize: 14, name: 'Sayı' }),
        k.text('{satirlar}', [v ? p : W * 0.58, H * 0.36, W * 0.4 - (v ? 0 : p), H * 0.3], { size: 32 * s, w: 700, color: 'light', align: v ? 'left' : 'right', maxLines: 6, lh: 1.35, minSize: 18, shadow: true, name: 'Kapak satırları' }),
        k.text('{manset}', [p, H - 330 * u * s, W - 2 * p, 200 * u * s], { font: v ? SERIF : 'heading', size: 84 * s, color: 'light', align: v ? 'center' : 'left', maxLines: 2, lh: 1.0, minSize: 36, anchor: 'b', shadow: true, name: 'Ana başlık' }),
        k.text('{instagram|web}', [p, H - 100 * u, W - 2 * p, 40 * u], { size: 26, color: 'light@0.85', align: v ? 'center' : 'left', maxLines: 1, minSize: 14, name: 'Instagram' }),
      ] };
    },
  },
  {
    key: 'daire', group: 'tanitim', label: ['Daire fotoğraf', 'Halkalı daire'], desc: 'Ortada yuvarlak fotoğraf ve başlık', photos: 1,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.h[2] }, { key: 'alt', label: 'Alt yazı', def: C.s[2] }],
    build(c, k, v) {
      const { W, H, u, sq } = c, s = sq ? 0.74 : 1, d = W * 0.66 * s, x = (W - d) / 2, y = H * 0.1;
      const bg = v ? 'dark' : 'primary', ink = v ? 'light' : 'on:primary';
      return { bg, layers: [
        k.ellipse([x - 40 * u, y - 40 * u, d + 80 * u, d + 80 * u], { stroke: 'secondary', sw: v ? 4 * u : 14 * u, name: 'Halka' }),
        ...(v ? [k.ellipse([x - 80 * u, y - 80 * u, d + 160 * u, d + 160 * u], { stroke: 'secondary@0.4', sw: 3 * u, name: 'Dış halka' })] : []),
        k.photo('foto1', [x, y, d, d], { mask: 'ellipse', name: 'Daire fotoğraf' }),
        k.text('{baslik}', [70 * u, y + d + 90 * u, W - 140 * u, 150 * u * s], { font: 'heading', size: 70 * s, color: ink, align: 'center', maxLines: 2, lh: 1.02, minSize: 32, anchor: 't', name: 'Başlık' }),
        k.text('{alt}', [70 * u, y + d + 90 * u + 160 * u * s, W - 140 * u, 50 * u], { size: 30 * s, color: ink + '@0.82', align: 'center', maxLines: 1, minSize: 16, name: 'Alt yazı' }),
        k.logo([W / 2 - 110 * u, H - 140 * u, 220 * u, 90 * u], bg),
      ] };
    },
  },
  {
    key: 'izgara4', group: 'urun', label: ['Dörtlü ürün ızgarası', 'Kartlı dörtlü'], desc: '4 ürün / hizmet, adı ve fiyatı', photos: 4,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.h[1] }, { key: 'urunler', label: 'Ürünler (Ad - fiyat, 4 satır)', type: 'area', def: cleanList(C.izgara) }],
    build(c, k, v, C) {
      const { W, H, u, sq } = c, p = 50 * u, g = (v ? 26 : 8) * u, s = sq ? 0.8 : 1, top = 190 * u * s, gh = H - top - 150 * u;
      const cw = (W - 2 * p - g) / 2, ch = (gh - g) / 2, L = [];
      L.push(k.text('{baslik}', [p, 60 * u, W - 2 * p, 110 * u * s], { font: 'heading', size: 64 * s, color: v ? 'dark' : 'light', maxLines: 1, minSize: 30, name: 'Başlık' }));
      for (let i = 0; i < 4; i++) {
        const x = p + (i % 2) * (cw + g), y = top + Math.floor(i / 2) * (ch + g);
        L.push(k.photo('foto' + (i + 1), [x, y, cw, ch], { radius: (v ? 22 : 0) * u, name: `Ürün ${i + 1}` }),
          k.rect([x, y + ch - 110 * u * s, cw, 110 * u * s], { fill: v ? 'paper@0.94' : 'dark@0.7', name: `Ürün ${i + 1} bandı` }),
          k.text(`{urunler:ad${i}}`, [x + 20 * u, y + ch - 104 * u * s, cw * 0.6, 98 * u * s], { size: 30 * s, w: 700, color: v ? 'dark' : 'light', maxLines: 2, minSize: 16, name: `Ürün ${i + 1} adı` }),
          k.text(`{urunler:fiyat${i}}`, [x + cw * 0.6, y + ch - 104 * u * s, cw * 0.4 - 20 * u, 98 * u * s], { font: 'heading', size: 34 * s, color: v ? 'primary^paper' : 'secondary^dark', align: 'right', maxLines: 1, minSize: 16, name: `Ürün ${i + 1} fiyatı` }));
      }
      L.push(...foot(c, k, v ? 'dark' : 'light', v ? 'light' : 'dark', { y: H - 130 * u, pad: p }));
      return { bg: v ? 'paper' : 'dark', layers: L };
    },
  },
  {
    key: 'alinti', group: 'tanitim', label: ['Söz kartı', 'Fotoğraflı söz'], desc: 'İlham veren kısa söz', photos: 1,
    fields: C => [{ key: 'soz', label: 'Söz', type: 'area', def: C.alinti }, { key: 'imza', label: 'İmza', def: '{firma}' }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 90 * u, s = sq ? 0.84 : 1;
      if (!v) return { bg: 'paper', layers: [
        k.rect([p - 30 * u, p - 30 * u, W - 2 * p + 60 * u, H - 2 * p + 60 * u], { stroke: 'primary', sw: 4 * u, name: 'Çerçeve' }),
        k.text('“', [W / 2 - 100 * u, H * 0.1, 200 * u, 200 * u], { font: SERIF, size: 260, color: 'secondary', align: 'center', maxLines: 1, hideEmpty: false, name: 'Tırnak' }),
        k.text('{soz}', [p, H * 0.3, W - 2 * p, H * 0.4], { font: SERIF, size: 64 * s, color: 'dark', align: 'center', maxLines: 5, lh: 1.18, minSize: 30, name: 'Söz' }),
        k.rect([W / 2 - 50 * u, H * 0.74, 100 * u, 6 * u], { fill: 'primary', name: 'Çizgi' }),
        k.text('{imza}', [p, H * 0.74 + 30 * u, W - 2 * p, 50 * u], { size: 28, w: 700, tr: 160, upper: true, color: 'primary^paper', align: 'center', maxLines: 1, minSize: 16, name: 'İmza' }),
      ] };
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), k.rect([0, 0, W, H], { fill: 'dark@0.55', name: 'Perde' }),
        k.text('{soz}', [p, H * 0.25, W - 2 * p, H * 0.45], { font: 'heading', size: 76 * s, color: 'light', maxLines: 5, lh: 1.08, minSize: 32, shadow: true, name: 'Söz' }),
        k.text('— {imza}', [p, H * 0.74, W - 2 * p, 50 * u], { size: 30, w: 700, color: 'light@0.92', maxLines: 1, minSize: 16, shadow: true, name: 'İmza' }),
        k.logo([p, H - 160 * u, 220 * u, 90 * u], 'photo', { align: 'l' }),
      ] };
    },
  },
  {
    key: 'randevu', group: 'duyuru', label: ['Hemen ara çağrısı', 'Mesaj at çağrısı'], desc: 'Telefon / mesaj çağrı gönderisi', photos: 1,
    fields: C => [{ key: 'baslik', label: 'Başlık', def: C.cta }, { key: 'alt', label: 'Alt yazı', def: C.s[1] }, { key: 'buton', label: 'Düğme yazısı', def: 'HEMEN ARA' }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.82 : 1;
      const L = [k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), k.rect([0, 0, W, H], { fill: v ? 'primary@0.86' : 'dark@0.6', name: 'Perde' })];
      L.push(k.text('{baslik}', [p, H * 0.3, W - 2 * p, H * 0.26], { font: 'heading', size: 92 * s, color: 'light', align: 'center', maxLines: 3, lh: 1.02, minSize: 40, name: 'Başlık' }),
        k.text('{alt}', [p, H * 0.58, W - 2 * p, 60 * u], { size: 36 * s, color: 'light@0.9', align: 'center', maxLines: 2, minSize: 18, anchor: 't', name: 'Alt yazı' }),
        k.mat('iletisim-hemen-ara', [W * 0.18, H - 330 * u * s, W * 0.64, 120 * u * s], { texts: ['{buton}'], color: 'secondary' }),
        k.text(TEL, [p, H - 190 * u * s, W - 2 * p, 70 * u], { font: 'heading', size: 54 * s, color: 'light', align: 'center', maxLines: 1, minSize: 24, name: 'Telefon' }),
        k.logo([W / 2 - 120 * u, 60 * u, 240 * u, 96 * u], 'photo'));
      return { bg: 'dark', layers: L };
    },
  },
  {
    key: 'etkinlik', group: 'duyuru', label: ['Etkinlik / tarih', 'Takvim kartlı etkinlik'], desc: 'Tarih bloklu etkinlik, açılış, seminer duyurusu', photos: 1,
    fields: C => [{ key: 'gun', label: 'Gün', def: '24' }, { key: 'ay', label: 'Ay', def: 'MAYIS' }, { key: 'baslik', label: 'Başlık', def: C.duyuru[0] }, { key: 'detay', label: 'Saat / yer', def: '19.00 · {yer}' }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 64 * u, s = sq ? 0.8 : 1, cw = 260 * u * s;
      if (!v) return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), fadeB(k, W, H * 0.4, H * 0.6),
        k.rect([p, p, cw, cw * 1.1], { fill: 'secondary', radius: 24 * u, name: 'Takvim' }),
        k.text('{gun}', [p, p + 10 * u, cw, cw * 0.7], { font: DAR, w: 400, size: 150 * s, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 60, name: 'Gün' }),
        k.text('{ay}', [p, p + cw * 0.72, cw, cw * 0.3], { size: 34 * s, w: 800, tr: 100, upper: true, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 16, name: 'Ay' }),
        k.text('{baslik}', [p, H - 400 * u * s, W - 2 * p, 180 * u * s], { font: 'heading', size: 80 * s, color: 'light', maxLines: 2, lh: 1.02, minSize: 36, anchor: 'b', shadow: true, name: 'Başlık' }),
        k.text('{detay}', [p, H - 200 * u * s, W - 2 * p, 50 * u], { size: 32 * s, w: 600, color: 'secondary', maxLines: 1, minSize: 16, name: 'Saat / yer' }),
        k.logo([W - 290 * u, H - 120 * u, 230 * u, 80 * u], 'photo', { align: 'r' }),
      ] };
      return { bg: 'paper', layers: [
        k.photo('foto1', [W * 0.42, 0, W * 0.58, H], { name: 'Fotoğraf' }),
        k.rect([0, 0, W * 0.46, H], { fill: 'primary', name: 'Renk sütunu' }),
        k.text('{gun}', [p, H * 0.12, W * 0.34, 220 * u * s], { font: DAR, w: 400, size: 200 * s, color: 'on:primary', maxLines: 1, minSize: 80, name: 'Gün' }),
        k.text('{ay}', [p, H * 0.12 + 230 * u * s, W * 0.34, 60 * u], { size: 44 * s, w: 800, tr: 120, upper: true, color: 'secondary^primary', maxLines: 1, minSize: 20, name: 'Ay' }),
        k.text('{baslik}', [p, H * 0.5, W * 0.36, H * 0.24], { font: 'heading', size: 54 * s, color: 'on:primary', maxLines: 4, lh: 1.04, minSize: 24, anchor: 't', name: 'Başlık' }),
        k.text('{detay}', [p, H * 0.78, W * 0.36, 70 * u], { size: 28 * s, color: 'on:primary@0.85', maxLines: 2, minSize: 14, anchor: 't', name: 'Saat / yer' }),
        k.logo([p, H - 130 * u, 200 * u, 80 * u], 'primary', { align: 'l' }),
      ] };
    },
  },
  {
    key: 'seri', group: 'carousel', label: ['İpucu serisi', 'Renkli ipucu serisi'], desc: 'Kaydırmalı: kapak, 5 ipucu, iletişim sayfası', photos: 1, sizes: SERI,
    series: { pages: 7, num: 'top' },
    fields: C => [{ key: 'baslik', label: 'Kapak başlığı', def: C.tipT }, ...C.tips.map((t, i) => ({ key: 't' + (i + 1), label: `${i + 1}. ipucu`, def: t })), { key: 'son', label: 'Son sayfa yazısı', def: C.cta }],
    build(c, k, v) {
      const { W, H, u, n, WT, at, sq } = c, p = 80 * u, s = sq ? 0.8 : 1, L = [];
      const bg = v ? 'primary' : 'dark', ink = v ? 'on:primary' : 'light';
      L.push(k.rect([0, H - 18 * u, WT, 18 * u], { fill: 'secondary', name: 'Kesintisiz alt çizgi' }));
      L.push(...at(0, [k.photo('foto1', [0, 0, W, H], { name: 'Kapak fotoğrafı' }), k.rect([0, 0, W, H], { fill: bg + '@0.7', name: 'Kapak perdesi' }),
        k.text('{baslik}', [p, H * 0.3, W - 2 * p, H * 0.36], { font: 'heading', size: 92 * s, color: 'light', maxLines: 4, lh: 1.02, minSize: 40, shadow: true, name: 'Kapak başlığı' }),
        k.text('Kaydır →', [p, H * 0.72, W - 2 * p, 50 * u], { size: 32, w: 700, color: 'secondary', maxLines: 1, hideEmpty: false, name: 'Kaydır' }),
        k.logo([p, 60 * u, 220 * u, 90 * u], 'photo', { align: 'l' })]));
      for (let i = 1; i < n - 1; i++) L.push(...at(i, [
        k.text(String(i).padStart(2, '0'), [p, H * 0.14, W - 2 * p, 260 * u * s], { font: DAR, w: 400, size: 240 * s, color: 'secondary@0.9', maxLines: 1, hideEmpty: false, name: `${i}. numara` }),
        k.text(`{t${i}}`, [p, H * 0.42, W - 2 * p, H * 0.36], { font: 'heading', size: 72 * s, color: ink, maxLines: 4, lh: 1.06, minSize: 32, anchor: 't', name: `${i}. ipucu` }),
      ]));
      L.push(...at(n - 1, [k.text('{son}', [p, H * 0.28, W - 2 * p, H * 0.26], { font: 'heading', size: 76 * s, color: ink, maxLines: 3, lh: 1.04, minSize: 32, name: 'Son sayfa yazısı' }),
        k.text(TEL, [p, H * 0.58, W - 2 * p, 70 * u], { font: 'heading', size: 56 * s, color: 'secondary', maxLines: 1, minSize: 24, name: 'Telefon' }),
        k.text('{instagram|web}', [p, H * 0.58 + 90 * u, W - 2 * p, 50 * u], { size: 32, color: ink + '@0.85', maxLines: 1, minSize: 16, name: 'Instagram' }),
        k.logo([p, H - 200 * u, 240 * u, 100 * u], bg, { align: 'l' })]));
      return { bg, layers: L };
    },
  },
  {
    key: 'seri2', group: 'carousel', label: ['Ürün serisi', 'Kartlı ürün serisi'], desc: 'Kaydırmalı: kapak, 4 ürün, iletişim', photos: 5, sizes: SERI,
    series: [{ pages: 6, num: 'top' }, { pages: 6, num: 'top', arrowColor: 'dark@0.55' }],
    fields: C => [{ key: 'baslik', label: 'Kapak başlığı', def: C.h[1] }, { key: 'urunler', label: 'Ürünler (Ad - fiyat, 4 satır)', type: 'area', def: cleanList(C.izgara) }, { key: 'son', label: 'Son sayfa yazısı', def: C.cta }],
    build(c, k, v) {
      const { W, H, u, n, WT, at, sq } = c, p = 70 * u, s = sq ? 0.8 : 1, L = [];
      const bg = v ? 'paper' : 'primary', ink = v ? 'dark' : 'on:primary';
      L.push(k.rect([0, H * 0.82, WT, 10 * u], { fill: 'secondary', name: 'Kesintisiz çizgi' }));
      L.push(...at(0, [k.photo('foto1', [W * 0.3, 0, W * 0.7, H], { name: 'Kapak fotoğrafı' }), k.rect([0, 0, W * 0.5, H], { fill: bg, name: 'Kapak rengi' }),
        k.text('{baslik}', [p, H * 0.2, W * 0.5 - p - 40 * u, H * 0.5], { font: 'heading', size: 78 * s, color: ink, maxLines: 5, lh: 1.02, minSize: 32, anchor: 't', name: 'Kapak başlığı' }),
        k.logo([p, H - 150 * u, 200 * u, 80 * u], bg, { align: 'l' })]));
      for (let i = 1; i < n - 1; i++) {
        const m = (v ? 60 : 0) * u;
        L.push(...at(i, [k.photo('foto' + (i + 1), [m, m, W - 2 * m, H * 0.7 - m], { radius: (v ? 26 : 0) * u, name: `Ürün ${i} fotoğrafı` }),
          k.text(`{urunler:ad${i - 1}}`, [p, H * 0.72, W * 0.6, H * 0.1], { font: 'heading', size: 54 * s, color: ink, maxLines: 2, lh: 1.02, minSize: 24, name: `Ürün ${i} adı` }),
          k.text(`{urunler:fiyat${i - 1}}`, [W * 0.6, H * 0.72, W * 0.4 - p, H * 0.1], { font: 'heading', size: 58 * s, color: 'secondary^' + bg, align: 'right', maxLines: 1, minSize: 24, name: `Ürün ${i} fiyatı` })]));
      }
      L.push(...at(n - 1, [k.text('{son}', [p, H * 0.3, W - 2 * p, H * 0.26], { font: 'heading', size: 76 * s, color: ink, maxLines: 3, lh: 1.04, minSize: 32, name: 'Son sayfa yazısı' }),
        k.text(TEL, [p, H * 0.6, W - 2 * p, 70 * u], { font: 'heading', size: 56 * s, color: ink, maxLines: 1, minSize: 24, name: 'Telefon' })]));
      return { bg, layers: L };
    },
  },
  {
    key: 'rozet', group: 'tanitim', label: ['Kalite mühürlü', 'Güven rozetli'], desc: 'Mühür rozeti, 4 güvence maddesi', photos: 1,
    fields: C => [{ key: 'muhur', label: 'Mühür yazısı', def: 'GÜVENCE' }, { key: 'baslik', label: 'Başlık', def: C.h[2] }, { key: 'ozellik', label: 'Güvenceler (her satır bir madde)', type: 'area', def: C.feat.join('\n') }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 64 * u, s = sq ? 0.8 : 1;
      const ph = v ? H : H * 0.45, ink = v ? 'light' : 'dark';
      return { bg: v ? 'dark' : 'paper', layers: [
        k.photo('foto1', [0, 0, W, ph], { name: 'Fotoğraf' }),
        ...(v ? [k.rect([0, 0, W, H], { fill: 'dark@0.7', name: 'Perde' })] : []),
        k.mat('rozet-kalite-muhur', [W - 320 * u, v ? 70 * u : ph - 150 * u, 260 * u, 260 * u], { texts: ['{muhur}'], color: 'secondary' }),
        k.text('{baslik}', [p, v ? H * 0.32 : ph + 60 * u, W - 2 * p - (v ? 0 : 240 * u), 150 * u * s], { font: 'heading', size: 68 * s, color: v ? 'light' : 'primary^paper', maxLines: 2, lh: 1.04, minSize: 32, anchor: 't', name: 'Başlık' }),
        k.text('{ozellik:madde}', [p, (v ? H * 0.32 : ph + 60 * u) + 170 * u * s, W - 2 * p, H * 0.3], { size: 34 * s, color: ink, maxLines: 4, lh: 1.4, minSize: 18, anchor: 't', name: 'Güvenceler' }),
        ...foot(c, k, ink, v ? 'dark' : 'light', { y: H - 140 * u }),
      ] };
    },
  },
  {
    key: 'biliyor', group: 'bilgi', label: ['Biliyor muydunuz?', 'Fotoğraflı bilgi'], desc: 'Düşünce balonu ve kısa bilgi', photos: 1,
    fields: C => [{ key: 'bilgi', label: 'Bilgi', type: 'area', def: C.tips[0] + '. ' + C.tips[1] + '.' }, { key: 'kaynak', label: 'Alt yazı', def: '{firma} önerir' }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.82 : 1;
      const L = v ? [k.photo('foto1', [0, H * 0.45, W, H * 0.55], { name: 'Fotoğraf' })] : [k.photo('foto1', [W - 380 * u, H - 380 * u, 460 * u, 460 * u], { mask: 'ellipse', name: 'Köşe fotoğrafı' })];
      L.unshift(k.rect([0, 0, W, H], { fill: v ? 'paper' : 'secondary', name: 'Zemin' }));
      L.push(k.mat('balon-balon-biliyor-muydunuz-balon-dusunce', [p, 60 * u, W * 0.7, 220 * u * s], { align: 'l', color: v ? 'primary' : 'dark' }),
        k.text('{bilgi}', [p, 320 * u * s, W - 2 * p, (v ? H * 0.45 - 340 * u * s : H * 0.42)], { font: 'heading', size: 56 * s, color: v ? 'dark' : 'on:secondary', maxLines: 6, lh: 1.12, minSize: 26, anchor: 't', name: 'Bilgi' }),
        k.text('{kaynak}', [p, v ? H * 0.45 - 70 * u : H - 160 * u, W * 0.6, 46 * u], { size: 28, w: 700, color: v ? 'primary^paper' : 'on:secondary@0.85', maxLines: 1, minSize: 16, name: 'Alt yazı' }));
      return { bg: v ? 'paper' : 'secondary', layers: L };
    },
  },
  {
    key: 'fiyatkutu', group: 'urun', label: ['Fiyat kutulu vitrin', 'Yan fiyat kutusu'], desc: 'Fotoğraf, özellik satırları ve fiyat kutusu', photos: 1, needPrice: true,
    fields: C => [{ key: 'ad', label: 'Ad', def: C.urun[0] }, { key: 'ozellik', label: 'Özellikler', type: 'area', def: C.feat.slice(0, 3).join('\n') }, { key: 'fiyat', label: 'Fiyat', type: 'price', def: C.urun[2] }],
    build(c, k, v) {
      const { W, H, u, sq } = c, p = 60 * u, s = sq ? 0.82 : 1;
      const ph = v ? H : H * 0.56;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, ph], { name: 'Fotoğraf' }),
        ...(v ? [k.rect([0, 0, W * 0.55, H], { fill: 'dark@0.85', fill2: 'dark@0', angle: 0, name: 'Sol perde' })] : [k.rect([0, ph, W, 10 * u], { fill: 'secondary', name: 'Ayraç' })]),
        k.text('{ad}', [p, v ? H * 0.16 : ph + 40 * u, v ? W * 0.5 : W - 2 * p, 150 * u * s], { font: 'heading', size: 66 * s, color: 'light', maxLines: 2, lh: 1.02, minSize: 30, anchor: 't', name: 'Ad' }),
        k.text('{ozellik:madde}', [p, (v ? H * 0.16 : ph + 40 * u) + 160 * u * s, v ? W * 0.48 : W * 0.5, H * 0.26], { size: 30 * s, color: 'light@0.9', maxLines: 4, lh: 1.35, minSize: 16, anchor: 't', name: 'Özellikler' }),
        k.mat('fiyat-fiyat-kutu', v ? [p, H * 0.66, W * 0.46, 200 * u] : [W * 0.56, ph + 160 * u * s, W * 0.44 - p, 200 * u * s], { texts: ['FİYAT', '{fiyat}'], align: v ? 'l' : 'r', color: 'secondary' }),
        k.logo([v ? W - 290 * u : p, H - 130 * u, 230 * u, 90 * u], v ? 'photo' : 'dark', { align: v ? 'r' : 'l' }),
      ] };
    },
  },
];

function tradeTemplates(tradeId) {
  const C = SECTOR_COPY[tradeId] || SECTOR_COPY.genel;
  const out = [];
  for (const Lt of LAYOUTS) {
    if (Lt.needPrice && C.noPrice) continue;
    if (Lt.noRev && C.noPrice) continue; // sağlık/kurum: hasta / vatandaş yorumu reklamda kullanılmaz
    if (Lt.needGift && !C.cekilis) continue;
    for (const v of [0, 1]) {
      const fields = Lt.fields(C);
      out.push({
        id: `s-${tradeId}-${Lt.key}-${v + 1}`, sectors: [tradeId], group: Lt.group, pack: 'sektor',
        label: (C.noBA && Lt.noBA ? Lt.noBA : Lt).label[v], desc: (C.noBA && Lt.noBA ? Lt.noBA : Lt).desc,
        sizes: Lt.sizes || P, photos: Lt.photos, ...(Lt.cutout ? { cutout: true } : {}), ...(Lt.series ? { series: Array.isArray(Lt.series) ? Lt.series[v] : Lt.series } : {}),
        fields, build: (ctx, k) => Lt.build(ctx, k, v, C),
      });
    }
  }
  return out;
}

export const SECTOR_LAYOUTS = LAYOUTS.map(L => L.key);
export const SECTOR_PACK = TRADES.flatMap(t => tradeTemplates(t.id));
export const sectorCounts = () => Object.fromEntries(TRADES.map(t => [t.id, SECTOR_PACK.filter(x => x.sectors[0] === t.id).length]));
export { fmt as _fmt };
