// Yazıyı çizgiye çevirme: küçük TTF dosyalarını (outlines/) okuyup harf şekillerini yola dönüştürür.
// Vektör dışa aktarma (PDF, SVG, EPS) ve "Yazıyı şekle çevir" bunu kullanır. Dış kütüphane yok.

export function parseTTF(buf) {
  const v = new DataView(buf instanceof ArrayBuffer ? buf : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const u16 = o => v.getUint16(o), i16 = o => v.getInt16(o), u32 = o => v.getUint32(o);
  const n = u16(4), T = {};
  for (let i = 0; i < n; i++) { const o = 12 + i * 16; T[String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3))] = { off: u32(o + 8), len: u32(o + 12) }; }
  for (const t of ['head', 'hhea', 'maxp', 'hmtx', 'loca', 'glyf', 'cmap']) if (!T[t]) throw new Error('Yazı tipinde ' + t + ' tablosu yok');
  const upem = u16(T.head.off + 18), locFmt = i16(T.head.off + 50);
  const ascender = i16(T.hhea.off + 4), descender = i16(T.hhea.off + 6), nHM = u16(T.hhea.off + 34);
  const numGlyphs = u16(T.maxp.off + 4);
  const adv = new Uint16Array(numGlyphs);
  for (let g = 0; g < numGlyphs; g++) adv[g] = u16(T.hmtx.off + Math.min(g, nHM - 1) * 4);
  const loca = new Uint32Array(numGlyphs + 1);
  for (let g = 0; g <= numGlyphs; g++) loca[g] = locFmt ? u32(T.loca.off + g * 4) : u16(T.loca.off + g * 2) * 2;
  // karakter tablosu: biçim 4 ve 12
  const cmap = new Map();
  const cn = u16(T.cmap.off + 2);
  let best = null;
  for (let i = 0; i < cn; i++) {
    const o = T.cmap.off + 4 + i * 8, pid = u16(o), eid = u16(o + 2), so = T.cmap.off + u32(o + 4), fmt = u16(so);
    const rank = fmt === 12 ? 3 : fmt === 4 && (pid === 3 || pid === 0) ? 2 : 0;
    if (rank && (!best || rank > best.rank)) best = { so, fmt, rank }; void eid;
  }
  if (best && best.fmt === 4) {
    const so = best.so, segX2 = u16(so + 6), ends = so + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
    for (let s = 0; s < segX2 / 2; s++) {
      const e = u16(ends + s * 2), st = u16(starts + s * 2), d = i16(deltas + s * 2), ro = u16(ranges + s * 2);
      for (let c = st; c <= e && c !== 0xffff; c++) {
        let g;
        if (!ro) g = (c + d) & 0xffff;
        else { const gi = u16(ranges + s * 2 + ro + (c - st) * 2); g = gi ? (gi + d) & 0xffff : 0; }
        if (g) cmap.set(c, g);
      }
    }
  } else if (best && best.fmt === 12) {
    const so = best.so, ng = u32(so + 12);
    for (let i = 0; i < ng; i++) { const o = so + 16 + i * 12, s = u32(o), e = u32(o + 4), g = u32(o + 8); for (let c = s; c <= e; c++) cmap.set(c, g + c - s); }
  }
  // harf aralığı düzeltmeleri (kern biçim 0)
  const kern = new Map();
  if (T.kern) {
    const ko = T.kern.off, nt = u16(ko + 2);
    let o = ko + 4;
    for (let t = 0; t < nt; t++) {
      const len = u16(o + 2), cov = u16(o + 4);
      if ((cov >> 8) === 0 && (cov & 1)) {
        const np = u16(o + 6);
        for (let i = 0; i < np; i++) { const p = o + 14 + i * 6; kern.set(u16(p) * 65536 + u16(p + 2), i16(p + 4)); }
      }
      o += len;
    }
  }
  const cache = new Map();
  // glif → konturlar: [{x, y, on}] (yazı tipi birimi, y yukarı)
  function contours(g, depth = 0) {
    if (cache.has(g)) return cache.get(g);
    const res = [];
    const s = T.glyf.off + loca[g], e = T.glyf.off + loca[g + 1];
    if (e > s && depth < 8) {
      const nc = i16(s);
      if (nc >= 0) {
        const endPts = []; for (let i = 0; i < nc; i++) endPts.push(u16(s + 10 + i * 2));
        const np = nc ? endPts[nc - 1] + 1 : 0;
        let p = s + 10 + nc * 2; p += 2 + u16(p);
        const flags = new Uint8Array(np);
        for (let i = 0; i < np;) { const f = v.getUint8(p++); flags[i++] = f; if (f & 8) { let r = v.getUint8(p++); while (r-- > 0 && i < np) flags[i++] = f; } }
        const xs = new Int32Array(np), ys = new Int32Array(np);
        let x = 0;
        for (let i = 0; i < np; i++) { const f = flags[i]; if (f & 2) { const d = v.getUint8(p++); x += f & 16 ? d : -d; } else if (!(f & 16)) { x += i16(p); p += 2; } xs[i] = x; }
        let y = 0;
        for (let i = 0; i < np; i++) { const f = flags[i]; if (f & 4) { const d = v.getUint8(p++); y += f & 32 ? d : -d; } else if (!(f & 32)) { y += i16(p); p += 2; } ys[i] = y; }
        let k = 0;
        for (const ep of endPts) { const c = []; for (; k <= ep; k++) c.push({ x: xs[k], y: ys[k], on: !!(flags[k] & 1) }); if (c.length) res.push(c); }
      } else {
        let p = s + 10, more = true;
        while (more) {
          const fl = u16(p), gi = u16(p + 2); p += 4;
          let dx, dy;
          if (fl & 1) { dx = fl & 2 ? i16(p) : u16(p); dy = fl & 2 ? i16(p + 2) : u16(p + 2); p += 4; }
          else { dx = fl & 2 ? v.getInt8(p) : v.getUint8(p); dy = fl & 2 ? v.getInt8(p + 1) : v.getUint8(p + 1); p += 2; }
          let a = 1, b = 0, c2 = 0, d = 1;
          const f2 = o => v.getInt16(o) / 16384;
          if (fl & 8) { a = d = f2(p); p += 2; } else if (fl & 0x40) { a = f2(p); d = f2(p + 2); p += 4; } else if (fl & 0x80) { a = f2(p); b = f2(p + 2); c2 = f2(p + 4); d = f2(p + 6); p += 8; }
          if (!(fl & 2)) { dx = 0; dy = 0; } // nokta eşleme desteklenmez: nadirdir
          for (const sc of contours(gi, depth + 1)) res.push(sc.map(q => ({ x: a * q.x + c2 * q.y + dx, y: b * q.x + d * q.y + dy, on: q.on })));
          more = !!(fl & 0x20);
        }
      }
    }
    cache.set(g, res);
    return res;
  }
  return { upem, ascender, descender, numGlyphs, adv, cmap, kern, contours, glyphOf: ch => cmap.get(ch.codePointAt(0)) || 0 };
}

