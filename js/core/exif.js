// JPEG üst bilgisi (EXIF): okuma, temizleme (konum, cihaz, tarih) ve telif bilgisi yazma.
// Fotoğrafın kendisine dokunmaz (yeniden sıkıştırmaz); yalnız üst bilgi bölümleri değişir.

const SOI = 0xd8, SOS = 0xda, EOI = 0xd9;
const enc = new TextEncoder();

export const isJpeg = u8 => u8 && u8.length > 4 && u8[0] === 0xff && u8[1] === SOI;

// Bölümleri sırayla döndürür: { marker, start, end, dataStart } (SOS'a kadar)
export function segments(u8) {
  const out = [];
  if (!isJpeg(u8)) return out;
  let p = 2;
  while (p + 4 <= u8.length) {
    if (u8[p] !== 0xff) break;
    let m = u8[p + 1];
    if (m === 0xff) { p++; continue; } // dolgu
    if (m === SOS || m === EOI) { out.push({ marker: m, start: p, end: u8.length, dataStart: p + 2 }); break; }
    if (m >= 0xd0 && m <= 0xd7) { p += 2; continue; }
    const len = (u8[p + 2] << 8) | u8[p + 3];
    if (len < 2 || p + 2 + len > u8.length) break;
    out.push({ marker: m, start: p, end: p + 2 + len, dataStart: p + 4 });
    p += 2 + len;
  }
  return out;
}

const isExifSeg = (u8, s) => s.marker === 0xe1 && u8[s.dataStart] === 0x45 && u8[s.dataStart + 1] === 0x78 && u8[s.dataStart + 2] === 0x69 && u8[s.dataStart + 3] === 0x66;

// EXIF'ten özet: yön, marka/model, çekim tarihi, konum
export function readExif(u8) {
  const info = { orientation: 1, make: '', model: '', date: '', gps: null, hasExif: false, hasXmp: false, hasIptc: false, hasComment: false };
  for (const s of segments(u8)) {
    if (s.marker === 0xe1 && isExifSeg(u8, s)) { info.hasExif = true; try { parseTiff(u8, s.dataStart + 6, s.end, info); } catch { /* bozuk EXIF */ } }
    else if (s.marker === 0xe1) info.hasXmp = true;
    else if (s.marker === 0xed) info.hasIptc = true;
    else if (s.marker === 0xfe) info.hasComment = true;
  }
  return info;
}

function parseTiff(u8, t0, end, info) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const le = u8[t0] === 0x49;
  const u16 = o => dv.getUint16(t0 + o, le), u32 = o => dv.getUint32(t0 + o, le);
  const str = (o, n) => { let s = ''; for (let i = 0; i < n && t0 + o + i < end; i++) { const c = u8[t0 + o + i]; if (!c) break; s += String.fromCharCode(c); } return s.trim(); };
  const ifd = off => {
    const map = new Map(); if (t0 + off + 2 > end) return map;
    const n = u16(off);
    for (let i = 0; i < n; i++) {
      const e = off + 2 + i * 12; if (t0 + e + 12 > end) break;
      const tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
      const size = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }[type] || 1) * cnt;
      const vo = size <= 4 ? e + 8 : u32(e + 8);
      map.set(tag, { type, cnt, vo });
    }
    return map;
  };
  const rat = o => { const d = u32(o + 4); return d ? u32(o) / d : 0; };
  const ifd0 = ifd(u32(4));
  const get = (m, tag) => m.get(tag);
  const or = get(ifd0, 0x0112); if (or) info.orientation = u16(or.vo) || 1;
  const mk = get(ifd0, 0x010f); if (mk) info.make = str(mk.vo, mk.cnt);
  const md = get(ifd0, 0x0110); if (md) info.model = str(md.vo, md.cnt);
  const dt = get(ifd0, 0x0132); if (dt) info.date = str(dt.vo, dt.cnt);
  const ex = get(ifd0, 0x8769);
  if (ex) { const exm = ifd(u32(ex.vo)); const d2 = get(exm, 0x9003); if (d2) info.date = str(d2.vo, d2.cnt); }
  const gp = get(ifd0, 0x8825);
  if (gp) {
    const g = ifd(u32(gp.vo));
    const la = get(g, 0x0002), lo = get(g, 0x0004);
    if (la && lo && la.cnt >= 3 && lo.cnt >= 3) {
      const dms = o => rat(o) + rat(o + 8) / 60 + rat(o + 16) / 3600;
      const latRef = get(g, 0x0001) ? String.fromCharCode(u8[t0 + get(g, 0x0001).vo]) : 'N';
      const lonRef = get(g, 0x0003) ? String.fromCharCode(u8[t0 + get(g, 0x0003).vo]) : 'E';
      const lat = dms(la.vo) * (latRef === 'S' ? -1 : 1), lon = dms(lo.vo) * (lonRef === 'W' ? -1 : 1);
      if (isFinite(lat) && isFinite(lon) && (lat || lon)) info.gps = { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5 };
    } else info.gps = info.gps || { lat: null, lon: null };
  }
}

