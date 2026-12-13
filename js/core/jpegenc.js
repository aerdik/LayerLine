// JPEG kodlayıcı (saf JS, Web Worker'da çalışır): tarayıcının toBlob'una göre farkları
// - Aşamalı (progressive) JPEG: telefonda önce bulanık, sonra net yüklenir; dosya biraz daha küçük olur.
// - Renk örnekleme seçimi: 4:4:4 (renkli ince yazı bulanıklaşmaz) ya da 4:2:0 (daha küçük dosya).
// - Her dosyaya özel Huffman tabloları: aynı kalitede ~%5-10 daha küçük dosya.
// - Tarayıcıdan bağımsız, her cihazda aynı kalite ölçeği (IJG/libjpeg ölçeği, 1-100).
// - sRGB renk profili (ICC) gömülür, başka ek bilgi (EXIF, konum, cihaz) yazılmaz.
// Yalnız spektral seçimli aşamalı kipi kullanılır (ardışık yaklaşma yok): tüm çözücüler açar.
import { srgbIccProfile } from './colortag.js';

const ZZ = new Int32Array([0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63]);
// JPEG standardı (Ek K) temel nicemleme tabloları, doğal sırada
const QL = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const QC = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99];
const AAN = [1, 1.387039845, 1.306562965, 1.175875602, 1, 0.785694958, 0.5411961, 0.275899379];

// IJG kalite ölçeği → nicemleme tablosu (doğal sıra)
export function quantTable(base, quality) {
  const q = Math.max(1, Math.min(100, Math.round(quality)));
  const s = q < 50 ? 5000 / q : 200 - q * 2;
  return base.map(v => Math.max(1, Math.min(255, Math.floor((v * s + 50) / 100))));
}

// AAN kayan noktalı ileri DCT (libjpeg jfdctflt), 8×8 blok yerinde
function fdct(d) {
  for (let r = 0; r < 64; r += 8) {
    const t0 = d[r] + d[r + 7], t7 = d[r] - d[r + 7], t1 = d[r + 1] + d[r + 6], t6 = d[r + 1] - d[r + 6];
    const t2 = d[r + 2] + d[r + 5], t5 = d[r + 2] - d[r + 5], t3 = d[r + 3] + d[r + 4], t4 = d[r + 3] - d[r + 4];
    let t10 = t0 + t3, t13 = t0 - t3, t11 = t1 + t2, t12 = t1 - t2;
    d[r] = t10 + t11; d[r + 4] = t10 - t11;
    const z1 = (t12 + t13) * 0.707106781; d[r + 2] = t13 + z1; d[r + 6] = t13 - z1;
    t10 = t4 + t5; t11 = t5 + t6; t12 = t6 + t7;
    const z5 = (t10 - t12) * 0.382683433, z2 = 0.5411961 * t10 + z5, z4 = 1.306562965 * t12 + z5, z3 = t11 * 0.707106781;
    const z11 = t7 + z3, z13 = t7 - z3;
    d[r + 5] = z13 + z2; d[r + 3] = z13 - z2; d[r + 1] = z11 + z4; d[r + 7] = z11 - z4;
  }
  for (let c = 0; c < 8; c++) {
    const t0 = d[c] + d[c + 56], t7 = d[c] - d[c + 56], t1 = d[c + 8] + d[c + 48], t6 = d[c + 8] - d[c + 48];
    const t2 = d[c + 16] + d[c + 40], t5 = d[c + 16] - d[c + 40], t3 = d[c + 24] + d[c + 32], t4 = d[c + 24] - d[c + 32];
    let t10 = t0 + t3, t13 = t0 - t3, t11 = t1 + t2, t12 = t1 - t2;
    d[c] = t10 + t11; d[c + 32] = t10 - t11;
    const z1 = (t12 + t13) * 0.707106781; d[c + 16] = t13 + z1; d[c + 48] = t13 - z1;
    t10 = t4 + t5; t11 = t5 + t6; t12 = t6 + t7;
    const z5 = (t10 - t12) * 0.382683433, z2 = 0.5411961 * t10 + z5, z4 = 1.306562965 * t12 + z5, z3 = t11 * 0.707106781;
    const z11 = t7 + z3, z13 = t7 - z3;
    d[c + 40] = z13 + z2; d[c + 24] = z13 - z2; d[c + 8] = z11 + z4; d[c + 56] = z11 - z4;
  }
}
const DESCALE = (() => { const t = new Float32Array(64); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) t[r * 8 + c] = 1 / (AAN[r] * AAN[c] * 8); return t; })();

