// Çalışma masası: uygulama açılınca seçim ekranı yerine doğrudan hazır editör.
// Boş tuvalin ortasında "Fotoğraf seç veya sürükle", hızlı devam kısayolları; solda araç çubuğu ve "Tüm araçlar".
import { h, icon, btn, sheet, toast, toggle, segmented } from './dom.js';
import { COMMANDS, runCommand, canRun } from './commands.js';
import { TOOL_LIST } from './toolbar.js';
import { SIZE_PRESETS } from '../core/doc.js';
import { kv, listProjects } from '../core/store.js';

export const DESK_SIZES = [
  { value: 'photo', label: 'Fotoğraf' },
  { value: 'post45', label: '4:5' },
  { value: 'post11', label: 'Kare' },
  { value: 'story', label: 'Hikâye' },
];
export const DESK_MAX = 6000;

// Masanın tuval boyutu. 'photo' seçiliyken fotoğraf gelene kadar 4:5 yer tutucu kullanılır.
export function deskSize(sizeId, photo = null) {
  if (sizeId === 'photo') {
    if (!photo || !photo.w || !photo.h) return { w: 1080, h: 1350 };
    const k = Math.min(1, DESK_MAX / Math.max(photo.w, photo.h));
    return { w: Math.max(16, Math.round(photo.w * k)), h: Math.max(16, Math.round(photo.h * k)) };
  }
  const p = SIZE_PRESETS.find(x => x.id === sizeId) || SIZE_PRESETS.find(x => x.id === 'post45');
  return { w: p.w, h: p.h };
}
export const deskSizeId = settings => (DESK_SIZES.some(s => s.value === settings?.deskSize) ? settings.deskSize : 'photo');
// Fotoğraf seçilince otomatik düzeltme (varsayılan açık, gücü Otomatik gücü ayarından)
export const autoOnOpen = settings => settings?.autoOnOpen !== false;

