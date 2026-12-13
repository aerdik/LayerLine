// Yazı tanıma (Tesseract, Apache-2.0): uygulamayla gelen dosyalardan, cihazda çalışır; internet gerekmez.
// İlk kullanımda motor ve Türkçe + İngilizce dil dosyaları yüklenir (~13 MB, sonra önbellekten).
// Kullanılmayınca bir dakika sonra kapanır (iPhone'da bellek boşa tutulmasın).
const BASE = new URL('../../vendor/tesseract/', import.meta.url).href;
// Hizmet çalışanının önbelleğe alması gereken dosyalar (entegrasyon için)
export const OCR_FILES = [
  'vendor/tesseract/tesseract.esm.min.js', 'vendor/tesseract/worker.min.js',
  'vendor/tesseract/core/tesseract-core-simd-lstm.wasm.js', 'vendor/tesseract/core/tesseract-core-lstm.wasm.js',
  'vendor/tesseract/lang/tur.traineddata.gz', 'vendor/tesseract/lang/eng.traineddata.gz',
];

let worker = null, ready = null, idle = 0, onProg = null;

// WebAssembly SIMD desteği (iPhone 16.4+ ve masaüstü tarayıcılar): hızlı çekirdek
function simdOK() {
  try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; }
}

async function engine(onProgress) {
  onProg = onProgress || null;
  if (ready) return ready;
  ready = (async () => {
    const T = (await import(BASE + 'tesseract.esm.min.js')).default;
    const core = BASE + (simdOK() ? 'core/tesseract-core-simd-lstm.wasm.js' : 'core/tesseract-core-lstm.wasm.js');
    const w = await T.createWorker(['tur', 'eng'], 1, {
      workerPath: BASE + 'worker.min.js', corePath: core, langPath: BASE + 'lang', workerBlobURL: false, cacheMethod: 'none', gzip: true,
      logger: m => onProg?.(m.status, m.progress),
      errorHandler: e => console.warn('yazı tanıma', e),
    });
    // seyrek yazı kipi (gönderilerde yazılar dağınık); çözünürlük sabit verilir ki motor her seferinde tahmin edip uyarı yazmasın
    await w.setParameters({ preserve_interword_spaces: '1', tessedit_pageseg_mode: '11', user_defined_dpi: '300', debug_file: '/dev/null' }).catch(() => {});
    worker = w;
    return w;
  })().catch(e => { ready = null; worker = null; throw e; });
  return ready;
}
function touch() { clearTimeout(idle); idle = setTimeout(stopOcr, 60000); }
export function stopOcr() { clearTimeout(idle); const w = worker; worker = null; ready = null; w?.terminate().catch(() => {}); }

// Görseli oku: satırlar ve kelimeler kutularıyla, güven puanlarıyla.
// Dönüş: { lines:[{ text, conf, bbox:[x0,y0,x1,y1], words:[{ text, conf, bbox }] }] }
// İki okuma yapılır: genel eşikle ve bölgesel eşikle (fotoğraf ya da geçiş üstündeki açık renk yazılar için);
// sonuçlar kelime kelime birleştirilir (mergeOcr).
export async function recognize(canvas, onProgress, { twoPass = true } = {}) {
  const w = await engine(onProgress); touch();
  const once = async () => {
    const res = await w.recognize(canvas, {}, { blocks: true, text: false, hocr: false, tsv: false });
    touch();
    const lines = [];
    for (const bl of res.data.blocks || []) for (const pa of bl.paragraphs || []) for (const ln of pa.lines || []) {
      const words = (ln.words || []).map(wd => ({ text: wd.text, conf: wd.confidence, bbox: [wd.bbox.x0, wd.bbox.y0, wd.bbox.x1, wd.bbox.y1] }));
      if (words.length) lines.push({ text: ln.text.trim(), conf: ln.confidence, bbox: [ln.bbox.x0, ln.bbox.y0, ln.bbox.x1, ln.bbox.y1], words });
    }
    return { lines };
  };
  try {
    const a = await once();
    if (!twoPass) return a;
    await w.setParameters({ thresholding_method: '1' }).catch(() => {});
    try {
      const b = await once();
      const { mergeOcr } = await import('../core/tplimport.js');
      return mergeOcr(a, b);
    } finally { await w.setParameters({ thresholding_method: '0' }).catch(() => {}); }
  } finally { onProg = null; }
}

// Tek satır oku (ilk okumada kaçan, renkli kutu içindeki yazılar için). Kesit büyütülüp verilir.
export async function recognizeLine(canvas) {
  const w = await engine(null); touch();
  await w.setParameters({ tessedit_pageseg_mode: '7' }).catch(() => {});
  try {
    const res = await w.recognize(canvas, {}, { blocks: true, text: false, hocr: false, tsv: false });
    const words = [];
    for (const bl of res.data.blocks || []) for (const pa of bl.paragraphs || []) for (const ln of pa.lines || []) for (const wd of ln.words || []) words.push({ text: wd.text, conf: wd.confidence, bbox: [wd.bbox.x0, wd.bbox.y0, wd.bbox.x1, wd.bbox.y1] });
    return words;
  } finally { touch(); await w.setParameters({ tessedit_pageseg_mode: '11' }).catch(() => {}); }
}

// Ayar değiştir (deneme ve ince ayar için)
export async function setOcrParams(obj) { const w = await engine(null); await w.setParameters(obj); touch(); }