/**
 * Hazırlık: renk dönüşümü + DCT. Sonuç farklı kalitelerle tekrar tekrar kodlanabilir (boyut hedefi için hızlı).
 * rgba: Uint8ClampedArray w×h×4 (saydamlık yok sayılır; gerekiyorsa önce beyaz zemine bas)
 */
export function prepareJPEG(rgba, w, h, { subsample = '444' } = {}) {
  const sub = subsample === '420';
  const mcu = sub ? 16 : 8;
  const PW = Math.ceil(w / mcu) * mcu, PH = Math.ceil(h / mcu) * mcu;
  const Yp = new Float32Array(PW * PH), Cb = new Float32Array(PW * PH), Cr = new Float32Array(PW * PH);
  for (let y = 0; y < PH; y++) {
    const sy = y < h ? y : h - 1;
    for (let x = 0; x < PW; x++) {
      const sx = x < w ? x : w - 1, p = (sy * w + sx) * 4, o = y * PW + x;
      const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
      Yp[o] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
      Cb[o] = -0.168735892 * r - 0.331264108 * g + 0.5 * b;
      Cr[o] = 0.5 * r - 0.418687589 * g - 0.081312411 * b;
    }
  }
  const comps = [];
  const blk = new Float32Array(64);
  function dctPlane(plane, pw, ph) {
    const bw = pw / 8, bh = ph / 8, out = new Float32Array(bw * bh * 64);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
      for (let r = 0; r < 8; r++) { const row = (by * 8 + r) * pw + bx * 8; for (let c = 0; c < 8; c++) blk[r * 8 + c] = plane[row + c]; }
      fdct(blk);
      const o = (by * bw + bx) * 64;
      for (let k = 0; k < 64; k++) { const n = ZZ[k]; out[o + k] = blk[n] * DESCALE[n]; }
    }
    return { coef: out, bw, bh };
  }
  comps.push({ id: 1, H: sub ? 2 : 1, V: sub ? 2 : 1, tq: 0, ...dctPlane(Yp, PW, PH) });
  if (sub) {
    const cw = PW / 2, ch = PH / 2, cb2 = new Float32Array(cw * ch), cr2 = new Float32Array(cw * ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const a = 2 * y * PW + 2 * x, b = a + PW;
      cb2[y * cw + x] = (Cb[a] + Cb[a + 1] + Cb[b] + Cb[b + 1]) / 4;
      cr2[y * cw + x] = (Cr[a] + Cr[a + 1] + Cr[b] + Cr[b + 1]) / 4;
    }
    comps.push({ id: 2, H: 1, V: 1, tq: 1, ...dctPlane(cb2, cw, ch) }, { id: 3, H: 1, V: 1, tq: 1, ...dctPlane(cr2, cw, ch) });
  } else comps.push({ id: 2, H: 1, V: 1, tq: 1, ...dctPlane(Cb, PW, PH) }, { id: 3, H: 1, V: 1, tq: 1, ...dctPlane(Cr, PW, PH) });
  const Hmax = sub ? 2 : 1;
  for (const c of comps) {
    // tek bileşenli taramada blok sayısı bileşenin kendi boyuna göre (MCU dolgusu hariç)
    c.sbw = Math.ceil(Math.ceil((w * c.H) / Hmax) / 8); c.sbh = Math.ceil(Math.ceil((h * c.V) / Hmax) / 8);
  }
  return { w, h, sub, comps, mcuX: PW / mcu, mcuY: PH / mcu };
}

