// Cihaz içi tanıma: Google MediaPipe (Apache 2.0) modelleri telefonda çalışır, fotoğraf hiçbir yere gitmez.
// İlk açılışta bir kere indirilir (~22 MB), "layerline-ai-v1" önbelleğinde durur; sonra internetsiz çalışır.
//  - selectAt: dokunulan noktadaki nesneyi kenarıyla seçer (pencere, araba, insan, eşya…)
//  - detect: fotoğraftaki nesneleri kutularıyla bulur (insan, araba, saksı, bisiklet…)
//  - personMask: insanı arka plandan ayırır
export const AI_CACHE = 'layerline-ai-v1';
const ROOT = new URL('../../ai/', import.meta.url); // uygulama kökündeki ai/ klasörü
const COMMON = [
  { path: 'vision_bundle.mjs', size: 136993 },
  { path: 'models/magic_touch.tflite', size: 6227884 },
  { path: 'models/efficientdet_lite0.tflite', size: 4602795 },
  { path: 'models/selfie_segmenter.tflite', size: 249537 },
];
// Güçlü ayırma motoru (IS-Net + onnxruntime-web): arka plan silme, konuyu ayırma, yazıyı arkaya alma
export const SEG = [
  { path: 'seg/ort.min.mjs', size: 371734 },
  { path: 'seg/ort-wasm-simd-threaded.jsep.mjs', size: 47250 },
  { path: 'seg/ort-wasm-simd-threaded.jsep.wasm', size: 29520971 },
  { path: 'seg/isnet.w8.part0', size: 24000000 },
  { path: 'seg/isnet.w8.part1', size: 22737525 },
];
const WASM = {
  simd: [{ path: 'wasm/vision_wasm_internal.js', size: 322044 }, { path: 'wasm/vision_wasm_internal.wasm', size: 11153617 }],
  nosimd: [{ path: 'wasm/vision_wasm_nosimd_internal.js', size: 321847 }, { path: 'wasm/vision_wasm_nosimd_internal.wasm', size: 10481398 }],
};

// COCO etiketleri → Türkçe (emlak ve dükkan fotoğraflarında sık görülenler)
export const LABELS_TR = {
  person: 'İnsan', bicycle: 'Bisiklet', car: 'Araba', motorcycle: 'Motosiklet', bus: 'Otobüs', truck: 'Kamyon', boat: 'Tekne',
  'traffic light': 'Trafik lambası', 'fire hydrant': 'Yangın musluğu', 'stop sign': 'Dur levhası', 'parking meter': 'Parkmetre', bench: 'Bank',
  bird: 'Kuş', cat: 'Kedi', dog: 'Köpek', horse: 'At', sheep: 'Koyun', cow: 'İnek', backpack: 'Sırt çantası', umbrella: 'Şemsiye',
  handbag: 'Çanta', suitcase: 'Valiz', bottle: 'Şişe', 'wine glass': 'Kadeh', cup: 'Bardak', bowl: 'Kase', chair: 'Sandalye', couch: 'Kanepe',
  'potted plant': 'Saksı', bed: 'Yatak', 'dining table': 'Masa', toilet: 'Klozet', tv: 'Televizyon', laptop: 'Dizüstü', mouse: 'Fare',
  remote: 'Kumanda', keyboard: 'Klavye', 'cell phone': 'Telefon', microwave: 'Mikrodalga', oven: 'Fırın', toaster: 'Ekmek kızartma',
  sink: 'Lavabo', refrigerator: 'Buzdolabı', book: 'Kitap', clock: 'Saat', vase: 'Vazo', scissors: 'Makas', 'teddy bear': 'Oyuncak ayı',
  'hair drier': 'Saç kurutma', toothbrush: 'Diş fırçası', 'sports ball': 'Top', kite: 'Uçurtma', skateboard: 'Kaykay', frisbee: 'Frizbi',
  tie: 'Kravat', airplane: 'Uçak', train: 'Tren', elephant: 'Fil', bear: 'Ayı', zebra: 'Zebra', giraffe: 'Zürafa', skis: 'Kayak',
  snowboard: 'Snowboard', 'baseball bat': 'Beyzbol sopası', 'baseball glove': 'Beyzbol eldiveni', surfboard: 'Sörf tahtası',
  'tennis racket': 'Tenis raketi', fork: 'Çatal', knife: 'Bıçak', spoon: 'Kaşık', banana: 'Muz', apple: 'Elma', sandwich: 'Sandviç',
  orange: 'Portakal', broccoli: 'Brokoli', carrot: 'Havuç', 'hot dog': 'Sosisli', pizza: 'Pizza', donut: 'Donut', cake: 'Pasta',
};
export const labelTr = n => LABELS_TR[n] || n;

