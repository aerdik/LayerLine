// Otomatik kayıt: her işlemden hemen sonra çalışma cihaza yazılır (küçük resim beklenmez).
// Yazmalar sıraya girer, üst üste binmez; arada gelen değişiklikler tek yazmada birleşir.
// Pil biter ya da uygulama kapanırsa en son işlem kaybolmaz; geri al geçmişi de saklanır.

// save(): çalışmanın kendisini yazar (hızlı). thumb(): küçük resmi yazar (yavaş, seyrek).
export function createSaver({ save, thumb = null, thumbMs = 1500, onState = () => {}, delay = 0, timer = setTimeout, clear = clearTimeout }) {
  let chain = Promise.resolve(), pending = false, running = false, tTimer = null, sTimer = null, state = 'saved', closed = false;
  const set = s => { if (s !== state) { state = s; try { onState(s); } catch {} } };
  const run = () => {
    sTimer = null;
    if (running) { pending = true; return chain; }
    running = true;
    chain = chain.then(async () => {
      try { do { pending = false; await save(); } while (pending); set('saved'); }
      catch { set('error'); }
      finally { running = false; }
    });
    return chain;
  };
  const doThumb = () => { tTimer = null; if (!thumb) return; chain = chain.then(() => thumb()).catch(() => {}); };
  return {
    get state() { return state; },
    // her değişiklikte çağrılır
    bump() {
      if (closed) return;
      set('saving');
      if (running) pending = true;
      else if (!sTimer) sTimer = timer(run, delay);
      if (thumb) { if (tTimer) clear(tTimer); tTimer = timer(doThumb, thumbMs); }
    },
    // bekleyen her şeyi hemen yaz (kapanış, arka plana geçiş)
    async flush({ withThumb = true } = {}) {
      if (sTimer) { clear(sTimer); sTimer = null; run(); }
      if (tTimer && withThumb) { clear(tTimer); doThumb(); }
      await chain;
    },
    close() { closed = true; if (sTimer) clear(sTimer); if (tTimer) clear(tTimer); sTimer = tTimer = null; },
  };
}

// Geri al geçmişini sakla: son N adım, toplam boyut sınırıyla
export function histSnapshot(hist, docId, stamp, { max = 40, maxBytes = 2_000_000 } = {}) {
  const from = Math.max(0, hist.index - max + 1);
  let stack = hist.stack.slice(from, hist.index + 1), size = stack.reduce((a, s) => a + s.length, 0);
  while (stack.length > 1 && size > maxBytes) { size -= stack[0].length; stack = stack.slice(1); }
  return { docId, stamp, stack, at: Date.now() };
}
// Saklanan geçmiş bu çalışmanın son haline aitse geri yükle
export function histRestore(hist, snap, doc) {
  if (!snap || snap.docId !== doc.id || !Array.isArray(snap.stack) || !snap.stack.length) return false;
  let last; try { last = JSON.parse(snap.stack[snap.stack.length - 1]); } catch { return false; }
  if (snap.stamp !== doc.updatedAt && JSON.stringify(last) !== JSON.stringify(doc)) return false;
  hist.stack = snap.stack.slice(); hist.stack[hist.stack.length - 1] = JSON.stringify(doc);
  hist.index = hist.stack.length - 1; hist.lastKey = null;
  return true;
}

// Açılışta kaldığı yerden devam: son oturum düzgün kapanmadıysa ve art arda çökme yoksa
export function shouldResume(session, guard, { now = Date.now(), exists = true } = {}) {
  if (!session || session.clean !== false || !session.projectId || !exists) return false;
  if (guard && guard.id === session.projectId && guard.n >= 2 && now - (guard.at || 0) < 10 * 60 * 1000) return false;
  return true;
}

// Uygulama arka plana geçince ya da kapanırken çalışacak işler
export function onHideFlush(fn) {
  const h = () => { if (document.visibilityState === 'hidden') { try { fn(); } catch {} } };
  const p = () => { try { fn(); } catch {} };
  document.addEventListener('visibilitychange', h); window.addEventListener('pagehide', p);
  return () => { document.removeEventListener('visibilitychange', h); window.removeEventListener('pagehide', p); };
}