// ---- Huffman ----
// Frekanslardan en iyi tablo (JPEG Ek K.2), kod boyu en fazla 16
export function huffFromFreq(freqIn) {
  const freq = new Float64Array(257); for (let i = 0; i < 256; i++) freq[i] = freqIn[i] || 0; freq[256] = 1;
  const codesize = new Int32Array(257), others = new Int32Array(257).fill(-1);
  for (;;) {
    let c1 = -1, v = Infinity;
    for (let i = 0; i <= 256; i++) if (freq[i] && freq[i] <= v) { v = freq[i]; c1 = i; }
    let c2 = -1; v = Infinity;
    for (let i = 0; i <= 256; i++) if (freq[i] && freq[i] <= v && i !== c1) { v = freq[i]; c2 = i; }
    if (c2 < 0) break;
    freq[c1] += freq[c2]; freq[c2] = 0;
    codesize[c1]++; while (others[c1] >= 0) { c1 = others[c1]; codesize[c1]++; }
    others[c1] = c2;
    codesize[c2]++; while (others[c2] >= 0) { c2 = others[c2]; codesize[c2]++; }
  }
  const bits = new Int32Array(33);
  for (let i = 0; i <= 256; i++) if (codesize[i]) bits[codesize[i]]++;
  for (let i = 32; i > 16; i--) {
    while (bits[i] > 0) { let j = i - 2; while (bits[j] === 0) j--; bits[i] -= 2; bits[i - 1]++; bits[j + 1] += 2; bits[j]--; }
  }
  let i = 16; while (bits[i] === 0) i--; bits[i]--; // ayrılmış sembolü çıkar
  const vals = [];
  for (let len = 1; len <= 32; len++) for (let s = 0; s < 256; s++) if (codesize[s] === len) vals.push(s);
  return { bits: Array.from(bits.slice(1, 17)), vals };
}
export function huffCodes({ bits, vals }) {
  const code = new Int32Array(256), size = new Int32Array(256);
  let c = 0, k = 0;
  for (let len = 1; len <= 16; len++) { for (let n = 0; n < bits[len - 1]; n++) { code[vals[k]] = c; size[vals[k]] = len; k++; c++; } c <<= 1; }
  return { code, size };
}

class Out {
  constructor(n = 1 << 16) { this.b = new Uint8Array(n); this.p = 0; this.acc = 0; this.nb = 0; }
  grow(n) { if (this.p + n > this.b.length) { const nb = new Uint8Array(Math.max(this.b.length * 2, this.p + n + 1024)); nb.set(this.b.subarray(0, this.p)); this.b = nb; } }
  byte(v) { this.grow(1); this.b[this.p++] = v; }
  word(v) { this.byte((v >> 8) & 255); this.byte(v & 255); }
  bytes(a) { this.grow(a.length); this.b.set(a, this.p); this.p += a.length; }
  bits(v, n) { // entropi verisi: 0xFF sonrası 0x00 doldurma
    if (!n) return;
    this.acc = (this.acc << n) | (v & ((1 << n) - 1)); this.nb += n;
    while (this.nb >= 8) { const by = (this.acc >> (this.nb - 8)) & 255; this.grow(2); this.b[this.p++] = by; if (by === 255) this.b[this.p++] = 0; this.nb -= 8; this.acc &= (1 << this.nb) - 1; }
  }
  flushBits() { if (this.nb > 0) this.bits((1 << (8 - this.nb)) - 1, 8 - this.nb); this.acc = 0; this.nb = 0; }
  result() { return this.b.slice(0, this.p); }
}
const cat = v => { v = v < 0 ? -v : v; let c = 0; while (v) { c++; v >>= 1; } return c; };

// Nicemlenmiş blokları üret (bileşen başına Int16Array, zikzak sırada)
function quantize(prep, qts) {
  return prep.comps.map(c => {
    const q = qts[c.tq], inv = new Float32Array(64); for (let k = 0; k < 64; k++) inv[k] = 1 / q[ZZ[k]];
    const n = c.coef.length, out = new Int16Array(n);
    for (let i = 0; i < n; i++) { const v = c.coef[i] * inv[i & 63]; out[i] = v < 0 ? -Math.round(-v) : Math.round(v); }
    return out;
  });
}