let state = { status: 'unknown', progress: 0, error: null, bytes: 0, total: 0 };
const subs = new Set();
const emit = () => { for (const f of subs) try { f({ ...state }); } catch {} };
export function onAI(f) { subs.add(f); f({ ...state }); return () => subs.delete(f); }
export const aiState = () => ({ ...state });

let simd = null;
function simdSupported() {
  if (simd !== null) return simd;
  try { // en küçük SIMD modülü
    simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  } catch { simd = false; }
  return simd;
}
const baseFiles = () => [...COMMON, ...WASM[simdSupported() ? 'simd' : 'nosimd']];
const filesNeeded = () => [...baseFiles(), ...SEG];
export const aiDownloadSize = () => filesNeeded().reduce((a, f) => a + f.size, 0);
export const urlOf = p => new URL(p, ROOT).href;

export async function checkAI() {
  if (typeof caches === 'undefined') { state = { ...state, status: 'unsupported' }; emit(); return state; }
  if (state.status === 'downloading' || state.status === 'ready') return state;
  try {
    const c = await caches.open(AI_CACHE);
    const has = async list => { for (const f of list) if (!(await c.match(urlOf(f.path)))) return false; return true; };
    const base = await has(baseFiles()), seg = await has(SEG);
    state = { ...state, status: base && seg ? 'ready' : 'missing', base, seg, total: aiDownloadSize(), left: [...(base ? [] : baseFiles()), ...(seg ? [] : SEG)].reduce((a, f) => a + f.size, 0) };
  } catch (e) { state = { ...state, status: 'missing', error: String(e.message || e) }; }
  emit(); return state;
}

let dlPromise = null;
export function downloadAI() {
  if (dlPromise) return dlPromise;
  dlPromise = (async () => {
    const files = filesNeeded(); const total = files.reduce((a, f) => a + f.size, 0);
    state = { ...state, status: 'downloading', progress: 0, error: null, bytes: 0, total }; emit();
    try {
      const c = await caches.open(AI_CACHE);
      let done = 0;
      for (const f of files) {
        const u = urlOf(f.path);
        if (await c.match(u)) { done += f.size; state = { ...state, bytes: done, progress: done / total }; emit(); continue; }
        const r = await fetch(u, { cache: 'no-cache' });
        if (!r.ok) throw new Error(`${f.path} indirilemedi (${r.status})`);
        let body;
        if (r.body && r.body.getReader) {
          const rd = r.body.getReader(); const parts = []; let got = 0;
          for (;;) { const { done: d, value } = await rd.read(); if (d) break; parts.push(value); got += value.length; state = { ...state, bytes: done + got, progress: Math.min(1, (done + got) / total) }; emit(); }
          body = new Blob(parts);
        } else body = await r.blob();
        const type = f.path.endsWith('.wasm') ? 'application/wasm' : f.path.endsWith('.js') || f.path.endsWith('.mjs') ? 'text/javascript' : 'application/octet-stream';
        await c.put(u, new Response(body, { headers: { 'Content-Type': type, 'Content-Length': String(body.size) } }));
        done += f.size; state = { ...state, bytes: done, progress: done / total }; emit();
      }
      state = { ...state, status: 'ready', progress: 1, base: true, seg: true, left: 0 }; emit();
      return true;
    } catch (e) {
      state = { ...state, status: 'error', error: String(e.message || e) }; emit();
      throw e;
    } finally { dlPromise = null; }
  })();
  return dlPromise;
}

