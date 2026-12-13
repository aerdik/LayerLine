// Meslek dalı seçici: aramalı, açılır gruplar. Ana dal ya da alt meslek seçilir.
import { h, sheet, icon } from './dom.js';
import { TRADES, searchTrades } from '../core/trades.js';

// current: { main, sub } → Promise<{ main, sub } | null>
export function openTradePicker({ current = null, title = 'Meslek dalı' } = {}) {
  return new Promise(resolve => {
    let done = false, open = new Set(current?.main ? [current.main] : []);
    const finish = v => { if (done) return; done = true; resolve(v); s.close(); };
    const q = h('input', { class: 'inp', type: 'search', id: 'trade-q', placeholder: 'Meslek ara: kebap, berber, oto yıkama, arsa…', oninput: () => draw() });
    const list = h('div', { class: 'trade-list', id: 'trade-list' });
    const count = h('div', { class: 'tiny' });
    const isCur = (m, sub) => current?.main === m && (current?.sub || null) === (sub || null);
    function draw() {
      const res = searchTrades(q.value), searching = !!q.value.trim();
      count.textContent = searching ? (res.length ? `${res.reduce((n, r) => n + r.subs.length, 0) || res.length} sonuç` : 'Bulunamadı. “Diğer” seçip sonra değiştirebilirsin.') : `${TRADES.length} ana dal, ${TRADES.reduce((n, t) => n + t.subs.length, 0)} alt meslek`;
      list.replaceChildren(...res.map(({ main, subs }) => {
        const expanded = searching || open.has(main.id);
        const head = h('div', { class: 'trade-head' + (isCur(main.id, null) ? ' on' : '') },
          h('button', { type: 'button', class: 'trade-main', 'data-trade': main.id, onclick: () => finish({ main: main.id, sub: null }) },
            icon(main.icon || 'tag'), h('b', {}, main.label), main.subs.length ? h('small', {}, `${main.subs.length} alt meslek`) : null),
          main.subs.length ? h('button', { type: 'button', class: 'trade-exp', 'aria-label': expanded ? 'Kapat' : 'Alt meslekleri göster', 'data-exp': main.id,
            onclick: () => { open.has(main.id) ? open.delete(main.id) : open.add(main.id); draw(); } }, icon(expanded ? 'up' : 'down')) : null);
        const subsEl = expanded && subs.length ? h('div', { class: 'trade-subs' }, subs.map(sub => h('button', {
          type: 'button', class: 'trade-sub' + (isCur(main.id, sub[0]) ? ' on' : ''), 'data-sub': `${main.id}.${sub[0]}`,
          onclick: () => finish({ main: main.id, sub: sub[0] }) }, sub[1]))) : null;
        return h('div', { class: 'trade-group' }, head, subsEl);
      }));
    }
    draw();
    const s = sheet({ title, cls: 'trade-sheet', full: true, onClose: () => { if (!done) { done = true; resolve(null); } },
      body: h('div', { class: 'col' },
        h('div', { class: 'tiny' }, 'Seçtiğin dala göre şablonlar, cümle bankası, hazır etiketler, öne çıkan kapakları, hashtag, font ve renk önerileri kendiliğinden ayarlanır. Sonra istediğin zaman değiştirebilirsin.'),
        q, count, list) });
    setTimeout(() => { try { q.focus({ preventScroll: true }); } catch { /* */ } }, 80);
  });
}
