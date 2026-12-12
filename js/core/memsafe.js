// iPhone/iPad bellek koruması. Safari bir tuvalde en fazla 16.777.216 piksele izin verir ve
// bütün tuvallerin toplam belleği sınırlıdır; sınırı aşan tuval sessizce boş çizilir ya da sekme kapanır.
// Burada: dosyanın başlığından boyutu okuyup gerektiği kadar küçük çözmek ve tuvalleri sınırda tutmak.
// DOM gerektirmez; birim testleriyle denenir.
import { jpegSize, readJpegMeta } from './raw.js';

export const MAX_CANVAS_PX = 16777216;     // Safari'nin tek tuval sınırı (4096 x 4096)
export const SAFE_CANVAS_PX = 16000000;    // biraz pay bırakılır
export const MAX_SIDE = 16384;              // tarayıcıların genel kenar sınırı

// En boy oranı korunarak alan ve kenar sınırına sığdır
export function fitArea(w, h, { maxPx = SAFE_CANVAS_PX, maxSide = MAX_SIDE } = {}) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  let k = Math.min(1, maxSide / Math.max(w, h), Math.sqrt(maxPx / (w * h)));
  let tw = Math.max(1, Math.floor(w * k)), th = Math.max(1, Math.floor(h * k));
  while (tw * th > maxPx) { if (tw >= th) tw--; else th--; } // yuvarlama payı
  return { w: tw, h: th, k: tw / w };
}

// Yarıya yarıya küçültmenin ara adımları. İlk adım bile sınırı aşacaksa önce sınıra sığan boya doğrudan iner.
export function halvingSteps(sw, sh, tw, th, maxPx = SAFE_CANVAS_PX) {
  const steps = []; let cw = sw, ch = sh;
  if (cw * ch > maxPx) { const f = fitArea(cw, ch, { maxPx }); if (f.w > tw * 2 || f.h > th * 2) { steps.push([f.w, f.h]); cw = f.w; ch = f.h; } }
  while (cw / 2 >= tw && ch / 2 >= th) { cw = Math.round(cw / 2); ch = Math.round(ch / 2); steps.push([cw, ch]); }
  return steps;
}

// Dosya başlığından boyut ve yön (tam çözmeden). JPEG, PNG, WebP, GIF.
export function imageInfo(u8) {
  if (!u8 || u8.length < 24) return null;
  const be32 = o => ((u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3]) >>> 0;
  const le16 = o => u8[o] | (u8[o + 1] << 8), le24 = o => u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16);
  let w = 0, h = 0, orientation = 1, type = '';
  if (u8[0] === 0xff && u8[1] === 0xd8) {
    type = 'jpeg'; const s = jpegSize(u8, 0); if (!s) return null; w = s.w; h = s.h;
    try { orientation = readJpegMeta(u8, 0)?.orientation || 1; } catch { orientation = 1; }
  } else if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) {
    type = 'png'; w = be32(16); h = be32(20);
  } else if (u8[0] === 0x52 && u8[1] === 0x49 && u8[8] === 0x57 && u8[9] === 0x45 && u8.length >= 30) {
    type = 'webp'; const c = String.fromCharCode(u8[12], u8[13], u8[14], u8[15]);
    if (c === 'VP8X') { w = le24(24) + 1; h = le24(27) + 1; }
    else if (c === 'VP8 ') { w = le16(26) & 0x3fff; h = le16(28) & 0x3fff; }
    else if (c === 'VP8L') { const b = u8[21] | (u8[22] << 8) | (u8[23] << 16) | (u8[24] << 24); w = (b & 0x3fff) + 1; h = ((b >> 14) & 0x3fff) + 1; }
    else return null;
  } else if (u8[0] === 0x47 && u8[1] === 0x49 && u8[2] === 0x46) {
    type = 'gif'; w = le16(6); h = le16(8);
  } else return null;
  if (!w || !h) return null;
  const swap = orientation >= 5 && orientation <= 8;
  return { type, orientation, rawW: w, rawH: h, w: swap ? h : w, h: swap ? w : h };
}

// Ne kadar büyük çözülmeli? info: imageInfo sonucu (yöne göre w,h). null: olduğu gibi çöz.
export function decodeTarget(info, { maxSide = Infinity, maxPx = SAFE_CANVAS_PX } = {}) {
  if (!info) return null;
  const f = fitArea(info.w, info.h, { maxPx, maxSide: Math.min(MAX_SIDE, maxSide) });
  if (f.w * f.h >= info.w * info.h * 0.9) return null; // fark küçük: küçültmeye değmez
  return { resizeWidth: f.w, resizeHeight: f.h };
}