// Bir taramayı kodla. sink: { sym(tbl, s), raw(v, n) }. tbl: 'd0','d1','a0','a1'
function runScan(prep, Q, scan, sink) {
  const { comps, mcuX, mcuY } = prep;
  const { ci, ss, se } = scan;
  const dcTbl = c => (c.tq ? 'd1' : 'd0'), acTbl = c => (c.tq ? 'a1' : 'a0');
  const pred = [0, 0, 0];
  let eobrun = 0, eobTbl = null;
  const flushEob = () => {
    if (!eobrun) return;
    const r = 31 - Math.clz32(eobrun);
    sink.sym(eobTbl, r << 4); sink.raw(eobrun - (1 << r), r); eobrun = 0;
  };
  const block = (c, k, off, progressive) => {
    const qb = Q[k];
    if (ss === 0) {
      const dc = qb[off], diff = dc - pred[k]; pred[k] = dc;
      const s = cat(diff); sink.sym(dcTbl(c), s); if (s) sink.raw(diff < 0 ? diff + (1 << s) - 1 : diff, s);
    }
    const a0 = Math.max(1, ss);
    if (se < a0) return;
    const t = acTbl(c);
    let run = 0;
    for (let i = a0; i <= se; i++) {
      const v = qb[off + i];
      if (v === 0) { run++; continue; }
      if (progressive) flushEob();
      while (run > 15) { sink.sym(t, 0xf0); run -= 16; }
      const s = cat(v); sink.sym(t, (run << 4) | s); sink.raw(v < 0 ? v + (1 << s) - 1 : v, s); run = 0;
    }
    if (run > 0) {
      if (progressive) { eobTbl = t; eobrun++; if (eobrun === 0x7fff) flushEob(); }
      else sink.sym(t, 0x00);
    }
  };
  if (ci.length > 1) { // birleşik (interleaved) tarama: MCU sırası
    for (let my = 0; my < mcuY; my++) for (let mx = 0; mx < mcuX; mx++) for (const k of ci) {
      const c = comps[k];
      for (let v = 0; v < c.V; v++) for (let hh = 0; hh < c.H; hh++) {
        const by = my * c.V + v, bx = mx * c.H + hh;
        block(c, k, (by * c.bw + bx) * 64, false);
      }
    }
  } else { // tek bileşen: bileşenin kendi blok ızgarası
    const k = ci[0], c = comps[k];
    for (let by = 0; by < c.sbh; by++) for (let bx = 0; bx < c.sbw; bx++) block(c, k, (by * c.bw + bx) * 64, scan.progressive);
    flushEob();
  }
}

function seg(o, marker, body) { o.byte(0xff); o.byte(marker); o.word(body.length + 2); o.bytes(body); }

/**
 * prep: prepareJPEG() sonucu. quality: 1-100 (IJG). progressive: aşamalı. icc: sRGB profili göm.
 * Döner: Uint8Array (tam JPEG dosyası)
 */
