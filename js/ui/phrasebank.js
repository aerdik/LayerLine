// Cümle bankası paneli: hazır cümleler + kendi cümlelerin; dokununca yazıya eklenir.
import { h, sheet, segmented, btn, iconBtn, toast, promptBox } from './dom.js';
import { PHRASE_KINDS, phrasesFor, insertPhrase } from '../core/phrases.js';
import { SECTORS } from '../core/clients.js';
import { kv } from '../core/store.js';

export async function loadOwn() { return (await kv.get('phraseBank').catch(() => null)) || []; }

// target: textarea/input (imlecin yerine ekler) ya da onPick(text)
export async function openPhraseBank({ sector = 'genel', target = null, onPick = null, title = 'Cümle bankası' } = {}) {
  let kind = null, q = '', sec = SECTORS.some(s => s.id === sector) || sector === 'guzellik' ? sector : 'genel';
  let own = await loadOwn();
  const list = h('div', { class: 'phr-list', id: 'phr-list' });
  const search = h('input', { class: 'inp', type: 'search', id: 'phr-q', placeholder: 'Cümle ara…', oninput: () => { q = search.value; draw(); } });
  const secs = [...SECTORS.filter(s => s.id !== 'genel'), { id: 'guzellik', label: 'Güzellik' }, { id: 'genel', label: 'Genel' }];
  const secSel = h('select', { class: 'inp', id: 'phr-sector', onchange: () => { sec = secSel.value; draw(); } }, secs.map(s => h('option', { value: s.id, selected: s.id === sec }, s.label)));
  const kinds = segmented([{ value: '', label: 'Hepsi' }, ...PHRASE_KINDS.map(k => ({ value: k.id, label: k.label }))], '', v => { kind = v || null; draw(); });
  kinds.id = 'phr-kinds';

  function pick(text) {
    if (target) {
      const r = insertPhrase(target.value, target.selectionStart, target.selectionEnd, text);
      target.value = r.text;
      target.dispatchEvent(new Event('input', { bubbles: true }));
      try { target.setSelectionRange(r.cursor, r.cursor); } catch { /* bazı alanlar seçim desteklemez */ }
    }
    onPick && onPick(text);
    toast('Eklendi', { ms: 900 });
  }
  function draw() {
    const items = phrasesFor({ sector: sec, kind, q, own });
    list.replaceChildren(...(items.length ? items.map(p => h('div', { class: 'phr-row' + (p.own ? ' own' : '') },
      h('button', { type: 'button', class: 'phr-item', onclick: () => pick(p.text) }, p.text),
      p.own ? iconBtn('trash', 'Cümleyi sil', async () => { own = own.filter(t => (typeof t === 'string' ? t : t.text) !== p.text); await kv.set('phraseBank', own); draw(); }, 'sm') : null))
      : [h('div', { class: 'tiny' }, 'Bu aramaya uyan cümle yok.')]));
  }
  const addOwn = btn('Kendi cümleni ekle', async () => {
    const t = await promptBox('Cümle', target?.value?.slice(target.selectionStart, target.selectionEnd) || '');
    if (!t || !t.trim()) return;
    own = [t.trim(), ...own.filter(x => (typeof x === 'string' ? x : x.text) !== t.trim())].slice(0, 300);
    await kv.set('phraseBank', own); draw(); toast('Cümle bankana eklendi');
  }, { icon: 'plus', cls: 'sm', id: 'phr-add' });
  draw();
  return sheet({ title, cls: 'phr-sheet', body: h('div', { class: 'col' },
    h('div', { class: 'tiny' }, 'Dokun, yazıya eklensin. Kendi sık kullandığın cümleleri de ekleyebilirsin; hesabınla diğer cihazlarına da gelir.'),
    h('div', { class: 'row' }, secSel, addOwn), search, kinds, list) });
}
