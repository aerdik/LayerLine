// Ekranın üstünde kalan bildirim kartları (toast'tan farkı: kendiliğinden kaybolmaz, düğmesi olur)
import { h, icon } from './dom.js';

function stack() {
  let s = document.getElementById('notices');
  if (!s) { s = h('div', { id: 'notices', role: 'status', 'aria-live': 'polite' }); document.body.append(s); }
  return s;
}
// id aynıysa eski kartın yerine geçer. actions: [{ label, fn, primary }]; düğmeye basınca kart kapanır (keep: true değilse)
export function showNotice({ id, title, text = '', kind = '', actions = [], onClose = null }) {
  const s = stack();
  document.getElementById('nt-' + id)?.remove();
  const close = () => { card.classList.add('out'); setTimeout(() => card.remove(), 180); onClose?.(); };
  const card = h('div', { class: 'notice ' + kind, id: 'nt-' + id },
    h('div', { class: 'nt-body' }, h('b', {}, title), text ? h('p', {}, text) : null,
      actions.length ? h('div', { class: 'nt-acts' }, actions.map((a, i) => h('button', { type: 'button', class: 'btn sm' + (a.primary ? ' primary' : ''), id: `nt-${id}-${i}`, onclick: async () => { if (!a.keep) { card.remove(); } await a.fn?.(); } }, h('span', {}, a.label)))) : null),
    h('button', { type: 'button', class: 'nt-x', title: 'Kapat', 'aria-label': 'Kapat', id: `nt-${id}-x`, onclick: close }, icon('x')));
  s.append(card);
  while (s.children.length > 3) s.firstElementChild.remove();
  return { close, el: card };
}
export const hideNotice = id => document.getElementById('nt-' + id)?.remove();
// Ön eki tutan bütün kartları kaldır (ör. yanıtlar ekranı açılınca onay bildirimleri)
export const hideNotices = prefix => document.querySelectorAll(`#notices [id^="nt-${prefix}"].notice`).forEach(n => n.remove());
