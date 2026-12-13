// Yüz noktası modeli (face-api, MIT lisanslı; vendor/face-api içinde uygulamayla birlikte gelir).
// Dosyalar yalnızca uygulamanın kendi adresinden alınır, "layerline-face-v1" önbelleğine yazılır; sonra internetsiz çalışır.
// Model açılamazsa (eski cihaz, bellek) çağıran taraf klasik yüz bulmaya düşer.
import { makeFace } from '../core/face.js';

export const FACE_CACHE = 'layerline-face-v1';
const BASE = new URL('../../vendor/face-api/', import.meta.url).href;
let fa = null, loading = null, ssdReady = null;

async function openCache() { try { return typeof caches !== 'undefined' ? await caches.open(FACE_CACHE) : null; } catch { return null; } }
// önbellekte varsa oradan, yoksa uygulamanın kendi adresinden al ve önbelleğe yaz
async function getFile(name, as = 'buf') {
  const url = BASE + name, c = await openCache();
  let r = c ? await c.match(url) : null;
  if (!r) {
    r = await fetch(url);
    if (!r.ok) throw new Error('Yüz modeli dosyası açılamadı');
    if (c) await c.put(url, r.clone()).catch(() => {});
  }
  return as === 'json' ? r.json() : as === 'text' ? r.text() : r.arrayBuffer();
}
async function loadNet(net, name) {
  const man = await getFile(name + '-weights_manifest.json', 'json');
  const specs = [], bufs = [];
  for (const g of man) { specs.push(...g.weights); for (const p of g.paths) bufs.push(new Uint8Array(await getFile(p))); }
  const all = new Uint8Array(bufs.reduce((a, b) => a + b.length, 0)); let o = 0;
  for (const b of bufs) { all.set(b, o); o += b.length; }
  net.loadFromWeightMap(fa.tf.io.decodeWeights(all.buffer, specs));
}

// Modeli hazırla (küçük yüz bulucu + 68 nokta). onStatus: ekrana kısa durum yazısı.
export function loadFaceModel(onStatus) {
  if (loading) return loading;
  loading = (async () => {
    onStatus?.('Yüz modeli açılıyor…');
    // modül metni de önbellekten gelir; böylece internetsiz açılır
    const code = await getFile('face-api.esm.js', 'text');
    const u = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    try { fa = await import(/* @vite-ignore */ u); } finally { URL.revokeObjectURL(u); }
    try { await fa.tf.setBackend('webgl'); } catch { /* aşağıda işlemciye düşer */ }
    try { await fa.tf.ready(); } catch { await fa.tf.setBackend('cpu'); await fa.tf.ready(); }
    if (fa.tf.getBackend() !== 'webgl') { try { await fa.tf.setBackend('cpu'); await fa.tf.ready(); } catch { /* yok */ } }
    await loadNet(fa.nets.tinyFaceDetector, 'tiny_face_detector_model');
    await loadNet(fa.nets.faceLandmark68Net, 'face_landmark_68_model');
    return fa;
  })();
  loading.catch(() => { loading = null; });
  return loading;
}
async function loadSSD() {
  if (!ssdReady) { ssdReady = loadNet(fa.nets.ssdMobilenetv1, 'ssd_mobilenetv1_model'); ssdReady.catch(() => { ssdReady = null; }); }
  return ssdReady;
}

// Kanvastaki yüzleri bul. Dönen: makeFace biçiminde yüzler (0..1 koordinat), büyükten küçüğe.
export async function detectFaces(canvas, { onStatus } = {}) {
  await loadFaceModel(onStatus);
  const W = canvas.width, H = canvas.height;
  onStatus?.('Yüzler aranıyor…');
  const side = Math.max(W, H), inputSize = side > 900 ? 608 : side > 500 ? 512 : 416;
  let det = await fa.detectAllFaces(canvas, new fa.TinyFaceDetectorOptions({ inputSize, scoreThreshold: 0.42 })).withFaceLandmarks();
  if (!det.length) {
    // küçük bulucu kaçırdıysa daha ayrıntılı (büyük) bulucu; yalnızca gerekince açılır
    onStatus?.('Daha ayrıntılı arıyorum…');
    await loadSSD();
    det = await fa.detectAllFaces(canvas, new fa.SsdMobilenetv1Options({ minConfidence: 0.4 })).withFaceLandmarks();
  }
  const faces = [];
  for (const d of det) {
    const pts = d.landmarks.positions.map(p => [p.x, p.y]);
    if (pts.length !== 68 || pts.some(p => !isFinite(p[0]) || !isFinite(p[1]))) continue;
    faces.push(makeFace(pts, W, H, { score: d.detection.score, source: 'model' }));
  }
  return faces.sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h);
}
