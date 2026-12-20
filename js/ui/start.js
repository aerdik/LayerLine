// Başlangıç ekranı: çalışma alanları, hazır boyutlar, özel boyut, son çalışmalar.
import { topStatus } from './topstatus.js';
import { h, icon, btn, iconBtn, toast, promptBox, confirmBox, sheet, pickFiles, field, segmented } from './dom.js';
import { splitSize, autoPartsFor, TILE_RATIOS } from '../core/split.js';
import { WORKSPACES, SIZE_PRESETS, PRESET_GROUPS, presetGroup, createDoc, createImageLayer, addLayer, sanitizeSize } from '../core/doc.js';
import { listProjects, saveProject, loadProject, trashProject, kv } from '../core/store.js';
import { formatDateTR, uid, clone } from '../core/util.js';
import { importImage } from './assets.js';
import { registerCommands } from './commands.js';
import { listClients } from '../core/clients.js';
import { tradeLabel } from '../core/trades.js';
import { showHint } from './hints.js';
import { dueSoon, setCustomDays } from '../core/specialdays.js';

const WS_ICON = { post: 'image', photo: 'photos', carousel: 'carousel', grid: 'grid', story: 'story', logo: 'logo', batch: 'wand', draw: 'brush', night: 'moon' };
const SOON_STEP = {};

// Bölünmüş carousel / profil ızgarası kurulum sayfası
export function openSplitSetup(app, mode = 'swipe', { asset = null } = {}) {
  const st = { mode, cols: 3, rows: 1, ratio: mode === 'grid' ? '34' : '45' };
  const info = h('div', { class: 'hint', id: 'sp-info' });
  const body = h('div', { class: 'col' });
  const draw = () => {
    const z = splitSize(st);
    info.textContent = st.mode === 'grid'
      ? `${st.cols * st.rows} ayrı gönderi (${st.rows} satır × 3). Her biri ${z.tw}×${z.th}. Profilde yan yana tek resim gibi görünür; paylaşım sırası sağ alttan sola doğru.`
      : `${st.cols} parça, her biri ${z.tw}×${z.th}. Tuval ${z.w}×${z.h}. Kaydırınca görüntü kesintisiz devam eder.`;
    body.replaceChildren(
      segmented([{ value: 'swipe', label: 'Kaydırmalı carousel' }, { value: 'grid', label: 'Profil ızgarası' }], st.mode, v => { st.mode = v; if (v === 'grid') { st.cols = 3; st.ratio = '34'; } else st.rows = 1; draw(); }, { cls: 'block' }),
      st.mode === 'grid'
        ? h('div', { class: 'col' }, h('b', {}, 'Satır sayısı'), segmented([1, 2, 3].map(n => ({ value: n, label: `${n} satır (${n * 3} gönderi)` })), st.rows, v => { st.rows = v; draw(); }, { cls: 'scroll' }))
        : h('div', { class: 'col' }, h('b', {}, 'Parça sayısı'), segmented([2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => ({ value: n, label: String(n) })), st.cols, v => { st.cols = v; draw(); }, { cls: 'scroll', id: 'sp-cols' })),
      h('div', { class: 'col' }, h('b', {}, 'Parça oranı'), segmented(Object.entries(TILE_RATIOS).map(([k, r]) => ({ value: k, label: r.label + (k === '45' ? ' (önerilen)' : k === '34' ? ' (profil)' : '') })), st.ratio, v => { st.ratio = v; draw(); })),
      info,
      asset ? btn('Birleştirdiğim panoramayla başla', () => create(asset), { icon: 'pano', cls: 'primary block', id: 'sp-asset' }) : null,
      asset ? null : btn('Boş tuvalle başla', () => create(null), { icon: 'plus', cls: 'primary block', id: 'sp-blank' }),
      asset ? null : btn('Panorama / geniş fotoğrafla başla', async () => { const [f] = await pickFiles({ accept: 'image/*' }); if (f) create(f); }, { icon: 'photos', cls: 'block', id: 'sp-photo' }),
      asset ? null : btn('Birkaç fotoğrafı panorama yap', () => { s.close(); import('./pano.js').then(m => m.openPanorama(app)); }, { icon: 'pano', cls: 'block ghost', id: 'sp-pano' }),
      h('div', { class: 'tiny' }, st.mode === 'grid' ? 'İpucu: dışa aktarırken dosyalar paylaşım sırasıyla adlandırılır (1-paylas, 2-paylas…).' : 'İpucu: geniş bir fotoğraf seçersen parça sayısı fotoğrafın oranına göre önerilir.'));
  };
  const create = async file => {
    try {
      let a = null;
      if (file && file.id && file.w) { a = file; if (st.mode === 'swipe') st.cols = autoPartsFor(a.w, a.h, st.ratio); }
      else if (file) { toast('Fotoğraf açılıyor…', { ms: 1200 }); a = await importImage(file); if (st.mode === 'swipe') st.cols = autoPartsFor(a.w, a.h, st.ratio); }
      const z = splitSize(st);
      const name = `${st.mode === 'grid' ? 'Profil ızgarası' : `Carousel ${z.cols} parça`} · ${new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}`;
      const doc = createDoc({ w: z.w, h: z.h, name, workspace: st.mode === 'grid' ? 'grid' : 'carousel' });
      doc.split = { cols: z.cols, rows: z.rows, mode: st.mode, ratio: st.ratio };
      if (a) { const L = createImageLayer(doc, { assetId: a.id, natW: a.w, natH: a.h, name: 'Panorama' }); addLayer(doc, L); }
      await saveProject(doc);
      s.close();
      app.openEditor(doc);
      if (a && st.mode === 'swipe') toast(`Fotoğrafın oranına göre ${z.cols} parça seçildi. Tuval ayarlarından değiştirebilirsin.`, { ms: 3500 });
    } catch (e) { toast(e.message || 'Açılamadı', { kind: 'bad' }); }
  };
  const s = sheet({ title: mode === 'grid' ? 'Profil ızgarası' : 'Bölünmüş carousel', body, cls: 'split-sheet' });
  draw();
  return s;
}

