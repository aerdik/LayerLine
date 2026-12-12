// Panorama birleştirmeyi arayüzü dondurmadan arka planda yapar.
import { stitch } from './pano.js';
self.onmessage = e => {
  const { job, imgs, opts } = e.data;
  try {
    const r = stitch(imgs, { ...(opts || {}), onProgress: p => self.postMessage({ job, progress: p }) });
    self.postMessage({ job, out: { w: r.w, h: r.h, data: r.data, weak: r.weak, projection: r.projection, scores: r.scores } }, [r.data.buffer]);
  } catch (err) { self.postMessage({ job, error: String((err && err.message) || err) }); }
};
