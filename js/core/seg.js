// Güçlü ayırma motoru: konuyu (araba, insan, eşya, yemek, hayvan, ürün) arka plandan ayırır.
// IS-Net modeli telefonda çalışır (WebGPU varsa ekran kartında, yoksa işlemcide); fotoğraf hiçbir yere gitmez.
// Kenarlar fotoğrafın kendi renkleriyle inceltilir (guided.js): saç teli ve ince parçalar korunur.
// Bütün araçlar aynı motoru kullanır: arka plan silme, konuyu ayırma, yazıyı arkaya alma, dokunarak seçme.
import { AI_CACHE, SEG, urlOf, checkAI, segFilesReady, aiReady, selectAt, binarize, keepConnected, onCloseAI } from './ai.js';

let worker = null, ready = null, idle = 0, seq = 0;
const waits = new Map();
let stats = { backend: null, ms: 0, size: 0, runs: 0 };
export const segStats = () => ({ ...stats });
export const segReady = () => segFilesReady();
export async function checkSeg() { if (!segFilesReady()) await checkAI().catch(() => {}); return segFilesReady(); }

function call(msg, transfer = []) {
  return new Promise((res, rej) => { const id = ++seq; waits.set(id, { res, rej }); worker.postMessage({ ...msg, id }, transfer); });
}
function stop() {
  if (worker) { worker.terminate(); worker = null; }
  ready = null; for (const w of waits.values()) w.rej(new Error('Ayırma durduruldu')); waits.clear();
}
onCloseAI(stop);
// iPhone'da belleği boşa tutmamak için bir dakika kullanılmazsa motor kapanır (tekrar açılması ~1 sn)
function touch() { clearTimeout(idle); idle = setTimeout(stop, 60000); }

async function engine() {
  if (ready) return ready;
  if (!(await checkSeg())) throw new Error('Güçlü ayırma motoru henüz inmedi');
  worker = new Worker(new URL('./seg.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = e => { const w = waits.get(e.data.id); if (!w) return; waits.delete(e.data.id); e.data.ok ? w.res(e.data) : w.rej(new Error(e.data.error)); };
  worker.onerror = e => { const err = new Error(e.message || 'Ayırma motoru çalışmadı'); for (const w of waits.values()) w.rej(err); waits.clear(); ready = null; worker?.terminate(); worker = null; };
  const parts = SEG.filter(f => f.path.includes('.part')).map(f => urlOf(f.path));
  ready = call({ type: 'init', cfg: { base: urlOf('seg/'), parts, cache: AI_CACHE, prefer: 'auto' } })
    .then(r => { stats.backend = r.backend; return r; })
    .catch(e => { stop(); throw e; });
  return ready;
}

const dims = src => [src.width || src.naturalWidth, src.height || src.naturalHeight];
// Modelin çalışma boyutu: ekran kartında 1024, işlemcide 640 (iPhone'da ~4 sn). 64'ün katı olmalı.
export const segSize = (backend, want) => want || (backend === 'webgpu' ? 1024 : 640);

// Konu maskesi: { w, h, data 0..1, crop } (ai.js maskeleriyle aynı biçim)
// region (0..1): yalnız o bölgeye bakar (tam çözünürlükte yakından bakmak için)
export async function saliency(src, { region = null, size = 0 } = {}) {
  const { backend } = await engine(); touch();
  const S = segSize(backend, size);
  const [SW, SH] = dims(src), r = region || { x: 0, y: 0, w: 1, h: 1 };
  const x0 = Math.max(0, Math.floor(r.x * SW)), y0 = Math.max(0, Math.floor(r.y * SH));
  const cw = Math.max(1, Math.min(SW - x0, Math.round(r.w * SW))), ch = Math.max(1, Math.min(SH - y0, Math.round(r.h * SH)));
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, x0, y0, cw, ch, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S).data, n = S * S, f = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { f[i] = d[i * 4] / 255 - 0.5; f[n + i] = d[i * 4 + 1] / 255 - 0.5; f[2 * n + i] = d[i * 4 + 2] / 255 - 0.5; }
  const res = await call({ type: 'run', S, data: f }, [f.buffer]); touch();
  stats = { backend: res.backend, ms: Math.round(res.ms), size: S, runs: stats.runs + 1 };
  return { w: S, h: S, data: res.out, crop: { x: x0 / SW, y: y0 / SH, w: cw / SW, h: ch / SH } };
}

// Maskenin dolu kısmının oranı (0.5 üstü)
export function maskArea(m, th = 0.5) { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i] >= th) n++; return n / m.data.length * (m.crop ? m.crop.w * m.crop.h : 1); }
// Konu makul mü: çok küçük ya da neredeyse bütün kare değil
// Motorun ne kadar emin olduğu: konu sayılan piksellerin kesin olanlarının oranı (bina+gök gibi konusuz karelerde düşük)
export function maskConfidence(m) { let any = 0, hi = 0; for (let i = 0; i < m.data.length; i++) { const v = m.data[i]; if (v > 0.2) { any++; if (v > 0.8) hi++; } } return any ? hi / any : 0; }
export const salientOK = m => { const a = maskArea(m); return a > 0.004 && a < 0.96 && maskConfidence(m) >= 0.6; };