function ratioIcon(w, hgt) {
  const k = 30 / Math.max(w, hgt);
  return h('span', { class: 'ratio' }, h('i', { style: { width: Math.max(8, w * k) + 'px', height: Math.max(8, hgt * k) + 'px' } }));
}

export async function newFromPreset(app, presetId, workspace = 'post') {
  const p = SIZE_PRESETS.find(x => x.id === presetId) || SIZE_PRESETS[0];
  const name = `${p.label} · ${new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}`;
  const doc = createDoc({ w: p.w, h: p.h, name, workspace, preset: p.id, bg: workspace === 'logo' ? '#ffffff' : '#ffffff' });
  if (workspace === 'logo') doc.bg.transparent = true;
  await saveProject(doc);
  return app.openEditor(doc);
}
export async function quickNew(app, presetId) { return newFromPreset(app, presetId); }

async function newPhoto(app, ws = 'photo') {
  const [f] = await pickFiles({ accept: 'image/*' });
  if (!f) return;
  toast('Fotoğraf açılıyor…', { ms: 1200 });
  try {
    const a = await importImage(f);
    const k = Math.min(1, 6000 / Math.max(a.w, a.h));
    const doc = createDoc({ w: Math.round(a.w * k), h: Math.round(a.h * k), name: f.name.replace(/\.[^.]+$/, '') || 'Fotoğraf', workspace: ws });
    const L = createImageLayer(doc, { assetId: a.id, natW: a.w, natH: a.h, name: 'Fotoğraf' });
    L.locked = true; addLayer(doc, L);
    await saveProject(doc);
    await app.openEditor(doc);
    if (ws === 'night') { const { openNight } = await import('./night.js'); setTimeout(() => app.editor && openNight(app.editor.api, L.id), 60); }
  } catch (e) { toast(e.message || 'Fotoğraf açılamadı', { kind: 'bad' }); }
}

