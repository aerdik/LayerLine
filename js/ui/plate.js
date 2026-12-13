// Plaka kapatma: fotoğrafta plakaya dokun, uygulama plakayı bulup kutuya alsın; bulanık, pikselli,
// müşteri logolu ya da yazılı kapakla kapatsın. Birden çok araç olabilir; kutular taşınır, köşeden büyütülür.
import { h, btn, toast, sheet, slider, colorField, toggle, segmented, field, pickFiles } from './dom.js';
import { addLayer } from '../core/doc.js';
import { renderToCanvas } from '../core/render.js';
import { findPlate, buildPlateLayers, PLATE_STYLES } from '../core/plate.js';
import { cache as assetCache, importImage, loadAssets } from './assets.js';
import { kv } from '../core/store.js';

const MAX_SIDE = 1400;
const COLORS = ['#ffffff', '#111111', '#f4c20d', '#d62828', '#1d3557', '#2a9d8f'];

function local(p, b) { // belge noktasını kutunun eksenlerine çevir
  const a = (b.rot || 0) * Math.PI / 180, dx = p.x - b.x, dy = p.y - b.y;
  return { u: dx * Math.cos(a) + dy * Math.sin(a), v: -dx * Math.sin(a) + dy * Math.cos(a) };
}
function cornersOf(b) {
  const a = (b.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * b.w / 2, v = j * b.h / 2; return { x: b.x + u * c - v * s, y: b.y + u * s + v * c }; });
}

