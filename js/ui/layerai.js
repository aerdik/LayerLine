// Layer AI paneli: tek kutuya günlük dille yaz, uygulama yapsın. İnternetsiz, cihazda çalışır.
// Üstte duruma göre öneriler, yazdıkça "Yapabileceklerim" (doğrudan uygulanan eylemler) ve "Araçlar" (ilgili araçlar).
import { h, icon, sheet, toast } from './dom.js';
import { COMMANDS, runCommand, canRun } from './commands.js';
import { prepare, search } from '../core/search.js';
import { kv } from '../core/store.js';
import { interpret, suggest, pickTargets, adjustTarget, photoStats } from '../core/layerai.js';
import { normAdjust } from '../core/develop.js';

let prepared = null;
const RANGE = { exposure: [-4, 4], smartLight: [0, 100] };
const clamp = (v, [a, b]) => Math.max(a, Math.min(b, v));
const EXAMPLES = ['parlaklığı biraz artır', 'logoyu %20 büyüt', 'yazıyı lacivert yap', 'hikâye boyutu yap', '"Satılık Daire" yaz', 'daha sıcak yap', 'arka planı kaldır', 'başlığı ortala'];

export async function openLayerAI(app, { text = '' } = {}) {
  if (!prepared) prepared = prepare(COMMANDS.map(c => ({ id: c.id, title: c.title, keywords: c.keywords, group: c.where, soon: c.soon })));
  const recent = (await kv.get('finderRecent').catch(() => null)) || [];
  const ed = liveEditor(app);
  const ctx = await buildContext(app, ed);
  const byId = id => COMMANDS.find(c => c.id === id);

  const inp = h('input', { class: 'inp', type: 'search', id: 'lai-in', placeholder: 'Ne yapalım? ör. ' + EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)], autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Layer AI' });
  const res = h('div', { class: 'fres', role: 'listbox', id: 'lai-res' });
  const head = (t) => h('div', { class: 'tiny', style: { margin: '10px 4px 6px' } }, t);
  const actBtn = (a, i) => h('button', { class: 'fitem lai-act' + (i === 0 ? ' first' : ''), type: 'button', role: 'option', 'data-op': JSON.stringify(a.op), onclick: () => doOp(a.op, a.label) },
    icon(i === 0 ? 'wand' : 'sparkle'), h('span', { class: 't' }, h('b', {}, a.label), a.why ? h('small', {}, a.why) : h('small', {}, i === 0 ? 'Enter ya da dokun: hemen uygulanır' : 'Dokun: uygulanır')));
  const cmdBtn = c => h('button', { class: 'fitem' + (c.soon ? ' soon' : ''), type: 'button', role: 'option', onclick: () => goCmd(c) },
    icon(c.icon || 'dot'), h('span', { class: 't' }, h('b', {}, c.title), h('small', {}, c.where)), c.key ? h('kbd', {}, c.key) : null);

  function draw() {
    const q = inp.value.trim();
    if (!q) {
      const sug = suggest(ctx);
      const rec = recent.map(byId).filter(Boolean);
      res.replaceChildren(
        sug.length ? head(ed ? 'Bu tasarım için önerim' : 'Önerilerim') : null, ...sug.map((s, i) => actBtn({ label: s.label, op: s.op, why: s.why }, i === 0 ? 0 : 1)),
        head('Şöyle yazabilirsin'), h('div', { class: 'lai-ex' }, ...EXAMPLES.map(e => h('button', { type: 'button', class: 'chip', onclick: () => { inp.value = e; draw(); inp.focus(); } }, e))),
        rec.length ? head('Son açtığın araçlar') : null, ...rec.map(cmdBtn));
      return;
    }
    const acts = interpret(q, { brandColor: ctx.brandColor, inEditor: !!ed });
    const hits = search(prepared, q, 8).map(r => byId(r.id)).filter(Boolean)
      .filter(c => !acts.some(a => a.op.t === 'cmd' && a.op.id === c.id));
    res.replaceChildren(
      acts.length ? head('Yapabileceklerim') : null, ...acts.slice(0, 4).map(actBtn),
      hits.length ? head(acts.length ? 'İlgili araçlar' : 'Araçlar') : null, ...hits.map(cmdBtn),
      !acts.length && !hits.length ? h('div', { class: 'empty' }, 'Anlayamadım. Başka türlü yaz: ör. “parlaklığı artır”, “logoyu büyüt”, “yazıyı kırmızı yap”.') : null);
  }
  async function goCmd(c) {
    const nr = [c.id, ...recent.filter(x => x !== c.id)].slice(0, 6); kv.set('finderRecent', nr).catch(() => {});
    if (c.soon) { toast(`“${c.title}” yakında geliyor.`); return; }
    s.close();
    setTimeout(() => { if (canRun(c.id)) runCommand(c.id); else toast(`${c.title}: ${c.where}${app.editor ? '' : ' (bir çalışma açınca)'}`, { ms: 3800 }); }, 230);
  }
  async function doOp(op, label) {
    s.close();
    await new Promise(r => setTimeout(r, 230));
    const r = await runOp(app, op, label);
    if (r && r.msg) toast(r.msg, { kind: r.bad ? 'bad' : '', ms: r.bad ? 3200 : 1800, action: r.undo ? { label: 'Geri al', fn: () => liveEditor(app)?.api.undo() } : null });
  }
  inp.addEventListener('input', draw);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const f = res.querySelector('.fitem'); f && f.click(); } });
  const title = h('span', { class: 'lai-title' }, icon('sparkle'), ' Layer AI');
  const s = sheet({ title, cls: 'lai', body: h('div', {}, h('div', { class: 'finder-in', style: { position: 'sticky' } }, h('div', { style: { position: 'relative' } }, icon('search'), inp)),
    h('div', { class: 'tiny muted', style: { margin: '6px 4px 0' } }, 'Cihazında çalışır, internet ve ücret gerekmez. Yazdığını hemen yapar; beğenmezsen Geri al.'), res) });
  if (text) inp.value = text;
  draw();
  setTimeout(() => inp.focus(), 200);
  return { close: () => s.close(), input: inp };
}

