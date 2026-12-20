// "Projeyi gönder": çalışmayı başka programlarda düzenlenebilir dosyalar olarak paylaş.
//  - Photoshop (PSD): katmanlar aynı ad ve sırayla, bağlı öğeler klasör, yazılar düzenlenebilir
//  - Illustrator (SVG): katmanlar adıyla grup, yazılar düzenlenebilir yazı, şekiller vektör
//  - PDF (katmanlı): Acrobat / Illustrator katman panelinde adıyla; yazılar çizgiye çevrilir (her yerde aynı görünür)
//  - Proje paketi (ZIP): hepsi + PNG önizleme + Layerline dosyası + okuma notu (fontlar ve sınırlar)
// iPhone'da paylaş menüsü açılır (AirDrop, Dosyalar, WhatsApp, Mail…).
import { h, btn, toast, sheet, segmented } from './dom.js';
import { shareOrDownload } from './share.js';
import { makeZip } from '../core/zip.js';
import { renderToCanvas } from '../core/render.js';
import { fullResAssets } from './assets.js';
import { psName } from '../core/vexport.js';

const FORMATS = [
  { id: 'psd', label: 'Photoshop (PSD)', note: 'Katman katman, yazılar düzenlenebilir' },
  { id: 'svg', label: 'Illustrator (SVG)', note: 'Katmanlar adıyla, yazılar düzenlenebilir, şekiller vektör' },
  { id: 'pdf', label: 'PDF (katmanlı)', note: 'Acrobat ve Illustrator katman panelinde; yazılar çizgiye çevrilir' },
  { id: 'zip', label: 'Proje paketi (ZIP)', note: 'Hepsi bir arada + önizleme + Layerline dosyası + okuma notu' },
];
const safeName = s => String(s || 'proje').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'proje';

// Okuma notu: hangi fontlar gerekli, neler resim olarak geldi
export function readmeText(doc, notes = []) {
  const fonts = new Map();
  for (const L of doc.layers) if (L.type === 'text' && L.visible !== false) { const k = psName(L.font, L.weight, L.italic); fonts.set(k, `${L.font} ${L.weight || 400}${L.italic ? ' italik' : ''}`); }
  const lines = [
    `${doc.name || 'Layerline projesi'} · ${doc.w}×${doc.h} piksel`, '',
    'İÇİNDEKİLER',
    '- .psd  : Photoshop. Her katman uygulamadaki adıyla ve sırasıyla; birlikte taşınan öğeler klasör (grup).',
    '          Açarken Photoshop "Update" (Güncelle) diye sorarsa Güncelle’ye bas: yazılar düzenlenebilir olur.',
    '- .svg  : Illustrator. Katmanlar adıyla grup; yazılar düzenlenebilir yazı, şekiller vektör.',
    '- .pdf  : Katmanlı PDF (Acrobat ve Illustrator katman paneli). Yazılar çizgiye çevrildi, her yerde aynı görünür.',
    '- .png  : Önizleme.',
    '- .layerline : Layerline’da tekrar açmak için (Ayarlar › Yedekten geri yükle).', '',
    'GEREKLİ YAZI TİPLERİ (bilgisayarda kurulu değilse Photoshop / Illustrator yerine başka font koyar)',
    ...[...fonts].map(([ps, h]) => `- ${h}  (${ps})`), '',
    'Bu yazı tipleri Google Fonts’ta ücretsizdir: fonts.google.com', '',
  ];
  if (notes.length) lines.push('RESİM OLARAK GELENLER (bu programlarda birebir karşılığı yok, uygulamadaki görünümüyle eklendi)', ...[...new Set(notes)].map(n => '- ' + n), '');
  lines.push('Cam, bulanıklık, 3D, eğri yazı, yazı içinde fotoğraf, perspektif ve gizleme alanı ayrı resim katmanıdır; yeri ve adı aynıdır.');
  return lines.join('\n');
}