export async function openPlate(ed) {
  const doc = ed.doc;
  const last = (await kv.get('plateLast').catch(() => null)) || {};
  let client = null;
  if (doc.clientId) { try { const { getClient } = await import('../core/clients.js'); client = await getClient(doc.clientId); } catch {} }
  const clientLogo = client?.logos ? (client.logos.color || client.logos.original || client.logos.white) : null;
  const st = {
    plates: [], sel: -1,
    style: last.style || 'blur',
    amount: last.amount ?? 60,
    color: last.color || '#ffffff', textColor: last.textColor || '#111111',
    text: last.text || (client?.name || ''),
    border: last.border ?? false,
    logo: clientLogo ? { assetId: clientLogo.assetId, w: clientLogo.w, h: clientLogo.h } : null,
  };
  if (st.style === 'logo' && !st.logo) st.style = 'text';
  const k = Math.min(1, MAX_SIDE / Math.max(doc.w, doc.h));
  const W = Math.max(1, Math.round(doc.w * k)), H = Math.max(1, Math.round(doc.h * k));
  const under = renderToCanvas(doc, assetCache, W, H);
  under.className = 'draw-under full';
  let pix = null;
  const pixels = () => { if (!pix) { const c = under.getContext('2d', { willReadFrequently: true }); pix = c.getImageData(0, 0, W, H); } return pix; };
  const cv = h('canvas', { class: 'draw-canvas plate-canvas', id: 'plate-canvas', width: W, height: H });
  const ctx = cv.getContext('2d');
  const scr = () => { const r = cv.getBoundingClientRect(); return (W / (r.width || W)) / k; };
  const posOf = e => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX ?? 0) - r.left) * (W / (r.width || W)) / k, y: ((e.clientY ?? 0) - r.top) * (H / (r.height || H)) / k }; };

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.setTransform(k, 0, 0, k, 0, 0);
    const u = scr();
    st.plates.forEach((b, i) => {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate((b.rot || 0) * Math.PI / 180);
      if (st.style === 'blur' || st.style === 'pixel') {
        ctx.fillStyle = 'rgba(40,40,40,0.55)'; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.fillStyle = '#fff'; ctx.font = `600 ${Math.max(10 * u, b.h * 0.34)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(st.style === 'blur' ? 'bulanık' : 'pikselli', 0, 0);
      } else {
        ctx.fillStyle = st.color; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        if (st.style === 'text' || !st.logo) {
          const t = (st.text || 'GALERİ').trim() || 'GALERİ';
          ctx.fillStyle = st.textColor; ctx.font = `800 ${Math.min(b.h * 0.56, b.w * 0.88 / Math.max(1, t.length * 0.66))}px Montserrat, system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, 0);
        } else {
          const img = assetCache.get(st.logo.assetId)?.img;
          if (img) { const kk = Math.min(b.w * 0.84 / st.logo.w, b.h * 0.72 / st.logo.h); try { ctx.drawImage(img, -st.logo.w * kk / 2, -st.logo.h * kk / 2, st.logo.w * kk, st.logo.h * kk); } catch {} }
        }
      }
      ctx.restore();
      const cs = cornersOf(b);
      ctx.strokeStyle = i === st.sel ? '#2f9bff' : '#ffffff'; ctx.lineWidth = 2 * u;
      ctx.beginPath(); cs.forEach((p, j) => (j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke();
      if (i === st.sel) cs.forEach(p => { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.arc(p.x, p.y, 7 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
    });
    info.textContent = !st.plates.length ? 'Plakaya dokun; uygulama bulup kutuya alır. Başka araç varsa onun plakasına da dokun.'
      : `${st.plates.length} plaka. Kutuyu sürükleyerek taşı, köşesinden büyüt; açıyı aşağıdan düzelt.`;
    rotWrap.classList.toggle('hidden', st.sel < 0);
    if (st.sel >= 0) { rotIn.value = String(Math.round(st.plates[st.sel].rot || 0)); rotVal.textContent = `${Math.round(st.plates[st.sel].rot || 0)}°`; }
    delB.disabled = st.sel < 0;
  }

  function detect(p) {
    const r = findPlate(pixels(), p.x * k, p.y * k);
    const b = { x: r.x / k, y: r.y / k, w: r.w / k, h: r.h / k, rot: r.rot };
    st.plates.push(b); st.sel = st.plates.length - 1;
    toast(r.found ? 'Plaka bulundu' : 'Plakayı tam seçemedim; kutuyu plakanın üstüne taşı ve köşesinden boyutlandır', { ms: r.found ? 1000 : 2600 });
  }

  let drag = null;
  cv.addEventListener('pointerdown', e => {
    e.preventDefault?.(); const p = posOf(e), R = 18 * scr();
    cv.setPointerCapture?.(e.pointerId);
    if (st.sel >= 0) {
      const b = st.plates[st.sel];
      if (cornersOf(b).some(c => Math.hypot(c.x - p.x, c.y - p.y) < R)) { drag = { mode: 'size', i: st.sel }; return; }
    }
    for (let i = st.plates.length - 1; i >= 0; i--) {
      const b = st.plates[i], q = local(p, b);
      if (Math.abs(q.u) <= b.w / 2 + R * 0.3 && Math.abs(q.v) <= b.h / 2 + R * 0.3) { st.sel = i; drag = { mode: 'move', i, ox: p.x - b.x, oy: p.y - b.y }; draw(); return; }
    }
    detect(p); drag = null; draw();
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return; const p = posOf(e), b = st.plates[drag.i];
    if (drag.mode === 'move') { b.x = Math.max(0, Math.min(doc.w, p.x - drag.ox)); b.y = Math.max(0, Math.min(doc.h, p.y - drag.oy)); }
    else { const q = local(p, b); b.w = Math.max(12, Math.abs(q.u) * 2); b.h = Math.max(6, Math.abs(q.v) * 2); }
    draw();
  });
  const end = () => { drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  const info = h('div', { class: 'hint', id: 'plate-info' });
  const rotIn = h('input', { type: 'range', min: -45, max: 45, step: 1, value: 0, id: 'plate-rot', oninput: () => { if (st.sel < 0) return; st.plates[st.sel].rot = +rotIn.value; draw(); } });
  const rotVal = h('span', { class: 'tiny' }, '0°');
  const rotWrap = h('label', { class: 'field' }, h('span', { class: 'lbl' }, 'Açı'), h('div', { class: 'row' }, rotIn, rotVal));
  const delB = btn('Bu kutuyu sil', () => { if (st.sel < 0) return; st.plates.splice(st.sel, 1); st.sel = st.plates.length - 1; draw(); }, { icon: 'trash', cls: 'sm ghost', id: 'plate-del' });

  const amountS = slider({ label: 'Gizleme gücü', value: st.amount, min: 20, max: 100, unit: '%', onInput: v => { st.amount = v; } });
  const textIn = h('input', { class: 'inp', id: 'plate-text', value: st.text, placeholder: 'Ör. galeri adı ya da telefon', oninput: () => { st.text = textIn.value; draw(); } });
  const logoInfo = h('div', { class: 'tiny', id: 'plate-logo-info' });
  const pickLogo = btn('Logoyu dosyadan seç', async () => {
    const [f] = await pickFiles({ accept: 'image/*' }); if (!f) return;
    try { const a = await importImage(f, { kind: 'logo' }); await loadAssets([a.id]); st.logo = { assetId: a.id, w: a.w, h: a.h }; refreshCtl(); draw(); }
    catch (err) { toast(err.message || 'Dosya açılamadı', { kind: 'bad' }); }
  }, { icon: 'image', cls: 'sm', id: 'plate-pick-logo' });
  const coverBox = h('div', { class: 'col' },
    colorField('Kapak rengi', st.color, v => { st.color = v; draw(); }, v => { st.color = v; draw(); }, { swatches: COLORS }),
    toggle('İnce çerçeve', st.border, v => { st.border = v; }));
  const textBox = h('div', { class: 'col' }, field('Kapak yazısı', textIn),
    colorField('Yazı rengi', st.textColor, v => { st.textColor = v; draw(); }, v => { st.textColor = v; draw(); }, { swatches: COLORS }));
  const logoBox = h('div', { class: 'col' }, logoInfo, pickLogo);
  function refreshCtl() {
    const hide = st.style === 'blur' || st.style === 'pixel';
    amountS.classList.toggle('hidden', !hide);
    coverBox.classList.toggle('hidden', hide);
    textBox.classList.toggle('hidden', st.style !== 'text');
    logoBox.classList.toggle('hidden', st.style !== 'logo');
    logoInfo.textContent = st.logo ? (clientLogo && st.logo.assetId === clientLogo.assetId ? `${client.name} logosu kullanılacak.` : 'Seçtiğin logo kullanılacak.') : 'Bu işe bağlı müşteride logo yok. Logoyu dosyadan seç.';
    pickLogo.textContent = st.logo ? 'Başka logo seç' : 'Logoyu dosyadan seç';
  }
  const styleSeg = segmented(PLATE_STYLES.map(s => ({ value: s.id, label: s.label })), st.style, v => { st.style = v; refreshCtl(); draw(); }, { cls: 'full' });
  if (st.logo) loadAssets([st.logo.assetId]).then(draw).catch(() => {});

  function apply() {
    if (!st.plates.length) return toast('Önce plakaya dokun');
    if (st.style === 'logo' && !st.logo) return toast('Logolu kapak için logo seç');
    let first = null;
    for (const b of st.plates) {
      const amount = st.style === 'pixel' ? Math.max(4, Math.round(b.h * st.amount / 100 / 3.2)) : Math.max(4, Math.round(b.h * st.amount / 100 / 2.2));
      const layers = buildPlateLayers(doc, b, { style: st.style, amount, color: st.color, textColor: st.textColor, text: st.text, border: st.border, logo: st.logo });
      for (const L of layers) addLayer(doc, L);
      first = first || layers[0];
    }
    if (first) ed.select?.(first.id);
    ed.commit?.();
    kv.set('plateLast', { style: st.style, amount: st.amount, color: st.color, textColor: st.textColor, text: st.text, border: st.border }).catch(() => {});
    toast(st.plates.length > 1 ? `${st.plates.length} plaka kapatıldı` : 'Plaka kapatıldı', { ms: 1400 });
    s.close();
  }
  const applyB = btn('Kapat ve işe ekle', () => apply(), { icon: 'check', cls: 'primary', id: 'plate-apply' });
  const stage = h('div', { class: 'adv-stage draw-stage', style: { aspectRatio: `${W} / ${H}` } }, under, cv);
  const controls = h('div', { class: 'col adv-controls' }, rotWrap, h('div', { class: 'lbl' }, 'Nasıl kapatılsın?'), styleSeg, amountS, logoBox, textBox, coverBox,
    h('div', { class: 'tiny' }, 'Her plaka ayrı katman olur; sonra da taşıyıp değiştirebilirsin. Ayarların bir sonraki seferde hatırlanır.'));
  const s = sheet({ title: 'Plaka kapat', cls: 'adv-sheet', full: true,
    body: h('div', { class: 'adv draw plate' }, stage, info, h('div', { class: 'btnrow adv-actions' }, delB, applyB), controls) });
  refreshCtl(); requestAnimationFrame(draw); draw();
  return { close: () => s.close(), canvas: cv, state: st, apply, detect };
}
