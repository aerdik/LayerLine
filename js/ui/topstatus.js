// Üst çubuk: canlı saat + tarih (dakikada bir, basamaklar kayarak değişir) ve bildirim zili (rozet + bildirim merkezi)
import { h, icon, btn, sheet, toast } from './dom.js';
import { kv } from '../core/store.js';
import { clockParts, msToNextMinute, changedDigits } from '../core/clock.js';
import { buildNotifs, unreadCount, markAllSeen } from '../core/notifs.js';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let timer = 0, last = null;

// ---------- saat ----------
function digitEl(ch, i, intro) {
  return h('span', { class: 'dg' + (intro ? ' intro' : ''), style: `--i:${i}` }, h('i', {}, ch));
}
function buildClock(app) {
  const p = clockParts();
  const time = h('span', { class: 'tc-time' }, ...[...p.digits].flatMap((c, i) => i === 2 ? [h('span', { class: 'tc-colon' }, ':'), digitEl(c, i, !reduced())] : [digitEl(c, i, !reduced())]));
  const el = h('button', { type: 'button', class: 'tclock', 'aria-label': `${p.dateLong}, saat ${p.time}. İçerik takvimini aç`, title: p.dateLong, onclick: () => app.openCalendar?.() },
    time, h('span', { class: 'tc-date' }, h('span', {}, p.date)));
  el.dataset.digits = p.digits; el.dataset.day = p.dayKey;
  // Giriş animasyonu bir kez oynar; gizli açılan (dar ekranda saklanan) bir saatte animasyon takılıp rakamları görünmez bırakmasın diye sınıfı kısa süre sonra kaldır
  setTimeout(() => el.querySelectorAll('.dg.intro').forEach(d => d.classList.remove('intro')), 900);
  return el;
}
function roll(dg, ch) {
  const cur = dg.lastElementChild;
  if (cur && cur.textContent === ch) return;
  if (reduced() || !cur) { dg.replaceChildren(h('i', {}, ch)); return; }
  dg.classList.remove('intro');
  const nx = h('i', { class: 'nx' }, ch);
  dg.replaceChildren(cur, nx);
  void dg.offsetHeight; // geçişin başlaması için
  dg.classList.add('roll');
  const done = () => { dg.classList.remove('roll'); dg.replaceChildren(h('i', {}, ch)); };
  nx.addEventListener('transitionend', done, { once: true }); setTimeout(() => { if (dg.classList.contains('roll')) done(); }, 700);
}
export function updateClocks(d = new Date()) {
  const p = clockParts(d);
  document.querySelectorAll('.tclock').forEach(el => {
    if (el.dataset.digits !== p.digits) {
      const dgs = el.querySelectorAll('.dg');
      for (const i of changedDigits(el.dataset.digits, p.digits)) if (dgs[i]) roll(dgs[i], p.digits[i]);
      el.dataset.digits = p.digits;
    }
    if (el.dataset.day !== p.dayKey) {
      const box = el.querySelector('.tc-date');
      const nx = h('span', { class: reduced() ? '' : 'in' }, p.date);
      box.replaceChildren(nx); el.dataset.day = p.dayKey;
      if (nx.className) setTimeout(() => nx.classList.remove('in'), 800);
    }
    el.setAttribute('aria-label', `${p.dateLong}, saat ${p.time}. İçerik takvimini aç`); el.title = p.dateLong;
  });
  if (last && last.dayKey !== p.dayKey) refreshBell(); // gün değişince yaklaşan özel günler de değişir
  last = p;
}
function schedule() {
  clearTimeout(timer); timer = 0;
  if (!document.querySelector('.tclock') || document.visibilityState === 'hidden') return; // ekranda saat yoksa ya da uygulama arka plandaysa hiç çalışma
  timer = setTimeout(() => { updateClocks(); schedule(); }, msToNextMinute());
}

