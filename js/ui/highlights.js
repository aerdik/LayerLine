// Öne çıkan kapak seti: müşteriyi seç, stil seç, başlıkları düzenle; hepsi müşteri renklerinde
// 1080×1920 PNG olarak tek ZIP ya da Fotoğraflar'a kayıt.
import { h, btn, toast, sheet, segmented, toggle, colorField, field } from './dom.js';
import { listClients, getClient, DEFAULT_COLORS, sectorOf } from '../core/clients.js';
import { tradeProfile } from '../core/trades.js';
import { highlightSet, HL_STYLES, HL_W, HL_H, drawHighlight, hlFileName } from '../core/highlights.js';
import { ICONS } from '../core/vector.js';
import { makeZip } from '../core/zip.js';
import { kv } from '../core/store.js';
import { shareOrDownload } from './share.js';
import { ensureFont } from './fonts.js';

const toBlob = c => new Promise(r => c.toBlob(r, 'image/png'));

export async function openHighlights(app, { clientId = null } = {}) {
  const clients = await listClients().catch(() => []);
  const last = (await kv.get('hlLast').catch(() => null)) || {};
  const st = { clientId: clientId || last.clientId || clients[0]?.id || '', style: last.style || 'solid', showLabel: last.showLabel ?? false, colors: { ...DEFAULT_COLORS }, items: [], sector: 'genel', font: 'Montserrat' };
  if (st.clientId && !clients.some(c => c.id === st.clientId)) st.clientId = clients[0]?.id || '';

  async function loadClient() {
    const c = st.clientId ? await getClient(st.clientId) : null;
    st.colors = { ...DEFAULT_COLORS, ...(c?.colors || {}) };
    st.sector = c?.sector || 'genel';
    st.font = c?.fonts?.heading || sectorOf(st.sector).fonts?.heading || 'Montserrat';
    st.items = highlightSet(c ? tradeProfile(c).highlight : st.sector, st.sector);
    ensureFont(st.font, 700).then(paint).catch(() => {});
  }

  const grid = h('div', { class: 'hl-grid', id: 'hl-grid' });
  const rows = h('div', { class: 'col hl-rows', id: 'hl-rows' });
  function thumb(it) {
    const c = h('canvas', { width: 216, height: 384, class: 'hl-th', id: 'hl-th-' + it.id });
    drawHighlight(c.getContext('2d'), 216, 384, { icon: it.icon, label: it.label, style: st.style, colors: st.colors, showLabel: st.showLabel, font: st.font });
    return h('div', { class: 'hl-cell' + (it.on ? '' : ' off') }, h('div', { class: 'hl-circle' }, c), h('small', {}, it.label || '—'));
  }
  function paint() { grid.replaceChildren(...st.items.map(thumb)); }
  function drawRows() {
    rows.replaceChildren(...st.items.map((it, i) => {
      const lab = h('input', { class: 'inp', value: it.label, id: 'hl-label-' + i, 'aria-label': 'Başlık', oninput: () => { it.label = lab.value; paint(); } });
      const sel = h('select', { class: 'inp', id: 'hl-icon-' + i, 'aria-label': 'İkon', onchange: () => { it.icon = sel.value; paint(); } }, ICONS.map(ic => h('option', { value: ic.id, selected: ic.id === it.icon }, ic.label)));
      const on = h('input', { type: 'checkbox', checked: it.on, id: 'hl-on-' + i, 'aria-label': 'Sette olsun', onchange: () => { it.on = on.checked; paint(); } });
      const del = btn('', () => { st.items.splice(i, 1); drawRows(); paint(); }, { icon: 'trash', cls: 'sm ghost', title: 'Sil' });
      return h('div', { class: 'row hl-row' }, on, lab, sel, del);
    }));
  }
  const addB = btn('Kapak ekle', () => { st.items.push({ id: 'h' + Date.now(), label: 'Yeni', icon: 'yildiz', on: true }); drawRows(); paint(); }, { icon: 'plus', cls: 'sm', id: 'hl-add' });

  const clientSel = h('select', { class: 'inp', id: 'hl-client', onchange: async () => { st.clientId = clientSel.value; await loadClient(); colorsBox.replaceChildren(...colorCtl()); drawRows(); paint(); } },
    h('option', { value: '' }, 'Müşterisiz (kendi renklerim)'), clients.map(c => h('option', { value: c.id, selected: c.id === st.clientId }, c.name)));
  const colorCtl = () => [
    colorField('Ana renk', st.colors.primary, v => { st.colors.primary = v; paint(); }, v => { st.colors.primary = v; paint(); }),
    colorField('İkinci renk', st.colors.secondary, v => { st.colors.secondary = v; paint(); }, v => { st.colors.secondary = v; paint(); }),
  ];
  const colorsBox = h('div', { class: 'col' });
  const styleSeg = segmented(HL_STYLES.map(s => ({ value: s.id, label: s.label })), st.style, v => { st.style = v; paint(); }, { cls: 'full scroll' });

  async function render() {
    const list = st.items.filter(it => it.on);
    if (!list.length) { toast('En az bir kapak seç'); return null; }
    await ensureFont(st.font, 700).catch(() => {});
    const c = document.createElement('canvas'); c.width = HL_W; c.height = HL_H;
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const ctx = c.getContext('2d'); ctx.clearRect(0, 0, HL_W, HL_H);
      drawHighlight(ctx, HL_W, HL_H, { icon: list[i].icon, label: list[i].label, style: st.style, colors: st.colors, showLabel: st.showLabel, font: st.font });
      out.push({ name: hlFileName(i, list[i].label), blob: await toBlob(c) });
    }
    kv.set('hlLast', { clientId: st.clientId, style: st.style, showLabel: st.showLabel }).catch(() => {});
    return out;
  }
  const baseName = () => { const c = clients.find(x => x.id === st.clientId); return (c ? c.name : 'one-cikan') .replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() + '-kapaklar'; };
  const zipB = btn('ZIP olarak indir', async () => {
    const list = await render(); if (!list) return;
    const files = await Promise.all(list.map(async f => ({ name: f.name, data: new Uint8Array(await f.blob.arrayBuffer()) })));
    const zip = makeZip(files);
    st.lastZip = zip;
    await shareOrDownload([new File([zip], baseName() + '.zip', { type: 'application/zip' })], { title: 'Öne çıkan kapaklar' });
  }, { icon: 'download', cls: 'primary', id: 'hl-zip' });
  const saveB = btn('Fotoğraflar’a kaydet', async () => {
    const list = await render(); if (!list) return;
    st.lastFiles = list.length;
    await shareOrDownload(list.map(f => new File([f.blob], f.name, { type: 'image/png' })), { title: 'Öne çıkan kapaklar' });
  }, { icon: 'image', id: 'hl-save' });

  await loadClient();
  colorsBox.replaceChildren(...colorCtl());
  const s = sheet({ title: 'Öne çıkan kapak seti', cls: 'adv-sheet hl-sheet', full: true,
    body: h('div', { class: 'col hl' },
      grid,
      h('div', { class: 'btnrow' }, saveB, zipB),
      h('div', { class: 'tiny' }, 'Her kapak 1080×1920; ikon Instagram’ın kestiği ortadaki dairede kalır. Profilde Öne Çıkanlar › Düzenle › Kapağı düzenle ile Fotoğraflar’dan seç.'),
      field('Müşteri', clientSel), h('div', { class: 'lbl' }, 'Stil'), styleSeg, colorsBox,
      toggle('Kapağın içine başlık yaz', st.showLabel, v => { st.showLabel = v; paint(); }),
      h('div', { class: 'lbl' }, 'Kapaklar'), rows, addB) });
  drawRows(); paint();
  return { close: () => s.close(), state: st, render };
}
