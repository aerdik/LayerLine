// İlk kullanım ipuçları: her ipucu bir kere görünür, "Anladım" deyince bir daha çıkmaz.
// Ayarlar › Yardım › "İpuçlarını yeniden göster" hepsini geri açar.
import { h, icon } from './dom.js';
import { kv } from '../core/store.js';

let seen = null;
async function load() { if (!seen) seen = new Set((await kv.get('hintsSeen').catch(() => null)) || []); return seen; }
export async function hintSeen(id) { return (await load()).has(id); }
export async function markHint(id) { const s = await load(); s.add(id); await kv.set('hintsSeen', [...s]).catch(() => {}); }
export async function resetHints() { seen = new Set(); await kv.set('hintsSeen', []).catch(() => {}); }

// Ayarlarda kapatılmışsa hiç gösterme
export function hintsEnabled(settings) { return settings?.hints !== false; }

// Kapsayıcının başına (ya da önce: before) küçük bir ipucu kutusu ekler
export async function showHint(app, id, { title, text, parent, before = null, steps = null, float = false }) {
  if (!parent || !hintsEnabled(app?.settings) || (await hintSeen(id))) return null;
  const box = h('div', { class: 'hint' + (float ? ' float' : ''), id: 'hint-' + id, role: 'note' },
    icon('info'),
    h('div', { class: 'grow' }, title ? h('b', {}, title) : null, text ? h('div', { class: 'small' }, text) : null,
      steps ? h('ol', { class: 'hint-steps' }, steps.map(s => h('li', {}, s))) : null),
    h('button', { type: 'button', class: 'btn sm ghost hint-ok', onclick: async () => { box.remove(); await markHint(id); } }, 'Anladım'));
  if (float) {
    parent.append(box);
    // Yüzen ipucu hiçbir düğmenin üstünde kalmasın: ilk dokunuşta (kutunun dışına) kendiliğinden kapanır
    const away = async ev => { if (box.contains(ev.target)) return; document.removeEventListener('pointerdown', away, true); box.remove(); await markHint(id); };
    setTimeout(() => document.addEventListener('pointerdown', away, true), 50);
  }
  else if (before && before.parentNode === parent) parent.insertBefore(box, before); else parent.prepend(box);
  return box;
}