// Yeni, küçük bir EXIF bölümü (büyük endian). fields: { orientation, description, software, date, artist, copyright }
export function buildExif({ orientation = 1, description = '', software = '', date = null, artist = '', copyright = '' } = {}) {
  const entries = [];
  const ascii = (tag, s) => { if (s) entries.push({ tag, type: 2, bytes: [...enc.encode(String(s)), 0] }); };
  ascii(0x010e, description);
  if (orientation && orientation !== 1) entries.push({ tag: 0x0112, type: 3, short: orientation });
  ascii(0x0131, software);
  if (typeof date === 'string' && /^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d$/.test(date)) ascii(0x0132, date);
  else if (date) { const d = date instanceof Date ? date : new Date(date); if (isNaN(d)) return buildExif({ orientation, description, software, date: null, artist, copyright }); const p = n => String(n).padStart(2, '0'); ascii(0x0132, `${d.getFullYear()}:${p(d.getMonth() + 1)}:${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`); }
  ascii(0x013b, artist);
  ascii(0x8298, copyright);
  entries.sort((a, b) => a.tag - b.tag);
  const n = entries.length;
  const ifdSize = 2 + n * 12 + 4;
  let dataOff = 8 + ifdSize;
  const tiff = [0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8];
  const be16 = v => [(v >> 8) & 255, v & 255], be32 = v => [(v >>> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255];
  const ifd = [...be16(n)], data = [];
  for (const e of entries) {
    if (e.type === 3) { ifd.push(...be16(e.tag), ...be16(3), ...be32(1), ...be16(e.short), 0, 0); continue; }
    const cnt = e.bytes.length;
    ifd.push(...be16(e.tag), ...be16(2), ...be32(cnt));
    if (cnt <= 4) { const v = [...e.bytes, 0, 0, 0, 0].slice(0, 4); ifd.push(...v); }
    else { ifd.push(...be32(dataOff)); data.push(...e.bytes); if (cnt % 2) data.push(0); dataOff += cnt + (cnt % 2); }
  }
  ifd.push(0, 0, 0, 0);
  const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff, ...ifd, ...data];
  const len = body.length + 2;
  if (len > 65535) throw new Error('EXIF çok uzun');
  return new Uint8Array([0xff, 0xe1, (len >> 8) & 255, len & 255, ...body]);
}

// Konum, cihaz, tarih, XMP, IPTC ve yorumları siler. Yön (orientation) korunur, renk profili (ICC) kalır.
// extra: buildExif alanları (telif vb.) yeni EXIF'e yazılır.
export function stripMeta(u8, extra = {}) {
  if (!isJpeg(u8)) return u8;
  const info = readExif(u8);
  const segs = segments(u8);
  const keep = [], drop = new Set([0xe1, 0xed, 0xfe, 0xec]);
  for (const s of segs) { if (s.marker === SOS) break; if (!drop.has(s.marker)) keep.push(s); }
  const sos = segs.find(s => s.marker === SOS);
  if (!sos) return u8;
  const fields = { orientation: info.orientation, ...extra };
  const needExif = (fields.orientation && fields.orientation !== 1) || fields.artist || fields.copyright || fields.description || fields.software || fields.date;
  const exif = needExif ? buildExif(fields) : null;
  const parts = [u8.subarray(0, 2)];
  let i = 0;
  if (keep[0]?.marker === 0xe0) { parts.push(u8.subarray(keep[0].start, keep[0].end)); i = 1; }
  if (exif) parts.push(exif);
  for (; i < keep.length; i++) parts.push(u8.subarray(keep[i].start, keep[i].end));
  parts.push(u8.subarray(sos.start));
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// Kısa açıklama: "Konum (38.49, 27.70), iPhone 15 Pro, 12.12.2026"
export function describeMeta(info) {
  const bits = [];
  if (info.gps) bits.push(info.gps.lat != null ? `konum (${info.gps.lat.toFixed(4)}, ${info.gps.lon.toFixed(4)})` : 'konum');
  const dev = [info.make, info.model].filter(Boolean).join(' ').replace(/^(\w+) \1/i, '$1').trim();
  if (dev) bits.push(dev);
  if (info.date) { const m = /^(\d{4}):(\d\d):(\d\d)/.exec(info.date); bits.push(m ? `çekim tarihi ${m[3]}.${m[2]}.${m[1]}` : 'çekim tarihi'); }
  if (!bits.length && (info.hasExif || info.hasXmp || info.hasIptc)) bits.push('ek bilgiler');
  return bits;
}