function liveEditor(app) { const E = app.editor; return E && !E.destroyed && E.api ? E : null; }

// Öneriler için durum: fotoğraf ölçümü, logo/yazı var mı, müşteri rengi, yaklaşan özel gün, son çalışma
async function buildContext(app, ed) {
  const ctx = { inEditor: !!ed };
  try {
    if (ed) {
      const doc = ed.api.doc; ctx.doc = { w: doc.w, h: doc.h };
      const Ls = doc.layers.filter(L => L.visible !== false);
      ctx.hasLogo = Ls.some(L => L.type === 'logo'); ctx.hasText = Ls.some(L => L.type === 'text' && L.text);
      const m = Math.min(doc.w, doc.h) * 0.035;
      ctx.edgeText = Ls.some(L => L.type === 'text' && L.text && !L.rot && (L.x - L.w / 2 < m || L.x + L.w / 2 > doc.w - m || L.y - L.h / 2 < m || L.y + L.h / 2 > doc.h - m));
      const img = adjustTarget(doc, ed.api.selected()?.id);
      if (img) { ctx.photo = await measure(img); ctx.adjusted = !!(img.adjust && Object.keys(img.adjust).length); }
      if (doc.clientId) {
        const { getClient } = await import('../core/clients.js'); const cl = await getClient(doc.clientId);
        ctx.brandColor = cl?.colors?.primary || null; ctx.clientLogo = !!(cl?.logos && Object.values(cl.logos).some(x => x && x.assetId));
      }
    } else {
      const { listProjects } = await import('../core/store.js');
      const ps = await listProjects().catch(() => []);
      const last = ps.filter(p => !p.desk).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
      if (last) ctx.last = { id: last.id, name: last.name || 'Adsız' };
      const { upcoming } = await import('../core/specialdays.js');
      const d = upcoming({ days: 10, weekly: false })[0];
      if (d) ctx.special = { name: d.name || d.title, days: d.inDays };
    }
  } catch { /* öneriler eksik kalabilir, panel yine açılır */ }
  return ctx;
}
async function measure(L) {
  const { cache } = await import('./assets.js');
  const a = cache.get(L.assetId); if (!a || !a.img) return null;
  const c = document.createElement('canvas'); c.width = 64; c.height = Math.max(8, Math.round(64 * a.h / a.w));
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(a.img, 0, 0, c.width, c.height);
  return photoStats(g.getImageData(0, 0, c.width, c.height).data);
}

