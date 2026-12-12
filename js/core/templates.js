// Sektöre göre hazır şablonlar. Her şablon müşteri kartından renk, font, logo ve bilgileri alır;
// sonra her şey serbestçe düzenlenebilen katmanlara dönüşür. Ölçüler 1080 genişliğe göre yazılır (u).
import { ICON_CHOICES } from './tplengine.js';

export const KINDS = { gonderi: 'Gönderi', story: 'Story', profil: 'Profil' };

const DURUM = ['SATILIK', 'KİRALIK', 'DEVREN SATILIK', 'DEVREN KİRALIK', 'SATILIK ARSA'];
const P45 = ['post45', 'post11', 'post34', 'story'];
const kisiF = { key: 'kisi', label: 'Emlakçı / çalışan', type: 'person' };

// Fotoğraf üstüne yazı için yumuşak karartma
const fadeDown = (k, W, y, h) => k.rect([0, y, W, h], { fill: 'dark@0', fill2: 'dark@0.82', angle: 90, name: 'Karartma' });
const fadeTop = (k, W, h) => k.rect([0, 0, W, h], { fill: 'dark@0.55', fill2: 'dark@0', angle: 90, name: 'Üst karartma' });

// ——— Vitrin şablonlarının ortak parçaları ———
// Özellik satırları: her satırın yazısı ve ikonu ayrı alan; boş satır kendiliğinden kapanır, alttakiler yukarı kayar
function ozF(n, defs) {
  const out = [];
  for (let i = 0; i < n; i++) out.push({ key: 'oz' + (i + 1), label: `${i + 1}. özellik`, def: defs[i] ?? '', iconKey: 'ik' + (i + 1) }, { key: 'ik' + (i + 1), label: `${i + 1}. özellik ikonu`, type: 'choice', options: ICON_CHOICES, def: 'Otomatik', inline: true });
  return out;
}
function stripF(defs, icons) {
  const out = [];
  defs.forEach((d, i) => out.push({ key: 's' + (i + 1), label: `Şerit ${i + 1}`, def: d, iconKey: 'si' + (i + 1) }, { key: 'si' + (i + 1), label: `Şerit ${i + 1} ikonu`, type: 'choice', options: ICON_CHOICES, def: icons[i] || 'Otomatik', inline: true }));
  return out;
}
function feats(k, u, n, o) {
  const { x, y, w, step, size = 30, color = 'light', ic = 'secondary', g = 'oz', w8 = 600, dot = null, from = 0, fgroup = null } = o;
  const isz = o.isz ?? Math.min(step * 0.62, size * 1.25 * u), gap = 18 * u, L = [];
  for (let j = 0; j < n; j++) {
    const i = from + j, key = 'oz' + (i + 1), row = { g, i: j, step, key: `{${key}}` }, ry = y + j * step;
    const iy = ry + (step - isz) / 2;
    if (dot) {
      L.push(k.ellipse([x, iy, isz, isz], { fill: dot, row, name: `${i + 1}. ikon zemini` }));
      L.push(k.icon('onay', [x + isz * 0.22, iy + isz * 0.22, isz * 0.56, isz * 0.56], { fill: ic, pick: 'ik' + (i + 1), textKey: key, row, name: `${i + 1}. ikon` }));
    } else L.push(k.icon('onay', [x, iy, isz, isz], { fill: ic, pick: 'ik' + (i + 1), textKey: key, row, name: `${i + 1}. ikon` }));
    L.push(k.text(`{${key}}`, [x + isz + gap, ry, w - isz - gap, step], { size, w: w8, color, maxLines: 1, row, group: (fgroup || g) + 'f', name: `${i + 1}. özellik` }));
  }
  return L;
}
// Danışman bloğu: daire fotoğraf, ad, unvan, telefon (zemin rengi bg)
function agentBlock(k, u, [bx, by, bw, bh], { bg = 'secondary', align = 'l' } = {}) {
  const ps = bh + 16 * u, L = [];
  const left = align === 'l', px = left ? Math.max(bx, 0) + 26 * u : bx + bw - 26 * u - ps, py = by + (bh - ps) / 2;
  const tx = left ? px + ps + 24 * u : bx + 30 * u, tw = bw - ps - 80 * u;
  L.push(k.rect([bx, by, bw, bh], { fill: bg, radius: 30 * u, showIf: '{kisi|firma}', name: 'Danışman zemini' }),
    k.ellipse([px - 8 * u, py - 8 * u, ps + 16 * u, ps + 16 * u], { fill: 'light', showIf: '{kisi}', name: 'Fotoğraf halkası' }),
    k.photo('kisi', [px, py, ps, ps], { mask: 'ellipse', showIf: '{kisi}', name: 'Kişi fotoğrafı' }),
    k.text('{kisi|firma}', [tx, by + bh * 0.12, tw, bh * 0.3], { font: 'heading', size: 38, color: `on:${bg}`, maxLines: 1, align: left ? 'left' : 'right', name: 'Ad' }),
    k.text('{kisi.unvan}', [tx, by + bh * 0.42, tw, bh * 0.2], { size: 24, color: `on:${bg}@0.8`, maxLines: 1, align: left ? 'left' : 'right', name: 'Unvan' }),
    k.icon('ahize', [left ? tx : tx + tw - 30 * u, by + bh * 0.66, 30 * u, 30 * u], { fill: `on:${bg}`, showIf: '{kisi.telefon|telefon}', name: 'Telefon ikonu' }),
    k.text('{kisi.telefon|telefon}', [left ? tx + 42 * u : tx, by + bh * 0.62, tw - 42 * u, bh * 0.26], { size: 30, w: 700, color: `on:${bg}`, maxLines: 1, align: left ? 'left' : 'right', name: 'Telefon' }));
  return L;
}

// Şeritli ilan: büyük başlık, kenardan taşan renkli şerit, saydam özellik paneli, danışman ya da fiyat bloğu
function vitrinSerit(id, label, desc, { side = 'r', price = false }) {
  return {
    id, sectors: ['emlak'], group: 'ilan', label, desc, sizes: P45, photos: 1,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Yeşil Vadi Evleri' }, { key: 'altbaslik', label: 'Alt başlık', def: 'Şehitler Mahallesi’nde' },
      { key: 'tur', label: 'Şerit yazısı', def: price ? 'Satılık daire' : 'Dubleks satılık daire' },
      ...ozF(5, price ? ['Net 95 m²', '2+1', 'Ara kat', 'Geniş peyzaj alanı', 'Spor salonu ve havuz'] : ['Net 250 m²', '5+1', '6. kat', 'Cam balkonlu', 'Havuz cephe']),
      ...(price ? [{ key: 'fiyat', label: 'Fiyat', type: 'price', def: '3450000' }] : []), kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 48 * u, R = side === 'r', bh = 92 * u, by = H * (sq ? 0.33 : 0.34), step = (sq ? 60 : 76) * u, n = 5;
      const pw = W * 0.5 - pad, px = R ? W * 0.5 : pad, py = by + bh + 28 * u, ph = n * step + 44 * u;
      const L = [
        k.photo('foto1', [0, 0, W, H]), fadeTop(k, W, 380 * u),
        k.rect([0, H * 0.6, W, H * 0.4], { fill: 'dark@0', fill2: 'dark@0.5', angle: 90, name: 'Alt karartma' }),
        k.logo([W / 2 - 170 * u, 40 * u, 340 * u, 116 * u], 'photo'),
        k.text('{baslik}', [pad, 172 * u, W - 2 * pad, 120 * u], { font: 'heading', size: 96, color: 'light', align: 'center', maxLines: 1, shadow: true, name: 'Başlık' }),
        k.text('{altbaslik}', [pad, 290 * u, W - 2 * pad, 56 * u], { size: 42, color: 'light@0.92', align: 'center', maxLines: 1, shadow: true, name: 'Alt başlık' }),
        k.rect(R ? [W * 0.4, by, W * 0.64, bh] : [-W * 0.04, by, W * 0.64, bh], { fill: 'secondary', radius: bh / 2, name: 'Şerit' }),
        k.text('{tur}', R ? [W * 0.4 + 44 * u, by, W * 0.6 - 88 * u, bh] : [44 * u, by, W * 0.6 - 88 * u, bh], { font: 'heading', size: 44, color: 'on:secondary', align: 'center', maxLines: 1, name: 'Şerit yazısı' }),
        k.rect([px, py, pw, ph], { fill: 'dark@0.55', radius: 28 * u, rowBox: { g: 'oz', step, n }, name: 'Özellik paneli' }),
        ...feats(k, u, n, { x: px + 30 * u, y: py + 22 * u, w: pw - 60 * u, step, size: sq ? 30 : 34 }),
      ];
      const ah = (sq ? 150 : 172) * u, ay = H - ah - 48 * u;
      if (!price) L.push(...agentBlock(k, u, R ? [-30 * u, ay, W * 0.5 + 30 * u, ah] : [W * 0.5, ay, W * 0.5 + 30 * u, ah], { align: R ? 'l' : 'r' }));
      else {
        const bx = R ? pad : W * 0.5, bw = W * 0.5 - pad;
        L.push(k.rect([bx, ay - 40 * u, bw, ah], { fill: 'secondary', radius: 28 * u, name: 'Fiyat zemini' }),
          k.text('FİYAT', [bx + 30 * u, ay - 22 * u, bw - 60 * u, 36 * u], { size: 24, w: 700, color: 'on:secondary@0.75', tr: 300, maxLines: 1, name: 'Fiyat etiketi' }),
          k.text('{fiyat}', [bx + 30 * u, ay + 16 * u, bw - 60 * u, ah - 74 * u], { font: 'heading', size: 74, color: 'on:secondary', maxLines: 1, name: 'Fiyat' }),
          k.rect([0, H - 70 * u, W, 70 * u], { fill: 'dark@0.75', name: 'Alt bant' }),
          k.text(['{kisi|firma}', '{kisi.telefon|telefon}'], [pad, H - 70 * u, W - 2 * pad, 70 * u], { size: 26, w: 600, color: 'light', align: 'center', maxLines: 1, sep: '   ·   ', name: 'İletişim' }));
      }
      return { bg: 'dark', layers: L };
    },
  };
}

