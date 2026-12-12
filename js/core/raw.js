// Fotoğraf makinesi dosyaları: RAW içindeki tam boy JPEG önizlemeyi çıkarma, EXIF yön ve çekim tarihi okuma.
// Canon CR2/CR3, Nikon NEF, Sony ARW, Fuji RAF, Olympus ORF, Panasonic RW2, Adobe DNG ve JPEG/HEIC dosyaları.
// RAW'un ham sensör verisi işlenmez (tarayıcıda çok yavaş); makinenin kendi gömdüğü tam boy JPEG kullanılır.

export const RAW_EXT = /\.(cr2|cr3|nef|nrw|arw|srf|sr2|raf|orf|rw2|dng|pef|srw|x3f|3fr|iiq|rwl)$/i;
export const isRaw = name => RAW_EXT.test(name || '');

// Bayt dizisindeki bütün JPEG parçalarını bul (FFD8FF ile başlar, FFD9 ile biter), en büyüğünü seç.
export function findJpegs(u8) {
  const out = [];
  for (let i = 0; i < u8.length - 3; i++) {
    if (u8[i] !== 0xff || u8[i + 1] !== 0xd8 || u8[i + 2] !== 0xff) continue;
    const end = jpegEnd(u8, i);
    if (end > i) { out.push({ start: i, end, size: end - i }); i = end - 1; }
  }
  return out;
}
// JPEG işaretçilerini (marker) izleyerek sonunu bulur; görüntü verisinde FFD9'u arar.
function jpegEnd(u8, s) {
  let p = s + 2;
  while (p < u8.length - 1) {
    if (u8[p] !== 0xff) return -1;
    const m = u8[p + 1];
    if (m === 0xd9) return p + 2;
    if (p + 3 >= u8.length) return -1;
    if (m === 0xff) { p++; continue; }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { p += 2; continue; }
    const len = (u8[p + 2] << 8) | u8[p + 3];
    if (len < 2) return -1;
    if (m === 0xda) { // tarama verisi: bir sonraki gerçek işaretçiye kadar ilerle
      p += 2 + len;
      while (p < u8.length - 1) {
        if (u8[p] === 0xff && u8[p + 1] !== 0x00 && !(u8[p + 1] >= 0xd0 && u8[p + 1] <= 0xd7)) break;
        p++;
      }
      continue;
    }
    p += 2 + len;
  }
  return -1;
}

// JPEG içindeki boyut (SOF) — önizleme gerçekten büyük mü diye bakmak için
export function jpegSize(u8, s = 0) {
  let p = s + 2;
  while (p < u8.length - 9) {
    if (u8[p] !== 0xff) return null;
    const m = u8[p + 1];
    if (m === 0xff) { p++; continue; }
    const len = (u8[p + 2] << 8) | u8[p + 3];
    if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) return { h: (u8[p + 5] << 8) | u8[p + 6], w: (u8[p + 7] << 8) | u8[p + 8] };
    if (m === 0xda || m === 0xd9) return null;
    p += 2 + len;
  }
  return null;
}

// ——— TIFF / EXIF okuma (yön, tarih, makine) ———
function tiffAt(u8, base) {
  const le = u8[base] === 0x49 && u8[base + 1] === 0x49;
  if (!le && !(u8[base] === 0x4d && u8[base + 1] === 0x4d)) return null;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const u16 = o => dv.getUint16(base + o, le), u32 = o => dv.getUint32(base + o, le);
  return { le, u16, u32, base, dv };
}
function readIfd(T, off, want) {
  const res = {};
  if (!off || T.base + off + 2 > T.dv.byteLength) return res;
  const n = T.u16(off);
  for (let i = 0; i < n && i < 500; i++) {
    const e = off + 2 + i * 12;
    if (T.base + e + 12 > T.dv.byteLength) break;
    const tag = T.u16(e), type = T.u16(e + 2), cnt = T.u32(e + 4);
    if (!want.has(tag)) continue;
    if (type === 3) res[tag] = T.u16(e + 8);
    else if (type === 4) res[tag] = T.u32(e + 8);
    else if (type === 2) {
      const at = cnt > 4 ? T.u32(e + 8) : e + 8; let s = '';
      for (let k = 0; k < cnt - 1 && T.base + at + k < T.dv.byteLength; k++) s += String.fromCharCode(T.dv.getUint8(T.base + at + k));
      res[tag] = s.trim();
    }
  }
  return res;
}
const WANT0 = new Set([0x0112, 0x0110, 0x010f, 0x0132, 0x8769]);
const WANTX = new Set([0x9003]);
export function readTiffMeta(u8, base = 0) {
  const T = tiffAt(u8, base); if (!T) return null;
  const ifd0 = readIfd(T, T.u32(4), WANT0);
  const ex = ifd0[0x8769] ? readIfd(T, ifd0[0x8769], WANTX) : {};
  return { orientation: ifd0[0x0112] || 1, model: [ifd0[0x010f], ifd0[0x0110]].filter(Boolean).join(' '), date: parseExifDate(ex[0x9003] || ifd0[0x0132]) };
}
export function parseExifDate(s) {
  const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : null;
}
// JPEG'in APP1 Exif bölümü
export function readJpegMeta(u8, s = 0) {
  let p = s + 2;
  while (p < u8.length - 10) {
    if (u8[p] !== 0xff) break;
    const m = u8[p + 1], len = (u8[p + 2] << 8) | u8[p + 3];
    if (m === 0xe1 && u8[p + 4] === 0x45 && u8[p + 5] === 0x78 && u8[p + 6] === 0x69 && u8[p + 7] === 0x66) return readTiffMeta(u8, p + 10);
    if (m === 0xda) break;
    p += 2 + len;
  }
  return null;
}

// Makine dosyasından düzenlenebilir JPEG + bilgiler
export function extractFromRaw(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let meta = readTiffMeta(u8, 0);
  if (!meta && u8[0] === 0x46 && u8[1] === 0x55) { // Fuji RAF: TIFF bölümü başlıkta verilen yerde
    const dv = new DataView(u8.buffer, u8.byteOffset);
    const jo = dv.getUint32(84), jl = dv.getUint32(88);
    if (jo && jl && jo + jl <= u8.length) meta = readJpegMeta(u8, jo);
  }
  const jp = findJpegs(u8).map(j => ({ ...j, dim: jpegSize(u8, j.start) })).filter(j => j.dim && j.dim.w >= 320);
  if (!jp.length) throw new Error('Bu RAW dosyasında önizleme bulunamadı');
  jp.sort((a, b) => b.dim.w * b.dim.h - a.dim.w * a.dim.h);
  const best = jp[0];
  const jpeg = u8.subarray(best.start, best.end);
  const jm = readJpegMeta(u8, best.start);
  return {
    jpeg, w: best.dim.w, h: best.dim.h,
    orientation: (meta && meta.orientation) || (jm && jm.orientation) || 1,
    // gömülü JPEG kendi Exif yönünü taşıyorsa tarayıcı onu uygular; taşımıyorsa RAW'daki yönü biz uygularız
    previewHasOrientation: !!(jm && jm.orientation && jm.orientation !== 1),
    date: (meta && meta.date) || (jm && jm.date) || null,
    model: (meta && meta.model) || (jm && jm.model) || '',
  };
}