export function encodePrepared(prep, { quality = 90, progressive = true, icc = true } = {}) {
  const qts = [quantTable(QL, quality), quantTable(QC, quality)];
  const Q = quantize(prep, qts);
  const o = new Out(prep.w * prep.h + 4096);
  o.byte(0xff); o.byte(0xd8);
  seg(o, 0xe0, Uint8Array.from([0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, 0, 72, 0, 72, 0, 0]));
  if (icc) {
    const prof = srgbIccProfile(), hdr = Uint8Array.from([...'ICC_PROFILE'].map(ch => ch.charCodeAt(0)).concat([0, 1, 1]));
    const body = new Uint8Array(hdr.length + prof.length); body.set(hdr); body.set(prof, hdr.length); seg(o, 0xe2, body);
  }
  const dqt = new Uint8Array(130);
  for (let t = 0; t < 2; t++) { dqt[t * 65] = t; for (let k = 0; k < 64; k++) dqt[t * 65 + 1 + k] = qts[t][ZZ[k]]; }
  seg(o, 0xdb, dqt);
  const sof = [8, prep.h >> 8, prep.h & 255, prep.w >> 8, prep.w & 255, 3];
  for (const c of prep.comps) sof.push(c.id, (c.H << 4) | c.V, c.tq);
  seg(o, progressive ? 0xc2 : 0xc0, Uint8Array.from(sof));
  const scans = progressive
    ? [{ ci: [0, 1, 2], ss: 0, se: 0 }, { ci: [0], ss: 1, se: 5 }, { ci: [1], ss: 1, se: 63 }, { ci: [2], ss: 1, se: 63 }, { ci: [0], ss: 6, se: 63 }]
    : [{ ci: [0, 1, 2], ss: 0, se: 63 }];
  for (const sc of scans) {
    sc.progressive = progressive;
    // 1. geçiş: sembol sayımı → en iyi tablolar
    const freq = { d0: new Float64Array(256), d1: new Float64Array(256), a0: new Float64Array(256), a1: new Float64Array(256) };
    runScan(prep, Q, sc, { sym: (t, s) => { freq[t][s]++; }, raw: () => {} });
    const used = Object.keys(freq).filter(t => freq[t].some(v => v > 0));
    const tabs = {}, dht = [];
    for (const t of used) {
      const ht = huffFromFreq(freq[t]); tabs[t] = huffCodes(ht);
      dht.push((t[0] === 'a' ? 0x10 : 0) | (t[1] === '1' ? 1 : 0), ...ht.bits, ...ht.vals);
    }
    seg(o, 0xc4, Uint8Array.from(dht));
    const sos = [sc.ci.length];
    // DC tablosu seçici yalnız DC içeren taramada, AC seçici yalnız AC içeren taramada anlamlı (diğeri 0)
    for (const k of sc.ci) { const c = prep.comps[k], t = c.tq ? 1 : 0; sos.push(c.id, ((sc.ss === 0 ? t : 0) << 4) | (sc.se > 0 ? t : 0)); }
    sos.push(sc.ss, sc.se, 0);
    seg(o, 0xda, Uint8Array.from(sos));
    // 2. geçiş: yaz
    runScan(prep, Q, sc, { sym: (t, s) => { const T = tabs[t]; o.bits(T.code[s], T.size[s]); }, raw: (v, n) => o.bits(v, n) });
    o.flushBits();
  }
  o.byte(0xff); o.byte(0xd9);
  return o.result();
}

export function encodeJPEG(rgba, w, h, opts = {}) {
  return encodePrepared(prepareJPEG(rgba, w, h, opts), opts);
}

// Basit yapı okuyucu (testler için): işaretçiler ve SOF bilgisi
export function jpegInfo(u8) {
  const out = { ok: u8[0] === 0xff && u8[1] === 0xd8, markers: [], w: 0, h: 0, progressive: false, icc: false, exif: false, sampling: null };
  let i = 2;
  while (i < u8.length - 1) {
    if (u8[i] !== 0xff) { i++; continue; }
    const m = u8[i + 1];
    if (m === 0xd9) { out.markers.push(m); break; }
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x00 || m === 0xff) { i += m === 0xff ? 1 : 2; continue; }
    const len = (u8[i + 2] << 8) | u8[i + 3];
    out.markers.push(m);
    if (m === 0xc0 || m === 0xc2) { out.h = (u8[i + 5] << 8) | u8[i + 6]; out.w = (u8[i + 7] << 8) | u8[i + 8]; out.progressive = m === 0xc2; out.sampling = u8[i + 11] === 0x22 ? '420' : '444'; }
    if (m === 0xe2 && String.fromCharCode(...u8.subarray(i + 4, i + 15)) === 'ICC_PROFILE') out.icc = true;
    if (m === 0xe1) out.exif = true;
    i += 2 + len;
    if (m === 0xda) { // entropi verisini atla
      while (i < u8.length - 1 && !(u8[i] === 0xff && u8[i + 1] !== 0 && !(u8[i + 1] >= 0xd0 && u8[i + 1] <= 0xd7))) i++;
    }
  }
  return out;
}
