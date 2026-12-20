// Uygulamanın giriş noktası: açılış onayı, ekranlar arası geçiş, ayarlar, kurtarma.
import { h, $, btn, toast } from './ui/dom.js';
import { kv, loadProject, saveProject, requestPersist, storeMode, store } from './core/store.js';
import { migrateDoc } from './core/doc.js';
import { CONSENT, CONSENT_VERSION, VERSION } from './version.js';
import { initFonts } from './ui/fonts.js';
import { initUpdates } from './ui/update.js';
import { registerCommands } from './ui/commands.js';

const DEFAULT_SETTINGS = { accent: '#4f8cff', uiScale: 1, showZones: true, snap: true, exportPrefs: null, iconSize: 'md', panelAlpha: 1, startup: 'desk', deskSize: 'photo', autoOnOpen: true, pins: [], tools: null, shortcuts: {}, startOrder: null, startHidden: [], layouts: [] };

const app = {
  settings: { ...DEFAULT_SETTINGS },
  root: null,
  editor: null,
  mount(el) { const c = this._cleanup; this._cleanup = null; if (c) try { c(); } catch {} this.root.replaceChildren(el); },
  async setSetting(k, v) { this.settings[k] = v; applyTheme(); await kv.set('settings', this.settings).catch(() => {}); },
  // Diğer cihazdan ayar gelince
  async reloadSettings() { try { this.settings = { ...DEFAULT_SETTINGS, ...((await kv.get('settings')) || {}) }; applyTheme(); } catch {} },
  async openStart() {
    this.editor = null;
    const { renderStart } = await import('./ui/start.js');
    await renderStart(this);
  },
  // Çalışma masası: boş, kaydedilmemiş bir tuvalle doğrudan editör (fotoğraf gelince kaydedilir)
  async openDesk() {
    const { deskSize, deskSizeId } = await import('./ui/desk.js');
    const { createDoc } = await import('./core/doc.js');
    const sid = deskSizeId(this.settings), z = deskSize(sid);
    const doc = createDoc({ ...z, name: 'Yeni çalışma', workspace: 'post', preset: sid === 'photo' ? null : sid });
    doc.desk = true;
    const { openEditor } = await import('./ui/editor.js');
    this.editor = await openEditor(this, doc);
  },
  async openEditor(docOrId) {
    let doc = docOrId;
    if (typeof docOrId === 'string') doc = await loadProject(docOrId);
    if (!doc) { toast('Çalışma bulunamadı', { kind: 'bad' }); return this.openStart(); }
    doc = migrateDoc(doc);
    await saveProject(doc).catch(() => {});
    const { openEditor } = await import('./ui/editor.js');
    this.editor = await openEditor(this, doc);
    if (!doc.desk) import('./ui/approval.js').then(m => m.noticeForDoc(this, doc)).catch(() => {});
  },
  async openExport(doc, hooks) { const { openExport } = await import('./ui/exportview.js'); return openExport(this, doc, hooks); },
  async openSettings(section) { const { openSettings } = await import('./ui/settings.js'); return openSettings(this, section); },
  async openClients(opts) { this.editor = null; const { openClients } = await import('./ui/clients.js'); return openClients(this, opts); },
  async openClient(id) { this.editor = null; const { openClientEditor } = await import('./ui/clients.js'); return openClientEditor(this, id); },
  async openTemplates(opts = {}) { this.editor = null; const { openTemplates } = await import('./ui/tplpick.js'); return openTemplates(this, opts); },
  async openBulkPosts(opts = {}) { this.editor = null; const { openBulkPosts } = await import('./ui/bulkposts.js'); return openBulkPosts(this, opts); },
  async openBatch(opts = {}) { this.editor = null; const { openBatch } = await import('./ui/batch.js'); return openBatch(this, opts); },
  async openHighlights(opts = {}) { const { openHighlights } = await import('./ui/highlights.js'); return openHighlights(this, opts); },
  async openPanorama(opts = {}) { const { openPanorama } = await import('./ui/pano.js'); return openPanorama(this, opts); },
  async openImport() { this.editor = null; const { openImport } = await import('./ui/importer.js'); return openImport(this); },
  async openCalendar(opts = {}) { this.editor = null; const { openCalendar } = await import('./ui/calendar.js'); return openCalendar(this, opts); },
  async openFinder(opts) { const { openLayerAI } = await import('./ui/layerai.js'); return openLayerAI(this, opts); },
  async openSearchOnly() { const { openFinder } = await import('./ui/finder.js'); return openFinder(this); },
  showConsent(readOnly = false) { return showConsent(readOnly); },
};
window.layerline = app; // hata ayıklama için

