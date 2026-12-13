// Doldurma motorunu (nesne silme, fotoğrafı genişletme) arka planda çalıştırır; arayüz donmaz.
// Gelen: { job, kind: 'fill'|'expand', img:{width,height,data}, mask?, opts }
// Giden: { job, progress } ara sıra, sonunda { job, out } ya da { job, error } / { job, cancelled }.
// Durdurmak için ana taraf işçiyi kapatır (terminate) ya da { cancel: job } gönderir.
import { fillImage, expandImage, FillCancelled } from './fill.js';

const cancelled = new Set();
self.onmessage = e => {
  const m = e.data || {};
  if (m.cancel != null) { cancelled.add(m.cancel); return; }
  const { job, kind, img, mask, opts = {} } = m;
  let last = 0;
  const o = {
    ...opts,
    onProgress: p => { const now = Date.now(); if (now - last > 120 || p >= 1) { last = now; self.postMessage({ job, progress: p }); } },
    shouldCancel: () => cancelled.has(job),
  };
  try {
    const out = kind === 'expand' ? expandImage(img, opts.geom, o) : fillImage(img, mask, o);
    self.postMessage({ job, out: { width: out.width, height: out.height, data: out.data, info: out.info || null } }, [out.data.buffer]);
  } catch (err) {
    if (err instanceof FillCancelled || (err && err.cancelled)) self.postMessage({ job, cancelled: true });
    else self.postMessage({ job, error: String((err && err.message) || err) });
  } finally { cancelled.delete(job); }
};
