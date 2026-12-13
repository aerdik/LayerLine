// Görsellerden PDF: her sayfa tek bir JPEG (DCTDecode). Rapor, sunum ve teklif sayfaları için.
// pages: [{ jpeg: Uint8Array, w, h }]  (w,h: JPEG piksel boyutu). Sayfa boyutu pt cinsinden (A4 = 595×842).
const enc = s => new TextEncoder().encode(s);
export function jpegSize(u) {
  // SOF0/SOF2 başlığından genişlik ve yükseklik
  if (u[0] !== 0xff || u[1] !== 0xd8) throw new Error('JPEG değil');
  let i = 2;
  while (i < u.length) {
    if (u[i] !== 0xff) { i++; continue; }
    const m = u[i + 1];
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    const len = (u[i + 2] << 8) | u[i + 3];
    if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) return { h: (u[i + 5] << 8) | u[i + 6], w: (u[i + 7] << 8) | u[i + 8] };
    i += 2 + len;
  }
  throw new Error('JPEG boyutu okunamadı');
}
export function imagesToPDF(pages, { pageW = 595.28, pageH = 841.89, title = 'Layerline', author = '' } = {}) {
  if (!pages.length) throw new Error('Sayfa yok');
  const parts = []; const offs = []; let len = 0;
  const push = b => { const u = typeof b === 'string' ? enc(b) : b; parts.push(u); len += u.length; };
  const esc = s => String(s).replace(/[\\()]/g, m => '\\' + m).replace(/[^\x20-\x7e]/g, c => ({ 'ı': 'i', 'İ': 'I', 'ş': 's', 'Ş': 'S', 'ğ': 'g', 'Ğ': 'G', 'ü': 'u', 'Ü': 'U', 'ö': 'o', 'Ö': 'O', 'ç': 'c', 'Ç': 'C' }[c] || ''));
  const n = pages.length;
  // nesne numaraları: 1 katalog, 2 sayfalar, 3 bilgi, sonra her sayfa için 3 nesne (sayfa, içerik, görsel)
  const pageObj = k => 4 + k * 3;
  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  const obj = (num, body) => { offs[num] = len; push(`${num} 0 obj\n`); if (typeof body === 'string') push(body); else body(); push('\nendobj\n'); };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${n} /Kids [${pages.map((_, k) => `${pageObj(k)} 0 R`).join(' ')}] >>`);
  obj(3, `<< /Title (${esc(title)}) /Author (${esc(author)}) /Producer (Layerline) >>`);
  pages.forEach((p, k) => {
    const sz = p.w && p.h ? p : { ...p, ...jpegSize(p.jpeg) };
    const pw = p.pageW || pageW, ph = p.pageH || pageH;
    // görseli sayfaya oranını koruyarak, ortalanmış sığdır
    const s = Math.min(pw / sz.w, ph / sz.h); const dw = sz.w * s, dh = sz.h * s; const dx = (pw - dw) / 2, dy = (ph - dh) / 2;
    const cs = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm /Im${k} Do Q`;
    obj(pageObj(k), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw.toFixed(2)} ${ph.toFixed(2)}] /Resources << /XObject << /Im${k} ${pageObj(k) + 2} 0 R >> >> /Contents ${pageObj(k) + 1} 0 R >>`);
    obj(pageObj(k) + 1, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
    obj(pageObj(k) + 2, () => { push(`<< /Type /XObject /Subtype /Image /Width ${sz.w} /Height ${sz.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`); push(p.jpeg); push('\nendstream'); });
  });
  const total = 4 + n * 3;
  const xref = len;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  push(x + `trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let o = 0; for (const u of parts) { out.set(u, o); o += u.length; }
  return out;
}