export async function renderStart(app) {
  const session = await kv.get('session').catch(() => null);
  const projects = await listProjects().catch(() => []);
  const dismissed = (await kv.get('dismissed').catch(() => null)) || {};

  const top = h('header', { class: 'top' },
    h('h1', { class: 'title' }, h('img', { src: 'icons/icon-192.png', alt: '' }), 'Layerline'),
    topStatus(app),
    iconBtn('sparkle', 'Layer AI: yaz, yapsın', () => app.openFinder()),
    iconBtn('gear', 'Ayarlar', () => app.openSettings()));
  const body = h('main', { class: 'start-b' });
  // Layer AI: en üstte arama çubuğu gibi; dokununca yaz-yapsın paneli açılır
  body.append(h('button', { type: 'button', class: 'lai-bar', id: 'lai-bar', onclick: () => app.openFinder() }, icon('sparkle'),
    h('span', { class: 'grow' }, h('b', {}, 'Layer AI'), h('small', {}, 'Ne yapalım? ör. “satılık daire gönderisi”, “parlaklığı artır”')), h('kbd', {}, '⌘K')));
  const secs = {};

  // Kurtarma: uygulama geçen sefer düzgün kapanmadıysa
  if (session && session.clean === false && session.projectId && projects.some(p => p.id === session.projectId)) {
    const p = projects.find(x => x.id === session.projectId);
    body.append(h('div', { class: 'banner' }, icon('restore'), h('div', { class: 'grow' }, h('b', {}, 'Kaldığın yerden devam et'), h('div', { class: 'small muted' }, `“${p.name}” açıktı ve son haliyle kaydedildi.`)),
      btn('Aç', () => app.openEditor(p.id), { cls: 'primary sm' }), iconBtn('x', 'Kapat', e => { kv.set('session', { ...session, clean: true }); e.currentTarget.closest('.banner').remove(); })));
  }
  // iPhone'da ana ekrana eklenmemişse kalıcılık uyarısı
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS && !standalone && !dismissed.a2hs) {
    body.append(h('div', { class: 'banner warn' }, icon('download'), h('div', { class: 'grow small' }, h('b', {}, 'Ana ekrana ekle'), h('div', { class: 'muted' }, 'Safari’de Paylaş › Ana Ekrana Ekle. Böylece internetsiz açılır ve çalışmaların kalıcı saklanır.')),
      iconBtn('x', 'Kapat', async e => { dismissed.a2hs = true; await kv.set('dismissed', dismissed); e.currentTarget.closest('.banner').remove(); })));
  }

  // Müşteri işleri: şablondan başla, müşteri kartları
  const clients = await listClients().catch(() => []);
  const tplLast = (await kv.get('tplLast').catch(() => null)) || {};
  const last = { clientName: clients.find(c => c.id === tplLast.clientId)?.name || '' };
  const apNew = await import('./approval.js').then(m => m.approvalUnseen()).catch(() => 0);
  const cal = await import('./calendar.js').then(m => m.calendarSummary()).catch(() => ({ total: 0, today: 0, late: 0, upcoming: 0 }));
  const brandGrid = h('div', { class: 'grid' },
    h('button', { class: 'tile accent', type: 'button', id: 'ws-templates', onclick: () => app.openTemplates({}) }, icon('stack'), h('b', {}, 'Şablondan başla'), h('small', {}, 'Yeni ilan, satıldı, menü, kampanya… müşterinin logosu ve renkleriyle')),
    h('button', { class: 'tile', type: 'button', id: 'ws-bulk', onclick: () => app.openBulkPosts({}) }, icon('copy'), h('b', {}, 'Listeden gönderi'), h('small', {}, 'İlan listesini yapıştır, her ilana bir gönderi')),
    h('button', { class: 'tile', type: 'button', id: 'ws-clients', onclick: () => app.openClients() }, icon('user'), h('b', {}, 'Müşteriler'), h('small', {}, clients.length ? `${clients.length} müşteri kartı` : 'Logo, renk ve bilgileri bir kere gir')),
    h('button', { class: 'tile' + (cal.today || cal.late ? ' accent' : ''), type: 'button', id: 'ws-calendar', onclick: () => app.openCalendar() }, icon('clock'), h('b', {}, 'İçerik takvimi'),
      h('small', {}, cal.today ? `Bugün ${cal.today} gönderi paylaşılacak` : cal.late ? `${cal.late} gönderinin tarihi geçti` : cal.upcoming ? `${cal.upcoming} planlı gönderi` : 'Kime, ne zaman, ne paylaşılacak')),
    h('button', { class: 'tile', type: 'button', id: 'ws-floorplan', onclick: () => newFromPreset(app, 'post45').then(async () => { const { openFloorPlan } = await import('./floorplan.js'); if (app.editor) openFloorPlan(app.editor.api); }) }, icon('grid'), h('b', {}, 'Kat planı'), h('small', {}, 'Oda adı ve ölçüsünü yaz, m²’li plan gönderisi hazır')),
    h('button', { class: 'tile' + (apNew ? ' accent' : ''), type: 'button', id: 'ws-approval', onclick: () => import('./approval.js').then(m => m.openApproval(app)) }, icon('share'), h('b', {}, 'Onay linki'), h('small', {}, apNew ? `${apNew} linke yeni yanıt geldi` : 'Müşteri hesap açmadan onaylar ya da düzeltme ister'), apNew ? h('span', { class: 'badge-dot', id: 'ws-approval-badge' }, String(apNew)) : null),
    h('button', { class: 'tile', type: 'button', id: 'ws-special', onclick: () => import('./specialdays.js').then(m => m.openSpecialDays(app)) }, icon('gift'), h('b', {}, 'Özel günler'), h('small', {}, 'Bayram, kandil, anneler günü… yaklaşanları hazırla, takvime koy')),
    h('button', { class: 'tile', type: 'button', id: 'ws-shots', onclick: () => import('./shotlist.js').then(m => m.openShotList(app)) }, icon('camera'), h('b', {}, 'Çekim yardımcısı'), h('small', {}, 'Mesleğe göre çekim listesi, altın saat ve cephe saati')),
    h('button', { class: 'tile', type: 'button', id: 'ws-report', onclick: () => import('./report.js').then(m => m.openReport(app)) }, icon('report'), h('b', {}, 'Aylık rapor'), h('small', {}, 'Müşteriye o ay yaptığın işler ve paylaşımlar, tek PDF')),
    h('button', { class: 'tile', type: 'button', id: 'ws-highlights', onclick: () => app.openHighlights() }, icon('story'), h('b', {}, 'Öne çıkan kapakları'), h('small', {}, 'Profil için kapak seti, müşterinin renkleriyle tek seferde')));
  const chips = clients.length ? h('div', { class: 'chips' }, clients.slice(0, 12).map(c => h('button', { class: 'chip', type: 'button', title: tradeLabel(c), onclick: () => app.openTemplates({ clientId: c.id }) }, h('i', { style: { background: c.colors.primary } }), c.name))) : null;
  // Hızlı gönderi: fotoğrafları seç → şablona dokun → dışa aktar (en sık iş, en az dokunuş)
  const quick = h('button', { class: 'quick-post', type: 'button', id: 'ws-quick', onclick: () => quickPost(app) },
    h('span', { class: 'qp-ic' }, icon('sparkle')),
    h('span', { class: 'grow' }, h('b', {}, 'Hızlı gönderi'), h('small', {}, last.clientName ? `Fotoğrafları seç, ${last.clientName} şablonlarında hazır gör` : 'Fotoğrafları seç, şablonlarda hazır gör, dokun ve paylaş')),
    icon('right'));
  setCustomDays((await kv.get('customDays').catch(() => null)) || []);
  const soon = dueSoon().slice(0, 2);
  const soonBar = soon.length ? h('button', { class: 'quickpost sd-soon', type: 'button', id: 'ws-special-soon', onclick: () => import('./specialdays.js').then(m => m.openSpecialDays(app)) }, icon('gift'),
    h('span', { class: 'grow' }, h('b', {}, soon.map(d => d.name).join(', ')), h('small', {}, soon[0].inDays === 0 ? 'Bugün. Tasarımı hazırla, takvime koy' : `${soon[0].inDays} gün kaldı. Tasarımı şimdiden hazırla`)), icon('right')) : null;
  secs.clients = h('section', { 'data-sec': 'clients' }, h('h2', {}, 'Müşteri işleri'), quick, soonBar, brandGrid,
    chips ? h('div', { class: 'tiny', style: { margin: '12px 0 6px' } }, 'Müşteriye dokun, onun şablonları açılsın') : null, chips);

  // Fotoğraf işleri: toplu akıllı düzenleme, karttan aktarma
  const photoGrid = h('div', { class: 'grid' },
    h('button', { class: 'tile', type: 'button', id: 'ws-behind', onclick: async () => { const fs = await pickFiles({ accept: 'image/*' }); if (fs.length) (await import('./behind.js')).behindFromStart(app, fs); } }, icon('behind'), h('b', {}, 'Yazıyı arkaya al'), h('small', {}, 'Yazı arabanın, evin arkasına ya da gökyüzüne, binanın arkasına')),
    h('button', { class: 'tile', type: 'button', id: 'ws-batch', onclick: () => app.openBatch() }, icon('wand'), h('b', {}, 'Toplu akıllı düzenleme'), h('small', {}, 'Çok sayıda fotoğrafı tek tuşla, her birini kendine göre düzelt')),
    h('button', { class: 'tile', type: 'button', id: 'ws-sd', onclick: () => app.openImport() }, icon('sd'), h('b', {}, 'Karttan aktar'), h('small', {}, 'SD kart, RAW dosyaları, otomatik eleme')),
    h('button', { class: 'tile', type: 'button', id: 'ws-pano', onclick: () => app.openPanorama() }, icon('pano'), h('b', {}, 'Panorama birleştirme'), h('small', {}, 'Yan yana çekilmiş kareleri tek geniş fotoğraf yap, istersen kaydırmalı gönderiye böl')),
    h('button', { class: 'tile', type: 'button', id: 'ws-metaclean', onclick: () => import('./metaclean.js').then(m => m.openMetaClean(app)) }, icon('eyeoff'), h('b', {}, 'Konum bilgisini sil'), h('small', {}, 'Ham fotoğrafı göndermeden önce konum, telefon modeli ve tarihi temizle')));
  secs.photo = h('section', { 'data-sec': 'photo' }, h('h2', {}, 'Fotoğraf işleri'), photoGrid);

  // Çalışma alanları
  const wsGrid = h('div', { class: 'grid' }, WORKSPACES.map(w => h('button', { class: 'tile' + (w.ready ? '' : ' soon'), type: 'button', id: 'ws-' + w.id,
    onclick: () => {
      if (!w.ready) return toast(`${w.label} ${SOON_STEP[w.id] || 'sonraki'}. adımda gelecek`);
      if (w.id === 'photo') return newPhoto(app);
      if (w.id === 'night') return newPhoto(app, 'night');
      if (w.id === 'draw') return newFromPreset(app, w.size, 'draw').then(async () => { const { openDraw } = await import('./draw.js'); if (app.editor) openDraw(app.editor.api); });
      if (w.id === 'carousel') return import('./carouselstudio.js').then(m => m.openCarouselSetup(app)); // kaydırmalı gönderi stüdyosu
      if (w.id === 'grid') return import('./puzzle.js').then(m => m.openPuzzleSetup(app)); // profil yapbozu
      if (w.id === 'batch') return app.openBatch();
      if (w.id === 'logo') return import('./logo.js').then(m => m.openLogoStarter(app));
      newFromPreset(app, w.size, w.id);
    } }, icon(WS_ICON[w.id] || 'image'), h('b', {}, w.label), h('small', {}, w.desc), w.ready ? null : h('span', { class: 'badge' }, 'Yakında'))));
  secs.ws = h('section', { 'data-sec': 'ws' }, h('h2', {}, 'Yeni çalışma'), wsGrid);

  // Hazır boyutlar
  const sizeGrid = h('div', { class: 'grid', id: 'size-grid' });
  let sizeTab = app.settings.sizeTab || 'instagram';
  const sizeTabs = h('div', { class: 'chips', id: 'size-tabs' });
  const drawSizes = () => {
    sizeTabs.replaceChildren(...PRESET_GROUPS.map(g => h('button', { type: 'button', class: 'chip' + (g.id === sizeTab ? ' on' : ''), id: 'size-tab-' + g.id, onclick: () => { sizeTab = g.id; app.setSetting('sizeTab', g.id); drawSizes(); } }, g.label)));
    sizeGrid.replaceChildren(...SIZE_PRESETS.filter(p => presetGroup(p) === sizeTab).map(p => h('button', { class: 'tile', type: 'button', id: 'size-' + p.id, onclick: () => newFromPreset(app, p.id, p.id === 'story' ? 'story' : p.id === 'carousel3' ? 'carousel' : p.id === 'logo' ? 'logo' : 'post') },
      ratioIcon(p.w, p.h), h('b', {}, p.label), h('small', {}, `${p.w}×${p.h} · ${p.note}`))));
  };
  drawSizes();
  const W = h('input', { class: 'inp', type: 'number', value: 1080, min: 16, max: 10800, inputmode: 'numeric', 'aria-label': 'Genişlik' });
  const H = h('input', { class: 'inp', type: 'number', value: 1350, min: 16, max: 10800, inputmode: 'numeric', 'aria-label': 'Yükseklik' });
  const custom = h('div', { class: 'custom-size', id: 'size-custom' }, field('Genişlik', W), field('Yükseklik', H), btn('Özel boyutla başla', async () => {
    const s = sanitizeSize(W.value, H.value); const doc = createDoc({ ...s, name: `Özel ${s.w}×${s.h}` }); await saveProject(doc); app.openEditor(doc);
  }, { icon: 'plus' }));
  secs.sizes = h('section', { 'data-sec': 'sizes' }, h('h2', {}, 'Hazır boyutlar'), sizeTabs, sizeGrid, h('div', { style: { marginTop: '12px' } }, custom));

  // Son çalışmalar
  const recent = h('div', { class: 'recent' });
  const drawRecent = list => {
    if (!list.length) { recent.replaceChildren(h('div', { class: 'empty', style: { gridColumn: '1 / -1' } }, 'Henüz çalışma yok. Yukarıdan bir alan seçerek başla.')); return; }
    recent.replaceChildren(...list.map(p => {
      const more = iconBtn('dots', 'Seçenekler', e => { e.stopPropagation(); projectMenu(app, p, () => renderStart(app)); }, 'sm more');
      return h('div', { class: 'rcard', role: 'button', tabindex: 0, onclick: () => app.openEditor(p.id), onkeydown: e => { if (e.key === 'Enter') app.openEditor(p.id); } },
        h('div', { class: 'th', style: { backgroundImage: p.thumb ? `url("${p.thumb}")` : 'none' } }), more,
        h('b', {}, p.name), h('small', {}, `${formatDateTR(p.updatedAt)} · ${p.w}×${p.h}`));
    }));
  };
  drawRecent(projects);
  secs.recent = h('section', { 'data-sec': 'recent' }, h('h2', {}, 'Son çalışmalar', projects.length ? h('span', { class: 'badge' }, projects.length) : null), recent);
  // Ana ekran düzeni: Ayarlar › Ana ekran'dan sıra ve görünürlük
  const order = startOrder(app.settings);
  for (const id of order) if (secs[id]) body.append(secs[id]);
  if (!order.length) body.append(h('div', { class: 'empty' }, 'Ana ekrandaki bütün bölümleri gizledin. Ayarlar › Ana ekran’dan geri açabilirsin.'));
  body.append(h('p', { class: 'tiny', style: { textAlign: 'center' } }, 'Layerline · kişisel kullanım içindir · çalışmaların yalnızca bu cihazda saklanır'));

  showHint(app, 'start', { parent: body, title: 'Hoş geldin', text: 'Bir gönderi üç adımda çıkar:',
    steps: ['Hızlı gönderi’ye dokun, fotoğrafları seç', 'Müşteriyi seç, beğendiğin şablona dokun', 'Yazıları kontrol et, Dışa aktar’a bas'] });
  registerCommands('start', { 'quick-post': () => quickPost(app), 'logo-starter': () => import('./logo.js').then(m => m.openLogoStarter(app)) });
  app.mount(h('div', { class: 'view' }, top, body));
}

