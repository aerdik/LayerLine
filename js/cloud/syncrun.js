// Eşitlemeyi uygulamaya bağlar: ne zaman çalışacağı, gelen değişikliklerin ekrana yansıması, durum bilgisi.
import { store, kv, onStoreChange } from '../core/store.js';
import { createSync, SyncError } from './sync.js';
import { authConfigured, cloudConfig, getSession, freshToken } from './auth.js';

let svc = null, appRef = null, interval = 0, firstApplied = 0, lastToast = 0, wasFirst = false, warned = false;
const listeners = new Set();
export const POLL_MS = 45_000;

export function deviceName(ua = (typeof navigator !== 'undefined' ? navigator.userAgent : '')) {
  if (/iPad/.test(ua) || /Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1) return 'iPad';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return 'Android';
  if (/Windows/.test(ua)) return 'Windows';
  if (/Macintosh/.test(ua)) return 'Mac';
  return 'Tarayıcı';
}

export function onSyncState(fn) { listeners.add(fn); if (svc) fn(svc.state); return () => listeners.delete(fn); }
export const syncState = () => svc?.state || { status: 'idle', pending: 0, usage: 0 };
export const syncNow = opts => svc ? svc.syncNow(opts) : Promise.resolve(syncState());

// Uygulama açılır açılmaz çağrılır: değişiklikler bu andan itibaren bekleyen listeye yazılır
export function initSync(app) {
  if (svc) return svc;
  appRef = app;
  svc = createSync({
    fetch: (...a) => fetch(...a), store, kv, device: deviceName(), now: () => Date.now(),
    get projectId() { return cloudConfig().firebase.projectId; },
    enabled: async () => app.settings.sync !== false,
    session: async ({ force } = {}) => {
      if (!authConfigured()) return null;
      let s = await getSession();
      if (!s?.uid || !s.refreshToken) return null;
      if (force) s = { ...s, exp: 0 };
      try { s = await freshToken(s); }
      catch (e) { if (e?.net) throw new SyncError('İnternet yok', 'offline'); return null; }
      return { uid: s.uid, idToken: s.idToken };
    },
    onState: st => { for (const f of listeners) try { f(st); } catch {} },
    onApplied: keys => applied(keys).catch(e => console.warn('eşitleme sonrası', e)),
  });
  onStoreChange(svc.hook);
  return svc;
}

// Açılış bitince: ilk eşitleme, görünürlük ve internet geri gelince tekrar, açıkken düzenli aralıkla
export function startSync() {
  if (!svc) return;
  const run = opts => svc.syncNow(opts).catch(() => {});
  setTimeout(run, 2500);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') run();
    else if (svc.pending) run(); // arka plana alınırken bekleyenleri gönder
  });
  window.addEventListener('pagehide', () => { if (svc.pending) run(); });
  window.addEventListener('online', () => run());
  // Yeni cihazda ilk eşitleme: ne olduğunu söyle
  onSyncState(async st => {
    if ((st.status === 'no-rules' || st.status === 'no-db') && !warned && !document.getElementById('sync-state')) {
      warned = true;
      const { toast } = await import('../ui/dom.js');
      toast(st.status === 'no-rules' ? 'Otomatik yedeğin başlaması için Firestore kurallarını bir kez yenilemen gerekiyor: Ayarlar › Hesap.' : 'Otomatik yedek için Firestore açılmalı: Ayarlar › Hesap › Kurulum adım 9.', { ms: 7000 });
    }
    if (st.status === 'syncing' && st.first) {
      wasFirst = true;
      if (st.progress && !st.progress.up && Date.now() - lastToast > 2000) { lastToast = Date.now(); (await import('../ui/dom.js')).toast(`Hesabındaki çalışmalar getiriliyor: ${st.progress.done}/${st.progress.total}`, { ms: 2400 }); }
    } else if (wasFirst && st.status !== 'syncing') {
      wasFirst = false;
      if (st.status === 'ok' && firstApplied) (await import('../ui/dom.js')).toast('Hesabındaki çalışmalar bu cihaza geldi. Bundan sonra her değişiklik kendiliğinden yedeklenir.', { kind: 'ok', ms: 4000 });
      firstApplied = 0;
    }
  });
  clearInterval(interval);
  interval = setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine !== false) run(); }, POLL_MS);
}

async function applied(keys) {
  const app = appRef; if (!app) return;
  const has = p => keys.some(k => k.startsWith(p));
  if (wasFirst) firstApplied += keys.length;
  if (keys.includes('kv~settings')) await app.reloadSettings?.();
  if (keys.includes('kv~customFonts') || has('assets~font')) { const f = await import('../ui/fonts.js'); await f.loadCustomFonts(); }
  if (keys.includes('kv~customLuts')) { const d = await import('../ui/develop.js'); await d.reloadCustomLuts(); }
  window.dispatchEvent(new CustomEvent('ll-synced', { detail: { keys } }));
  // Projeler listesi açıksa tazele (editörde çalışırken ekran değişmez)
  if (!app.editor && (has('projects~') || has('clients~')) && document.querySelector('.start-b')) app.openStart();
}

// Ayarlar ekranı için durum metni
export function syncLabel(st, { configured = true, signedIn = true } = {}) {
  if (!configured) return 'Hesap sistemi kurulunca çalışır.';
  if (!signedIn) return 'Hesabına giriş yapınca çalışır.';
  const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'az önce' : m < 60 ? `${m} dk önce` : `${Math.round(m / 60)} saat önce`; };
  switch (st.status) {
    case 'off': return 'Kapalı. Çalışmaların yalnız bu cihazda.';
    case 'syncing': return st.progress ? `${st.progress.up ? 'Gönderiliyor' : 'Getiriliyor'}: ${st.progress.done}/${st.progress.total}` : 'Eşitleniyor…';
    case 'ok': return st.pending ? `${st.pending} değişiklik gönderilecek…` : `Her şey yedekli. Son eşitleme ${st.lastOk ? ago(st.lastOk) : 'az önce'}.`;
    case 'offline': return `İnternet yok. ${st.pending ? st.pending + ' değişiklik bekliyor; internet gelince kendiliğinden gider.' : 'İnternet gelince eşitlenir.'}`;
    case 'no-db': return 'Firestore açılmamış. Aşağıda Kurulum › adım 9.';
    case 'no-rules': return 'Yedek bekliyor: Firestore kuralları yenilenmeli (aşağıda, bir kez).';
    case 'quota': return 'Ücretsiz bulut alanı dolmak üzere: yeni fotoğraflar yedeklenmiyor (projeler, müşteriler ve ayarlar yedeklenmeye devam ediyor).';
    case 'signedout': return 'Hesabına giriş yapınca çalışır.';
    default: return 'Hazırlanıyor…';
  }
}
