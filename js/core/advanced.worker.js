// İleri araçları arayüzü dondurmadan arka planda çalıştırır.
import { runTool } from './advanced.js';
self.onmessage = e => {
  const { job, id, img, opts } = e.data;
  try { const out = runTool(id, img, opts || {}); self.postMessage({ job, out }, [out.data.buffer]); }
  catch (err) { self.postMessage({ job, error: String((err && err.message) || err) }); }
};