export async function deleteAI() {
  closeAI();
  if (typeof caches !== 'undefined') await caches.delete(AI_CACHE);
  state = { status: 'missing', progress: 0, error: null, bytes: 0, total: aiDownloadSize(), base: false, seg: false, left: aiDownloadSize() }; emit();
}

// ——— modeller (ilk kullanımda yüklenir, sonra bellekte kalır) ———
let vision = null, fileset = null; const tasks = {};
async function getVision() {
  if (vision) return vision;
  if (!state.base) await checkAI();
  if (!state.base) throw new Error('Tanıma modeli henüz inmedi');
  vision = await import(/* @vite-ignore */ urlOf('vision_bundle.mjs'));
  const w = WASM[simdSupported() ? 'simd' : 'nosimd'];
  fileset = { wasmLoaderPath: urlOf(w[0].path), wasmBinaryPath: urlOf(w[1].path) };
  return vision;
}
// Model dosyası önbellekten blob adresi olarak verilir: internet yokken de açılır.
const blobUrls = {};
async function modelUrl(p) {
  if (blobUrls[p]) return blobUrls[p];
  const u = urlOf(p);
  let r = typeof caches !== 'undefined' ? await (await caches.open(AI_CACHE)).match(u) : null;
  if (!r) r = await fetch(u);
  if (!r.ok) throw new Error('Model dosyası açılamadı');
  return (blobUrls[p] = URL.createObjectURL(await r.blob()));
}
async function task(name) {
  if (tasks[name]) return tasks[name];
  const v = await getVision();
  const make = async (delegate) => {
    if (name === 'select') return v.InteractiveSegmenter.createFromOptions(fileset, { baseOptions: { modelAssetPath: await modelUrl('models/magic_touch.tflite'), delegate }, outputCategoryMask: false, outputConfidenceMasks: true });
    if (name === 'detect') return v.ObjectDetector.createFromOptions(fileset, { baseOptions: { modelAssetPath: await modelUrl('models/efficientdet_lite0.tflite'), delegate }, scoreThreshold: 0.3, maxResults: 20, runningMode: 'IMAGE' });
    if (name === 'person') return v.ImageSegmenter.createFromOptions(fileset, { baseOptions: { modelAssetPath: await modelUrl('models/selfie_segmenter.tflite'), delegate }, outputCategoryMask: false, outputConfidenceMasks: true, runningMode: 'IMAGE' });
    throw new Error('bilinmeyen görev ' + name);
  };
  tasks[name] = make('CPU');
  try { return await tasks[name]; } catch (e) { delete tasks[name]; throw e; }
}
const closers = new Set();
export const onCloseAI = f => closers.add(f);
export function closeAI() { for (const f of closers) try { f(); } catch {} for (const k of Object.keys(blobUrls)) { URL.revokeObjectURL(blobUrls[k]); delete blobUrls[k]; } for (const k of Object.keys(tasks)) { Promise.resolve(tasks[k]).then(t => t?.close?.()).catch(() => {}); delete tasks[k]; } vision = null; }
export const aiReady = () => !!state.base;
export const segFilesReady = () => !!state.seg;

// Kaynak: canvas / ImageBitmap / HTMLImageElement. Model büyük görüntüyü kendi küçültür; biz 1024'e indiriyoruz.
const WORK = 1024;
function workCanvas(src) {
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight;
  const k = Math.min(1, WORK / Math.max(w, h));
  if (k === 1 && src.getContext) return src;
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c;
}
const readMask = (m) => { const a = m.getAsFloat32Array(); return { w: m.width, h: m.height, data: new Float32Array(a) }; };