// Kontur noktalarını yol komutlarına çevir: ['M',x,y] ['L',x,y] ['Q',cx,cy,x,y] ['Z']
// tx(x,y) → [X,Y] dönüşümü uygulanır.
export function contoursToCmds(cs, tx, out = []) {
  for (const c of cs) {
    const n = c.length; if (n < 2) continue;
    let start = c.findIndex(p => p.on), first;
    if (start < 0) { first = { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2 }; start = 0; }
    else { first = c[start]; start = start + 1; }
    const P = (x, y) => tx(x, y);
    out.push(['M', ...P(first.x, first.y)]);
    let ctrl = null;
    for (let i = 0; i < n; i++) {
      const q = c[(start + i) % n];
      if (q === first) continue;
      if (q.on) { if (ctrl) { out.push(['Q', ...P(ctrl.x, ctrl.y), ...P(q.x, q.y)]); ctrl = null; } else out.push(['L', ...P(q.x, q.y)]); }
      else if (ctrl) { const m = { x: (ctrl.x + q.x) / 2, y: (ctrl.y + q.y) / 2 }; out.push(['Q', ...P(ctrl.x, ctrl.y), ...P(m.x, m.y)]); ctrl = q; }
      else ctrl = q;
    }
    if (ctrl) out.push(['Q', ...P(ctrl.x, ctrl.y), ...P(first.x, first.y)]);
    out.push(['Z']);
  }
  return out;
}

// Bir satırın genişliği (px): kern + harf aralığı. tracking verilince kern uygulanmaz (tuvaldeki gibi).
// fb: harf yoksa kullanılacak yedek yazı tipi (tarayıcı da Inter'e düşer)
const faceFor = (font, fb, ch) => (fb && !font.cmap.has(ch.codePointAt(0)) && fb.cmap.has(ch.codePointAt(0)) ? fb : font);
export function lineAdvance(font, text, size, tracking = 0, fb = null) {
  let w = 0, prev = 0, prevF = null;
  const chars = [...text];
  chars.forEach((ch, i) => {
    const F = faceFor(font, fb, ch), k = size / F.upem, g = F.glyphOf(ch);
    if (!tracking && prev && prevF === F) w += (F.kern.get(prev * 65536 + g) || 0) * k;
    w += F.adv[g] * k + (tracking && i < chars.length - 1 ? tracking : 0);
    prev = g; prevF = F;
  });
  return w;
}

// Satırı yola çevir. x,y: taban çizgisi başlangıcı. skew: eğik yazı (italik) için kayma oranı.
// map: isteğe bağlı son dönüşüm (yerel → belge).
export function lineToCmds(font, text, size, x, y, { tracking = 0, skew = 0, map = null, out = [], fb = null } = {}) {
  let pen = x, prev = 0, prevF = null;
  for (const ch of [...text]) {
    const F = faceFor(font, fb, ch), k = size / F.upem, g = F.glyphOf(ch);
    if (!tracking && prev && prevF === F) pen += (F.kern.get(prev * 65536 + g) || 0) * k;
    const ox = pen;
    contoursToCmds(F.contours(g), (gx, gy) => { const lx = ox + gx * k + gy * k * skew, ly = y - gy * k; return map ? map(lx, ly) : [lx, ly]; }, out);
    pen += F.adv[g] * k + tracking;
    prev = g; prevF = F;
  }
  return { cmds: out, width: pen - x - (tracking || 0) };
}

export const missingChars = (font, text) => [...new Set([...text].filter(ch => ch.trim() && !font.cmap.has(ch.codePointAt(0))))];

// Yazı tipi dosyası seçimi: istenen ağırlığa en yakın
export function pickFace(index, family, weight = 400) {
  const list = index[family] || index['Inter'] || null;
  if (!list || !list.length) return null;
  let best = list[0];
  for (const f of list) if (Math.abs(f.w - weight) < Math.abs(best.w - weight) || (Math.abs(f.w - weight) === Math.abs(best.w - weight) && f.w > best.w)) best = f;
  return { ...best, family: index[family] ? family : 'Inter', fakeBold: weight - best.w >= 200 };
}
