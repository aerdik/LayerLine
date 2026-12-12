// "Nerede bulurum?": günlük dille, yazım hatalarına dayanıklı arama. Sonuç aracı açar ya da yerini gösterir.
import { h, icon, sheet, toast } from './dom.js';
import { COMMANDS, runCommand, canRun } from './commands.js';
import { prepare, search } from '../core/search.js';
import { kv } from '../core/store.js';

let prepared = null;
export async function openFinder(app) {
  if (!prepared) prepared = prepare(COMMANDS.map(c => ({ id: c.id, title: c.title, keywords: c.keywords, group: c.where, soon: c.soon })));
  const recent = (await kv.get('finderRecent').catch(() => null)) || [];
  const inp = h('input', { class: 'inp', type: 'search', placeholder: 'Ne arıyorsun? ör. gölge, logo büyüt, filigran', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Ara' });
  const res = h('div', { class: 'fres', role: 'listbox' });
  const byId = id => COMMANDS.find(c => c.id === id);
  const item = c => h('button', { class: 'fitem' + (c.soon ? ' soon' : ''), type: 'button', role: 'option', onclick: () => go(c) },
    icon(c.icon || 'dot'), h('span', { class: 't' }, h('b', {}, c.title), h('small', {}, c.soon ? `Yakında · ${c.soon}. adımda geliyor` : c.where)), c.key ? h('kbd', {}, c.key) : null);
  function draw() {
    const q = inp.value.trim();
    if (!q) {
      const rec = recent.map(byId).filter(Boolean);
      const popular = ['add-text', 'blend', 'export', 'watermark', 'font', 'zones', 'backup', 'layers'].map(byId);
      res.replaceChildren(
        rec.length ? h('div', { class: 'tiny', style: { margin: '2px 4px 6px' } }, 'Son aradıkların') : null, ...rec.map(item),
        h('div', { class: 'tiny', style: { margin: '10px 4px 6px' } }, 'Sık kullanılanlar'), ...popular.map(item));
      return;
    }
    const hits = search(prepared, q, 12).map(r => byId(r.id)).filter(Boolean);
    res.replaceChildren(...(hits.length ? hits.map(item) : [h('div', { class: 'empty' }, 'Bulamadım. Başka bir kelimeyle dene: ör. “yazı”, “renk”, “kaydet”.')]));
  }
  async function go(c) {
    const nr = [c.id, ...recent.filter(x => x !== c.id)].slice(0, 6); kv.set('finderRecent', nr).catch(() => {});
    if (c.soon) { toast(`“${c.title}” ${c.soon}. adımda gelecek.`); return; }
    s.close();
    setTimeout(() => {
      if (canRun(c.id)) runCommand(c.id);
      else toast(`${c.title}: ${c.where}${app.editor ? '' : ' (bir çalışma açınca)'}`, { ms: 3800 });
    }, 230);
  }
  inp.addEventListener('input', draw);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const f = res.querySelector('.fitem'); f && f.click(); } });
  const s = sheet({ title: 'Nerede bulurum?', body: h('div', {}, h('div', { class: 'finder-in', style: { position: 'sticky' } }, h('div', { style: { position: 'relative' } }, icon('search'), inp)), res) });
  draw();
  setTimeout(() => inp.focus(), 200);
}
