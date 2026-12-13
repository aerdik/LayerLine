// Güçlü ayırma motorunun işçisi: IS-Net modeli onnxruntime-web ile ayrı bir iş parçacığında çalışır,
// ekran donmaz. WebGPU varsa ekran kartında, yoksa işlemcide (WASM) çalışır.
let ort = null, session = null, backend = null, cfg = null;

async function modelBytes(c) {
  const parts = [];
  let cache = null; try { cache = await caches.open(c.cache); } catch {}
  for (const u of c.parts) {
    let r = cache ? await cache.match(u, { ignoreSearch: true }) : null;
    if (!r) r = await fetch(u);
    if (!r.ok) throw new Error('Ayırma modeli açılamadı');
    parts.push(new Uint8Array(await r.arrayBuffer()));
  }
  const n = parts.reduce((a, p) => a + p.length, 0), all = new Uint8Array(n);
  let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  return all;
}

async function open(ep, bytes) {
  return ort.InferenceSession.create(bytes, { executionProviders: [ep], graphOptimizationLevel: 'all' });
}

async function init(c) {
  cfg = c;
  if (!ort) {
    ort = await import(c.base + 'ort.min.mjs');
    ort.env.wasm.numThreads = 1; // GitHub Pages çapraz köken yalıtımı vermez: tek iş parçacığı
    ort.env.wasm.wasmPaths = c.base;
    ort.env.logLevel = 'error';
  }
  const bytes = await modelBytes(c);
  const want = c.prefer !== 'wasm' && typeof navigator !== 'undefined' && navigator.gpu ? ['webgpu', 'wasm'] : ['wasm'];
  let err = null;
  for (const ep of want) {
    try { session = await open(ep, bytes); backend = ep; return { backend }; }
    catch (e) { err = e; session = null; }
  }
  throw err || new Error('Ayırma motoru açılamadı');
}

async function run(S, data) {
  const t = performance.now();
  const inp = new ort.Tensor('float32', data, [1, 3, S, S]);
  let res;
  try { res = await session.run({ [session.inputNames[0]]: inp }); }
  catch (e) {
    if (backend !== 'webgpu') throw e;
    // ekran kartında çalışmadıysa işlemciye geç
    session = await open('wasm', await modelBytes(cfg)); backend = 'wasm';
    res = await session.run({ [session.inputNames[0]]: inp });
  }
  const y = res[session.outputNames[0]].data;
  let mn = Infinity, mx = -Infinity; for (let i = 0; i < y.length; i++) { const v = y[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
  const out = new Float32Array(y.length), k = mx - mn > 1e-6 ? 1 / (mx - mn) : 0;
  for (let i = 0; i < y.length; i++) out[i] = (y[i] - mn) * k;
  for (const v of Object.values(res)) v.dispose?.();
  return { out, ms: performance.now() - t, backend };
}

self.onmessage = async e => {
  const { id, type } = e.data;
  try {
    if (type === 'init') { const r = await init(e.data.cfg); self.postMessage({ id, ok: true, ...r }); }
    else if (type === 'run') { const r = await run(e.data.S, e.data.data); self.postMessage({ id, ok: true, ...r }, [r.out.buffer]); }
  } catch (err) { self.postMessage({ id, ok: false, error: String(err?.message || err) }); }
};