// Dokunulan noktadaki nesne. nx, ny: 0..1. Dönen maske 0..1 güven değerleri.
// crop: 0..1 verilirse noktanın çevresindeki o büyüklükte bir parça yakınlaştırılarak okunur (küçük nesneler, pencereler için).
// Dönen { w, h, data, crop:{x,y,w,h} } — crop, maskenin fotoğrafta kapladığı alan (0..1).
export async function selectAt(src, nx, ny, { crop = 0, region = null } = {}) {
  const seg = await task('select');
  const { c, box } = prep(src, crop > 0 && crop < 1 ? squareAround(src, nx, ny, crop) : region);
  const kx = (nx - box.x) / box.w, ky = (ny - box.y) / box.h;
  let out = null;
  seg.segment(c, { keypoint: { x: Math.min(0.999, Math.max(0, kx)), y: Math.min(0.999, Math.max(0, ky)) } }, res => {
    const m = res.confidenceMasks && res.confidenceMasks[0]; if (m) out = readMask(m);
    res.close?.();
  });
  if (!out) throw new Error('Seçim yapılamadı');
  out.crop = box;
  return out;
}
const dims = src => [src.width || src.naturalWidth, src.height || src.naturalHeight];
function squareAround(src, nx, ny, crop) {
  const [SW, SH] = dims(src), s = Math.round(Math.max(SW, SH) * crop), cw = Math.min(SW, s), ch = Math.min(SH, s);
  const x0 = Math.round(Math.min(SW - cw, Math.max(0, nx * SW - cw / 2))), y0 = Math.round(Math.min(SH - ch, Math.max(0, ny * SH - ch / 2)));
  return { x: x0 / SW, y: y0 / SH, w: cw / SW, h: ch / SH };
}
// Kaynağın bir bölgesini (0..1) en fazla WORK boyutunda bir tuvale çiz
function prep(src, region) {
  if (!region) return { c: workCanvas(src), box: { x: 0, y: 0, w: 1, h: 1 } };
  const [SW, SH] = dims(src);
  const x0 = Math.max(0, Math.floor(region.x * SW)), y0 = Math.max(0, Math.floor(region.y * SH));
  const cw = Math.max(1, Math.min(SW - x0, Math.round(region.w * SW))), ch = Math.max(1, Math.min(SH - y0, Math.round(region.h * SH)));
  const k = Math.min(1, WORK / Math.max(cw, ch));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(cw * k)); c.height = Math.max(1, Math.round(ch * k));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, x0, y0, cw, ch, 0, 0, c.width, c.height);
  return { c, box: { x: x0 / SW, y: y0 / SH, w: cw / SW, h: ch / SH } };
}

// Nesneleri bul: [{ name, label, score, x, y, w, h }] (0..1 kutu)
export async function detect(src, { min = 0.35 } = {}) {
  const det = await task('detect'); const c = workCanvas(src);
  const r = det.detect(c);
  return (r.detections || []).map(d => {
    const cat = d.categories?.[0] || {}; const b = d.boundingBox || {};
    return { name: cat.categoryName, label: labelTr(cat.categoryName), score: cat.score || 0, x: b.originX / c.width, y: b.originY / c.height, w: b.width / c.width, h: b.height / c.height };
  }).filter(d => d.score >= min).sort((a, b) => b.score - a.score);
}

// İnsan maskesi (1: insan). region verilirse yalnız o bölgeye bakar.
export async function personMask(src, { region = null } = {}) {
  const seg = await task('person'); const { c, box } = prep(src, region);
  let out = null;
  seg.segment(c, res => { const ms = res.confidenceMasks || []; const m = ms[ms.length - 1]; if (m) out = readMask(m); res.close?.(); });
  if (!out) throw new Error('İnsan bulunamadı');
  out.crop = box;
  return out;
}

