// Vesikalık kadraj ekranı: fotoğraf çerçevenin içinde sürüklenir ve yakınlaştırılır.
// Orijinal fotoğraf değişmez; yalnız ayar ({cx, cy, zoom}) saklanır. Daire, portre ve kare çerçevede aynı ayar görünür.
import { h, btn, toast, sheet, slider } from './dom.js';
import { loadAssets, cache as assetCache } from './assets.js';
import { fitCrop, frameFit, fitFrame, panFit, zoomFit, setZoomFit, faceFrame, DEFAULT_FRAME, FRAME_SHAPES, MAX_ZOOM } from '../core/photoframe.js';

// şekil yolu (CSS piksel)
function shapePath(ctx, s, x, y, w, hh) {
  if (s.mask === 'ellipse') { ctx.ellipse(x + w / 2, y + hh / 2, w / 2, hh / 2, 0, 0, Math.PI * 2); return; }
  const r = Math.min(w, hh) * 0.08;
  ctx.roundRect ? ctx.roundRect(x, y, w, hh, r) : ctx.rect(x, y, w, hh);
}
// fotoğrafı çerçeveye göre çiz: kırpma kutusu çerçeveye oturur, dışı görünür (ana sahnede soluk)
function drawPhoto(ctx, img, natW, natH, crop, fx, fy, fw, fh) {
  const k = fw / (crop.w * natW);
  ctx.drawImage(img, fx - crop.x * natW * k, fy - crop.y * natH * k, natW * k, natH * k);
}
export function renderFramed(cv, img, natW, natH, frame, s, { cssW, cssH, pad = 0, dim = false } = {}) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
  cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  const room = Math.min(cssW, cssH) - pad * 2;
  const fw = s.aspect >= 1 ? room : room * s.aspect, fh = fw / s.aspect;
  const fx = (cssW - fw) / 2, fy = (cssH - fh) / 2;
  const crop = fitCrop(frameFit(frame, natW, natH, fw, fh), natW, natH, fw, fh);
  if (dim) {
    drawPhoto(ctx, img, natW, natH, crop, fx, fy, fw, fh);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cssW, cssH); shapePath(ctx, s, fx, fy, fw, fh);
    ctx.fillStyle = 'rgba(12,12,14,0.68)'; ctx.fill('evenodd'); ctx.restore();
    ctx.beginPath(); shapePath(ctx, s, fx, fy, fw, fh); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
  } else {
    ctx.save(); ctx.beginPath(); shapePath(ctx, s, fx, fy, fw, fh); ctx.clip();
    drawPhoto(ctx, img, natW, natH, crop, fx, fy, fw, fh); ctx.restore();
  }
  return { fx, fy, fw, fh };
}