// Eğik bantlı ilan: fotoğrafın altını kesen eğik koyu bant ve altın kenar, ikonlu liste, halkalar içinde danışman
function vitrinEgik(id, label, desc, { flip = false, price = false }) {
  return {
    id, sectors: ['emlak'], group: 'ilan', label, desc, sizes: P45, photos: 1,
    fields: [
      { key: 'tur', label: 'Büyük başlık', def: price ? 'Kiralık daire' : 'Satılık daire' }, { key: 'baslik', label: 'Bant yazısı', def: 'Kraliyet Bahçesi Sitesi' },
      ...ozF(6, ['163 m²', '3+1', '5. kat', 'Havuzlu', 'Site içerisinde', 'Ebeveyn banyolu']),
      ...(price ? [{ key: 'fiyat', label: 'Fiyat', type: 'price', def: '32.000 ₺ / ay' }] : [{ key: 'konum', label: 'Adres / konum', def: 'Şehitler Mah. Turgutlu' }]), kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 56 * u, y0 = H * (sq ? 0.44 : 0.5), bh = H - y0, a = 0.14, pts = flip ? [[0, 0], [1, a], [1, 1], [0, 1]] : [[0, a], [1, 0], [1, 1], [0, 1]];
      const leftTop = y0 + (flip ? 0 : a * bh), rightTop = y0 + (flip ? a * bh : 0);
      const tY = leftTop + (flip ? 44 : 26) * u, barY = tY + (sq ? 80 : 96) * u, fTop = barY + 92 * u, st = Math.min(54 * u, (H - fTop - 24 * u) / 6);
      const cx = W * 0.79, rTop = rightTop + 36 * u, ps = Math.min(300 * u, H - rTop - 250 * u), pc = rTop + ps / 2, L = [
        k.photo('foto1', [0, 0, W, y0 + bh * 0.3]), fadeTop(k, W, 260 * u),
        k.logo([50 * u, 44 * u, 270 * u, 104 * u], 'photo', { align: 'l' }),
        k.poly(pts, [0, y0 - 18 * u, W, bh + 18 * u], { fill: 'secondary', name: 'Altın kenar' }),
        k.poly(pts, [0, y0, W, bh], { fill: 'dark', name: 'Eğik bant' }),
      ];
      for (const [r, al] of [[1.62, 0.16], [1.36, 0.3], [1.14, 0.55]]) L.push(k.ellipse([cx - ps * r / 2, pc - ps * r / 2, ps * r, ps * r], { stroke: `secondary@${al}`, sw: 3 * u, name: 'Halka' }));
      L.push(k.photo('kisi', [cx - ps / 2, rTop, ps, ps], { mask: 'ellipse', name: 'Kişi fotoğrafı' }),
        k.text('{tur}', [pad, tY, W * 0.56, (sq ? 74 : 90) * u], { font: 'heading', size: sq ? 66 : 80, color: 'light', maxLines: 1, name: 'Büyük başlık' }),
        k.rect([0, barY, W * 0.56, 62 * u], { fill: 'secondary', name: 'Altın bar' }),
        k.text('{baslik}', [pad, barY, W * 0.56 - pad - 20 * u, 62 * u], { size: 32, w: 700, color: 'on:secondary', maxLines: 1, name: 'Bant yazısı' }),
        ...feats(k, u, 6, { x: pad, y: fTop, w: W * 0.5, step: st, size: 28, w8: 500 }));
      const rx = W * 0.58, rw = W * 0.42 - 30 * u;
      let y = rTop + ps + 18 * u;
      L.push(k.text('{kisi|firma}', [rx, y, rw, 46 * u], { font: 'heading', size: 34, color: 'light', align: 'center', upper: true, maxLines: 1, name: 'Ad' }),
        k.text('{kisi.unvan}', [rx, y += 48 * u, rw, 34 * u], { size: 22, color: 'secondary^dark', align: 'center', maxLines: 1, name: 'Unvan' }));
      y += 44 * u;
      L.push(k.icon('ahize', [rx + 10 * u, y + 7 * u, 30 * u, 30 * u], { fill: 'secondary', showIf: '{kisi.telefon|telefon}', name: 'Telefon ikonu' }),
        k.text('{kisi.telefon|telefon}', [rx + 52 * u, y, rw - 52 * u, 44 * u], { size: 28, w: 700, color: 'light', maxLines: 1, name: 'Telefon' }));
      y += 52 * u;
      if (price) L.push(k.text('{fiyat}', [rx, y, rw, 70 * u], { font: 'heading', size: 54, color: 'secondary^dark', align: 'center', maxLines: 1, name: 'Fiyat' }));
      else L.push(k.icon('konum', [rx + 10 * u, y + 6 * u, 30 * u, 30 * u], { fill: 'secondary', showIf: '{konum|adres}', name: 'Konum ikonu' }),
        k.text('{konum|adres}', [rx + 52 * u, y, rw - 52 * u, 44 * u], { size: 24, color: 'light@0.85', maxLines: 1, name: 'Adres' }));
      return { bg: 'dark', layers: L };
    },
  };
}