function applyTheme() {
  const r = document.documentElement.style;
  r.setProperty('--acc', app.settings.accent || DEFAULT_SETTINGS.accent);
  r.setProperty('--ui', String(app.settings.uiScale || 1));
  r.setProperty('--ico', String({ sm: 0.85, md: 1, lg: 1.2 }[app.settings.iconSize] || 1));
  r.setProperty('--panel-a', String(app.settings.panelAlpha || 1));
  document.documentElement.classList.toggle('glass', (app.settings.panelAlpha || 1) < 1);
}

function showConsent(readOnly) {
  return new Promise(resolve => {
    const done = async () => {
      if (!readOnly) await kv.set('consent', { version: CONSENT_VERSION, at: Date.now(), app: VERSION }).catch(() => {});
      wrap.remove(); resolve(true);
    };
    const wrap = h('div', { class: 'consent', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'consent-t' },
      h('div', { class: 'card' },
        h('img', { class: 'logo', src: 'icons/icon-192.png', alt: '' }),
        h('h1', { id: 'consent-t' }, CONSENT.title),
        h('p', { class: 'muted' }, CONSENT.intro),
        CONSENT.sections.map(([t, p]) => h('section', {}, h('h3', {}, t), h('p', {}, p))),
        readOnly ? btn('Kapat', done, { cls: 'primary block' }) : btn(CONSENT.accept, done, { cls: 'primary block', id: 'consent-ok' }),
        h('p', { class: 'tiny', style: { textAlign: 'center' } }, readOnly ? `Kabul edilen sürüm: ${CONSENT_VERSION}` : 'Bu metni istediğin zaman Ayarlar › Hakkında bölümünden tekrar okuyabilirsin.')));
    document.body.append(wrap);
  });
}