// photo: { assetId, w, h, frame? } → Promise<frame | null>
export async function openPhotoFrame(photo, { title = 'Vesikalığı ayarla', name = '' } = {}) {
  if (!photo?.assetId) return null;
  if (!assetCache.get(photo.assetId)) await loadAssets([photo.assetId]).catch(() => {});
  const a = assetCache.get(photo.assetId);
  if (!a) { toast('Fotoğraf açılamadı', { kind: 'bad' }); return null; }
  const natW = a.w || photo.w, natH = a.h || photo.h, img = a.img;
  let frame = { ...(photo.frame || DEFAULT_FRAME) };
  let shape = FRAME_SHAPES[0];
  let box = null;
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (done) return; done = true; resolve(v); };
    const stage = h('canvas', { class: 'pf-stage', id: 'pf-stage', style: { touchAction: 'none', borderRadius: '12px', background: '#111', display: 'block', margin: '0 auto', cursor: 'grab' } });
    const minis = h('div', { class: 'row', style: { justifyContent: 'center', gap: '14px' } });
    const miniCv = FRAME_SHAPES.map(s => {
      const cv = h('canvas', { style: { display: 'block' } });
      const b = h('button', { type: 'button', class: 'pf-mini', id: 'pf-shape-' + s.id, style: { background: 'none', border: '2px solid transparent', borderRadius: '10px', padding: '4px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', color: 'inherit' }, onclick: () => { shape = s; draw(); } }, cv, h('small', {}, s.label));
      minis.append(b); return { s, cv, b };
    });
    const zoomS = slider({ label: 'Yakınlaştır', value: Math.round(frame.zoom * 100), min: 100, max: MAX_ZOOM * 100, unit: '%', onInput: v => { setZoom(v / 100); }, onChange: v => setZoom(v / 100) });
    zoomS.id = 'pf-zoom';
    const zoomR = zoomS.querySelector('input[type=range]'), zoomN = zoomS.querySelector('input[type=number]');
    const status = h('div', { class: 'tiny', id: 'pf-status' }, 'Fotoğrafı parmağınla sürükle, iki parmakla yakınlaştır. Orijinal fotoğraf değişmez.');
    function size() { const W = Math.min(360, Math.max(240, (stage.parentElement?.clientWidth || 340))); return W; }
    function curFit() { return frameFit(frame, natW, natH, box.fw, box.fh); }
    function draw() {
      const W = size();
      box = renderFramed(stage, img, natW, natH, frame, shape, { cssW: W, cssH: W, pad: W * 0.13, dim: true });
      for (const m of miniCv) { renderFramed(m.cv, img, natW, natH, frame, m.s, { cssW: 64, cssH: 64 }); m.b.style.borderColor = m.s === shape ? 'var(--accent, #4c8dff)' : 'transparent'; }
      const z = Math.round(frame.zoom * 100); zoomR.value = z; zoomN.value = z;
    }
    function setFit(f) { frame = fitFrame(f, natW, natH, box.fw, box.fh); draw(); }
    function setZoom(z) { if (!box) return; setFit(setZoomFit(curFit(), natW, natH, box.fw, box.fh, z)); }
    // dokunma
    const ptrs = new Map(); let g = null;
    const P = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const startG = () => {
      const v = [...ptrs.values()];
      if (v.length >= 2) { const [p, q] = v; g = { two: true, dist: Math.hypot(p.x - q.x, p.y - q.y), mid: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, fit: curFit() }; }
      else if (v.length === 1) g = { two: false, p0: v[0], fit: curFit() };
      else g = null;
    };
    stage.addEventListener('pointerdown', e => { stage.setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, P(e)); startG(); stage.style.cursor = 'grabbing'; });
    stage.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId) || !g) return;
      ptrs.set(e.pointerId, P(e));
      const v = [...ptrs.values()];
      if (g.two && v.length >= 2) {
        const [p, q] = v; const dist = Math.max(10, Math.hypot(p.x - q.x, p.y - q.y)); const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
        let f = zoomFit(g.fit, natW, natH, box.fw, box.fh, dist / g.dist, (g.mid.x - box.fx) / box.fw, (g.mid.y - box.fy) / box.fh);
        f = panFit(f, natW, natH, box.fw, box.fh, (mid.x - g.mid.x) / box.fw, (mid.y - g.mid.y) / box.fh);
        setFit(f);
      } else if (!g.two) {
        const p = v[0];
        setFit(panFit(g.fit, natW, natH, box.fw, box.fh, (p.x - g.p0.x) / box.fw, (p.y - g.p0.y) / box.fh));
      }
    });
    const up = e => { ptrs.delete(e.pointerId); startG(); if (!ptrs.size) stage.style.cursor = 'grab'; };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', e => {
      e.preventDefault(); const p = P(e);
      setFit(zoomFit(curFit(), natW, natH, box.fw, box.fh, Math.exp(-e.deltaY * 0.004), (p.x - box.fx) / box.fw, (p.y - box.fy) / box.fh));
    }, { passive: false });
    for (const t of ['gesturestart', 'gesturechange', 'gestureend']) stage.addEventListener(t, e => e.preventDefault());

    const faceB = btn('Yüzü bul', async () => {
      faceB.disabled = true; status.textContent = 'Yüz aranıyor…';
      try {
        const { detectFaces } = await import('./facemodel.js');
        const k = Math.min(1, 900 / Math.max(natW, natH)); const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(natW * k)); cv.height = Math.max(1, Math.round(natH * k)); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        const faces = await detectFaces(cv, { onStatus: t => { status.textContent = t; } });
        if (!faces.length) { status.textContent = 'Yüz bulunamadı. Sürükleyerek elle ayarlayabilirsin.'; }
        else { frame = faceFrame(faces[0].box, natW, natH); draw(); status.textContent = 'Yüz ortalandı. İstersen sürükleyip yakınlaştırarak düzelt.'; }
      } catch (e) { console.warn(e); status.textContent = 'Yüz bulucu açılamadı. Sürükleyerek elle ayarlayabilirsin.'; }
      faceB.disabled = false;
    }, { icon: 'user', cls: 'sm', id: 'pf-face' });
    const s = sheet({ title: name ? `${title}: ${name}` : title, cls: 'pf-sheet', onClose: () => finish(null), body: h('div', { class: 'col' },
      h('div', { style: { width: '100%' } }, stage),
      minis, zoomS, status,
      h('div', { class: 'btnrow' }, faceB, btn('Ortala', () => { frame = { ...DEFAULT_FRAME }; draw(); }, { icon: 'zoomfit', cls: 'sm', id: 'pf-center' })),
      h('div', { class: 'tiny' }, 'Bu ayar bu kişinin bütün şablonlarına gelir. Bir şablonda ayrıca ayarlarsan o şablonda seninki geçerli olur.'),
      h('div', { class: 'btnrow' },
        btn('Kaydet', () => { const v = { ...frame }; finish(v); s.close(); }, { icon: 'check', cls: 'primary', id: 'pf-save' }),
        btn('Vazgeç', () => { finish(null); s.close(); }, { cls: 'sm', id: 'pf-cancel' }))) });
    requestAnimationFrame(draw);
    setTimeout(draw, 260); // sayfa açılınca genişlik kesinleşir
  });
}

// Küçük yuvarlak avatar (kişi listesi) kişinin kadrajıyla
export function framedAvatar(cv, photo, size) {
  const a = photo?.assetId && assetCache.get(photo.assetId); if (!a) return false;
  renderFramed(cv, a.img, a.w, a.h, photo.frame || DEFAULT_FRAME, FRAME_SHAPES[0], { cssW: size, cssH: size });
  return true;
}