export const TEMPLATES = [
  // ———————————— EMLAK ————————————
  {
    id: 'emlak-yeni-ilan', group: 'ilan', sectors: ['emlak'], label: 'Yeni ilan', desc: 'Fotoğraf, fiyat ve ilan bilgileri', sizes: P45, photos: 1,
    fields: [
      { key: 'durum', label: 'Durum', type: 'choice', options: DURUM, def: 'SATILIK' },
      { key: 'baslik', label: 'Başlık', def: '3+1 Bahçeli Müstakil Ev' },
      { key: 'konum', label: 'Konum', def: 'Turgutlu · Şehitler Mah.' },
      { key: 'oda', label: 'Oda', def: '3+1' }, { key: 'm2', label: 'm²', def: '145' }, { key: 'kat', label: 'Kat / yaş', def: 'Bahçe katı' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '4250000' }, kisiF,
    ],
    build({ W, H, u, story, sq }, k) {
      const ph = Math.round(H * (story ? 0.6 : sq ? 0.56 : 0.63)), P = ph, pad = 60 * u;
      return { bg: 'primary', layers: [
        k.photo('foto1', [0, 0, W, ph]), fadeTop(k, W, 300 * u),
        k.rect([0, ph, W, H - ph], { fill: 'primary', name: 'Bilgi paneli' }),
        k.logo([56 * u, 50 * u, 280 * u, 110 * u], 'photo', { align: 'l' }),
        k.rect([pad, P - 46 * u, 300 * u, 92 * u], { fill: 'secondary', radius: 46 * u, name: 'Durum etiketi' }),
        k.text('{durum}', [pad + 20 * u, P - 46 * u, 260 * u, 92 * u], { font: 'heading', size: 36, color: 'on:secondary', align: 'center', tr: 120, upper: true, maxLines: 1, name: 'Durum' }),
        k.text('{baslik}', [pad, P + 74 * u, W - 2 * pad, (sq ? 76 : 150) * u], { font: 'heading', size: 62, color: 'on:primary', anchor: 't', maxLines: sq ? 1 : 2, lh: 1.08, name: 'Başlık' }),
        k.text('{konum}', [pad, P + (sq ? 156 : 232) * u, W - 2 * pad, 44 * u], { size: 32, color: 'on:primary@0.82', maxLines: 1, name: 'Konum' }),
        k.text(['{oda}', '{m2} m²', '{kat}'], [pad, P + (sq ? 202 : 282) * u, W - 2 * pad, 44 * u], { size: 30, w: 600, color: 'on:primary', maxLines: 1, name: 'Özellikler' }),
        k.text('{fiyat}', [pad, H - (sq ? 152 : 168) * u, W * 0.52, 96 * u], { font: 'heading', size: 72, color: 'secondary^primary', maxLines: 1, name: 'Fiyat' }),
        k.text('{kisi|firma}', [W * 0.55, H - 160 * u, W * 0.45 - pad, 40 * u], { size: 28, w: 700, color: 'on:primary', align: 'right', maxLines: 1, name: 'Emlakçı' }),
        k.text('{kisi.telefon|telefon}', [W * 0.55, H - 116 * u, W * 0.45 - pad, 40 * u], { size: 30, color: 'on:primary@0.9', align: 'right', maxLines: 1, name: 'Telefon' }),
        k.text('{yasal}', [pad, H - 52 * u, W - 2 * pad, 30 * u], { size: 20, color: 'on:primary@0.6', maxLines: 1, name: 'Yasal bilgi' }),
      ] };
    },
  },
  {
    id: 'emlak-satildi', group: 'duyuru', sectors: ['emlak', 'galeri'], label: 'Satıldı / kiralandı', desc: 'Satılan işi duyur', sizes: P45, photos: 1,
    fields: [
      { key: 'durum2', label: 'Yazı', type: 'choice', options: ['SATILDI', 'KİRALANDI', 'TESLİM EDİLDİ'], def: 'SATILDI' },
      { key: 'baslik', label: 'Alt başlık', def: '3+1 Bahçeli Müstakil Ev · Turgutlu', bySector: { galeri: '2019 Volkswagen Passat 1.6 TDI' } },
      { key: 'tesekkur', label: 'Teşekkür', type: 'area', def: 'Bizi tercih ettiğiniz için teşekkür ederiz. Yeni evinizde mutluluklar!', bySector: { galeri: 'Yeni aracınız hayırlı olsun! Bizi tercih ettiğiniz için teşekkürler.' } },
    ],
    build({ W, H, u }, k) {
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.35', name: 'Karartma' }),
        k.rect([0, H * 0.38, W, H * 0.2], { fill: 'primary@0.94', name: 'Bant' }),
        k.text('{durum2}', [60 * u, H * 0.38, W - 120 * u, H * 0.2], { font: 'heading', size: 150, color: 'on:primary', align: 'center', tr: 80, upper: true, maxLines: 1, name: 'Satıldı' }),
        k.text('{baslik}', [80 * u, H * 0.6, W - 160 * u, 56 * u], { size: 36, w: 700, color: 'light', align: 'center', maxLines: 1, shadow: true, name: 'Alt başlık' }),
        k.text('{tesekkur}', [100 * u, H * 0.6 + 70 * u, W - 200 * u, 100 * u], { size: 30, color: 'light@0.9', align: 'center', maxLines: 2, lh: 1.35, shadow: true, name: 'Teşekkür' }),
        k.logo([W / 2 - 160 * u, H - 210 * u, 320 * u, 130 * u], 'photo'),
      ] };
    },
  },
  {
    id: 'emlak-fiyat-dustu', group: 'duyuru', sectors: ['emlak', 'galeri'], label: 'Fiyat düştü', desc: 'Eski ve yeni fiyat', sizes: P45, photos: 1,
    fields: [
      { key: 'baslik', label: 'Başlık', def: '2+1 Site İçi Daire · Merkez', bySector: { galeri: '2020 Renault Clio 1.0 TCe Touch' } },
      { key: 'eskifiyat', label: 'Eski fiyat', type: 'price', def: '3150000', bySector: { galeri: '985000' } },
      { key: 'fiyat', label: 'Yeni fiyat', type: 'price', def: '2890000', bySector: { galeri: '925000' } }, kisiF,
    ],
    build({ W, H, u, story }, k) {
      const P = Math.round(H * (story ? 0.64 : 0.66)), pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, P]), fadeTop(k, W, 260 * u),
        k.rect([0, P, W, H - P], { fill: 'dark', name: 'Panel' }),
        k.rect([pad, 60 * u, 400 * u, 96 * u], { fill: 'secondary', radius: 12 * u, name: 'Etiket' }),
        k.text('FİYAT DÜŞTÜ', [pad + 16 * u, 60 * u, 368 * u, 96 * u], { font: 'heading', size: 46, color: 'on:secondary', align: 'center', tr: 60, maxLines: 1, name: 'Fiyat düştü' }),
        k.logo([W - 320 * u, 60 * u, 260 * u, 96 * u], 'photo', { align: 'r' }),
        k.text('{baslik}', [pad, P + 40 * u, W - 2 * pad, 52 * u], { size: 34, w: 600, color: 'light', maxLines: 1, name: 'Başlık' }),
        k.text('{eskifiyat}', [pad, P + 106 * u, W * 0.6, 60 * u], { font: 'heading', size: 46, color: 'light@0.55', maxLines: 1, key: 'old', name: 'Eski fiyat' }),
        k.line(pad, P + 136 * u, 300 * u, { color: 'secondary^dark', width: 6 * u, strikeOf: 'old', name: 'Üstü çizili' }),
        k.text('{fiyat}', [pad, P + 172 * u, W * 0.62, 110 * u], { font: 'heading', size: 96, color: 'secondary^dark', maxLines: 1, name: 'Yeni fiyat' }),
        k.text('{kisi|firma}', [W * 0.6, H - 150 * u, W * 0.4 - pad, 40 * u], { size: 26, w: 700, color: 'light', align: 'right', maxLines: 1, name: 'Emlakçı' }),
        k.text('{kisi.telefon|telefon}', [W * 0.6, H - 106 * u, W * 0.4 - pad, 40 * u], { size: 28, color: 'light@0.85', align: 'right', maxLines: 1, name: 'Telefon' }),
      ] };
    },
  },
  {
    id: 'emlak-acik-ev', group: 'duyuru', sectors: ['emlak'], label: 'Açık ev', desc: 'Gezme günü duyurusu', sizes: P45, photos: 1,
    fields: [
      { key: 'tarih', label: 'Tarih', def: '14 Aralık Cumartesi' }, { key: 'saat2', label: 'Saat', def: '11.00 - 16.00' },
      { key: 'adres2', label: 'Adres', type: 'area', def: 'Yeni Mah. Gül Sok. No: 12, Turgutlu' }, kisiF,
    ],
    build({ W, H, u }, k) {
      const pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.38, H * 0.62), fadeTop(k, W, 260 * u),
        k.logo([56 * u, 50 * u, 280 * u, 110 * u], 'photo', { align: 'l' }),
        k.text('AÇIK EV', [pad, H - 580 * u, W - 2 * pad, 140 * u], { font: 'heading', size: 130, color: 'light', tr: 40, maxLines: 1, name: 'Açık ev' }),
        k.text('{tarih}', [pad, H - 430 * u, W - 2 * pad, 60 * u], { size: 44, w: 700, color: 'secondary^dark', maxLines: 1, name: 'Tarih' }),
        k.text('{saat2}', [pad, H - 364 * u, W - 2 * pad, 50 * u], { size: 38, color: 'light', maxLines: 1, name: 'Saat' }),
        k.text('{adres2}', [pad, H - 300 * u, W - 2 * pad, 84 * u], { size: 30, color: 'light@0.82', maxLines: 2, anchor: 't', name: 'Adres' }),
        k.rect([0, H - 110 * u, W, 110 * u], { fill: 'primary', name: 'Alt bant' }),
        k.text(['{kisi|firma}', '{kisi.telefon|telefon}'], [pad, H - 110 * u, W - 2 * pad, 110 * u], { size: 32, w: 600, color: 'on:primary', align: 'center', maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
      ] };
    },
  },
  {
    id: 'emlak-emlakci', group: 'tanitim', sectors: ['emlak', 'galeri', 'genel'], label: 'Ekipten biri', desc: 'Emlakçı / çalışan tanıtımı', sizes: P45, photos: 0,
    fields: [kisiF, { key: 'soz', label: 'Kısa söz', type: 'area', def: 'Hayalinizdeki eve giden yolda yanınızdayım.' }],
    build({ W, H, u, sq, story }, k) {
      const ps = (sq ? 360 : 460) * u, y0 = sq ? 80 * u : H * (story ? 0.17 : 0.13);
      let y = y0 + ps + 44 * u;
      const L = [
        k.ellipse([W * 0.62, -W * 0.2, W * 0.75, W * 0.75], { fill: 'primary@0.5', name: 'Süs daire' }),
        k.ellipse([W / 2 - ps / 2 - 16 * u, y0 - 16 * u, ps + 32 * u, ps + 32 * u], { stroke: 'secondary', sw: 6 * u, name: 'Halka' }),
        k.photo('kisi', [W / 2 - ps / 2, y0, ps, ps], { mask: 'ellipse', name: 'Kişi fotoğrafı' }),
        k.text('{kisi}', [60 * u, y, W - 120 * u, 80 * u], { font: 'heading', size: 64, color: 'light', align: 'center', maxLines: 1, name: 'Ad' }),
        k.text('{kisi.unvan}', [60 * u, y += 86 * u, W - 120 * u, 40 * u], { size: 28, w: 700, color: 'secondary^dark', align: 'center', tr: 180, upper: true, maxLines: 1, name: 'Unvan' }),
        k.text('“{soz}”', [110 * u, y += 64 * u, W - 220 * u, (sq ? 100 : 140) * u], { size: 32, color: 'light@0.85', align: 'center', italic: true, maxLines: 3, lh: 1.35, name: 'Söz' }),
        k.text('{kisi.telefon|telefon}', [60 * u, y += (sq ? 118 : 160) * u, W - 120 * u, 52 * u], { size: 38, w: 700, color: 'light', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.logo([W / 2 - 140 * u, H - 170 * u, 280 * u, 100 * u], 'dark'),
      ];
      return { bg: 'dark', layers: L };
    },
  },
  {
    id: 'emlak-haftanin', group: 'carousel', sectors: ['emlak', 'galeri'], label: 'Haftanın ilanları', desc: '4 ilan tek gönderide', sizes: ['post45', 'post11', 'story'], photos: 4,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'HAFTANIN İLANLARI', bySector: { galeri: 'HAFTANIN ARAÇLARI' } },
      { key: 'ilan1', label: '1. ilan', def: 'Merkez · 3+1 · 3.450.000 ₺', bySector: { galeri: 'Passat 2019 · 1.290.000 ₺' } },
      { key: 'ilan2', label: '2. ilan', def: 'Urganlı · Arsa · 1.200.000 ₺', bySector: { galeri: 'Clio 2021 · 795.000 ₺' } },
      { key: 'ilan3', label: '3. ilan', def: 'Yeni Mah. · 2+1 · 2.350.000 ₺', bySector: { galeri: 'Egea 2020 · 720.000 ₺' } },
      { key: 'ilan4', label: '4. ilan', def: 'Derbent · Villa · 8.900.000 ₺', bySector: { galeri: 'Corolla 2022 · 1.150.000 ₺' } },
    ],
    build({ W, H, u }, k) {
      const top = 200 * u, g = 16 * u, m = 60 * u;
      const cw = (W - 2 * m - g) / 2, ch = (H - top - m - g) / 2;
      const L = [
        k.text('{baslik}', [m, 58 * u, W - 330 * u, 82 * u], { font: 'heading', size: 64, color: 'dark', maxLines: 1, name: 'Başlık' }),
        k.text('{firma}', [m, 138 * u, W - 330 * u, 36 * u], { size: 26, w: 600, color: 'primary^paper', maxLines: 1, tr: 80, name: 'Firma' }),
        k.logo([W - 270 * u, 60 * u, 210 * u, 100 * u], 'paper', { align: 'r' }),
      ];
      for (let i = 0; i < 4; i++) {
        const x = m + (i % 2) * (cw + g), y = top + Math.floor(i / 2) * (ch + g);
        L.push(k.photo('foto' + (i + 1), [x, y, cw, ch], { name: `${i + 1}. fotoğraf` }));
        L.push(k.rect([x, y + ch - 70 * u, cw, 70 * u], { fill: 'primary@0.92', name: 'Etiket zemini' }));
        L.push(k.text(`{ilan${i + 1}}`, [x + 18 * u, y + ch - 70 * u, cw - 36 * u, 70 * u], { size: 24, w: 600, color: 'on:primary', maxLines: 1, name: `${i + 1}. ilan` }));
      }
      return { bg: 'paper', layers: L };
    },
  },
  {
    id: 'emlak-bolge', group: 'tanitim', sectors: ['emlak'], label: 'Bölge tanıtımı', desc: 'Mahalle ve çevre bilgisi', sizes: P45, photos: 1,
    fields: [
      { key: 'bolge', label: 'Bölge', def: 'Turgutlu Merkez' },
      { key: 'maddeler', label: 'Öne çıkanlar (her satır bir madde)', type: 'area', def: 'Okullara 5 dakika yürüme\nÇarşı ve pazar yeri yakın\nToplu taşımaya kolay erişim' },
    ],
    build({ W, H, u }, k) {
      const pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.3, H * 0.7), fadeTop(k, W, 240 * u),
        k.logo([56 * u, 50 * u, 280 * u, 110 * u], 'photo', { align: 'l' }),
        k.text('BÖLGE REHBERİ', [pad, H - 600 * u, W - 2 * pad, 40 * u], { size: 28, w: 700, color: 'secondary^dark', tr: 220, maxLines: 1, name: 'Etiket' }),
        k.text('{bolge}', [pad, H - 550 * u, W - 2 * pad, 220 * u], { font: 'heading', size: 96, color: 'light', maxLines: 2, lh: 1.02, anchor: 'b', name: 'Bölge' }),
        k.text('{maddeler:madde}', [pad, H - 300 * u, W - 2 * pad, 240 * u], { size: 32, color: 'light@0.92', lh: 1.55, maxLines: 5, anchor: 't', name: 'Maddeler' }),
      ] };
    },
  },
  // ———————————— EMLAK VİTRİN (şerit, eğik bant, ticari, arsa…) ————————————
  vitrinSerit('emlak-serit', 'Şeritli ilan', 'Başlık, renkli şerit, özellik paneli, danışman', { side: 'r' }),
  vitrinSerit('emlak-serit-fiyat', 'Şeritli ilan · fiyatlı', 'Sol panel, büyük fiyat kutusu', { side: 'l', price: true }),
  vitrinEgik('emlak-egik', 'Eğik bantlı ilan', 'Eğik bant, ikonlu liste, danışman ve adres', {}),
  vitrinEgik('emlak-egik-fiyat', 'Eğik bantlı ilan · fiyatlı', 'Ters eğim, fiyat öne çıkar', { flip: true, price: true }),
  {
    id: 'emlak-ticari', sectors: ['emlak'], group: 'ticari', label: 'Dükkan / ticari vitrin', desc: 'Büyük m², 4 ikonlu şerit, 5 fotoğraf', sizes: P45, photos: 5,
    fields: [
      { key: 'baslik1', label: 'Başlık 1. satır', def: 'Yeşil alanın' }, { key: 'vurgu', label: 'Başlık vurgu satırı', def: 'tam karşısında' },
      { key: 'm2', label: 'm²', def: '188' }, { key: 'tur', label: 'Tür', def: 'Satılık dükkan' },
      ...ozF(3, ['Ana cadde üzerinde', 'Yüksek tavan, geniş vitrin', 'Kiracılı, hemen getiri']),
      ...stripF(['Cadde cepheli', 'Yüksek tavan', 'Geniş vitrin', 'Depolu'], ['Konum', 'Asansör / bina', 'Ev', 'Anahtar']),
      { key: 'fiyat', label: 'Fiyat (boş bırakılırsa gizlenir)', type: 'price', def: '' },
      { key: 'konum', label: 'Konum', def: 'Turgutlu · Merkez' },
      { key: 'slogan2', label: 'Alt slogan', def: 'Doğru fiyat • Doğru yatırım' }, kisiF,
    ],
    build({ W, H, u }, k) {
      const s = H / 1350, Y = v => v * u * s, pad = 56 * u, L = [];
      const pX = W * 0.46, pH = Y(620);
      L.push(k.photo('foto1', [pX, 0, W - pX, pH], { name: 'Ana fotoğraf' }),
        k.rect([pX - 2 * u, 0, W * 0.3, pH], { fill: 'dark', fill2: 'dark@0', angle: 0, name: 'Yan geçiş' }),
        k.rect([pX, pH - Y(160), W - pX, Y(160) + 2 * u], { fill: 'dark@0', fill2: 'dark', angle: 90, name: 'Alt geçiş' }),
        k.logo([pad, Y(44), 260 * u, Y(100)], 'dark', { align: 'l' }),
        k.text('{baslik1}', [pad, Y(180), W * 0.5, Y(60)], { font: 'heading', size: 46, color: 'light', upper: true, maxLines: 1, group: 'hl', name: 'Başlık' }),
        k.text('{vurgu}', [pad, Y(240), W * 0.5, Y(60)], { font: 'heading', size: 46, color: 'secondary^dark', upper: true, maxLines: 1, group: 'hl', name: 'Vurgu' }),
        k.text('{m2} m²', [pad, Y(300), W * 0.44, Y(150)], { font: 'heading', size: 150, color: 'secondary^dark', maxLines: 1, name: 'm²' }),
        k.text('{tur}', [pad, Y(452), W * 0.44, Y(56)], { font: 'heading', size: 46, color: 'light', upper: true, tr: 40, maxLines: 1, name: 'Tür' }),
        ...feats(k, u, 3, { x: pad, y: Y(520), w: W * 0.42, step: Y(50), size: 26, w8: 500 }),
        k.rect([W - 330 * u, pH - Y(130), 290 * u, Y(84)], { fill: 'secondary', radius: Y(42), showIf: '{fiyat}', name: 'Fiyat zemini' }),
        k.text('{fiyat}', [W - 320 * u, pH - Y(130), 270 * u, Y(84)], { font: 'heading', size: 40, color: 'on:secondary', align: 'center', maxLines: 1, name: 'Fiyat' }));
      const sy = Y(690), sh = Y(124), sw = W - 2 * pad, cw = sw / 4;
      L.push(k.rect([pad, sy, sw, sh], { stroke: 'secondary@0.75', sw: 3 * u, radius: sh / 2, name: 'Özellik şeridi' }));
      for (let i = 0; i < 4; i++) {
        const cx = pad + cw * i;
        if (i) L.push(k.rect([cx - 1 * u, sy + sh * 0.22, 2 * u, sh * 0.56], { fill: 'secondary@0.5', name: 'Ayraç' }));
        L.push(k.icon('onay', [cx + cw / 2 - Y(20), sy + Y(16), Y(40), Y(40)], { fill: 'secondary', pick: 'si' + (i + 1), textKey: 's' + (i + 1), showIf: `{s${i + 1}}`, name: `${i + 1}. şerit ikonu` }),
          k.text(`{s${i + 1}}`, [cx + 14 * u, sy + Y(62), cw - 28 * u, Y(46)], { size: 22, w: 600, color: 'light', align: 'center', maxLines: 1, group: 'strip', name: `${i + 1}. şerit yazısı` }));
      }
      const gy = Y(850), gap = 14 * u, gw = (sw - 3 * gap) / 4, gh = Y(260);
      for (let i = 0; i < 4; i++) L.push(k.photo('foto' + (i + 2), [pad + i * (gw + gap), gy, gw, gh], { radius: 16 * u, name: `${i + 2}. fotoğraf` }));
      const fy = Y(1140), fh = Y(80), fw = sw / 3;
      L.push(k.rect([pad, fy, sw, fh], { fill: 'light@0.06', stroke: 'secondary@0.6', sw: 2 * u, radius: fh / 2, name: 'Alt bilgi' }));
      [['konum', '{konum|adres}'], ['ahize', '{kisi.telefon|telefon}'], ['kure', '{web|instagram}']].forEach(([ic, b], i) => {
        const x = pad + fw * i + 26 * u;
        L.push(k.icon(ic, [x, fy + (fh - Y(30)) / 2, Y(30), Y(30)], { fill: 'secondary', showIf: b, name: 'İkon' }),
          k.text(b, [x + Y(40), fy, fw - Y(40) - 40 * u, fh], { size: 22, color: 'light', maxLines: 1, group: 'foot', name: 'Alt bilgi yazısı' }));
      });
      L.push(k.text('{slogan2}', [pad, Y(1248), sw, Y(52)], { size: 26, w: 700, color: 'light@0.8', align: 'center', tr: 300, upper: true, maxLines: 1, name: 'Slogan' }));
      return { bg: 'dark', layers: L };
    },
  },
  {
    id: 'emlak-arsa', sectors: ['emlak'], group: 'ticari', label: 'Arsa / tarla', desc: 'm² rozeti, ada parsel, imar', sizes: P45, photos: 1,
    fields: [
      { key: 'durum', label: 'Durum', type: 'choice', options: DURUM, def: 'SATILIK ARSA' },
      { key: 'baslik', label: 'Başlık', def: 'Yatırımlık zeytinlik' }, { key: 'konum', label: 'Konum', def: 'Turgutlu · Urganlı' },
      { key: 'm2', label: 'm²', def: '5.400' },
      ...ozF(4, ['İmarlı · %30 emsal', 'Ada 112 · Parsel 7', 'Yola cepheli', 'Elektrik ve su yakın']),
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '3250000' }, kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 60 * u, bs = (sq ? 220 : 250) * u, st = (sq ? 46 : 54) * u, fTop = H - 140 * u - 4 * st;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.3, H * 0.7), fadeTop(k, W, 260 * u),
        k.logo([56 * u, 50 * u, 280 * u, 110 * u], 'photo', { align: 'l' }),
        k.ellipse([W - bs - 50 * u, 46 * u, bs, bs], { fill: 'secondary', name: 'm² rozeti' }),
        k.ellipse([W - bs - 62 * u, 34 * u, bs + 24 * u, bs + 24 * u], { stroke: 'secondary@0.6', sw: 3 * u, name: 'Rozet halkası' }),
        k.text('{m2}', [W - bs - 40 * u, 46 * u + bs * 0.24, bs - 20 * u, bs * 0.34], { font: 'heading', size: 76, color: 'on:secondary', align: 'center', maxLines: 1, name: 'm²' }),
        k.text('m²', [W - bs - 40 * u, 46 * u + bs * 0.58, bs - 20 * u, bs * 0.18], { size: 34, w: 700, color: 'on:secondary', align: 'center', maxLines: 1, name: 'm² yazısı' }),
        k.rect([pad, fTop - 300 * u, 340 * u, 70 * u], { fill: 'secondary', radius: 35 * u, name: 'Durum etiketi' }),
        k.text('{durum}', [pad + 16 * u, fTop - 300 * u, 308 * u, 70 * u], { font: 'heading', size: 30, color: 'on:secondary', align: 'center', tr: 120, upper: true, maxLines: 1, name: 'Durum' }),
        k.text('{baslik}', [pad, fTop - 214 * u, W - 2 * pad, 120 * u], { font: 'heading', size: 84, color: 'light', maxLines: 1, shadow: true, anchor: 'b', name: 'Başlık' }),
        k.icon('konum', [pad, fTop - 80 * u, 38 * u, 38 * u], { fill: 'secondary', showIf: '{konum}', name: 'Konum ikonu' }),
        k.text('{konum}', [pad + 52 * u, fTop - 86 * u, W * 0.6, 50 * u], { size: 34, color: 'light@0.92', maxLines: 1, name: 'Konum' }),
        ...feats(k, u, 4, { x: pad, y: fTop, w: W * 0.52, step: st, size: 28 }),
        k.text('{fiyat}', [W * 0.5, H - 270 * u, W * 0.5 - pad, 110 * u], { font: 'heading', size: 80, color: 'secondary^dark', align: 'right', maxLines: 1, name: 'Fiyat' }),
        k.rect([0, H - 100 * u, W, 100 * u], { fill: 'primary', name: 'Alt bant' }),
        k.text(['{kisi|firma}', '{kisi.telefon|telefon}'], [pad, H - 100 * u, W - 2 * pad, 100 * u], { size: 30, w: 600, color: 'on:primary', align: 'center', maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
      ] };
    },
  },
  {
    id: 'emlak-merkez', sectors: ['emlak'], group: 'ilan', label: 'Ortalı başlık', desc: 'Fotoğraf üstünde ortada başlık ve rozetler', sizes: P45, photos: 1,
    fields: [
      { key: 'durum', label: 'Durum', type: 'choice', options: DURUM, def: 'SATILIK' },
      { key: 'baslik', label: 'Başlık', def: 'Göl manzaralı 4+1 dubleks' },
      { key: 'oda', label: 'Oda', def: '4+1' }, { key: 'm2', label: 'm²', def: '210' }, { key: 'kat', label: 'Kat', def: 'Dubleks' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '6750000' }, kisiF,
    ],
    build({ W, H, u }, k) {
      const pad = 60 * u, cy = H * 0.5, cw = 270 * u, ch = 74 * u, g = 22 * u, x0 = (W - 3 * cw - 2 * g) / 2;
      const L = [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.32', name: 'Karartma' }), fadeDown(k, W, H * 0.55, H * 0.45), fadeTop(k, W, 280 * u),
        k.logo([W / 2 - 160 * u, 50 * u, 320 * u, 120 * u], 'photo'),
        k.line(W * 0.2, cy - 176 * u, W * 0.14, { color: 'secondary', width: 3 * u, name: 'Sol çizgi' }),
        k.line(W * 0.66, cy - 176 * u, W * 0.14, { color: 'secondary', width: 3 * u, name: 'Sağ çizgi' }),
        k.text('{durum}', [W * 0.34, cy - 200 * u, W * 0.32, 48 * u], { size: 30, w: 700, color: 'secondary^dark', align: 'center', tr: 400, upper: true, maxLines: 1, name: 'Durum' }),
        k.text('{baslik}', [pad, cy - 130 * u, W - 2 * pad, 230 * u], { font: 'heading', size: 100, color: 'light', align: 'center', maxLines: 2, lh: 1.04, shadow: true, name: 'Başlık' }),
      ];
      [['{oda}', '{oda}'], ['{m2} m²', '{m2}'], ['{kat}', '{kat}']].forEach(([b, sh], i) => {
        const x = x0 + i * (cw + g), y = cy + 130 * u;
        L.push(k.rect([x, y, cw, ch], { fill: 'light@0.14', stroke: 'light@0.45', sw: 2 * u, radius: ch / 2, showIf: sh, name: 'Rozet' }),
          k.icon(['yatak', 'olcu', 'merdiven'][i], [x + 26 * u, y + (ch - 34 * u) / 2, 34 * u, 34 * u], { fill: 'secondary', showIf: sh, name: 'Rozet ikonu' }),
          k.text(b, [x + 72 * u, y, cw - 96 * u, ch], { size: 30, w: 700, color: 'light', maxLines: 1, group: 'chips', name: 'Rozet yazısı' }));
      });
      L.push(k.text('{fiyat}', [pad, cy + 236 * u, W - 2 * pad, 110 * u], { font: 'heading', size: 88, color: 'secondary^dark', align: 'center', maxLines: 1, shadow: true, name: 'Fiyat' }),
        k.rect([0, H - 104 * u, W, 104 * u], { fill: 'dark@0.7', name: 'Alt bant' }),
        k.text(['{kisi|firma}', '{kisi.telefon|telefon}'], [pad, H - 104 * u, W - 2 * pad, 104 * u], { size: 30, w: 600, color: 'light', align: 'center', maxLines: 1, sep: '   ·   ', name: 'İletişim' }));
      return { bg: 'dark', layers: L };
    },
  },
  {
    id: 'emlak-kolaj', sectors: ['emlak'], group: 'ilan', label: 'Üç fotoğraflı ilan', desc: 'Büyük + iki küçük fotoğraf, iki sütun özellik', sizes: P45, photos: 3,
    fields: [
      { key: 'durum', label: 'Durum', type: 'choice', options: DURUM, def: 'SATILIK' },
      { key: 'baslik', label: 'Başlık', def: 'Site içinde 3+1 daire' }, { key: 'konum', label: 'Konum', def: 'Turgutlu · Yeni Mah.' },
      ...ozF(6, ['145 m² brüt', '3+1', '2. kat', 'Doğalgaz kombi', 'Kapalı otopark', 'Çocuk parkı']),
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '3890000' }, kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 56 * u, st = (sq ? 38 : 46) * u, fTop = H - 70 * u - 3 * st, kY = fTop - 50 * u, tY = kY - 74 * u, seam = tY - 78 * u, g = 8 * u;
      const big = Math.round(seam * 0.66), sm = seam - big - g;
      return { bg: 'paper', layers: [
        k.photo('foto1', [0, 0, W, big], { name: 'Büyük fotoğraf' }), fadeTop(k, W, 240 * u),
        k.photo('foto2', [0, big + g, W / 2 - g / 2, sm], { name: '2. fotoğraf' }),
        k.photo('foto3', [W / 2 + g / 2, big + g, W / 2 - g / 2, sm], { name: '3. fotoğraf' }),
        k.logo([50 * u, 44 * u, 260 * u, 100 * u], 'photo', { align: 'l' }),
        k.rect([pad, seam - 46 * u, 300 * u, 92 * u], { fill: 'secondary', radius: 46 * u, name: 'Durum etiketi' }),
        k.text('{durum}', [pad + 16 * u, seam - 46 * u, 268 * u, 92 * u], { font: 'heading', size: 34, color: 'on:secondary', align: 'center', tr: 100, upper: true, maxLines: 1, name: 'Durum' }),
        k.rect([W - 470 * u, seam - 50 * u, 420 * u, 100 * u], { fill: 'primary', radius: 50 * u, name: 'Fiyat zemini' }),
        k.text('{fiyat}', [W - 450 * u, seam - 50 * u, 380 * u, 100 * u], { font: 'heading', size: 50, color: 'on:primary', align: 'center', maxLines: 1, name: 'Fiyat' }),
        k.text('{baslik}', [pad, tY, W - 2 * pad, 70 * u], { font: 'heading', size: 56, color: 'dark', maxLines: 1, name: 'Başlık' }),
        k.icon('konum', [pad, kY + 6 * u, 30 * u, 30 * u], { fill: 'primary^paper', showIf: '{konum}', name: 'Konum ikonu' }),
        k.text('{konum}', [pad + 42 * u, kY, W * 0.7, 42 * u], { size: 28, color: 'dark@0.75', maxLines: 1, name: 'Konum' }),
        ...feats(k, u, 3, { x: pad, y: fTop, w: W / 2 - pad - 10 * u, step: st, size: 26, color: 'dark', ic: 'primary^paper', g: 'oz', w8: 500 }),
        ...feats(k, u, 3, { x: W / 2 + 10 * u, y: fTop, w: W / 2 - pad - 10 * u, step: st, size: 26, color: 'dark', ic: 'primary^paper', g: 'ozb', w8: 500, from: 3, fgroup: 'oz' }),
        k.text(['{kisi|firma}', '{kisi.telefon|telefon}'], [pad, H - 56 * u, W - 2 * pad, 40 * u], { size: 24, w: 600, color: 'dark@0.7', align: 'center', maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
      ] };
    },
  },
  {
    id: 'emlak-villa', sectors: ['emlak'], group: 'ilan', label: 'Lüks / villa', desc: 'İnce çerçeve, zarif ortalı yazı', sizes: P45, photos: 1,
    fields: [
      { key: 'durum', label: 'Üst yazı', def: 'Satılık villa' }, { key: 'baslik', label: 'Başlık', def: 'Zeytin Bahçesi Villası' },
      { key: 'ozet', label: 'Kısa özet', def: 'Havuzlu · 6+2 · 1.200 m² arsa' }, { key: 'fiyat', label: 'Fiyat', type: 'price', def: '24500000' }, kisiF,
    ],
    build({ W, H, u }, k) {
      const pad = 90 * u, b = H - 120 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.3, H * 0.7), k.rect([0, H * 0.55, W, H * 0.45], { fill: 'dark@0', fill2: 'dark@0.6', angle: 90, name: 'Alt karartma' }), fadeTop(k, W, 240 * u),
        k.rect([32 * u, 32 * u, W - 64 * u, H - 64 * u], { stroke: 'light@0.7', sw: 2 * u, name: 'Çerçeve' }),
        k.logo([W / 2 - 130 * u, 70 * u, 260 * u, 96 * u], 'photo'),
        k.text('{durum}', [pad, b - 470 * u, W - 2 * pad, 44 * u], { size: 28, w: 800, color: 'light', align: 'center', tr: 500, upper: true, maxLines: 1, shadow: true, name: 'Üst yazı' }),
        k.text('{baslik}', [pad, b - 420 * u, W - 2 * pad, 200 * u], { font: 'heading', size: 88, italic: true, color: 'light', align: 'center', maxLines: 2, lh: 1.05, shadow: true, name: 'Başlık' }),
        k.line(W / 2 - 60 * u, b - 196 * u, 120 * u, { color: 'secondary', width: 2 * u, name: 'Çizgi' }),
        k.text('{ozet}', [pad, b - 176 * u, W - 2 * pad, 46 * u], { size: 30, color: 'light@0.88', align: 'center', tr: 40, maxLines: 1, name: 'Özet' }),
        k.text('{fiyat}', [pad, b - 116 * u, W - 2 * pad, 80 * u], { font: 'heading', size: 62, color: 'secondary^dark', align: 'center', maxLines: 1, name: 'Fiyat' }),
        k.text(['{kisi|firma}', '{kisi.telefon|telefon}'], [pad, b - 24 * u, W - 2 * pad, 40 * u], { size: 24, color: 'light@0.8', align: 'center', tr: 60, maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
      ] };
    },
  },
  {
    id: 'emlak-kapak', sectors: ['emlak'], group: 'carousel', label: 'Kaydırmalı gönderi kapağı', desc: 'Carousel ilk sayfası, "kaydır" oku', sizes: P45, photos: 1,
    fields: [
      { key: 'durum', label: 'Durum', type: 'choice', options: DURUM, def: 'SATILIK' },
      { key: 'baslik', label: 'Başlık', def: 'Şehrin kalbinde bahçeli ev' }, { key: 'konum', label: 'Konum', def: 'Turgutlu · Merkez' },
      { key: 'kaydir', label: 'Kaydır yazısı', def: 'Detaylar için kaydır' },
    ],
    build({ W, H, u }, k) {
      const pad = 64 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]),
        k.rect([0, 0, W * 0.78, H], { fill: 'dark@0.88', fill2: 'dark@0', angle: 0, name: 'Sol karartma' }),
        k.logo([pad, 56 * u, 280 * u, 110 * u], 'photo', { align: 'l' }),
        k.rect([pad, H * 0.3, 280 * u, 76 * u], { fill: 'secondary', radius: 38 * u, name: 'Durum etiketi' }),
        k.text('{durum}', [pad + 14 * u, H * 0.3, 252 * u, 76 * u], { font: 'heading', size: 32, color: 'on:secondary', align: 'center', tr: 120, upper: true, maxLines: 1, name: 'Durum' }),
        k.text('{baslik}', [pad, H * 0.3 + 110 * u, W * 0.62, 400 * u], { font: 'heading', size: 104, color: 'light', maxLines: 3, lh: 1.02, anchor: 't', name: 'Başlık' }),
        k.icon('konum', [pad, H * 0.3 + 540 * u, 40 * u, 40 * u], { fill: 'secondary', showIf: '{konum}', name: 'Konum ikonu' }),
        k.text('{konum}', [pad + 54 * u, H * 0.3 + 534 * u, W * 0.55, 52 * u], { size: 34, color: 'light@0.9', maxLines: 1, name: 'Konum' }),
        k.rect([pad, H - 150 * u, 470 * u, 86 * u], { fill: 'light', radius: 43 * u, showIf: '{kaydir}', name: 'Kaydır zemini' }),
        k.text('{kaydir}', [pad + 30 * u, H - 150 * u, 330 * u, 86 * u], { size: 28, w: 700, color: 'dark', maxLines: 1, name: 'Kaydır' }),
        k.rect([pad + 376 * u, H - 130 * u, 70 * u, 46 * u], { kind: 'arrow', fill: 'dark', showIf: '{kaydir}', name: 'Ok' }),
      ] };
    },
  },
  {
    id: 'emlak-detay', sectors: ['emlak'], group: 'carousel', label: 'İlan detayları', desc: 'Carousel iç sayfası: 6 özellik, fiyat, danışman', sizes: P45, photos: 1,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Öne çıkan özellikler' },
      ...ozF(6, ['145 m² brüt · 130 m² net', '3+1 · ebeveyn banyolu', '4. kat · asansörlü', 'Güney cephe, cam balkon', 'Kapalı otopark', 'Okula 5 dakika']),
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '3890000' }, kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 60 * u, ph = H * (sq ? 0.28 : 0.32), st = (sq ? 58 : 70) * u, fTop = pad + ph + 130 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [pad, pad, W - 2 * pad, ph], { radius: 26 * u }),
        k.logo([W - 300 * u, pad + 24 * u, 250 * u, 90 * u], 'photo', { align: 'r' }),
        k.text('{baslik}', [pad, pad + ph + 34 * u, W - 2 * pad, 76 * u], { font: 'heading', size: 58, color: 'light', maxLines: 1, name: 'Başlık' }),
        ...feats(k, u, 6, { x: pad, y: fTop, w: W - 2 * pad, step: st, size: 32, dot: 'secondary@0.18', isz: st * 0.8 }),
        k.rect([0, H - 170 * u, W, 170 * u], { fill: 'primary', name: 'Alt panel' }),
        k.photo('kisi', [pad, H - 145 * u, 120 * u, 120 * u], { mask: 'ellipse', name: 'Kişi fotoğrafı' }),
        k.text('{kisi}', [pad + 140 * u, H - 140 * u, W * 0.4, 50 * u], { size: 32, w: 700, color: 'on:primary', maxLines: 1, name: 'Ad' }),
        k.text('{kisi.telefon|telefon}', [pad + 140 * u, H - 86 * u, W * 0.4, 46 * u], { size: 28, color: 'on:primary@0.85', maxLines: 1, name: 'Telefon' }),
        k.text('{fiyat}', [W * 0.5, H - 140 * u, W * 0.5 - pad, 110 * u], { font: 'heading', size: 70, color: 'secondary^primary', align: 'right', maxLines: 1, name: 'Fiyat' }),
      ] };
    },
  },
  {
    id: 'emlak-danisman', sectors: ['emlak', 'genel'], group: 'tanitim', label: 'Danışman kartı', desc: 'Halkalı fotoğraf, ikonlu iletişim', sizes: P45, photos: 0,
    fields: [kisiF, { key: 'soz', label: 'Kısa söz', type: 'area', def: 'Doğru evi doğru fiyata bulmak için buradayım.' }],
    build({ W, H, u, sq }, k) {
      const pad = 64 * u, ps = (sq ? 360 : 440) * u, cx = W / 2, top = sq ? 90 * u : H * 0.12, L = [];
      for (const [r, a] of [[1.5, 0.18], [1.3, 0.32], [1.13, 0.6]]) L.push(k.ellipse([cx - ps * r / 2, top + ps / 2 - ps * r / 2, ps * r, ps * r], { stroke: `secondary@${a}`, sw: 3 * u, name: 'Halka' }));
      L.unshift(k.poly([[0, 0.55], [1, 0.35], [1, 1], [0, 1]], [0, H * 0.45, W, H * 0.55], { fill: 'primary', name: 'Eğik zemin' }));
      L.push(k.photo('kisi', [cx - ps / 2, top, ps, ps], { mask: 'ellipse', name: 'Kişi fotoğrafı' }));
      let y = top + ps + (sq ? 50 : 70) * u;
      L.push(k.text('{kisi}', [pad, y, W - 2 * pad, 70 * u], { font: 'heading', size: 60, color: 'light', align: 'center', upper: true, maxLines: 1, name: 'Ad' }),
        k.text('{kisi.unvan}', [pad, y += 76 * u, W - 2 * pad, 40 * u], { size: 26, w: 700, color: 'secondary^dark', align: 'center', tr: 200, upper: true, maxLines: 1, name: 'Unvan' }),
        k.text('“{soz}”', [pad + 40 * u, y += 56 * u, W - 2 * pad - 80 * u, (sq ? 60 : 96) * u], { size: 28, italic: true, color: 'light@0.85', align: 'center', maxLines: sq ? 2 : 3, lh: 1.3, name: 'Söz' }));
      y += (sq ? 80 : 120) * u;
      const rows = [['ahize', '{kisi.telefon|telefon}'], ['kure', '{web|instagram}'], ['konum', '{adres}']], rh = (sq ? 44 : 54) * u, rx = W * 0.22;
      rows.forEach(([ic, b], i) => L.push(
        k.icon(ic, [rx, y + i * rh + (rh - 32 * u) / 2, 32 * u, 32 * u], { fill: 'secondary^primary', showIf: b, row: { g: 'ct', i, step: rh, key: b }, name: 'İkon' }),
        k.text(b, [rx + 50 * u, y + i * rh, W * 0.62, rh], { size: 28, w: 600, color: 'on:primary', maxLines: 1, row: { g: 'ct', i, step: rh, key: b }, group: 'ct', name: 'İletişim' })));
      L.push(k.logo([pad, H - 130 * u, 240 * u, 80 * u], 'primary', { align: 'l' }));
      return { bg: 'dark', layers: L };
    },
  },
  // ———————————— YEMEK ————————————
  {
    id: 'yemek-menu', sectors: ['yemek'], label: 'Menü / fiyat listesi', desc: 'Satır satır ürün ve fiyat', sizes: P45, photos: 0,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'MENÜ' }, { key: 'altbaslik', label: 'Alt başlık', def: 'Ev yapımı lezzetler' },
      { key: 'menu', label: 'Ürünler (her satır: ad - fiyat)', type: 'area', def: 'Adana kebap - 320\nUrfa kebap - 320\nKarışık ızgara - 450\nTavuk şiş - 260\nLahmacun - 90\nKünefe - 140\nAyran - 30' },
    ],
    build({ W, H, u }, k) {
      const top = 320 * u, bottom = H - 210 * u;
      return { bg: 'dark', layers: [
        k.text('{baslik}', [60 * u, 60 * u, W - 120 * u, 130 * u], { font: 'heading', size: 120, color: 'secondary^dark', align: 'center', tr: 60, maxLines: 1, name: 'Başlık' }),
        k.text('{altbaslik}', [60 * u, 190 * u, W - 120 * u, 70 * u], { font: 'script', size: 48, color: 'light', align: 'center', maxLines: 1, name: 'Alt başlık' }),
        k.line(W / 2 - 80 * u, 286 * u, 160 * u, { color: 'secondary^dark', width: 4 * u }),
        k.text('{menu:ad}', [100 * u, top, W * 0.58, bottom - top], { size: 38, color: 'light', lh: 1.75, anchor: 't', group: 'menu', name: 'Ürünler' }),
        k.text('{menu:fiyat}', [W * 0.62, top, W * 0.38 - 100 * u, bottom - top], { size: 38, w: 700, color: 'secondary^dark', align: 'right', lh: 1.75, anchor: 't', group: 'menu', name: 'Fiyatlar' }),
        k.text(['{telefon}', '{instagram}'], [60 * u, H - 190 * u, W - 120 * u, 44 * u], { size: 28, color: 'light@0.8', align: 'center', maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
        k.logo([W / 2 - 120 * u, H - 130 * u, 240 * u, 90 * u], 'dark'),
      ] };
    },
  },
  {
    id: 'yemek-gunun', sectors: ['yemek'], label: 'Günün yemeği', desc: 'Fotoğraf, ad ve fiyat', sizes: P45, photos: 1,
    fields: [
      { key: 'ust', label: 'Üst yazı', def: 'Günün yemeği' }, { key: 'yemek', label: 'Yemek adı', def: 'Fırında Kuzu Tandır' },
      { key: 'aciklama', label: 'Açıklama', type: 'area', def: 'Pilav ve közlenmiş biber ile' }, { key: 'fiyat', label: 'Fiyat', type: 'price', def: '380' },
    ],
    build({ W, H, u }, k) {
      const pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.42, H * 0.58), fadeTop(k, W, 240 * u),
        k.logo([56 * u, 50 * u, 260 * u, 100 * u], 'photo', { align: 'l' }),
        k.text('{ust}', [pad, H - 450 * u, W - 420 * u, 90 * u], { font: 'script', size: 72, color: 'secondary^dark', maxLines: 1, name: 'Üst yazı' }),
        k.text('{yemek}', [pad, H - 360 * u, W - 420 * u, 210 * u], { font: 'heading', size: 104, color: 'light', maxLines: 2, lh: 1.0, anchor: 't', name: 'Yemek' }),
        k.text('{aciklama}', [pad, H - 140 * u, W - 2 * pad, 80 * u], { size: 30, color: 'light@0.85', maxLines: 2, name: 'Açıklama' }),
        k.ellipse([W - 300 * u, H - 420 * u, 240 * u, 240 * u], { fill: 'secondary', name: 'Fiyat dairesi' }),
        k.text('{fiyat}', [W - 290 * u, H - 420 * u, 220 * u, 240 * u], { font: 'heading', size: 60, color: 'on:secondary', align: 'center', maxLines: 1, name: 'Fiyat' }),
      ] };
    },
  },
  {
    id: 'yemek-paket', sectors: ['yemek'], label: 'Paket servis', desc: 'Sipariş hattı', sizes: P45, photos: 1,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'PAKET SERVİS' }, { key: 'not', label: 'Kısa not', def: 'Sıcacık kapınızda' }, { key: 'saat', label: 'Çalışma saati', def: 'Her gün 11.00 - 23.00' }],
    build({ W, H, u, sq, story }, k) {
      const d = (sq ? 440 : 600) * u, y0 = (sq ? 60 : 90) * u + (story ? (H - 1350 * u) / 2 : 0);
      let y = y0 + d + 40 * u;
      return { bg: 'primary', layers: [
        k.ellipse([W / 2 - d / 2 - 18 * u, y0 - 18 * u, d + 36 * u, d + 36 * u], { stroke: 'on:primary@0.4', sw: 6 * u, name: 'Halka' }),
        k.photo('foto1', [W / 2 - d / 2, y0, d, d], { mask: 'ellipse' }),
        k.text('{baslik}', [60 * u, y, W - 120 * u, 120 * u], { font: 'heading', size: 110, color: 'on:primary', align: 'center', maxLines: 1, name: 'Başlık' }),
        k.text('{not}', [60 * u, y += 128 * u, W - 120 * u, 50 * u], { size: 34, color: 'on:primary@0.85', align: 'center', maxLines: 1, name: 'Not' }),
        k.text('{telefon}', [60 * u, y += 72 * u, W - 120 * u, 110 * u], { font: 'heading', size: 92, color: 'secondary^primary', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.text('{saat}', [60 * u, y += 118 * u, W - 120 * u, 40 * u], { size: 28, color: 'on:primary@0.8', align: 'center', maxLines: 1, name: 'Saat' }),
        k.logo([W / 2 - 120 * u, H - 130 * u, 240 * u, 90 * u], 'primary'),
      ] };
    },
  },
  {
    id: 'yemek-yeni-lezzet', sectors: ['yemek'], label: 'Yeni lezzet', desc: 'Yeni ürün tanıtımı', sizes: P45, photos: 1,
    fields: [{ key: 'ust', label: 'Üst yazı', def: 'Yeni lezzetimiz' }, { key: 'yemek', label: 'Ürün', def: 'Fıstıklı Katmer' }, { key: 'aciklama', label: 'Açıklama', type: 'area', def: 'Antep fıstığı ve kaymak ile, sıcak servis' }],
    build({ W, H, u }, k) {
      const pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.42, H * 0.58), fadeTop(k, W, 240 * u),
        k.rect([pad, 60 * u, 180 * u, 80 * u], { fill: 'secondary', radius: 40 * u, name: 'Yeni etiketi' }),
        k.text('YENİ', [pad, 60 * u, 180 * u, 80 * u], { font: 'heading', size: 40, color: 'on:secondary', align: 'center', tr: 150, maxLines: 1, name: 'Yeni' }),
        k.logo([W - 320 * u, 50 * u, 260 * u, 100 * u], 'photo', { align: 'r' }),
        k.text('{ust}', [pad, H - 430 * u, W - 2 * pad, 90 * u], { font: 'script', size: 68, color: 'light', maxLines: 1, name: 'Üst yazı' }),
        k.text('{yemek}', [pad, H - 345 * u, W - 2 * pad, 210 * u], { font: 'heading', size: 112, color: 'light', maxLines: 2, lh: 1.0, anchor: 't', name: 'Ürün' }),
        k.text('{aciklama}', [pad, H - 130 * u, W - 2 * pad, 80 * u], { size: 30, color: 'light@0.85', maxLines: 2, name: 'Açıklama' }),
      ] };
    },
  },
  // ———————————— SANAYİ ————————————
  {
    id: 'sanayi-hizmetler', sectors: ['sanayi'], label: 'Hizmet listesi', desc: 'Yaptığınız işler madde madde', sizes: P45, photos: 0,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'HİZMETLERİMİZ' }, { key: 'hizmetler', label: 'Hizmetler (her satır bir madde)', type: 'area', def: 'Motor bakım ve onarım\nFren ve balata değişimi\nAğır bakım\nKlima gazı dolumu\nAkü ve elektrik arızaları\nOto ekspertiz' }],
    build({ W, H, u }, k) {
      const x = 80 * u;
      return { bg: 'dark', layers: [
        k.rect([0, 0, 24 * u, H], { fill: 'primary', name: 'Kenar çizgisi' }),
        k.text('{firma}', [x, 80 * u, W - 2 * x, 40 * u], { size: 28, w: 700, color: 'secondary^dark', tr: 200, upper: true, maxLines: 1, name: 'Firma' }),
        k.text('{baslik}', [x, 130 * u, W - 2 * x, 130 * u], { font: 'heading', size: 110, color: 'light', maxLines: 1, name: 'Başlık' }),
        k.text('{hizmetler:madde}', [x, 310 * u, W - 2 * x, H - 310 * u - 230 * u], { size: 38, color: 'light', lh: 1.62, anchor: 't', name: 'Hizmetler' }),
        k.rect([0, H - 180 * u, W, 180 * u], { fill: 'primary', name: 'Alt bant' }),
        k.text('{telefon}', [x, H - 160 * u, W * 0.6, 84 * u], { font: 'heading', size: 66, color: 'on:primary', maxLines: 1, name: 'Telefon' }),
        k.text('{adres}', [x, H - 74 * u, W * 0.6, 40 * u], { size: 24, color: 'on:primary@0.85', maxLines: 1, name: 'Adres' }),
        k.logo([W - 330 * u, H - 160 * u, 250 * u, 140 * u], 'primary', { align: 'r' }),
      ] };
    },
  },
  {
    id: 'sanayi-bakim', sectors: ['sanayi', 'galeri'], label: 'Kampanyalı bakım', desc: 'Paket fiyatı ve içerik', sizes: P45, photos: 1,
    fields: [
      { key: 'etiket', label: 'Etiket', def: 'KAMPANYA' }, { key: 'baslik', label: 'Başlık', def: 'Kış Bakım Paketi' },
      { key: 'dahil', label: 'Pakete dahil (her satır)', type: 'area', def: 'Yağ ve filtre değişimi\nAntifriz kontrolü\nAkü testi\nLastik kontrolü' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '2490' }, { key: 'tarih', label: 'Geçerlilik', def: 'Kampanya 31 Aralık’a kadar geçerlidir.' },
    ],
    build({ W, H, u }, k) {
      const P = H * 0.5, pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, P]), fadeTop(k, W, 220 * u), k.rect([0, P, W, H - P], { fill: 'dark', name: 'Panel' }),
        k.logo([W - 300 * u, 50 * u, 240 * u, 90 * u], 'photo', { align: 'r' }),
        k.rect([pad, P - 50 * u, 360 * u, 100 * u], { fill: 'secondary', radius: 10 * u, name: 'Etiket zemini' }),
        k.text('{etiket}', [pad + 14 * u, P - 50 * u, 332 * u, 100 * u], { font: 'heading', size: 50, color: 'on:secondary', align: 'center', tr: 80, maxLines: 1, name: 'Etiket' }),
        k.text('{baslik}', [pad, P + 84 * u, W - 2 * pad, 90 * u], { font: 'heading', size: 68, color: 'light', maxLines: 1, name: 'Başlık' }),
        k.text('{dahil:madde}', [pad, P + 190 * u, W * 0.56, 240 * u], { size: 30, color: 'light@0.9', lh: 1.55, anchor: 't', name: 'İçerik' }),
        k.ellipse([W - 360 * u, P + 180 * u, 290 * u, 290 * u], { fill: 'primary', name: 'Fiyat dairesi' }),
        k.text('{fiyat}', [W - 350 * u, P + 180 * u, 270 * u, 290 * u], { font: 'heading', size: 68, color: 'on:primary', align: 'center', maxLines: 1, name: 'Fiyat' }),
        k.text('{tarih}', [pad, H - 110 * u, W - 2 * pad, 40 * u], { size: 24, color: 'light@0.7', maxLines: 1, name: 'Geçerlilik' }),
      ] };
    },
  },
  // ———————————— GİYİM ————————————
  {
    id: 'giyim-yeni-sezon', sectors: ['giyim'], label: 'Yeni sezon', desc: 'Çerçeveli zarif tanıtım', sizes: P45, photos: 1,
    fields: [{ key: 'ust', label: 'Başlık', def: 'Yeni Sezon' }, { key: 'sezon', label: 'Alt yazı', def: 'İlkbahar / Yaz 2027' }],
    build({ W, H, u }, k) {
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.45, H * 0.55),
        k.rect([40 * u, 40 * u, W - 80 * u, H - 80 * u], { stroke: 'light@0.9', sw: 3 * u, name: 'Çerçeve' }),
        k.logo([W / 2 - 150 * u, 90 * u, 300 * u, 110 * u], 'photo'),
        k.text('{ust}', [80 * u, H - 470 * u, W - 160 * u, 170 * u], { font: 'script', size: 140, color: 'light', align: 'center', maxLines: 1, name: 'Başlık' }),
        k.text('{sezon}', [80 * u, H - 290 * u, W - 160 * u, 44 * u], { size: 30, w: 500, color: 'light', align: 'center', tr: 300, upper: true, maxLines: 1, name: 'Alt yazı' }),
        k.text('{instagram}', [80 * u, H - 200 * u, W - 160 * u, 40 * u], { size: 26, color: 'light@0.8', align: 'center', maxLines: 1, name: 'Instagram' }),
      ] };
    },
  },
  {
    id: 'giyim-urun', sectors: ['giyim'], label: 'Ürün kartı', desc: 'Ürün, fiyat ve beden', sizes: P45, photos: 1,
    fields: [{ key: 'etiket', label: 'Etiket', def: 'YENİ' }, { key: 'urun', label: 'Ürün adı', def: 'Keten Gömlek Elbise' }, { key: 'fiyat', label: 'Fiyat', type: 'price', def: '1290' }, { key: 'beden', label: 'Bedenler', def: 'S · M · L · XL' }],
    build({ W, H, u }, k) {
      const m = 60 * u, ph = H * 0.66, Y = m + ph;
      return { bg: 'paper', layers: [
        k.photo('foto1', [m, m, W - 2 * m, ph], { radius: 24 * u }),
        k.rect([m + 30 * u, m + 30 * u, 170 * u, 64 * u], { fill: 'secondary', radius: 32 * u, name: 'Etiket zemini' }),
        k.text('{etiket}', [m + 30 * u, m + 30 * u, 170 * u, 64 * u], { size: 26, w: 700, color: 'on:secondary', align: 'center', tr: 150, upper: true, maxLines: 1, name: 'Etiket' }),
        k.text('{urun}', [m, Y + 34 * u, W * 0.58, 74 * u], { font: 'heading', size: 54, color: 'dark', maxLines: 1, name: 'Ürün' }),
        k.text('{fiyat}', [W * 0.6, Y + 34 * u, W * 0.4 - m, 74 * u], { font: 'heading', size: 60, color: 'primary^paper', align: 'right', maxLines: 1, name: 'Fiyat' }),
        k.text('{beden}', [m, Y + 116 * u, W * 0.6, 40 * u], { size: 28, color: 'dark@0.7', tr: 100, maxLines: 1, name: 'Bedenler' }),
        k.text('{instagram}', [m, H - 112 * u, W * 0.6, 40 * u], { size: 26, w: 600, color: 'dark@0.75', maxLines: 1, name: 'Instagram' }),
        k.logo([W - 290 * u, H - 130 * u, 230 * u, 80 * u], 'paper', { align: 'r' }),
      ] };
    },
  },
  {
    id: 'giyim-kombin', sectors: ['giyim'], label: 'Kombin', desc: 'Bir büyük, iki küçük fotoğraf', sizes: ['post45', 'post11'], photos: 3,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'Günün kombini' }, { key: 'detay', label: 'Detay', def: 'Ceket 1.890 ₺ · Pantolon 990 ₺' }],
    build({ W, H, u }, k) {
      const m = 40 * u, g = 16 * u, bw = W * 0.58, bh = H - 200 * u, sx = m + bw + g, sw = W - sx - m, sh = (bh - g) / 2;
      return { bg: 'paper', layers: [
        k.photo('foto1', [m, m, bw, bh - m + 40 * u]), k.photo('foto2', [sx, m, sw, sh]), k.photo('foto3', [sx, m + sh + g, sw, sh]),
        k.text('{baslik}', [50 * u, H - 156 * u, W * 0.62, 90 * u], { font: 'script', size: 74, color: 'dark', maxLines: 1, name: 'Başlık' }),
        k.text('{detay}', [56 * u, H - 72 * u, W * 0.62, 40 * u], { size: 26, color: 'dark@0.7', maxLines: 1, name: 'Detay' }),
        k.logo([W - 280 * u, H - 140 * u, 230 * u, 90 * u], 'paper', { align: 'r' }),
      ] };
    },
  },
  {
    id: 'giyim-indirim', sectors: ['giyim', 'yemek', 'genel'], label: 'İndirim (fotoğraflı)', desc: 'Büyük oran, fotoğraf zemin', sizes: P45, photos: 1,
    fields: [{ key: 'oran', label: 'Oran', def: '%50' }, { key: 'baslik', label: 'Başlık', def: 'SEZON SONU İNDİRİMİ' }, { key: 'tarih', label: 'Tarih', def: '15 - 31 Aralık' }],
    build({ W, H, u }, k) {
      const y = H * 0.24;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.48', name: 'Karartma' }),
        k.text('{oran}', [60 * u, y, W - 120 * u, 330 * u], { font: 'heading', size: 320, color: 'light', align: 'center', maxLines: 1, lh: 1, name: 'Oran' }),
        k.text('{baslik}', [60 * u, y + 340 * u, W - 120 * u, 70 * u], { size: 48, w: 700, color: 'light', align: 'center', tr: 140, maxLines: 1, name: 'Başlık' }),
        k.rect([W / 2 - 90 * u, y + 434 * u, 180 * u, 8 * u], { fill: 'secondary', name: 'Çizgi' }),
        k.text('{tarih}', [60 * u, y + 466 * u, W - 120 * u, 50 * u], { size: 34, color: 'light@0.9', align: 'center', maxLines: 1, name: 'Tarih' }),
        k.logo([W / 2 - 150 * u, H - 190 * u, 300 * u, 120 * u], 'photo'),
      ] };
    },
  },
  // ———————————— OTO GALERİ ————————————
  {
    id: 'galeri-arac', sectors: ['galeri'], label: 'Satılık araç', desc: 'Yıl, km, yakıt, vites, fiyat', sizes: P45, photos: 1,
    fields: [
      { key: 'marka', label: 'Araç', def: '2021 Volkswagen Golf 1.5 eTSI' }, { key: 'yil', label: 'Yıl', def: '2021' }, { key: 'km', label: 'Km', def: '48.000' },
      { key: 'yakit', label: 'Yakıt', def: 'Benzin' }, { key: 'vites', label: 'Vites', def: 'Otomatik' }, { key: 'fiyat', label: 'Fiyat', type: 'price', def: '1385000' }, kisiF,
    ],
    build({ W, H, u }, k) {
      const P = H * 0.58, pad = 60 * u, g = 16 * u, bw = (W - 2 * pad - 3 * g) / 4, by = P + 150 * u;
      const L = [
        k.photo('foto1', [0, 0, W, P]), fadeTop(k, W, 240 * u), k.rect([0, P, W, H - P], { fill: 'dark', name: 'Panel' }),
        k.rect([0, P - 8 * u, W, 8 * u], { fill: 'primary', name: 'Çizgi' }),
        k.logo([56 * u, 50 * u, 260 * u, 100 * u], 'photo', { align: 'l' }),
        k.text('{marka}', [pad, P + 40 * u, W - 2 * pad, 90 * u], { font: 'heading', size: 68, color: 'light', maxLines: 1, name: 'Araç' }),
      ];
      [['YIL', '{yil}'], ['KM', '{km}'], ['YAKIT', '{yakit}'], ['VİTES', '{vites}']].forEach(([lbl, b], i) => {
        const x = pad + i * (bw + g);
        L.push(k.rect([x, by, bw, 126 * u], { fill: 'light@0.08', radius: 14 * u, name: 'Kutu' }));
        L.push(k.text(lbl, [x + 18 * u, by + 16 * u, bw - 36 * u, 32 * u], { size: 22, w: 700, color: 'light@0.6', tr: 140, maxLines: 1, align: 'center', hideEmpty: false, name: lbl }));
        L.push(k.text(b, [x + 12 * u, by + 54 * u, bw - 24 * u, 56 * u], { size: 36, w: 700, color: 'light', maxLines: 1, align: 'center', name: lbl + ' değeri' }));
      });
      L.push(k.text('{fiyat}', [pad, H - 176 * u, W * 0.56, 104 * u], { font: 'heading', size: 84, color: 'secondary^dark', maxLines: 1, name: 'Fiyat' }));
      L.push(k.text('{kisi.telefon|telefon}', [W * 0.56, H - 160 * u, W * 0.44 - pad, 46 * u], { size: 32, w: 700, color: 'light', align: 'right', maxLines: 1, name: 'Telefon' }));
      L.push(k.text('{kisi|firma}', [W * 0.56, H - 108 * u, W * 0.44 - pad, 36 * u], { size: 24, color: 'light@0.7', align: 'right', maxLines: 1, name: 'Ad' }));
      return { bg: 'dark', layers: L };
    },
  },
  {
    id: 'galeri-yeni-gelenler', sectors: ['galeri'], label: 'Yeni gelenler', desc: '3 araç tek gönderide', sizes: ['post45', 'post11', 'story'], photos: 3,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'YENİ GELENLER' }, { key: 'arac1', label: '1. araç', def: '2022 Toyota Corolla · Hybrid' }, { key: 'arac2', label: '2. araç', def: '2020 Fiat Egea · Dizel' }, { key: 'arac3', label: '3. araç', def: '2019 Ford Focus · Benzin' }],
    build({ W, H, u }, k) {
      const m = 60 * u, g = 16 * u, top = 200 * u, avail = H - top - m, bh = (avail - g) * 0.56, sh = avail - g - bh, sw = (W - 2 * m - g) / 2;
      const cells = [[m, top, W - 2 * m, bh], [m, top + bh + g, sw, sh], [m + sw + g, top + bh + g, sw, sh]];
      const L = [
        k.text('{baslik}', [m, 60 * u, W - 330 * u, 110 * u], { font: 'heading', size: 92, color: 'light', maxLines: 1, name: 'Başlık' }),
        k.logo([W - 270 * u, 64 * u, 210 * u, 100 * u], 'dark', { align: 'r' }),
      ];
      cells.forEach((c, i) => {
        L.push(k.photo('foto' + (i + 1), c, { name: `${i + 1}. fotoğraf` }));
        L.push(k.rect([c[0], c[1] + c[3] - 64 * u, c[2], 64 * u], { fill: 'primary@0.92', name: 'Etiket zemini' }));
        L.push(k.text(`{arac${i + 1}}`, [c[0] + 18 * u, c[1] + c[3] - 64 * u, c[2] - 36 * u, 64 * u], { size: 24, w: 600, color: 'on:primary', maxLines: 1, name: `${i + 1}. araç` }));
      });
      return { bg: 'dark', layers: L };
    },
  },
  // ———————————— HER SEKTÖR ————————————
  {
    id: 'ortak-duyuru', sectors: ['*'], label: 'Duyuru', desc: 'Başlık ve kısa metin', sizes: P45, photos: 0,
    fields: [{ key: 'etiket', label: 'Etiket', def: 'DUYURU' }, { key: 'baslik', label: 'Başlık', def: 'Yeni ofisimizde sizleri bekliyoruz' }, { key: 'metin', label: 'Metin', type: 'area', def: 'Pazartesi gününden itibaren Atatürk Caddesi’ndeki yeni adresimizde hizmet vermeye başlıyoruz.' }],
    build({ W, H, u, sq }, k) {
      const x = 70 * u, y = H * (sq ? 0.28 : 0.32);
      return { bg: 'primary', layers: [
        k.ellipse([W * 0.5, -W * 0.25, W * 0.9, W * 0.9], { fill: 'on:primary@0.06', name: 'Süs daire' }),
        k.logo([x, 70 * u, 280 * u, 110 * u], 'primary', { align: 'l' }),
        k.text('{etiket}', [x, y, W - 2 * x, 40 * u], { size: 28, w: 700, color: 'secondary^primary', tr: 300, upper: true, maxLines: 1, name: 'Etiket' }),
        k.text('{baslik}', [x, y + 62 * u, W - 2 * x, 270 * u], { font: 'heading', size: 92, color: 'on:primary', anchor: 't', maxLines: 3, lh: 1.05, name: 'Başlık' }),
        k.text('{metin}', [x, y + 350 * u, W - 2 * x, (sq ? 210 : 260) * u], { size: 34, color: 'on:primary@0.86', anchor: 't', lh: 1.45, name: 'Metin' }),
        k.text(['{telefon}', '{instagram}', '{web}'], [x, H - 130 * u, W - 2 * x, 40 * u], { size: 26, color: 'on:primary@0.8', maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
      ] };
    },
  },
  {
    id: 'ortak-ozelgun', sectors: ['*'], label: 'Özel gün', desc: 'Bayram, yılbaşı, anneler günü', sizes: P45, photos: 1,
    fields: [{ key: 'kutlama', label: 'Kutlama', def: 'Mutlu Yıllar', bySector: {} }, { key: 'alt', label: 'Alt yazı', type: 'area', def: 'Yeni yılın sevdiklerinizle birlikte sağlık ve huzur getirmesini dileriz.' }],
    build({ W, H, u }, k) {
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.15', fill2: 'dark@0.78', angle: 90, name: 'Karartma' }),
        k.text('{kutlama}', [80 * u, H * 0.4, W - 160 * u, 280 * u], { font: 'script', size: 150, color: 'light', align: 'center', maxLines: 2, lh: 1.05, shadow: true, name: 'Kutlama' }),
        k.text('{alt}', [110 * u, H * 0.4 + 300 * u, W - 220 * u, 110 * u], { size: 32, color: 'light@0.92', align: 'center', maxLines: 3, lh: 1.4, shadow: true, name: 'Alt yazı' }),
        k.logo([W / 2 - 160 * u, H - 210 * u, 320 * u, 130 * u], 'photo'),
      ] };
    },
  },
  {
    id: 'ortak-kampanya', sectors: ['*'], label: 'Kampanya', desc: 'Büyük oran, marka renkleri', sizes: P45, photos: 0,
    fields: [{ key: 'oran', label: 'Oran / fiyat', def: '%30' }, { key: 'baslik', label: 'Başlık', def: 'İNDİRİM' }, { key: 'detay', label: 'Detay', type: 'area', def: 'Tüm ürünlerde geçerli, stoklarla sınırlıdır.' }, { key: 'tarih', label: 'Tarih', def: '1 - 15 Ocak' }],
    build({ W, H, u, sq }, k) {
      const d = sq ? W * 0.5 : W * 0.64, y0 = sq ? 60 * u : H * 0.12;
      let y = y0 + d + 40 * u;
      return { bg: 'dark', layers: [
        k.ellipse([W / 2 - d / 2, y0, d, d], { fill: 'primary', name: 'Daire' }),
        k.ellipse([W / 2 - d / 2 - 22 * u, y0 - 22 * u, d + 44 * u, d + 44 * u], { stroke: 'secondary', sw: 4 * u, name: 'Halka' }),
        k.text('{oran}', [W / 2 - d / 2 + 40 * u, y0, d - 80 * u, d], { font: 'heading', size: 260, color: 'on:primary', align: 'center', maxLines: 1, lh: 1, name: 'Oran' }),
        k.text('{baslik}', [60 * u, y, W - 120 * u, 100 * u], { font: 'heading', size: 84, color: 'light', align: 'center', maxLines: 1, tr: 60, name: 'Başlık' }),
        k.text('{detay}', [100 * u, y += 108 * u, W - 200 * u, 96 * u], { size: 30, color: 'light@0.8', align: 'center', maxLines: 2, lh: 1.35, name: 'Detay' }),
        k.text('{tarih}', [60 * u, y += 106 * u, W - 120 * u, 46 * u], { size: 32, w: 700, color: 'secondary^dark', align: 'center', maxLines: 1, name: 'Tarih' }),
        k.logo([W / 2 - 130 * u, H - 150 * u, 260 * u, 100 * u], 'dark'),
      ] };
    },
  },
  {
    id: 'ortak-yorum', sectors: ['*'], label: 'Müşteri yorumu', desc: 'Yorum, yıldızlar ve isim', sizes: P45, photos: 0,
    fields: [{ key: 'yorum', label: 'Yorum', type: 'area', def: 'Evimizi çok kısa sürede ve tam istediğimiz fiyata sattılar. Her adımda bilgi verdiler, gönül rahatlığıyla tavsiye ederim.' }, { key: 'musteri', label: 'Müşteri adı', def: 'Ayşe K.' }, { key: 'musteri2', label: 'Alt bilgi', def: 'Ev sahibi · Turgutlu' }],
    build({ W, H, u, sq }, k) {
      const ty = sq ? 190 * u : H * 0.24, th = sq ? 400 * u : H * 0.42;
      let y = ty + th + 40 * u;
      const L = [
        k.text('“', [60 * u, 30 * u, 320 * u, 330 * u], { font: 'Playfair Display', w: 700, size: 420, color: 'primary^paper', anchor: 't', hideEmpty: false, name: 'Tırnak' }),
        k.logo([W - 300 * u, 70 * u, 230 * u, 90 * u], 'paper', { align: 'r' }),
        k.text('{yorum}', [110 * u, ty, W - 220 * u, th], { size: 42, color: 'dark', align: 'center', lh: 1.45, name: 'Yorum' }),
      ];
      const s = 54 * u, gap = 14 * u, sx = W / 2 - (5 * s + 4 * gap) / 2;
      for (let i = 0; i < 5; i++) L.push(k.star([sx + i * (s + gap), y, s, s], { fill: 'secondary', name: 'Yıldız' }));
      L.push(k.text('{musteri}', [60 * u, y += s + 40 * u, W - 120 * u, 50 * u], { size: 34, w: 700, color: 'dark', align: 'center', maxLines: 1, name: 'Müşteri' }));
      L.push(k.text('{musteri2}', [60 * u, y + 54 * u, W - 120 * u, 40 * u], { size: 26, color: 'dark@0.6', align: 'center', maxLines: 1, name: 'Alt bilgi' }));
      return { bg: 'paper', layers: L };
    },
  },
  {
    id: 'ortak-oncesonra', sectors: ['*'], label: 'Öncesi / sonrası', desc: 'İki fotoğraf yan yana', sizes: P45, photos: 2,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'Boya ve tadilat sonrası', bySector: { sanayi: 'Kaporta ve boya işlemi', galeri: 'Detaylı temizlik ve pasta cila', yemek: 'Yenilenen salonumuz' } }],
    build({ W, H, u, story }, k) {
      const bh = 140 * u, A = H - bh, g = 8 * u;
      const c1 = story ? [0, 0, W, A / 2 - g / 2] : [0, 0, W / 2 - g / 2, A];
      const c2 = story ? [0, A / 2 + g / 2, W, A / 2 - g / 2] : [W / 2 + g / 2, 0, W / 2 - g / 2, A];
      const tag = (c, t) => [k.rect([c[0] + 30 * u, c[1] + 30 * u, 230 * u, 62 * u], { fill: 'dark@0.72', radius: 31 * u, name: 'Etiket zemini' }),
        k.text(t, [c[0] + 30 * u, c[1] + 30 * u, 230 * u, 62 * u], { size: 26, w: 700, color: 'light', align: 'center', tr: 150, maxLines: 1, name: t })];
      return { bg: 'dark', layers: [
        k.photo('once', c1, { name: 'Öncesi' }), k.photo('sonra', c2, { name: 'Sonrası' }), ...tag(c1, 'ÖNCESİ'), ...tag(c2, 'SONRASI'),
        k.rect([0, A, W, bh], { fill: 'primary', name: 'Alt bant' }),
        k.text('{baslik}', [60 * u, A, W * 0.64, bh], { font: 'heading', size: 50, color: 'on:primary', maxLines: 1, name: 'Başlık' }),
        k.logo([W - 300 * u, A + 22 * u, 240 * u, bh - 44 * u], 'primary', { align: 'r' }),
      ] };
    },
  },
  {
    id: 'ortak-eleman', sectors: ['*'], label: 'Eleman ilanı', desc: 'Pozisyon ve nitelikler', sizes: P45, photos: 0,
    fields: [{ key: 'pozisyon', label: 'Pozisyon', def: 'Gayrimenkul Danışmanı', bySector: { yemek: 'Servis Elemanı', sanayi: 'Oto Elektrik Ustası', giyim: 'Satış Danışmanı', galeri: 'Satış Temsilcisi' } }, { key: 'nitelikler', label: 'Nitelikler (her satır)', type: 'area', def: 'İletişimi güçlü\nEhliyet sahibi\nTercihen sektör deneyimi olan' }, { key: 'basvuru', label: 'Başvuru', def: 'Özgeçmişinizi bekliyoruz' }],
    build({ W, H, u, sq }, k) {
      const x = 70 * u, T = H * (sq ? 0.5 : 0.42);
      return { bg: 'paper', layers: [
        k.rect([0, 0, W, T], { fill: 'primary', name: 'Üst blok' }),
        k.logo([x, 64 * u, 260 * u, 96 * u], 'primary', { align: 'l' }),
        k.text('EKİBİMİZE KATIL', [x, T - 290 * u, W - 2 * x, 40 * u], { size: 28, w: 700, color: 'secondary^primary', tr: 250, maxLines: 1, name: 'Etiket' }),
        k.text('{pozisyon}', [x, T - 236 * u, W - 2 * x, 196 * u], { font: 'heading', size: 88, color: 'on:primary', maxLines: 2, lh: 1.04, anchor: 'b', name: 'Pozisyon' }),
        k.text('ARANAN NİTELİKLER', [x, T + 60 * u, W - 2 * x, 40 * u], { size: 26, w: 700, color: 'primary^paper', tr: 200, maxLines: 1, name: 'Alt başlık' }),
        k.text('{nitelikler:madde}', [x, T + 116 * u, W - 2 * x, H - T - 116 * u - 230 * u], { size: 34, color: 'dark', lh: 1.55, anchor: 't', name: 'Nitelikler' }),
        k.text(['{basvuru}', '{telefon}'], [x, H - 180 * u, W - 2 * x, 50 * u], { size: 30, w: 700, color: 'dark', maxLines: 1, sep: ': ', name: 'Başvuru' }),
        k.text('{adres}', [x, H - 116 * u, W - 2 * x, 40 * u], { size: 24, color: 'dark@0.6', maxLines: 1, name: 'Adres' }),
      ] };
    },
  },
  {
    id: 'ortak-bilgi', sectors: ['*'], label: 'Bilgi / ipucu', desc: 'Numaralı bilgi gönderisi', sizes: P45, photos: 0,
    fields: [{ key: 'no', label: 'Numara', def: '01' }, { key: 'baslik', label: 'Başlık', def: 'Ev alırken tapuda nelere dikkat etmeli?', bySector: { yemek: 'Kebabın lezzet sırrı: odun ateşi', sanayi: 'Kışa girmeden aracınızda kontrol edilmesi gerekenler', giyim: 'Keten kumaş nasıl yıkanır?', galeri: 'İkinci el araç alırken ekspertiz neden önemli?' } }, { key: 'metin', label: 'Metin', type: 'area', def: 'Tapudaki ada ve parsel bilgilerinin belediye kayıtlarıyla aynı olduğundan emin olun. İpotek ve şerh durumunu satıştan önce mutlaka sorgulayın.' }],
    build({ W, H, u }, k) {
      const x = 70 * u;
      return { bg: 'paper', layers: [
        k.text('{no}', [x, 60 * u, 320 * u, 190 * u], { font: 'heading', size: 170, color: 'primary^paper', maxLines: 1, name: 'Numara' }),
        k.logo([W - 300 * u, 80 * u, 230 * u, 90 * u], 'paper', { align: 'r' }),
        k.text('{baslik}', [x, 280 * u, W - 2 * x, 230 * u], { font: 'heading', size: 70, color: 'dark', anchor: 't', maxLines: 3, lh: 1.08, name: 'Başlık' }),
        k.rect([x, 530 * u, 120 * u, 8 * u], { fill: 'primary', name: 'Çizgi' }),
        k.text('{metin}', [x, 570 * u, W - 2 * x, H - 570 * u - 180 * u], { size: 34, color: 'dark@0.85', anchor: 't', lh: 1.5, name: 'Metin' }),
        k.text('{instagram}', [x, H - 120 * u, W - 2 * x, 40 * u], { size: 28, w: 600, color: 'primary^paper', maxLines: 1, name: 'Instagram' }),
      ] };
    },
  },
  {
    id: 'ortak-iletisim', sectors: ['*'], label: 'İletişim kartı', desc: 'Telefon, adres, Instagram', sizes: P45, photos: 0,
    fields: [{ key: 'baslik', label: 'Üst yazı', def: 'BİZE ULAŞIN' }],
    build({ W, H, u, sq }, k) {
      let y = H * (sq ? 0.1 : 0.14);
      return { bg: 'dark', layers: [
        k.logo([W / 2 - 230 * u, y, 460 * u, 200 * u], 'dark'),
        k.text('{baslik}', [60 * u, y += 250 * u, W - 120 * u, 40 * u], { size: 28, w: 700, color: 'secondary^dark', align: 'center', tr: 300, maxLines: 1, name: 'Üst yazı' }),
        k.text('{telefon}', [60 * u, y += 70 * u, W - 120 * u, 96 * u], { font: 'heading', size: 80, color: 'light', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.text('{adres}', [120 * u, y += 120 * u, W - 240 * u, 96 * u], { size: 30, color: 'light@0.85', align: 'center', maxLines: 2, lh: 1.35, name: 'Adres' }),
        k.text('{instagram}', [60 * u, y += 116 * u, W - 120 * u, 46 * u], { size: 32, w: 600, color: 'light', align: 'center', maxLines: 1, name: 'Instagram' }),
        k.text('{web}', [60 * u, y += 56 * u, W - 120 * u, 42 * u], { size: 30, color: 'light@0.85', align: 'center', maxLines: 1, name: 'Web' }),
        k.text('{saat}', [60 * u, y += 56 * u, W - 120 * u, 40 * u], { size: 26, color: 'light@0.7', align: 'center', maxLines: 1, name: 'Saat' }),
        k.rect([0, H - 24 * u, W, 24 * u], { fill: 'primary', name: 'Alt çizgi' }),
      ] };
    },
  },
  {
    id: 'ortak-highlight', sectors: ['*'], label: 'Öne çıkan kapağı', desc: 'Profildeki yuvarlak kapaklar', sizes: ['highlight'], photos: 0, kind: 'profil',
    fields: [{ key: 'etiket', label: 'Kapak yazısı', def: 'İLANLAR', bySector: { yemek: 'MENÜ', sanayi: 'HİZMETLER', giyim: 'YENİ', galeri: 'ARAÇLAR' } }],
    build({ W, H, u }, k) {
      const d = 760 * u;
      return { bg: 'primary', layers: [
        k.ellipse([W / 2 - d / 2, H / 2 - d / 2, d, d], { stroke: 'on:primary@0.5', sw: 6 * u, name: 'Halka' }),
        k.text('{etiket}', [W / 2 - d / 2 + 70 * u, H / 2 - 120 * u, d - 140 * u, 240 * u], { font: 'heading', size: 150, color: 'on:primary', align: 'center', maxLines: 1, tr: 40, name: 'Yazı' }),
      ] };
    },
  },
  {
    id: 'ortak-profil', sectors: ['*'], label: 'Profil fotoğrafı', desc: 'Logo, marka renginde', sizes: ['profile'], photos: 0, kind: 'profil', fields: [],
    build({ W, H }, k) {
      return { bg: 'primary', layers: [k.logo([W * 0.17, H * 0.3, W * 0.66, H * 0.4], 'primary')] };
    },
  },
];

// Kütüphane grupları (şablon ekranındaki çipler)
// Şablon kütüphanesindeki gruplar (sıra ekrandaki sıradır)
export const TPL_GROUPS = { ilan: 'İlan', ticari: 'Ticari / arsa', carousel: 'Kaydırmalı', duyuru: 'Satıldı / duyuru', tanitim: 'Tanıtım' };

export const tplById = id => TEMPLATES.find(t => t.id === id) || null;
export function templatesFor(sector) {
  return TEMPLATES.filter(t => t.sectors.includes('*') || !sector || t.sectors.includes(sector))
    .sort((a, b) => (a.sectors.includes('*') ? 1 : 0) - (b.sectors.includes('*') ? 1 : 0));
}