// ---------- bildirimler ----------
let bellBusy = null, bellAgain = false, wired = false;
async function collect() {
  const [{ listApprovals }, { dueSoon }, { syncState }, { upd }, { getSession }] = await Promise.all([
    import('./approval.js'), import('../core/specialdays.js'), import('../cloud/syncrun.js'), import('./update.js'), import('../cloud/auth.js')]);
  const [approvals, seen, sess] = await Promise.all([listApprovals().catch(() => []), kv.get('notifSeen').catch(() => null), getSession().catch(() => null)]);
  let specials = []; try { specials = dueSoon().slice(0, 3); } catch {}
  return buildNotifs({ approvals, specials, sync: syncState(), signedIn: !!sess?.uid, update: !!upd.waiting, seen: seen || {} });
}
export async function refreshBell() {
  if (bellBusy) { bellAgain = true; return bellBusy; }
  bellBusy = (async () => {
    const list = await collect().catch(() => []);
    const n = unreadCount(list);
    document.querySelectorAll('.bell').forEach(b => {
      b.classList.toggle('has', n > 0);
      const badge = b.querySelector('.bell-badge'); badge.textContent = n > 9 ? '9+' : String(n); badge.hidden = !n;
      b.setAttribute('aria-label', n ? `Bildirimler, ${n} yeni` : 'Bildirimler'); b.title = b.getAttribute('aria-label');
    });
    return list;
  })().finally(() => { bellBusy = null; if (bellAgain) { bellAgain = false; refreshBell(); } });
  return bellBusy;
}
const KIND_ICON = { update: 'download', fix: 'pen', ok: 'check2', special: 'gift', sync: 'backup' };
export async function openNotifications(app) {
  const list = await collect().catch(() => []);
  const { markSeen, openApproval } = await import('./approval.js');
  const box = h('div', { class: 'nc-list', id: 'nc-list' });
  let s;
  const act = (label, fn, primary = false) => btn(label, async () => { s.close(); await fn(); }, { cls: 'sm' + (primary ? ' primary' : '') });
  const actions = n => {
    if (n.kind === 'update') return [act('Güncelle', async () => { const { upd } = await import('./update.js'); try { await app.editor?.api?.flush?.(); } catch {} upd.waiting?.postMessage({ type: 'SKIP_WAITING' }); }, true)];
    if (n.kind === 'fix') return [n.pid ? act('Tasarımı aç', () => app.openEditor(n.pid), true) : null, act('Yanıtları gör', () => openApproval(app))].filter(Boolean);
    if (n.kind === 'ok') return [act('Yanıtları gör', () => openApproval(app))];
    if (n.kind === 'special') return [act('Hazırla', () => import('./specialdays.js').then(m => m.openSpecialDays(app)))];
    if (n.kind === 'sync') return [act('Hesap ayarları', () => app.openSettings?.())];
    return [];
  };
  if (!list.length) box.append(h('div', { class: 'nc-empty' }, icon('bell'), h('b', {}, 'Yeni bildirim yok'), h('small', {}, 'Müşteri onay ve düzeltme notları, yaklaşan özel günler, yedek durumu ve yeni sürümler burada görünür.')));
  for (const n of list) box.append(h('div', { class: 'nc-item ' + n.kind + (n.unread ? ' unread' : ''), id: 'nc-' + n.id },
    h('span', { class: 'nc-ic' }, icon(KIND_ICON[n.kind] || 'dot')),
    h('div', { class: 'nc-body' }, h('b', {}, n.title), h('p', {}, n.text), h('div', { class: 'nc-acts' }, actions(n)))));
  const syncLine = h('small', { class: 'tiny nc-sync', id: 'nc-sync' });
  import('../cloud/syncrun.js').then(async m => { const { getSession, cloudConfig } = await import('../cloud/auth.js'); const sess = await getSession().catch(() => null); syncLine.textContent = 'Yedek: ' + m.syncLabel(m.syncState(), { configured: !!cloudConfig()?.firebase?.apiKey, signedIn: !!sess?.uid }); }).catch(() => {});
  s = sheet({ title: 'Bildirimler', body: h('div', { class: 'col nc' }, box, syncLine), cls: 'nc-sheet' });
  // açıldı: hepsi okundu sayılır, rozet söner
  await kv.set('notifSeen', markAllSeen((await kv.get('notifSeen').catch(() => null)) || {}, list)).catch(() => {});
  const ap = list.filter(n => n.aid && n.unread).map(n => n.aid);
  if (ap.length) await markSeen(ap).catch(() => {});
  refreshBell();
  return s;
}
function wire() {
  if (wired) return; wired = true;
  const soon = (() => { let t = 0; return () => { clearTimeout(t); t = setTimeout(refreshBell, 150); }; })();
  window.addEventListener('ll-approvals', soon);
  window.addEventListener('ll-update', soon);
  window.addEventListener('ll-synced', soon);
  import('../cloud/syncrun.js').then(m => m.onSyncState(soon)).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { updateClocks(); schedule(); soon(); } else { clearTimeout(timer); timer = 0; } });
}

// Üst çubuğa eklenir. compact: dar ekranlı düzenleyicide yalnız zil (saat iPad'de görünür)
export function topStatus(app, { compact = false } = {}) {
  wire();
  const bell = h('button', { type: 'button', class: 'btn icon bell', id: compact ? 'bell-ed' : 'bell', title: 'Bildirimler', 'aria-label': 'Bildirimler', onclick: () => openNotifications(app) },
    icon('bell'), h('span', { class: 'bell-badge', hidden: true }, '0'));
  const el = h('div', { class: 'tstat' + (compact ? ' compact' : '') }, buildClock(app), bell);
  queueMicrotask(() => { last = clockParts(); schedule(); refreshBell(); });
  return el;
}