// Dosya listesinden yalnızca resimler (sürükle-bırak: klasör, yazı vb. gelebilir)
export function imageFiles(list) {
  return [...(list || [])].filter(f => f && (/^image\//.test(f.type || '') || /\.(jpe?g|png|heic|heif|webp|gif|tiff?|avif|dng|cr2|cr3|nef|arw|raf|orf|rw2)$/i.test(f.name || '')));
}

// ——— Sabitlenen araçlar ———
// settings.pins: sol çubuğa sabitlenmiş komutlar (Nerede bulurum? listesinden). Araç çubuğundaki araçlar ayrı tutulur.
export function pinnedCommands(settings = {}) {
  const ids = Array.isArray(settings.pins) ? settings.pins : [];
  return ids.map(id => COMMANDS.find(c => c.id === id)).filter(Boolean);
}
export function togglePin(settings = {}, id) {
  const ids = Array.isArray(settings.pins) ? [...settings.pins] : [];
  const i = ids.indexOf(id);
  if (i >= 0) ids.splice(i, 1); else ids.push(id);
  return ids.slice(0, 24);
}
// Araç çubuğundaki bir aracı göster / gizle (settings.tools.hidden)
export function toggleTool(settings = {}, id, hiddenDefault) {
  const cfg = settings.tools || {};
  const hidden = new Set(Array.isArray(cfg.hidden) ? cfg.hidden : hiddenDefault);
  if (hidden.has(id)) hidden.delete(id); else hidden.add(id);
  return { order: Array.isArray(cfg.order) ? cfg.order : TOOL_LIST.map(t => t.id), hidden: [...hidden] };
}

// Son kullanılan şablon (tek dokunuşla devam için)
export async function lastTemplate() { return (await kv.get('tplUsed').catch(() => null)) || null; }
export async function rememberTemplate(rec) { return kv.set('tplUsed', { ...rec, at: Date.now() }).catch(() => {}); }

// ——— Boş tuval ekranı ———
// ed: editör api'si, onPick(files): fotoğrafları masaya koyar
export async function deskEmpty(app, ed, { onPick, onSize }) {
  const doc = ed.doc;
  const desk = !!doc.desk;
  const session = await kv.get('session').catch(() => null);
  const projects = await listProjects().catch(() => []);
  const lastProj = projects.find(p => p.id !== doc.id && (!session?.projectId || p.id === session.projectId)) || projects.find(p => p.id !== doc.id);
  const tpl = await lastTemplate();
  const tplLast = (await kv.get('tplLast').catch(() => null)) || {};
  let clientName = '';
  const cid = tpl?.clientId || tplLast.clientId;
  if (cid) { try { const { getClient } = await import('../core/clients.js'); const c = await getClient(cid); if (c && !c.archivedAt) clientName = c.name; } catch {} }

  const pick = btn('Fotoğraf seç', () => onPick(null), { icon: 'photos', cls: 'primary', id: 'desk-pick' });
  const strength = await import('./develop.js').then(m => m.autoStrength()).catch(() => 70);
  const quick = [];
  if (lastProj) quick.push(h('button', { class: 'dchip', type: 'button', id: 'desk-last', onclick: () => app.openEditor(lastProj.id) },
    h('i', { class: 'dth', style: { backgroundImage: lastProj.thumb ? `url("${lastProj.thumb}")` : 'none' } }),
    h('span', {}, h('b', {}, 'Devam et'), h('small', {}, lastProj.name))));
  if (tpl && tpl.label) quick.push(h('button', { class: 'dchip', type: 'button', id: 'desk-tpl', onclick: () => app.openTemplates({ clientId: tpl.clientId || null, size: tpl.size || null, open: tpl.key }) },
    icon('stack'), h('span', {}, h('b', {}, 'Son şablon'), h('small', {}, [tpl.label, clientName].filter(Boolean).join(' · ')))));
  else if (clientName) quick.push(h('button', { class: 'dchip', type: 'button', id: 'desk-client', onclick: () => app.openTemplates({ clientId: cid }) },
    icon('user'), h('span', {}, h('b', {}, clientName), h('small', {}, 'Şablonlarına devam et'))));
  quick.push(h('button', { class: 'dchip', type: 'button', id: 'desk-quick', onclick: () => import('./start.js').then(m => m.quickPost(app)) },
    icon('sparkle'), h('span', {}, h('b', {}, 'Hızlı gönderi'), h('small', {}, 'Birkaç fotoğraf, hazır şablonlar'))));
  quick.push(h('button', { class: 'dchip', type: 'button', id: 'desk-templates', onclick: () => app.openTemplates({}) },
    icon('grid'), h('span', {}, h('b', {}, 'Şablonlar'), h('small', {}, 'Müşteri logosu ve renkleriyle'))));
  quick.push(h('button', { class: 'dchip', type: 'button', id: 'desk-home', onclick: () => app.openStart() },
    icon('home'), h('span', {}, h('b', {}, 'Bütün başlangıçlar'), h('small', {}, 'Carousel, logo, toplu düzenleme…'))));

  return h('div', { class: 'desk-empty', id: 'desk-empty' },
    h('div', { class: 'desk-drop' },
      h('span', { class: 'desk-ic' }, icon('photos')),
      h('b', {}, 'Fotoğrafını buraya bırak'),
      h('small', {}, 'ya da seç: birden çok seçersen hepsi katman olarak gelir'),
      pick,
      desk ? h('div', { class: 'desk-opts' },
        h('div', { class: 'lbl tiny' }, 'Tuval boyutu'), h('div', { id: 'desk-size' }, segmented(DESK_SIZES, deskSizeId(app.settings), v => { app.setSetting('deskSize', v); onSize && onSize(v); }, { cls: 'block' })),
        toggle(`Seçince otomatik düzelt (%${strength})`, autoOnOpen(app.settings), v => app.setSetting('autoOnOpen', v))) : null),
    h('div', { class: 'desk-quick' }, quick));
}

// ——— Tüm araçlar (sol çubuğun sonundaki düğme) ———
export function openAllTools(app, { onChange, hiddenDefault, runTool } = {}) {
  const inp = h('input', { class: 'inp', type: 'search', placeholder: 'Araç ara: ör. gölge, gökyüzü, QR', autocomplete: 'off', 'aria-label': 'Araç ara' });
  const list = h('div', { class: 'at-list', id: 'at-list' });
  const norm = s => (s || '').toLocaleLowerCase('tr').replace(/[ıi̇]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
  const run = id => { s.close(); setTimeout(() => { if (!runCommand(id)) toast('Bu araç bir çalışma açıkken çalışır'); }, 200); };
  function toolRow(t) {
    const hidden = new Set(Array.isArray(app.settings.tools?.hidden) ? app.settings.tools.hidden : hiddenDefault);
    const on = !hidden.has(t.id);
    return h('div', { class: 'at-row' },
      h('button', { class: 'at-go', type: 'button', onclick: () => { s.close(); setTimeout(() => runTool && runTool(t.id), 200); } }, icon(t.icon), h('b', {}, t.label)),
      h('button', { class: 'at-pin' + (on ? ' on' : ''), type: 'button', 'aria-pressed': String(on), 'aria-label': (on ? 'Çubuktan kaldır: ' : 'Çubuğa sabitle: ') + t.label, id: 'at-tool-' + t.id,
        onclick: async () => { await app.setSetting('tools', toggleTool(app.settings, t.id, hiddenDefault)); draw(); onChange && onChange(); } }, icon(on ? 'pin' : 'pinoff')));
  }
  function cmdRow(c) {
    const on = (app.settings.pins || []).includes(c.id);
    return h('div', { class: 'at-row' + (canRun(c.id) ? '' : ' off') },
      h('button', { class: 'at-go', type: 'button', onclick: () => run(c.id) }, icon(c.icon || 'dot'), h('span', {}, h('b', {}, c.title), h('small', {}, c.where))),
      h('button', { class: 'at-pin' + (on ? ' on' : ''), type: 'button', 'aria-pressed': String(on), 'aria-label': (on ? 'Çubuktan kaldır: ' : 'Çubuğa sabitle: ') + c.title, id: 'at-cmd-' + c.id,
        onclick: async () => { await app.setSetting('pins', togglePin(app.settings, c.id)); draw(); onChange && onChange(); } }, icon(on ? 'pin' : 'pinoff')));
  }
  function draw() {
    const q = norm(inp.value.trim());
    const cmds = COMMANDS.filter(c => !c.soon && (!q || norm(c.title + ' ' + (c.keywords || '') + ' ' + (c.where || '')).includes(q)));
    const tools = TOOL_LIST.filter(t => !q || norm(t.label).includes(q));
    const pins = pinnedCommands(app.settings).filter(c => cmds.includes(c));
    list.replaceChildren(
      tools.length ? h('div', { class: 'tiny at-h' }, 'Araç çubuğu: iğneye dokun, sol çubukta görünsün ya da kalksın') : null, ...tools.map(toolRow),
      pins.length ? h('div', { class: 'tiny at-h' }, 'Sabitlediklerin') : null, ...pins.map(cmdRow),
      cmds.length ? h('div', { class: 'tiny at-h' }, q ? 'Bulunanlar' : 'Bütün araçlar ve komutlar') : null, ...cmds.filter(c => !pins.includes(c)).map(cmdRow),
      !tools.length && !cmds.length ? h('div', { class: 'empty' }, 'Bulamadım. Başka bir kelimeyle dene.') : null);
  }
  inp.addEventListener('input', draw);
  const s = sheet({ title: 'Tüm araçlar', cls: 'at-sheet', body: h('div', {}, h('div', { class: 'at-in' }, inp), list) });
  draw();
  return s;
}
