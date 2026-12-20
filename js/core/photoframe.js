// Kadraj ayarı: fotoğraf çerçeveyi doldurur, kullanıcı içinde kaydırır ve yakınlaştırır.
// Kişinin kayıtlı ayarı "frame" { cx, cy, zoom }: çerçevenin ortasına gelecek nokta (fotoğrafın 0..1 koordinatı)
// ve doldurmaya göre yakınlaştırma. Çerçevenin biçimi (daire, portre, kare) ne olursa olsun aynı ayar kullanılır.
// Katmandaki ayar "fit" { zoom, px, py } (tplengine.coverCrop ile aynı).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const MAX_ZOOM = 6;

// çerçeveyi dolduran kırpma oranları (zoom 1)
function coverWH(natW, natH, w, h) {
  const boxA = Math.abs(w / h), imgA = natW / natH;
  return imgA > boxA ? { cw: boxA / imgA, ch: 1 } : { cw: 1, ch: imgA / boxA };
}
// fit → kırpma kutusu (0..1)
export function fitCrop(fit, natW, natH, w, h) {
  if (!natW || !natH || !w || !h) return { x: 0, y: 0, w: 1, h: 1 };
  const z = clamp(fit?.zoom || 1, 1, MAX_ZOOM), c = coverWH(natW, natH, w, h);
  const cw = c.cw / z, ch = c.ch / z;
  return { x: (1 - cw) * clamp(fit?.px ?? 0.5, 0, 1), y: (1 - ch) * clamp(fit?.py ?? 0.5, 0, 1), w: cw, h: ch };
}
// kırpma kutusu → fit
function cropFit(x, y, cw, ch, zoom) {
  const fx = 1 - cw, fy = 1 - ch;
  return { zoom: Math.round(zoom * 1000) / 1000, px: fx > 1e-6 ? clamp(x / fx, 0, 1) : 0.5, py: fy > 1e-6 ? clamp(y / fy, 0, 1) : 0.5 };
}
// kişinin ayarı → bu çerçeve için fit
export function frameFit(frame, natW, natH, w, h) {
  if (!frame || !natW || !natH || !w || !h) return { zoom: 1, px: 0.5, py: 0.5 };
  const z = clamp(frame.zoom || 1, 1, MAX_ZOOM), c = coverWH(natW, natH, w, h);
  const cw = c.cw / z, ch = c.ch / z;
  const x = clamp((frame.cx ?? 0.5) - cw / 2, 0, 1 - cw), y = clamp((frame.cy ?? 0.5) - ch / 2, 0, 1 - ch);
  return cropFit(x, y, cw, ch, z);
}
// katmanın fit'i → kişinin ayarı (çerçevenin ortası)
export function fitFrame(fit, natW, natH, w, h) {
  const c = fitCrop(fit, natW, natH, w, h);
  return { cx: Math.round((c.x + c.w / 2) * 10000) / 10000, cy: Math.round((c.y + c.h / 2) * 10000) / 10000, zoom: Math.round(clamp(fit?.zoom || 1, 1, MAX_ZOOM) * 1000) / 1000 };
}
// sürükleme: dx, dy çerçeve genişliği / yüksekliği cinsinden (fotoğraf sağa gidince +)
export function panFit(fit, natW, natH, w, h, dx, dy) {
  const c = fitCrop(fit, natW, natH, w, h);
  const x = clamp(c.x - dx * c.w, 0, 1 - c.w), y = clamp(c.y - dy * c.h, 0, 1 - c.h);
  return cropFit(x, y, c.w, c.h, clamp(fit?.zoom || 1, 1, MAX_ZOOM));
}
// yakınlaştırma: k çarpanı; ax, ay çerçevede sabit kalan nokta (0..1, varsayılan orta)
export function zoomFit(fit, natW, natH, w, h, k, ax = 0.5, ay = 0.5) {
  const z0 = clamp(fit?.zoom || 1, 1, MAX_ZOOM), z = clamp(z0 * k, 1, MAX_ZOOM);
  const c = fitCrop(fit, natW, natH, w, h), cv = coverWH(natW, natH, w, h);
  const cw = cv.cw / z, ch = cv.ch / z;
  const sx = c.x + ax * c.w, sy = c.y + ay * c.h; // bu nokta yerinde kalsın
  const x = clamp(sx - ax * cw, 0, 1 - cw), y = clamp(sy - ay * ch, 0, 1 - ch);
  return cropFit(x, y, cw, ch, z);
}
export const setZoomFit = (fit, natW, natH, w, h, z) => zoomFit(fit, natW, natH, w, h, clamp(z, 1, MAX_ZOOM) / clamp(fit?.zoom || 1, 1, MAX_ZOOM));

// Yüz kutusundan (0..1) ayar: yüz çerçevenin üst-ortasında, kare çerçevede yüzün yüksekliği ~%46
export function faceFrame(box, natW, natH, { share = 0.46 } = {}) {
  if (!box) return null;
  const cx = box.x + box.w / 2, cy = box.y + box.h * 0.62;
  const c = coverWH(natW, natH, 1, 1);
  const zoom = clamp(c.ch / Math.max(0.02, box.h / share), 1, MAX_ZOOM);
  return { cx: clamp(cx, 0, 1), cy: clamp(cy, 0, 1), zoom: Math.round(zoom * 1000) / 1000 };
}
// ayar yoksa vesikalık için makul başlangıç: üst kısma yakın
export const DEFAULT_FRAME = { cx: 0.5, cy: 0.42, zoom: 1 };

// Önizleme çerçeveleri (kişi kartındaki kırpma ekranı)
export const FRAME_SHAPES = [
  { id: 'circle', label: 'Daire', aspect: 1, mask: 'ellipse' },
  { id: 'portrait', label: 'Portre', aspect: 4 / 5, mask: 'rounded' },
  { id: 'square', label: 'Kare', aspect: 1, mask: 'rounded' },
];
