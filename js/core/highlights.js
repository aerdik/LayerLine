// Instagram öne çıkan kapak seti: sektöre göre hazır başlık + ikon listesi, müşteri renkleriyle
// beş stil; her kapak 1080×1920 PNG, ikon Instagram'ın kestiği ortadaki dairenin içinde kalır.
import { iconById, emitPath } from './vector.js';
import { textOn, shade, contrast, isDark } from './brand.js';

export const HL_W = 1080;
export const HL_H = 1920;

const COMMON = [['Yorumlar', 'yildiz'], ['İletişim', 'ahize'], ['Konum', 'konum']];
export const HIGHLIGHT_SETS = {
  emlak: [['Satılık', 'ev'], ['Kiralık', 'anahtar'], ['Satıldı', 'onay'], ['Arsa', 'arsa'], ['Ticari', 'bina'], ['Villa', 'villa'], ['Hakkımızda', 'kalp'], ...COMMON],
  galeri: [['Araçlar', 'araba'], ['Yeni gelenler', 'yildiz'], ['Satıldı', 'onay'], ['Kampanya', 'etiket'], ['Servis', 'anahtar-alet'], ['Takas', 'vites'], ['Hakkımızda', 'kalp'], ...COMMON],
  yemek: [['Menü', 'catal-bicak'], ['Kahve', 'kahve'], ['Tatlılar', 'dondurma'], ['Kampanya', 'etiket'], ['Paket servis', 'kurye'], ['Çalışma saatleri', 'saat'], ...COMMON],
  giyim: [['Yeni sezon', 'aski'], ['Giyim', 'tisort'], ['Çanta', 'canta'], ['Aksesuar', 'gozluk'], ['İndirim', 'etiket'], ['Hakkımızda', 'kalp'], ...COMMON],
  sanayi: [['Hizmetler', 'disli'], ['Ürünler', 'fabrika'], ['Servis', 'anahtar-alet'], ['Kalite', 'kalkan'], ['Projeler', 'cekic'], ['Hakkımızda', 'kalp'], ...COMMON],
  kafe: [['Menü', 'kahve'], ['Tatlılar', 'dondurma'], ['Kahvaltı', 'catal-bicak'], ['Etkinlik', 'yildiz'], ['Kampanya', 'etiket'], ['Çalışma saatleri', 'saat'], ...COMMON],
  guzellik: [['Hizmetler', 'yildiz'], ['Öncesi / sonrası', 'kamera'], ['Kampanya', 'etiket'], ['Randevu', 'saat'], ['Ekibimiz', 'kalp'], ['Ürünler', 'canta'], ...COMMON],
  saglik: [['Hizmetler', 'kalkan'], ['Bilgilendirme', 'onay'], ['Ekibimiz', 'kalp'], ['Randevu', 'saat'], ['Kliniğimiz', 'bina'], ...COMMON],
  insaat: [['Projeler', 'bina'], ['Devam eden', 'cekic'], ['Tadilat', 'anahtar-alet'], ['Teslim edilen', 'onay'], ['Malzeme', 'disli'], ['Hakkımızda', 'kalp'], ...COMMON],
  turizm: [['Odalar', 'ev'], ['Manzara', 'kamera'], ['Lezzetler', 'catal-bicak'], ['Etkinlik', 'yildiz'], ['Kampanya', 'etiket'], ['Rezervasyon', 'saat'], ...COMMON],
  etkinlik: [['Düğün', 'kalp'], ['Nişan', 'yildiz'], ['Mekan', 'bina'], ['Galeri', 'kamera'], ['Paketler', 'etiket'], ['Rezervasyon', 'saat'], ...COMMON],
  egitim: [['Kayıt', 'onay'], ['Kurslar', 'yildiz'], ['Başarılar', 'kalkan'], ['Etkinlikler', 'kamera'], ['Ders saatleri', 'saat'], ['Hakkımızda', 'kalp'], ...COMMON],
  spor: [['Dersler', 'yildiz'], ['Program', 'saat'], ['Değişimler', 'kamera'], ['Üyelik', 'etiket'], ['Ekibimiz', 'kalp'], ...COMMON],
  tarim: [['Ürünler', 'etiket'], ['Hasat', 'yildiz'], ['Bahçemiz', 'arsa'], ['Sipariş', 'kurye'], ['Hakkımızda', 'kalp'], ...COMMON],
  hizmet: [['Hizmetler', 'anahtar-alet'], ['İşlerimiz', 'kamera'], ['Fiyatlar', 'etiket'], ['Garanti', 'kalkan'], ['Hakkımızda', 'kalp'], ...COMMON],
  magaza: [['Yeni ürünler', 'yildiz'], ['Ürünler', 'canta'], ['İndirim', 'etiket'], ['Sipariş', 'kurye'], ['Çalışma saatleri', 'saat'], ...COMMON],
  medya: [['İşlerimiz', 'kamera'], ['Hizmetler', 'yildiz'], ['Kamera arkası', 'disli'], ['Paketler', 'etiket'], ['Hakkımızda', 'kalp'], ...COMMON],
  genel: [['Hakkımızda', 'kalp'], ['Ürünler', 'etiket'], ['Kampanya', 'yildiz'], ['Çalışma saatleri', 'saat'], ['Sosyal medya', 'kamera'], ...COMMON],
};
export function highlightSet(sector, fallback = 'genel') {
  return (HIGHLIGHT_SETS[sector] || HIGHLIGHT_SETS[fallback] || HIGHLIGHT_SETS.genel).map(([label, icon], i) => ({ id: 'h' + i, label, icon, on: true }));
}