// ——— maske yardımcıları (saf) ———
export function maskBox(m, th = 0.5) {
  let x0 = m.w, y0 = m.h, x1 = -1, y1 = -1, n = 0;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.data[y * m.w + x] >= th) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (!n) return null;
  return { x0, y0, x1, y1, n, fill: n / ((x1 - x0 + 1) * (y1 - y0 + 1)), area: n / (m.w * m.h) };
}
// Maskeyi istenen boyuta örnekle (çift doğrusal) → Uint8 0..255. Maskenin crop alanı varsa dışı 0 kalır.
export function resampleMask(m, W, H) {
  const out = new Uint8ClampedArray(W * H), cr = m.crop || { x: 0, y: 0, w: 1, h: 1 };
  const X0 = Math.max(0, Math.floor(cr.x * W)), X1 = Math.min(W, Math.ceil((cr.x + cr.w) * W));
  const Y0 = Math.max(0, Math.floor(cr.y * H)), Y1 = Math.min(H, Math.ceil((cr.y + cr.h) * H));
  const sx = m.w / (cr.w * W), sy = m.h / (cr.h * H);
  for (let y = Y0; y < Y1; y++) {
    const fy = Math.max(0, (y + 0.5 - cr.y * H) * sy - 0.5); if (fy > m.h - 0.5 + sy) continue;
    const y0 = Math.min(m.h - 1, fy | 0), y1 = Math.min(m.h - 1, y0 + 1), ty = fy - y0;
    for (let x = X0; x < X1; x++) {
      const fx = Math.max(0, (x + 0.5 - cr.x * W) * sx - 0.5);
      const x0 = Math.min(m.w - 1, fx | 0), x1 = Math.min(m.w - 1, x0 + 1), tx = Math.min(1, fx - x0);
      const a = m.data[y0 * m.w + x0] * (1 - tx) + m.data[y0 * m.w + x1] * tx, b = m.data[y1 * m.w + x0] * (1 - tx) + m.data[y1 * m.w + x1] * tx;
      out[y * W + x] = (a * (1 - ty) + b * ty) * 255;
    }
  }
  return out;
}
// İkili maske (Uint8 0/1)
export function binarize(m, W, H, th = 0.5) { const r = resampleMask(m, W, H); const o = new Uint8Array(W * H); const t = th * 255; for (let i = 0; i < o.length; i++) o[i] = r[i] >= t ? 1 : 0; return o; }
// Sadece dokunulan noktaya bağlı parçayı bırak (modelin uzaktaki benzer parçaları seçmesini engeller)
export function keepConnected(bin, W, H, px, py) {
  const out = new Uint8Array(W * H); let sx = Math.round(px), sy = Math.round(py);
  if (!bin[sy * W + sx]) { // en yakın seçili pikseli küçük bir çevrede ara
    let best = -1, bd = 1e9; const R = Math.max(4, Math.round(Math.max(W, H) * 0.04));
    for (let y = Math.max(0, sy - R); y <= Math.min(H - 1, sy + R); y++) for (let x = Math.max(0, sx - R); x <= Math.min(W - 1, sx + R); x++) if (bin[y * W + x]) { const d = (x - sx) ** 2 + (y - sy) ** 2; if (d < bd) { bd = d; best = y * W + x; } }
    if (best < 0) return out; sx = best % W; sy = (best / W) | 0;
  }
  const st = [sy * W + sx]; out[st[0]] = 1;
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0;
    if (x > 0 && bin[i - 1] && !out[i - 1]) { out[i - 1] = 1; st.push(i - 1); }
    if (x < W - 1 && bin[i + 1] && !out[i + 1]) { out[i + 1] = 1; st.push(i + 1); }
    if (y > 0 && bin[i - W] && !out[i - W]) { out[i - W] = 1; st.push(i - W); }
    if (y < H - 1 && bin[i + W] && !out[i + W]) { out[i + W] = 1; st.push(i + W); } }
  return out;
}
// Pencere ışığı için: maskeyi kutusuna kırpıp küçük bir diziye çevir (belgede saklanır)
export function packMask(bin, W, H, size = 64) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (bin[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.min(1, size / Math.max(bw, bh));
  const mw = Math.max(2, Math.round(bw * k)), mh = Math.max(2, Math.round(bh * k));
  const v = new Uint8Array(mw * mh);
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    // alan ortalaması: kenarlar yumuşak kalsın
    const ax = x0 + Math.floor(x / mw * bw), bx = x0 + Math.max(Math.floor(x / mw * bw) + 1, Math.floor((x + 1) / mw * bw));
    const ay = y0 + Math.floor(y / mh * bh), by = y0 + Math.max(Math.floor(y / mh * bh) + 1, Math.floor((y + 1) / mh * bh));
    let s = 0, n = 0; for (let yy = ay; yy < by; yy++) for (let xx = ax; xx < bx; xx++) { s += bin[yy * W + xx]; n++; }
    v[y * mw + x] = Math.round(255 * s / (n || 1));
  }
  let b64 = ''; const CH = 0x8000; for (let i = 0; i < v.length; i += CH) b64 += String.fromCharCode.apply(null, v.subarray(i, i + CH));
  return { box: { x: (x0 + bw / 2) / W, y: (y0 + bh / 2) / H, w: bw / W, h: bh / H }, m: { w: mw, h: mh, b64: btoa(b64) } };
}