const NEEDS_EDITOR = new Set(['undo', 'redo', 'addText', 'size', 'color', 'scale', 'align', 'rotate', 'layer', 'opacity', 'adjust', 'adjustReset']);
// Bir eylemi uygular. Dönüş: { msg, bad, undo }
export async function runOp(app, op, label = '') {
  const E = liveEditor(app);
  if (NEEDS_EDITOR.has(op.t) && !E) return { msg: 'Önce bir çalışma aç: fotoğraf seç ya da şablondan başla.', bad: true };
  const api = E?.api;
  const selId = api?.selected()?.id;
  const done = { msg: 'Yapıldı: ' + label, undo: true };
  const none = what => ({ msg: what === 'logo' ? 'Tasarımda logo yok. Eklemek için “logo ekle” yaz ya da Ekle › Logo.' : what === 'fotoğraf' ? 'Tasarımda fotoğraf yok. “fotoğraf ekle” yazabilirsin.' : `Tasarımda ${what} bulamadım. Önce dokunarak seç.`, bad: true });
  switch (op.t) {
    case 'undo': api.undo(); return { msg: 'Geri alındı' };
    case 'redo': api.redo(); return { msg: 'Yinelendi' };
    case 'note': return { msg: op.text, bad: true };
    case 'open': await app.openEditor(op.id); return null;
    case 'addText': api.addText({ text: op.text }); return null;
    case 'size': {
      if (api.doc.w === op.w && api.doc.h === op.h) return { msg: 'Tuval zaten bu boyutta' };
      api.resizeDoc(op.w, op.h, true); return done;
    }
    case 'color': {
      if (op.target === 'bg') { api.doc.bg = { ...(api.doc.bg || {}), color: op.color, transparent: false }; api.commit(); api.draw(); return done; }
      let Ls = pickTargets(api.doc, op.target, selId, { all: op.all });
      if (!Ls.length && op.target === 'sel') Ls = pickTargets(api.doc, 'text', selId);
      Ls = Ls.filter(L => L.type === 'text' || L.type === 'shape');
      if (!Ls.length) return none('renk verilecek yazı ya da şekil');
      for (const L of Ls) api.patch(L.id, { fill: { ...(L.fill || {}), on: true, type: 'solid', color: op.color } }, 'lai-color' + L.id);
      return done;
    }
    case 'scale': {
      const Ls = pickTargets(api.doc, op.target, selId); if (!Ls.length) return none(op.target === 'logo' ? 'logo' : 'seçili öğe');
      for (const L of Ls) {
        if (L.type === 'text') api.patch(L.id, { size: Math.max(4, Math.round((L.size || 40) * op.k)) });
        else api.patch(L.id, { w: L.w * op.k, h: L.h * op.k });
      }
      return done;
    }
    case 'align': {
      const Ls = pickTargets(api.doc, op.target, selId); if (!Ls.length) return none('seçili öğe');
      api.select(Ls[0].id);
      if (op.where === 'center') { api.align('hcenter'); api.align('vcenter'); }
      else api.align(op.where);
      return done;
    }
    case 'rotate': {
      const Ls = pickTargets(api.doc, op.target, selId); if (!Ls.length) return none('seçili öğe');
      for (const L of Ls) api.patch(L.id, { rot: (((L.rot || 0) + op.deg) % 360 + 360) % 360 });
      return done;
    }
    case 'opacity': {
      const Ls = pickTargets(api.doc, op.target, selId); if (!Ls.length) return none('seçili öğe');
      for (const L of Ls) api.patch(L.id, { opacity: op.v / 100 });
      return done;
    }
    case 'layer': {
      const Ls = pickTargets(api.doc, op.target, selId); if (!Ls.length) return none('seçili öğe');
      const L = Ls[0];
      if (op.do === 'hide') { api.patch(L.id, { visible: false }); return done; }
      if (op.do === 'lock') { api.patch(L.id, { locked: true }); return done; }
      api.select(L.id);
      if (op.do === 'delete') { await api.del(); return null; }
      if (op.do === 'duplicate') { api.duplicate(); return null; }
      api.arrange(op.do); return done;
    }
    case 'adjust': case 'adjustReset': {
      const L = adjustTarget(api.doc, selId); if (!L) return none('fotoğraf');
      const { compactAdjust } = await import('./develop.js');
      if (op.t === 'adjustReset') { api.patch(L.id, { adjust: {} }); return done; }
      const a = normAdjust(L.adjust);
      const cur = +a[op.key] || 0, rng = RANGE[op.key] || [-100, 100];
      a[op.key] = clamp(op.set !== undefined ? op.set : cur + op.delta, rng);
      if (a[op.key] === cur) return { msg: `${label}: zaten sınırda` };
      api.patch(L.id, { adjust: compactAdjust(a) }, 'lai-adj' + L.id + op.key);
      return done;
    }
    case 'cmd': {
      if (op.id === 'templates') { await app.openTemplates({}); return null; }
      if (canRun(op.id)) { runCommand(op.id); return null; }
      const c = COMMANDS.find(x => x.id === op.id);
      return { msg: c ? `${c.title}: ${c.where}${E ? '' : ' (bir çalışma açınca)'}` : 'Bu araç burada açılamadı', bad: !c };
    }
  }
  return null;
}