export const HL_STYLES = [
  { id: 'solid', label: 'Dolu renk' },
  { id: 'gradient', label: 'Geçişli' },
  { id: 'ring', label: 'Halkalı' },
  { id: 'soft', label: 'Açık ton' },
  { id: 'dark', label: 'Koyu' },
];

// Stile göre zemin / ikon / halka renkleri; ikon zemine her zaman okunur kalır
export function hlColors(style, colors = {}) {
  const p = colors.primary || '#1f3a5f', s = colors.secondary || colors.accent || shade(p, 0.18);
  const pick = (bg, want) => (contrast(bg, want) >= 2.2 ? want : textOn(bg));
  switch (style) {
    case 'gradient': return { bg: p, bg2: s, icon: textOn(p), ring: null };
    case 'ring': return { bg: '#ffffff', icon: pick('#ffffff', p), ring: pick('#ffffff', p) };
    case 'soft': { const bg = isDark(p) ? shade(p, 0.62) : shade(p, 0.38); return { bg, icon: pick(bg, isDark(p) ? p : shade(p, -0.35)), ring: null }; }
    case 'dark': { const bg = '#16181d'; return { bg, icon: pick(bg, s), ring: pick(bg, s) }; }
    default: return { bg: p, icon: textOn(p), ring: null };
  }
}

export function hlFileName(i, label) {
  const tr = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', İ: 'i', Ö: 'o', Ş: 's', Ü: 'u' };
  const slug = String(label || 'kapak').replace(/[çğıöşüÇĞİÖŞÜ]/g, c => tr[c]).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kapak';
  return `${String(i + 1).padStart(2, '0')}-${slug}.png`;
}

// Bir kapağı çizer (ctx: 2d bağlam, W×H tuval)
export function drawHighlight(ctx, W, H, { icon, label = '', style = 'solid', colors = {}, showLabel = false, font = 'Montserrat' } = {}) {
  const c = hlColors(style, colors);
  ctx.save();
  if (c.bg2 && ctx.createLinearGradient) { const g = ctx.createLinearGradient(0, H * 0.3, W, H * 0.7); g.addColorStop(0, c.bg); g.addColorStop(1, c.bg2); ctx.fillStyle = g; }
  else ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, R = W * 0.4;
  if (c.ring) { ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, 0, Math.PI * 2); ctx.strokeStyle = c.ring; ctx.lineWidth = W * 0.022; ctx.stroke(); }
  const ic = iconById(icon);
  const sz = W * (showLabel && label ? 0.3 : 0.36);
  if (ic) {
    ctx.save(); ctx.translate(cx, cy - (showLabel && label ? W * 0.05 : 0));
    ctx.beginPath(); emitPath(ctx, ic.d, sz, sz); ctx.fillStyle = c.icon; ctx.fill();
    ctx.restore();
  }
  if (showLabel && label) {
    ctx.fillStyle = c.icon; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const t = label.toLocaleUpperCase('tr');
    let fs = W * 0.062; ctx.font = `700 ${fs}px "${font}", system-ui, sans-serif`;
    const maxW = R * 1.35, w = ctx.measureText ? ctx.measureText(t).width : 0;
    if (w > maxW) { fs *= maxW / w; ctx.font = `700 ${fs}px "${font}", system-ui, sans-serif`; }
    ctx.fillText(t, cx, cy + sz / 2 + W * 0.02);
  }
  ctx.restore();
  return c;
}
