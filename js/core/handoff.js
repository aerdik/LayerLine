// Photoshop'a / Illustrator'a gönder (0.43): tabletteki çalışma bilgisayarda kaldığı yerden sürsün diye
// Drive › Layerline › Müşteri › Projeler › Proje adı klasörüne katmanlı dosya, özgün görseller, font listesi ve
// "Oku beni" gider. Aynı proje tekrar gönderilince aynı klasör kullanılır; eski dosyanın üstüne yazılmaz,
// adına sürüm numarası eklenir (Proje v2.psd, Proje v3.psd…). Bu dosya yalnız planı ve metinleri üretir.
import { psName } from './vexport.js';

const PSD = { ext: 'psd', mime: 'image/vnd.adobe.photoshop', what: 'Photoshop dosyası, katman katman' };
const SVG = { ext: 'svg', mime: 'image/svg+xml', what: 'Illustrator dosyası, katmanlar adıyla, yazılar düzenlenebilir' };
const PDF = { ext: 'pdf', mime: 'application/pdf', what: 'Katmanlı PDF (yazılar çizgiye çevrili, her yerde aynı görünür)' };
export const TARGETS = {
  all: { id: 'all', app: 'Photoshop ve Illustrator', title: 'Bilgisayara gönder', main: [PSD, SVG, PDF] },
  ps: { id: 'ps', app: 'Photoshop', title: 'Photoshop’a gönder', main: [PSD] },
  ai: { id: 'ai', app: 'Illustrator', title: 'Illustrator’a gönder', main: [SVG, PDF] },
};
export const IMG_DIR = 'Görseller';
export const APP_DIR = 'Layerline (uygulama)';
export const zipName = (base, v) => `${base} v${v} (tümü).zip`;
export const README = 'OKU-BENI.txt';

export const safeName = s => String(s || 'proje').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'proje';
export function folderParts(clientName, docName) { return [safeName(clientName || 'Genel'), 'Projeler', safeName(docName)]; }

// Klasördeki adlara bakıp sıradaki sürümü bul ("Ad v3.psd" → 4). Hedeften bağımsız: ortak sürüm sırası.
export function nextVersion(names, base) {
  const re = new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' v(\\d+)\\.', 'i');
  let max = 0;
  for (const n of names || []) { const m = String(n).match(re); if (m) max = Math.max(max, +m[1]); }
  return max + 1;
}
export const versionName = (base, v, ext) => `${base} v${v}.${ext}`;

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/svg+xml': 'svg', 'image/gif': 'gif' };
// Çalışmadaki fotoğraf, vesikalık ve logoların özgün dosyaları: katman adıyla, aynı ad iki kez çıkmaz
export function imageFiles(doc, recs) {
  const seen = new Set(), used = new Map(), out = [];
  for (const L of doc.layers || []) {
    if (!L.assetId || seen.has(L.assetId) || (L.type !== 'image' && L.type !== 'logo')) continue;
    const rec = recs.get(L.assetId); if (!rec) continue;
    seen.add(L.assetId);
    const ext = EXT[rec.type] || (String(rec.name || '').match(/\.([a-z0-9]{2,5})$/i)?.[1] || 'jpg').toLowerCase();
    let base = safeName(L.type === 'logo' ? 'Logo' : (L.name || 'Fotoğraf')).slice(0, 40);
    const n = (used.get(base) || 0) + 1; used.set(base, n);
    if (n > 1) base += ' ' + n;
    out.push({ assetId: L.assetId, name: `${base}.${ext}`, mime: rec.type || 'image/jpeg', layer: L.name || '', w: rec.w, h: rec.h });
  }
  return out;
}

// Gönderilecek dosyaların listesi (düğmenin altında gösterilir)
export function plan(doc, target, { version = 1, images = [] } = {}) {
  const t = TARGETS[target], base = safeName(doc.name);
  return [
    ...t.main.map(m => ({ name: versionName(base, version, m.ext), what: m.what })),
    { name: versionName(base, version, 'png'), what: 'Önizleme' },
    { name: `${APP_DIR}/${versionName(base, version, 'layerline')}`, what: 'Yalnız Layerline açar; Photoshop ve Illustrator açmaz' },
    { name: zipName(base, version), what: 'Hepsi tek zip içinde (yedek ya da başkasına göndermek için)' },
    ...(images.length ? [{ name: `${IMG_DIR}/ (${images.length} dosya)`, what: 'Fotoğraf, vesikalık ve logoların özgün hâli' }] : []),
    { name: README, what: 'Fontlar ve nasıl devam edileceği' },
  ];
}

// Kullanılan yazı tipleri: [{ family, weights, ps }]
export function fontList(doc) {
  const m = new Map();
  for (const L of doc.layers || []) if (L.type === 'text' && L.visible !== false && L.font) {
    const f = m.get(L.font) || { family: L.font, weights: new Set(), ps: new Set() };
    f.weights.add((L.weight || 400) + (L.italic ? ' italik' : '')); f.ps.add(psName(L.font, L.weight, L.italic));
    m.set(L.font, f);
  }
  return [...m.values()].map(f => ({ family: f.family, weights: [...f.weights].sort(), ps: [...f.ps] }));
}
const gfUrl = fam => 'fonts.google.com/specimen/' + fam.replace(/\s+/g, '+');

