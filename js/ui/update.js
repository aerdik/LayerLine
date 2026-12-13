// Güncelleme sistemi: yeni sürüm arka planda iner, "Yeni sürüm hazır" düğmesiyle geçilir,
// veriler hiç silinmez, istenirse bir önceki sürüme dönülür.
import { h, btn, iconBtn, toast, sheet } from './dom.js';
import { kv } from '../core/store.js';
import { VERSION, CHANGES } from '../version.js';

export const upd = { reg: null, supported: false, waiting: null };

export function initUpdates(app) {
  showWhatsNew();
  if (!('serviceWorker' in navigator)) return;
  if (!(location.protocol === 'https:' || location.hostname === 'localhost')) return;
  upd.supported = true;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) return; reloading = true; location.reload(); });
  navigator.serviceWorker.register('sw.js').then(reg => {
    upd.reg = reg;
    const consider = w => { if (w && navigator.serviceWorker.controller) { upd.waiting = w; showBanner(app, w); window.dispatchEvent(new CustomEvent('ll-update')); } };
    if (reg.waiting) consider(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing; if (!w) return;
      w.addEventListener('statechange', () => { if (w.state === 'installed') consider(w); });
    });
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(e => { upd.supported = false; console.warn('Çevrimdışı çalışma kurulamadı', e); });
}

function showBanner(app, worker) {
  if (document.getElementById('update')) return;
  const bar = h('div', { id: 'update', role: 'status' }, h('span', {}, 'Yeni sürüm hazır'),
    btn('Güncelle', async () => {
      bar.remove();
      try { await app.editor?.api?.flush?.(); } catch {}
      worker.postMessage({ type: 'SKIP_WAITING' });
    }, { cls: 'primary sm' }),
    iconBtn('x', 'Sonra', () => bar.remove(), 'sm'));
  document.body.append(bar);
}

export async function checkNow() {
  if (!upd.reg) return 'unsupported';
  await upd.reg.update();
  return upd.reg.waiting || upd.reg.installing ? 'found' : 'latest';
}

// Önceki sürümler: tarayıcı önbelleğinde tutulan uygulama dosyaları
export async function listVersions() {
  if (!('caches' in window)) return [];
  const keys = (await caches.keys()).filter(k => k.startsWith('layerline-v'));
  const pin = await getPin();
  return keys.map(k => ({ cache: k, version: k.replace('layerline-v', '').replace(/-[^-]+$/, ''), pinned: k === pin }));
}
async function getPin() {
  try { const c = await caches.open('layerline-meta'); const r = await c.match('pin'); return r ? (await r.json()).cache : null; } catch { return null; }
}
export async function pinVersion(cacheName) {
  const c = await caches.open('layerline-meta');
  if (cacheName) await c.put('pin', new Response(JSON.stringify({ cache: cacheName })));
  else await c.delete('pin');
  navigator.serviceWorker?.controller?.postMessage({ type: 'PIN', cache: cacheName || null });
  setTimeout(() => location.reload(), 300);
}

export function changelogList(limit = 5) {
  return h('div', { class: 'col' }, CHANGES.slice(0, limit).map(c => h('div', {}, h('b', {}, `${c.v} · ${c.title}`), h('span', { class: 'tiny' }, ' ' + c.date), h('ul', { class: 'chlog' }, c.items.map(i => h('li', {}, i))))));
}
async function showWhatsNew() {
  const seen = await kv.get('seenVersion').catch(() => null);
  await kv.set('seenVersion', VERSION).catch(() => {});
  if (!seen || seen === VERSION) return; // ilk kurulumda gösterme
  setTimeout(() => sheet({ title: `Layerline ${VERSION} — yenilikler`, body: changelogList(1) }), 800);
}
