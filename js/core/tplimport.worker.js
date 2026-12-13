// Fotoğraftan şablon çözümlemesini arayüzü dondurmadan arka planda çalıştırır.
import { analyzeImage } from './tplimport.js';
self.onmessage = e => {
  const { id, img, ocr, opts } = e.data;
  try {
    const out = analyzeImage(img, ocr, { ...(opts || {}), onProgress: (p, label) => self.postMessage({ id, progress: p, label }) });
    self.postMessage({ id, out });
  } catch (err) { self.postMessage({ id, error: String((err && err.message) || err) }); }
};