// Beklenmedik hatalar: çalışma zaten kayıtlı; kullanıcıya sakin bir not göster, kaydı tut.
function logError(msg) {
  console.error(msg);
  kv.get('errors').then(list => { list = (list || []).slice(-19); list.push({ at: Date.now(), msg: String(msg).slice(0, 400), v: VERSION }); return kv.set('errors', list); }).catch(() => {});
}
let lastErrToast = 0;
window.addEventListener('error', e => { logError(e.message + ' @' + (e.filename || '') + ':' + (e.lineno || '')); if (Date.now() - lastErrToast > 8000) { lastErrToast = Date.now(); toast('Beklenmedik bir hata oldu. Çalışman kayıtlı.', { kind: 'bad' }); } });
window.addEventListener('unhandledrejection', e => logError('promise: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));

async function boot() {
  app.root = $('#app');
  // Müşteri onay sayfası: hesap, açılış onayı ve eşitleme olmadan yalnız onay ekranı
  const onay = new URLSearchParams(location.search).get('onay');
  if (onay) { const { renderApprovalPage } = await import('./ui/approvalpage.js'); return renderApprovalPage(app.root, onay); }
  try { app.settings = { ...DEFAULT_SETTINGS, ...((await kv.get('settings')) || {}) }; } catch {}
  // 0.15: açılış bir kere çalışma masasına alınır (Ahmet istedi). Sonra Ayarlar › Açılış'tan değiştirilebilir.
  if (!app.settings.deskMoved) { if (app.settings.startup === 'start') app.settings.startup = 'desk'; app.settings.deskMoved = true; kv.set('settings', app.settings).catch(() => {}); }
  applyTheme();
  // Otomatik yedek ve eşitleme: değişiklikler bu andan itibaren bekleyen listeye yazılır
  let syncMod = null;
  try { syncMod = await import('./cloud/syncrun.js'); syncMod.initSync(app); } catch (e) { logError('eşitleme: ' + (e && e.message)); }
  const fontsP = initFonts('fonts/');
  initUpdates(app);
  const consent = await kv.get('consent').catch(() => null);
  if (!consent || consent.version < CONSENT_VERSION) await showConsent(false);
  // Google Drive'dan dönüş (iPhone ana ekran uygulamasında aynı pencerede gidip gelinir)
  if (/access_token=|error=/.test(location.hash) && !/(^|[#&])state=lg-/.test(location.hash)) import('./cloud/drive.js').then(d => d.handleDriveRedirect().then(r => { if (r?.access) toast('Google Drive bağlandı. Kaydetmek için tekrar dokun.', { kind: 'ok', ms: 3500 }); else if (r?.error) toast(d.driveDeniedText(r.error), { kind: 'bad', ms: r.error === 'access_denied' ? 12000 : 4000 }); })).catch(() => {});
  // Hesap kapısı: kurulum yapıldıysa onaylı e-postayla giriş gerekir (onaylı oturum internetsiz de açılır)
  try { const { ensureSignedIn } = await import('./ui/account.js'); await ensureSignedIn(); }
  catch (e) { logError('hesap: ' + (e && e.message)); }
  // Safari'nin verileri kendiliğinden silmemesi için kalıcı depolama iste
  requestPersist().then(ok => kv.set('persisted', ok)).catch(() => {});
  // tanıma modeli: onaydan sonra arka planda bir kere iner (Ayarlar > Tanıma modeli'nden kapatılabilir)
  if (app.settings.aiAuto !== false && navigator.serviceWorker?.controller && navigator.onLine !== false && !navigator.connection?.saveData) setTimeout(() => {
    import('./core/ai.js').then(async ai => { const st = await ai.checkAI(); if (st.status === 'missing') await ai.downloadAI(); }).catch(e => console.warn('tanıma modeli', e));
  }, 6000);
  await fontsP;
  registerCommands('app', {
    'logo-starter': () => import('./ui/logo.js').then(m => m.openLogoStarter(app)),
    settings: () => app.openSettings(), backup: () => app.openSettings('storage'), storage: () => app.openSettings('storage'),
    trash: () => app.openSettings('trash'), 'ai-model': () => app.openSettings('ai'), about: () => app.openSettings('about'), consent: () => app.showConsent(true),
    account: () => app.openSettings('account'), drive: () => import('./ui/account.js').then(m => m.openDrive(app, { doc: app.editor?.doc || null })),
    update: () => app.openSettings('about'), accent: () => app.openSettings('look'), new: () => app.openStart(), desk: () => app.openDesk(),
    batch: () => app.openBatch(), panorama: () => app.openPanorama(), highlights: () => app.openHighlights(), 'bulk-posts': () => app.openBulkPosts(), sd: () => app.openImport(), calendar: () => app.openCalendar(),
    metaclean: () => import('./ui/metaclean.js').then(m => m.openMetaClean(app)),
    'approval-link': () => import('./ui/approval.js').then(m => m.openApproval(app, { projectIds: app.editor?.doc?.id && !app.editor.doc.desk ? [app.editor.doc.id] : [] })),
    'special-days': () => import('./ui/specialdays.js').then(m => m.openSpecialDays(app)),
    'shot-list': () => import('./ui/shotlist.js').then(m => m.openShotList(app)),
    'monthly-report': () => import('./ui/report.js').then(m => m.openReport(app)),
    'carousel-studio': () => import('./ui/carouselstudio.js').then(m => m.carouselStudioCommand(app)), split: () => import('./ui/carouselstudio.js').then(m => m.carouselStudioCommand(app)), 'carousel-starters': () => app.openTemplates({ group: 'carousel' }), 'carousel-preview': () => import('./ui/carouselstudio.js').then(m => m.carouselPreviewCommand(app)), 'profile-puzzle': () => import('./ui/puzzle.js').then(m => m.puzzleCommand(app)), profile: () => import('./ui/puzzle.js').then(m => m.puzzleCommand(app)), 'grid-planner': () => import('./ui/gridplanner.js').then(m => m.openGridPlanner(app, { doc: app.editor && !app.editor.destroyed ? app.editor.doc : null })),
    'tpl-from-photo': () => import('./ui/tplimport.js').then(m => m.openTplImport(app)),
    'layer-ai': () => app.openFinder(),
    clients: () => app.openClients(), templates: () => app.openTemplates({}), 'my-templates': () => app.openTemplates({ group: 'mine' }), 'client-new': () => app.openClients().then(() => document.getElementById('cl-new')?.click()), 'client-delete': () => { app.openClients(); toast('Müşteriye dokun, kartın en altındaki Müşteriyi sil’e bas', { ms: 3500 }); }, 'clients-trash': async () => { app.editor = null; (await import('./ui/clients.js')).openTrashedClients(app); }, 'client-trade': () => { app.openClients(); toast('Müşteriye dokun, Genel bölümünde Meslek dalı’nı seç', { ms: 3500 }); },
  });
  try { syncMod?.startSync(); } catch (e) { logError('eşitleme: ' + (e && e.message)); }
  // Onay linki yanıtları: açılışta, uygulamaya geri dönünce ve açıkken 3 dakikada bir denetlenir (yalnız yanıt alanları, az veri)
  const apCheck = force => import('./ui/approval.js').then(m => m.checkApprovalsQuietly({ force, app })).catch(() => {});
  setTimeout(() => apCheck(true), 3000);
  // 30 günü dolan silinmiş müşteriler kalıcı silinir
  setTimeout(() => import('./core/clients.js').then(m => m.purgeOldClients()).catch(() => {}), 6000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') apCheck(false); });
  window.addEventListener('online', () => apCheck(false));
  setInterval(() => { if (document.visibilityState === 'visible') apCheck(false); }, 3 * 60 * 1000);
  // "?p=id" ile doğrudan açılış (kestirme / ana ekran kısayolu için)
  const params = new URLSearchParams(location.search);
  if (params.get('new')) { const { quickNew } = await import('./ui/start.js'); return quickNew(app, params.get('new')); }
  if (params.get('home')) return app.openStart(); // "?home=1": doğrudan ana ekran (kısayol ve testler için)
  const su = app.settings.startup || 'desk';
  const session = await kv.get('session').catch(() => null);
  // Kaldığın yerden devam: uygulama çalışırken kapandıysa (pil bitti, kaydırılıp kapatıldı) aynı çalışma açılır
  let resumed = false;
  if (app.settings.resume !== false && session?.clean === false && session.projectId) {
    const { shouldResume } = await import('./core/autosave.js');
    const guard = await kv.get('resumeGuard').catch(() => null);
    const p = await store.get('projects', session.projectId).catch(() => null);
    if (shouldResume(session, guard, { exists: !!(p && !p.trashedAt) })) {
      const n = guard?.id === session.projectId && Date.now() - (guard.at || 0) < 10 * 60 * 1000 ? (guard.n || 0) + 1 : 1;
      await kv.set('resumeGuard', { id: session.projectId, at: Date.now(), n }).catch(() => {});
      await app.openEditor(session.projectId);
      resumed = !!app.editor;
      if (resumed) {
        toast(`Kaldığın yerden devam: “${p.name}”. Her işlem kendiliğinden kaydedildi.`, { kind: 'ok', ms: 3200 });
        setTimeout(() => kv.set('resumeGuard', { id: session.projectId, at: Date.now(), n: 0 }).catch(() => {}), 8000);
      }
    }
  }
  if (resumed) { /* açıldı */ }
  else if (su === 'last' && session && session.projectId) await app.openEditor(session.projectId);
  else if (su === 'batch') await app.openBatch();
  else if (su === 'sd') await app.openImport();
  else if (su === 'clients') await app.openClients();
  else if (su === 'start') await app.openStart();
  else await app.openDesk();
  if (storeMode === 'memory') toast('Bu ortamda cihaz depolaması kapalı: değişiklikler sayfa kapanınca kaybolur.', { kind: 'bad', ms: 6000 });
}
boot().catch(e => { logError(e && (e.stack || e.message)); document.body.append(h('pre', { style: { color: '#f88', padding: '20px', whiteSpace: 'pre-wrap' } }, 'Layerline açılamadı: ' + (e && e.message))); });
void store;
