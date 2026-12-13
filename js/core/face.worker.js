// Yüz rötuşunu arayüzü dondurmadan arka planda çalıştırır; ilerleme bildirir.
import { retouchImage } from './skin.js';
import { findFacesClassic } from './face.js';
self.onmessage = e => {
  const { job, kind, img, faces, opts, x } = e.data;
  try {
    if (kind === 'find') { self.postMessage({ job, out: findFacesClassic(img) }); return; }
    let last = 0;
    const out = retouchImage(img, faces, opts || {}, { ...(x || {}), onProgress: p => { if (p - last > 0.04 || p === 1) { last = p; self.postMessage({ job, progress: p }); } } });
    const tr = [out.data.buffer]; if (out.mask) tr.push(out.mask.buffer);
    self.postMessage({ job, out }, tr);
  } catch (err) { self.postMessage({ job, error: String((err && err.message) || err) }); }
};