export function readme(doc, target, { version = 1, images = [], folder = [], notes = [] } = {}) {
  const t = TARGETS[target], base = safeName(doc.name), fonts = fontList(doc);
  const L = [
    `${doc.name || 'Layerline projesi'} · ${doc.w}×${doc.h} piksel · son gönderim: sürüm ${version} (${t.app})`,
    folder.length ? 'Klasör: Drive › Layerline › ' + folder.join(' › ') : '', '',
    'BU KLASÖRDE NE VAR',
    `- "${base} vN.psd" : Photoshop. Her katman uygulamadaki adıyla ve sırasıyla, birlikte taşınanlar klasör (grup).`,
    `- "${base} vN.svg" : Illustrator. Katmanlar adıyla grup, yazılar düzenlenebilir, şekiller vektör.`,
    `- "${base} vN.pdf" : Katmanlı PDF. Yazılar çizgiye çevrildi, her bilgisayarda aynı görünür.`,
    `- "${base} vN.png" : Önizleme.`,
    `- "${base} vN (tümü).zip" : Aynı dosyaların hepsi tek zip içinde. Bilgisayarda çalışmak için açman gerekmez; yanındaki dosyaları doğrudan aç.`,
    `- ${APP_DIR}/ : "${base} vN.layerline" yalnız Layerline’da açılır (Ayarlar › Yedekten geri yükle). Photoshop ve Illustrator bu dosyayı açmaz.`,
    `- ${IMG_DIR}/ : Fotoğrafların, vesikalıkların ve logoların özgün, kırpılmamış hâli.`,
    '- N sürüm numarasıdır. En büyük numara en yeni gönderimdir; eski sürümler silinmez.', '',
    'BİLGİSAYARDA KALDIĞIN YERDEN DEVAM',
    '1) Bilgisayarda "Google Drive masaüstü" (Google Drive for desktop) kuruluysa bu klasör kendiliğinden gelir:',
    '   Drive klasöründe Layerline › ' + (folder.length ? folder.join(' › ') : 'Müşteri › Projeler › Proje adı') + '.',
    '   Kurulu değilse drive.google.com’dan klasörü sağ tıklayıp "Download" (İndir) ile indir.',
  ];
  const psSteps = [
    `Photoshop: "${base} v${version}.psd" dosyasını çift tıklayıp aç.`,
    '   Photoshop "Update" (Güncelle) diye sorarsa Güncelle’ye bas: yazılar düzenlenebilir olur.',
    '   Bir fotoğrafı yüksek çözünürlüklü özgünüyle değiştirmek için katmana sağ tıkla:',
    '   "Convert to Smart Object" (Akıllı nesneye dönüştür), sonra "Replace Contents" (İçeriği değiştir) ve',
    `   ${IMG_DIR} klasöründen dosyayı seç.`,
    '   Kaydederken "File > Save As" (Dosya > Farklı kaydet) ile yeni ad ver; Layerline’ın sürümleriyle karışmaz.'];
  const aiSteps = [
    `Illustrator: "${base} v${version}.svg" dosyasını "File > Open" (Dosya > Aç) ile aç.`,
    '   Katmanlar panelinde ("Window > Layers" / Pencere > Katmanlar) her parça uygulamadaki adıyla durur.',
    '   Kendi .ai dosyan olarak saklamak için "File > Save As" (Dosya > Farklı kaydet) ve biçim olarak',
    '   "Adobe Illustrator (ai)" seç.',
    '   Şablon yapmak için "File > Save As Template" (Dosya > Şablon olarak kaydet): .ait dosyası olur;',
    '   her açışta yeni, adsız bir kopya açılır, şablonun kendisi bozulmaz.',
    '   Fotoğrafı özgünüyle değiştirmek için resmi seç, "Window > Links" (Pencere > Bağlantılar) panelinde',
    `   "Relink" (Yeniden bağla) düğmesine bas ve ${IMG_DIR} klasöründen dosyayı seç.`];
  if (target !== 'ai') L.push('2) ' + psSteps[0], ...psSteps.slice(1));
  if (target !== 'ps') L.push((target === 'all' ? '3) ' : '2) ') + aiSteps[0], ...aiSteps.slice(1));
  L.push('', 'GEREKLİ YAZI TİPLERİ (bilgisayarda kurulu değilse program başka font koyar)');
  if (!fonts.length) L.push('- Yazı yok.');
  for (const f of fonts) L.push(`- ${f.family} (${f.weights.join(', ')})  ·  ücretsiz indir: ${gfUrl(f.family)}  ·  Photoshop adı: ${f.ps.join(', ')}`);
  L.push('Fontu kurmak için: Google Fonts sayfasında "Get font" (Fontu al) > "Download all" (Tümünü indir),',
    'zip’i aç, .ttf dosyalarına çift tıklayıp "Install" (Yükle) de; sonra programı kapatıp aç.', '');
  if (images.length) { L.push('GÖRSELLER'); for (const i of images) L.push(`- ${IMG_DIR}/${i.name}${i.layer ? '  ←  katman: ' + i.layer : ''}${i.w ? `  (${i.w}×${i.h})` : ''}`); L.push(''); }
  if (notes.length) L.push('RESİM OLARAK GELENLER (bu programda birebir karşılığı yok, uygulamadaki görünümüyle eklendi)', ...[...new Set(notes)].map(n => '- ' + n), '');
  L.push('Cam, bulanıklık, 3D, eğri yazı, yazı içinde fotoğraf ve perspektif katmanları ayrı resim katmanıdır; yeri ve adı aynıdır.');
  return L.filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n');
}