// Fotoğrafları önce seç: şablon kütüphanesi onları her şablonun önizlemesine yerleştirir
export async function quickPost(app) {
  const files = await pickFiles({ accept: 'image/*', multiple: true }); if (!files.length) return;
  const photos = [];
  for (const f of files.slice(0, 10)) { try { toast('Açılıyor: ' + f.name, { ms: 900 }); const a = await importImage(f); photos.push({ id: a.id, w: a.w, h: a.h }); } catch (e) { toast(e.message || 'Fotoğraf açılamadı', { kind: 'bad' }); } }
  if (files.length > 10) toast('İlk 10 fotoğraf alındı');
  if (photos.length) app.openTemplates({ photos });
}

function projectMenu(app, p, reload) {
  const s = sheet({ title: p.name, body: h('div', { class: 'col' },
    btn('Aç', () => { s.close(); app.openEditor(p.id); }, { icon: 'right', cls: 'block' }),
    btn('Kopyasını oluştur', async () => {
      const d = await loadProject(p.id); if (!d) return;
      const c = clone(d); c.id = uid('doc'); c.name = d.name + ' kopya'; c.createdAt = c.updatedAt = Date.now();
      await saveProject(c, p.thumb); s.close(); toast('Kopya oluşturuldu'); reload();
    }, { icon: 'copy', cls: 'block' }),
    btn('Dosya olarak paylaş', async () => {
      const { buildBackup, backupName } = await import('../core/backup.js'); const { shareOrDownload } = await import('./share.js');
      toast('Hazırlanıyor…', { ms: 1200 }); const blob = await buildBackup({ projectIds: [p.id] });
      await shareOrDownload([new File([blob], backupName('projects', p.name), { type: 'application/octet-stream' })], { title: p.name });
    }, { icon: 'share', cls: 'block', id: 'pm-file' }),
    btn('Photoshop’a gönder (Drive klasörü)', async () => { s.close(); await app.openEditor(p.id); setTimeout(() => import('./commands.js').then(m => m.runCommand('send-ps')), 400); }, { icon: 'cloud', cls: 'block', id: 'pm-send-ps' }),
    btn('Illustrator’a gönder (Drive klasörü)', async () => { s.close(); await app.openEditor(p.id); setTimeout(() => import('./commands.js').then(m => m.runCommand('send-ai')), 400); }, { icon: 'cloud', cls: 'block', id: 'pm-send-ai' }),
    btn('Photoshop / Illustrator için gönder', async () => { s.close(); await app.openEditor(p.id); setTimeout(() => import('./commands.js').then(m => m.runCommand('project-export')), 400); }, { icon: 'share', cls: 'block', id: 'pm-project' }),
    btn('Google Drive’a yedekle (yalnız Layerline açar)', async () => { s.close(); const d = await loadProject(p.id); const { openDrive } = await import('./account.js'); openDrive(app, { doc: d }); }, { icon: 'upload', cls: 'block', id: 'pm-drive' }),
    btn('Yeniden adlandır', async () => {
      const n = await promptBox('Yeni ad', p.name); if (!n) return;
      const d = await loadProject(p.id); d.name = n.slice(0, 80); await saveProject(d, p.thumb); s.close(); reload();
    }, { icon: 'pen', cls: 'block' }),
    btn('Sil', async () => {
      if (!(await confirmBox('Çalışmayı sil?', '“Silinenler” bölümüne taşınır, Ayarlar’dan geri getirebilirsin.', { ok: 'Sil', danger: true }))) return;
      await trashProject(p.id); s.close(); toast('Silinenlere taşındı'); reload();
    }, { icon: 'trash', cls: 'block danger' })) });
}

export const START_SECTIONS = [
  { id: 'recent', label: 'Son çalışmalar' }, { id: 'clients', label: 'Müşteri işleri' }, { id: 'photo', label: 'Fotoğraf işleri' },
  { id: 'ws', label: 'Yeni çalışma alanları' }, { id: 'sizes', label: 'Hazır boyutlar' },
];
const DEFAULT_START = ['clients', 'photo', 'ws', 'sizes', 'recent'];
// Görünür bölümler, ayarlardaki sırayla
export function startOrder(settings = {}) {
  const hidden = new Set(settings.startHidden || []);
  const known = DEFAULT_START;
  const ord = Array.isArray(settings.startOrder) ? settings.startOrder.filter(x => known.includes(x)) : [];
  for (const x of known) if (!ord.includes(x)) ord.push(x);
  return ord.filter(x => !hidden.has(x));
}
