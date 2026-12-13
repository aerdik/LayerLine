// Renk etiketi: dışa aktarılan dosyaya "bu görüntü sRGB'dir" bilgisi.
// - JPEG için küçük bir sRGB ICC profili (v2, ~2.3 KB) kodla üretilir; dışarıdan dosya gerekmez.
// - PNG için standart 'sRGB' parçası eklenir; zaman, yazı gibi gereksiz parçalar çıkarılır.
// Instagram ve telefonlar etiketsiz görüntüyü de sRGB sayar; etiket, Display P3 ekranlı cihazlarda ve
// bilgisayarda renklerin "taşmasını" ya da solmasını kesin olarak önler.
import { crc32 } from './zip.js';

let cached = null;
const s15 = v => Math.round(v * 65536);

export function srgbIccProfile() {
  if (cached) return cached;
  const enc = s => [...s].map(c => c.charCodeAt(0));
  const desc = 'sRGB IEC61966-2.1 (Layerline)';
  const TRC_N = 1024;
  // etiket verileri (4 bayt hizalı)
  const u32 = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  const u16 = v => [(v >>> 8) & 255, v & 255];
  const xyz = (x, y, z) => [...enc('XYZ '), 0, 0, 0, 0, ...u32(s15(x) >>> 0), ...u32(s15(y) >>> 0), ...u32(s15(z) >>> 0)];
  const descTag = [...enc('desc'), 0, 0, 0, 0, ...u32(desc.length + 1), ...enc(desc), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...new Array(67).fill(0)];
  const cprt = [...enc('text'), 0, 0, 0, 0, ...enc('No copyright, use freely'), 0];
  const curv = [...enc('curv'), 0, 0, 0, 0, ...u32(TRC_N)];
  for (let i = 0; i < TRC_N; i++) { const v = i / (TRC_N - 1); const l = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; curv.push(...u16(Math.round(l * 65535))); }
  // D50'ye uyarlanmış sRGB ana renkleri (resmî sRGB profiliyle aynı değerler)
  const tags = [
    ['desc', descTag], ['cprt', cprt], ['wtpt', xyz(0.9642, 1, 0.8249)],
    ['rXYZ', xyz(0.4360747, 0.2225045, 0.0139322)], ['gXYZ', xyz(0.3850649, 0.7168786, 0.0971045)], ['bXYZ', xyz(0.1430804, 0.0606169, 0.7141733)],
    ['rTRC', curv], ['gTRC', 'rTRC'], ['bTRC', 'rTRC'],
  ];
  const headerLen = 128, tableLen = 4 + tags.length * 12;
  let off = headerLen + tableLen;
  const placed = {}, table = [], data = [];
  for (const [sig, body] of tags) {
    if (typeof body === 'string') { table.push(...enc(sig), ...u32(placed[body].off), ...u32(placed[body].len)); continue; }
    while (off % 4) { data.push(0); off++; }
    placed[sig] = { off, len: body.length };
    table.push(...enc(sig), ...u32(off), ...u32(body.length));
    data.push(...body); off += body.length;
  }
  while (off % 4) { data.push(0); off++; }
  const size = off;
  const hdr = new Array(128).fill(0);
  hdr.splice(0, 4, ...u32(size));
  hdr.splice(8, 4, 0x02, 0x10, 0, 0);
  hdr.splice(12, 4, ...enc('mntr')); hdr.splice(16, 4, ...enc('RGB ')); hdr.splice(20, 4, ...enc('XYZ '));
  hdr.splice(24, 12, ...u16(2026), ...u16(1), ...u16(1), 0, 0, 0, 0, 0, 0);
  hdr.splice(36, 4, ...enc('acsp'));
  hdr.splice(68, 12, ...u32(s15(0.9642)), ...u32(s15(1)), ...u32(s15(0.8249)));
  cached = Uint8Array.from([...hdr, ...u32(tags.length), ...table, ...data]);
  return cached;
}

// PNG: IHDR'den hemen sonra sRGB parçası; tEXt/iTXt/zTXt/tIME/eXIf/gAMA/cHRM/iCCP parçaları çıkarılır
export function pngWithSRGB(u8) {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (u8.length < 8 || sig.some((v, i) => u8[i] !== v)) return u8;
  const drop = new Set(['tEXt', 'iTXt', 'zTXt', 'tIME', 'eXIf', 'gAMA', 'cHRM', 'iCCP', 'sRGB']);
  const parts = [u8.subarray(0, 8)];
  let i = 8;
  const be = o => ((u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3]) >>> 0;
  while (i + 8 <= u8.length) {
    const len = be(i), type = String.fromCharCode(u8[i + 4], u8[i + 5], u8[i + 6], u8[i + 7]);
    const end = i + 12 + len;
    if (!drop.has(type)) parts.push(u8.subarray(i, end));
    if (type === 'IHDR') {
      const body = Uint8Array.from([0x73, 0x52, 0x47, 0x42, 0]); // 'sRGB', algısal amaç
      const c = crc32(body), chunk = new Uint8Array(13);
      chunk.set([0, 0, 0, 1], 0); chunk.set(body, 4); chunk.set([(c >>> 24) & 255, (c >>> 16) & 255, (c >>> 8) & 255, c & 255], 9);
      parts.push(chunk);
    }
    i = end;
    if (type === 'IEND') break;
  }
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
export function pngHasSRGB(u8) { for (let i = 8; i + 8 < u8.length; i++) if (u8[i] === 0x73 && u8[i + 1] === 0x52 && u8[i + 2] === 0x47 && u8[i + 3] === 0x42) return true; return false; }