// Yalnız dokunulan noktaya bağlı parçayı bırak (maske kendi ızgarasında), kenar yumuşaklığı korunur
export function keepPart(m, nx, ny, th = 0.35) {
  const cr = m.crop || { x: 0, y: 0, w: 1, h: 1 }, W = m.w, H = m.h;
  const bin = new Uint8Array(W * H); for (let i = 0; i < bin.length; i++) bin[i] = m.data[i] >= th ? 1 : 0;
  const px = (nx - cr.x) / cr.w * W, py = (ny - cr.y) / cr.h * H;
  if (px < 0 || py < 0 || px >= W || py >= H) return null;
  const part = keepConnected(bin, W, H, Math.min(W - 1, px), Math.min(H - 1, py));
  let cnt = 0; for (let i = 0; i < part.length; i++) cnt += part[i];
  if (!cnt) return null;
  // parçayı birkaç piksel genişlet: yumuşak kenar kesilmesin
  const grow = Math.max(2, Math.round(W / 160)), g = new Uint8Array(part);
  for (let k = 0; k < grow; k++) { const prev = new Uint8Array(g); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!prev[i] && ((x > 0 && prev[i - 1]) || (x < W - 1 && prev[i + 1]) || (y > 0 && prev[i - W]) || (y < H - 1 && prev[i + W]))) g[i] = 1; } }
  const data = new Float32Array(m.data.length); for (let i = 0; i < data.length; i++) data[i] = g[i] ? m.data[i] : 0;
  return { ...m, data, part: cnt / (W * H) };
}

// Dokunulan nesne: önce dokunmatik seçim (MediaPipe) nesnenin kabaca yerini bulur, sonra güçlü motor o bölgeye
// yakından bakıp kenarını çıkarır. Dokunulan yer motorun konusu değilse (ör. duvar) dokunmatik seçim kullanılır.
export async function tapSelect(src, nx, ny) {
  let mt = null, region = null;
  if (aiReady()) {
    mt = await selectAt(src, nx, ny).catch(() => null);
    if (mt) {
      const W = 256, H = 256, b = keepConnected(binarize(mt, W, H), W, H, nx * W, ny * H);
      let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (b[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= 0) region = padRegion({ x: x0 / W, y: y0 / H, w: (x1 - x0 + 1) / W, h: (y1 - y0 + 1) / H }, 0.18, 0.12);
    }
  }
  if (!region) region = padRegion({ x: nx - 0.2, y: ny - 0.2, w: 0.4, h: 0.4 }, 0, 0.4);
  const s = await saliency(src, { region });
  const part = keepPart(s, nx, ny);
  if (part && part.part > 0.01) return part;
  return mt || part || s;
}
// Bölgeyi pay ekleyerek büyüt, en az min boyutta tut, fotoğrafın içinde kalsın
export function padRegion(r, pad, min) {
  let w = Math.max(min, r.w * (1 + 2 * pad)), h = Math.max(min, r.h * (1 + 2 * pad));
  w = Math.min(1, w); h = Math.min(1, h);
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  return { x: Math.min(1 - w, Math.max(0, cx - w / 2)), y: Math.min(1 - h, Math.max(0, cy - h / 2)), w, h };
}