// Dokunulan nesnenin ikili maskesi: önce yakından bakar, nesne çerçeveye taşıyorsa daha geniş bakar.
// W, H: sonucun çözünürlüğü (önizleme). Dönen { bin, mask (ham güven), crop } ya da null.
export async function objectMask(src, nx, ny, { W, H, crops = [0.25, 0.5, 1] } = {}) {
  let last = null;
  for (const crop of crops) {
    const m = await selectAt(src, nx, ny, { crop: crop >= 1 ? 0 : crop });
    const bin = keepConnected(binarize(m, W, H), W, H, nx * W, ny * H);
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (bin[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    last = { bin, mask: m, box: { x0, y0, x1, y1 } };
    const cr = m.crop, cx0 = cr.x * W, cy0 = cr.y * H, cx1 = (cr.x + cr.w) * W, cy1 = (cr.y + cr.h) * H;
    const touches = crop < 1 && ((x0 <= cx0 + 1.5 && cr.x > 0) || (x1 >= cx1 - 2.5 && cr.x + cr.w < 1) || (y0 <= cy0 + 1.5 && cr.y > 0) || (y1 >= cy1 - 2.5 && cr.y + cr.h < 1));
    if (!touches) return last;
  }
  return last;
}
// Dokunulan nesnenin şekli, pencere ışığı için paketlenmiş: { box, m } ya da null
export async function shapeAt(src, nx, ny, { W, H, size = 64, minArea = 0.00004, maxArea = 0.5, crops } = {}) {
  const o = await objectMask(src, nx, ny, { W, H, crops });
  if (!o) return null;
  const p = packMask(o.bin, W, H, size);
  if (!p) return null;
  const area = p.box.w * p.box.h;
  return area < minArea || area > maxArea ? null : p;
}
// Güven maskesinden saydamlık: yumuşak geçişli kenar. feather 0..1
export function alphaFromMask(m, W, H, feather = 0.4) {
  const r = resampleMask(m, W, H), out = new Uint8ClampedArray(W * H);
  const lo = 0.5 - 0.08 - feather * 0.3, hi = 0.5 + 0.08 + feather * 0.2;
  for (let i = 0; i < r.length; i++) { const t = Math.min(1, Math.max(0, (r[i] / 255 - lo) / (hi - lo))); out[i] = Math.round(255 * t * t * (3 - 2 * t)); }
  return out;
}
// Maske büyütme (silme için gölge ve kenar payı)
export function growMask(bin, W, H, r) {
  if (r <= 0) return bin;
  let cur = bin;
  for (let k = 0; k < r; k++) {
    const nx = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; nx[i] = cur[i] || (x > 0 && cur[i - 1]) || (x < W - 1 && cur[i + 1]) || (y > 0 && cur[i - W]) || (y < H - 1 && cur[i + W]) ? 1 : 0; }
    cur = nx;
  }
  return cur;
}