// Dosyaları üret. Dönüş: [{ name, type, data: Uint8Array }]
export async function buildProjectFiles(doc, fmt, { scale = 1, onProgress = () => {} } = {}) {
  const base = safeName(doc.name);
  const files = [], notes = [];
  const want = f => fmt === f || fmt === 'zip';
  if (want('psd')) {
    onProgress('Photoshop dosyası hazırlanıyor…');
    const { buildPsd } = await import('./psdexport.js');
    const r = await buildPsd(doc, { scale });
    notes.push(...r.notes);
    files.push({ name: base + '.psd', type: 'image/vnd.adobe.photoshop', data: r.bytes });
  }
  if (want('svg') || want('pdf')) {
    const V = await import('./vexportui.js');
    if (want('svg')) {
      onProgress('Illustrator dosyası hazırlanıyor…');
      const list = await V.displayList(doc, { liveText: true, rasterScale: Math.max(2, scale) });
      notes.push(...list.notes.map(n => V.noteText(n)));
      const r = await V.encodeList(list, 'svg', { title: doc.name, layered: true });
      files.push({ name: base + '.svg', type: r.type, data: r.data });
    }
    if (want('pdf')) {
      onProgress('PDF hazırlanıyor…');
      const list = await V.displayList(doc, { rasterScale: Math.max(2, scale) });
      const r = await V.encodeList(list, 'pdf', { title: doc.name, layered: true, ppi: 72 });
      files.push({ name: base + '.pdf', type: r.type, data: r.data });
    }
  }
  if (fmt === 'zip') {
    onProgress('Önizleme ve paket…');
    const assets = await fullResAssets(doc, scale);
    const c = renderToCanvas(doc, assets, Math.round(doc.w * scale));
    const png = await new Promise(res => c.toBlob(res, 'image/png'));
    files.push({ name: base + '.png', type: 'image/png', data: new Uint8Array(await png.arrayBuffer()) });
    try {
      const { buildBackup, backupName } = await import('../core/backup.js');
      const blob = await buildBackup({ projectIds: [doc.id] });
      files.push({ name: backupName('projects', doc.name).replace(/ · /, '-'), type: 'application/octet-stream', data: new Uint8Array(await blob.arrayBuffer()) });
    } catch { /* kaydedilmemiş çalışma: Layerline dosyası olmadan */ }
    files.push({ name: 'OKU-BENI.txt', type: 'text/plain', data: new TextEncoder().encode(readmeText(doc, notes)) });
    const zip = makeZip(files.map(f => ({ name: f.name, data: f.data })));
    return { files: [{ name: base + ' (proje).zip', type: 'application/zip', data: zip }], notes };
  }
  return { files, notes };
}

export async function openProjectExport(ed, { doc = ed?.doc } = {}) {
  if (!doc) return toast('Önce bir çalışma aç');
  let fmt = 'zip', scale = 1;
  const status = h('div', { class: 'tiny', id: 'pe-status' }, '');
  const info = h('div', { class: 'tiny' });
  const drawInfo = () => { info.textContent = (scale > 1 ? `${doc.w * scale}×${doc.h * scale} piksel` : `${doc.w}×${doc.h} piksel`); };
  const fmtBtns = FORMATS.map(f => h('button', { type: 'button', class: 'fitem' + (f.id === fmt ? ' on' : ''), id: 'pe-' + f.id, onclick: () => { fmt = f.id; fmtBtns.forEach(b => b.classList.toggle('on', b.id === 'pe-' + fmt)); drawInfo(); } }, h('span', { class: 't' }, h('b', {}, f.label), h('small', {}, f.note))));
  const fmtList = h('div', { class: 'fres pe-fmt' }, fmtBtns);
  const go = btn('Gönder', async () => {
    go.disabled = true;
    try {
      ed?.api?.flush?.();
      const r = await buildProjectFiles(doc, fmt, { scale, onProgress: t => { status.textContent = t; } });
      status.textContent = '';
      await shareOrDownload(r.files.map(f => new File([f.data], f.name, { type: f.type })), { title: doc.name });
      if (r.notes.length) toast('Bazı efektler resim katmanı olarak geldi (cam, bulanıklık, 3D gibi)', { ms: 3600 });
    } catch (e) { status.textContent = ''; toast('Hazırlanamadı: ' + (e?.message || e), { kind: 'bad', ms: 4000 }); }
    go.disabled = false;
  }, { icon: 'share', cls: 'primary block', id: 'pe-go' });
  const s = sheet({ title: 'Projeyi gönder', body: h('div', { class: 'col', id: 'pe' },
    h('p', { class: 'tiny' }, 'Tasarımı Photoshop ve Illustrator’da katman katman, yazıları düzenlenebilir açmak için.'),
    h('div', { class: 'btnrow' },
      btn('Photoshop’a gönder', () => { s.close(); import('./handoff.js').then(m => m.openHandoff(ed, 'ps', { doc })); }, { icon: 'cloud', cls: 'sm', id: 'pe-send-ps' }),
      btn('Illustrator’a gönder', () => { s.close(); import('./handoff.js').then(m => m.openHandoff(ed, 'ai', { doc })); }, { icon: 'cloud', cls: 'sm', id: 'pe-send-ai' })),
    h('p', { class: 'tiny muted' }, 'Bu iki düğme dosyaları Google Drive’da proje klasörüne koyar; bilgisayarda kaldığın yerden devam edersin. Aşağıdakiler dosyayı bu cihaza indirir.'),
    fmtList,
    h('h4', {}, 'Çözünürlük'),
    segmented([{ value: 1, label: 'Asıl boyut' }, { value: 2, label: '2 kat (baskı)' }], scale, v => { scale = +v; drawInfo(); }, { cls: 'full' }),
    info, go, status) });
  drawInfo();
  return s;
}
