// Dışa aktarma işçisi: Lanczos küçültme, çıkış netliği ve JPEG kodlama arayüzü dondurmadan burada yapılır.
import { resample } from './resample.js';
import { outputSharpen, sharpParams } from './outsharp.js';
import { prepareJPEG, encodePrepared } from './jpegenc.js';
import { fitToSize } from './sizetarget.js';

const post = (msg, tr) => self.postMessage(msg, tr || []);

self.onmessage = async e => {
  const { job, op } = e.data;
  try {
    if (op === 'resample') {
      // tek kaynak, birden çok hedef (aynı fotoğrafı kullanan katmanlar)
      const { src, sw, sh, jobs } = e.data;
      const outs = [];
      jobs.forEach((j, n) => {
        const data = resample(new Uint8ClampedArray(src), sw, sh, j.dw, j.dh, { rect: j.rect, linear: !!j.linear, onProgress: p => post({ job, progress: (n + p) / jobs.length }) });
        if (j.sharpen && j.sharpen.amount > 0) outputSharpen(data, j.dw, j.dh, sharpParams(j.sharpen.amount, j.sharpen.factor));
        outs.push(data);
      });
      post({ job, out: outs.map(d => d.buffer) }, outs.map(d => d.buffer));
    } else if (op === 'sharpen') {
      const { data, w, h, amount, factor } = e.data;
      const d = new Uint8ClampedArray(data);
      outputSharpen(d, w, h, sharpParams(amount, factor));
      post({ job, out: d.buffer }, [d.buffer]);
    } else if (op === 'jpeg') {
      const { data, w, h, quality, progressive, subsample, maxBytes } = e.data;
      const prep = prepareJPEG(new Uint8ClampedArray(data), w, h, { subsample });
      const r = await fitToSize(q => encodePrepared(prep, { quality: q, progressive }), maxBytes || 0, { lo: 40, hi: quality });
      post({ job, out: r.result.buffer, q: r.q, ok: r.ok, tries: r.tries }, [r.result.buffer]);
    } else throw new Error('bilinmeyen iş: ' + op);
  } catch (err) { post({ job, error: String((err && err.message) || err) }); }
};
