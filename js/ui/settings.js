// Ayarlar: görünüm, editör, depolama ve yedek, silinenler, hakkında (sürüm, onay metni, lisanslar).
import { h, icon, iconBtn, btn, toast, confirmBox, sheet, segmented, toggle, pickFiles, flash } from './dom.js';
import { kv, store, storageInfo, requestPersist, listProjects, restoreProject, deleteProject, storeMode } from '../core/store.js';
import { formatBytes, formatDateTR } from '../core/util.js';
import { VERSION, CONSENT_VERSION } from '../version.js';
import { fontState } from './fonts.js';
import { upd, checkNow, listVersions, pinVersion, changelogList } from './update.js';
import { shareOrDownload } from './share.js';
import { toolOrder, SHORTCUTS, prettyKey, keyName } from './toolbar.js';
import { START_SECTIONS, startOrder } from './start.js';
import { listFxSets } from './fxpanel.js';
import { listPresets, loadCustomLuts } from './develop.js';
import { customLuts } from '../core/luts.js';
import { clearFxCache } from '../core/effects.js';
import { uid } from '../core/util.js';
import { buildBackup, unpackBackup, restoreBackup, summarizeBackup, backupName } from '../core/backup.js';
import { onAI, checkAI, downloadAI, deleteAI, aiDownloadSize } from '../core/ai.js';
import { segStats } from '../core/seg.js';

export const STARTUP = [{ value: 'desk', label: 'Çalışma masası' }, { value: 'start', label: 'Ana ekran' }, { value: 'last', label: 'Son çalışma' }, { value: 'batch', label: 'Toplu düzenleme' }, { value: 'sd', label: 'Karttan aktar' }, { value: 'clients', label: 'Müşteriler' }];
const LAYOUT_KEYS = ['tools', 'startOrder', 'startHidden', 'iconSize', 'uiScale', 'panelAlpha', 'accent', 'shortcuts', 'startup'];

const ACCENTS = ['#4f8cff', '#7b61ff', '#2fbf8f', '#f5a524', '#ff5d8f', '#e5484d', '#ffffff'];

export async function openSettings(app, section) {
  const body = h('div', { class: 'set-list' });
  const s = sheet({ title: 'Ayarlar', body, full: true });
  const groups = {};
  const group = (id, title) => { const g = h('section', { class: 'set-group', id: 'set-' + id }, h('h3', {}, title)); groups[id] = g; body.append(g); return g; };

  // Hesap ve Google Drive
  const acct = group('account', 'Hesap ve Google Drive');
  const fillAcct = async () => { const { accountSection } = await import('./account.js'); acct.replaceChildren(h('h3', {}, 'Hesap ve Google Drive'), await accountSection(app, fillAcct)); };
  fillAcct().catch(e => acct.append(h('p', { class: 'tiny' }, e.message)));

  // Genel
  const gen = group('general', 'Genel');
  gen.append(h('div', { class: 'lbl' }, 'Uygulama açılınca'),
    segmented(STARTUP, app.settings.startup || 'desk', v => app.setSetting('startup', v), { cls: 'scroll' }),
    h('div', { class: 'tiny' }, 'Her açılışta doğrudan seçtiğin yerden başlar. Çalışma masası: boş tuval hazır, fotoğrafı seç ya da sürükle. Ana ekrana her zaman sol üstteki ev düğmesiyle dönebilirsin.'),
    toggle('Uygulama yarıda kapanırsa açılışta kaldığım çalışmaya dön', app.settings.resume !== false, v => app.setSetting('resume', v), { id: 'set-resume' }),
    h('div', { class: 'tiny' }, 'Her işlem anında cihaza kaydedilir: pil biterse ya da uygulamayı kapatırsan son hali kaybolmaz, geri al geçmişi de kalır. Kaydet düğmesine basman gerekmez.'),
    toggle('Fotoğraf açılınca otomatik düzelt (Otomatik gücüyle, ör. %70)', app.settings.autoOnOpen !== false, v => app.setSetting('autoOnOpen', v)));

  // Görünüm
  const look = group('look', 'Görünüm');
  const acc = h('div', { class: 'swatches' }, ACCENTS.map(c => h('button', { class: 'swatch', type: 'button', style: { background: c, outline: app.settings.accent === c ? '2px solid #fff' : 'none' }, 'aria-label': 'Vurgu rengi ' + c, onclick: async e => { await app.setSetting('accent', c); [...acc.children].forEach(b => (b.style.outline = 'none')); e.currentTarget.style.outline = '2px solid #fff'; } })));
  look.append(h('div', { class: 'lbl' }, 'Araç çubuğu (telefon dik tutulunca)'), segmented([{ value: 'left', label: 'Solda' }, { value: 'bottom', label: 'Altta' }], app.settings.railSide === 'bottom' ? 'bottom' : 'left', v => app.setSetting('railSide', v)),
    h('div', { class: 'tiny' }, 'iPad ve yatay ekranda araçlar her zaman solda, katmanlar ve ayarlar sağda durur.'),
    h('div', { class: 'lbl' }, 'Vurgu rengi'), acc,
    h('div', { class: 'lbl' }, 'Arayüz büyüklüğü'),
    segmented([{ value: 0.92, label: 'Küçük' }, { value: 1, label: 'Normal' }, { value: 1.1, label: 'Büyük' }], app.settings.uiScale || 1, v => app.setSetting('uiScale', v), { cls: 'full' }),
    h('div', { class: 'lbl' }, 'Simge büyüklüğü'),
    segmented([{ value: 'sm', label: 'Küçük' }, { value: 'md', label: 'Normal' }, { value: 'lg', label: 'Büyük' }], app.settings.iconSize || 'md', v => app.setSetting('iconSize', v), { cls: 'full' }),
    h('div', { class: 'lbl' }, 'Panel saydamlığı'),
    segmented([{ value: 1, label: 'Opak' }, { value: 0.92, label: 'Hafif' }, { value: 0.82, label: 'Cam' }], app.settings.panelAlpha || 1, v => app.setSetting('panelAlpha', v), { cls: 'full' }));

  // Ana ekran düzeni
  const home = group('home', 'Ana ekran');
  const drawHome = () => {
    const ord = startOrder({ ...app.settings, startHidden: [] }), hidden = new Set(app.settings.startHidden || []);
    home.replaceChildren(h('h3', {}, 'Ana ekran'), h('div', { class: 'tiny' }, 'Hangi bölümler görünsün ve hangi sırayla. Yukarı okuyla öne al.'),
      ...ord.map((id, i) => { const sct = START_SECTIONS.find(x => x.id === id);
        return h('div', { class: 'row', 'data-home': id }, h('span', { class: 'grow' }, sct.label),
          i ? iconBtn('up', 'Yukarı al', async () => { const o = [...ord]; [o[i - 1], o[i]] = [o[i], o[i - 1]]; await app.setSetting('startOrder', o); drawHome(); }, 'sm') : h('span', { style: { width: '32px' } }),
          toggle('', !hidden.has(id), async v => { const hs = new Set(app.settings.startHidden || []); v ? hs.delete(id) : hs.add(id); await app.setSetting('startHidden', [...hs]); })); }));
  };
  drawHome();

  // Araç çubuğu
  const tb = group('toolbar', 'Araç çubuğu');
  const drawTools = () => {
    const list = toolOrder(app.settings);
    const save = (order, hidden) => app.setSetting('tools', { order, hidden });
    tb.replaceChildren(h('h3', {}, 'Araç çubuğu'), h('div', { class: 'tiny' }, 'Editörün altındaki araçlar. Sık kullandıklarını aç, kullanmadıklarını kapat, sırayı değiştir. Değişiklik bir sonraki açılan çalışmada görünür.'),
      ...list.map((t, i) => h('div', { class: 'row', 'data-tool': t.id }, icon(t.icon), h('span', { class: 'grow' }, t.label),
        i ? iconBtn('up', 'Yukarı al', async () => { const o = list.map(x => x.id); [o[i - 1], o[i]] = [o[i], o[i - 1]]; await save(o, list.filter(x => x.hidden).map(x => x.id)); drawTools(); }, 'sm') : h('span', { style: { width: '32px' } }),
        toggle('', !t.hidden, async v => { const hid = new Set(list.filter(x => x.hidden).map(x => x.id)); v ? hid.delete(t.id) : hid.add(t.id); await save(list.map(x => x.id), [...hid]); }))),
      btn('Varsayılana dön', async () => { await app.setSetting('tools', null); drawTools(); }, { cls: 'sm ghost' }));
  };
  drawTools();

  // Kısayollar
  const ks = group('keys', 'Klavye kısayolları');
  const drawKeys = () => {
    const over = app.settings.shortcuts || {};
    ks.replaceChildren(h('h3', {}, 'Klavye kısayolları'), h('div', { class: 'tiny' }, 'iPad klavyesi ya da bilgisayarda çalışır. "Değiştir"e dokunup yeni tuşa bas. ⌘ yerine Ctrl da olur.'),
      ...SHORTCUTS.map(sc => { const cur = over[sc.id] ?? sc.def;
        const b = btn(prettyKey(cur), () => {
          b.querySelector('span') ? (b.querySelector('span').textContent = 'Tuşa bas…') : (b.textContent = 'Tuşa bas…');
          const onk = async e => { e.preventDefault(); e.stopPropagation(); const k = keyName(e); if (!k) return; document.removeEventListener('keydown', onk, true);
            if (k === 'escape') return drawKeys();
            const clash = SHORTCUTS.find(x => x.id !== sc.id && (over[x.id] ?? x.def) === k);
            const next = { ...over, [sc.id]: k }; if (clash) next[clash.id] = '';
            await app.setSetting('shortcuts', next); if (clash) toast(`"${clash.label}" kısayolu boşaltıldı`); drawKeys(); };
          document.addEventListener('keydown', onk, true);
        }, { cls: 'sm kbd' });
        return h('div', { class: 'row', 'data-key': sc.id }, h('span', { class: 'grow' }, sc.label), b); }),
      btn('Varsayılana dön', async () => { await app.setSetting('shortcuts', {}); drawKeys(); }, { cls: 'sm ghost' }));
  };
  drawKeys();

  // Arayüz düzenlerim
  const lay = group('layouts', 'Arayüz düzenlerim');
  const drawLayouts = () => {
    const list = app.settings.layouts || [];
    lay.replaceChildren(h('h3', {}, 'Arayüz düzenlerim'), h('div', { class: 'tiny' }, 'Araç çubuğu, ana ekran, kısayollar ve görünümü bir isimle sakla; örnek: "Emlak düzenleme", "Hızlı mod". Tek dokunuşla geçiş yap.'),
      ...list.map(l => h('div', { class: 'row' }, h('b', { class: 'grow small' }, l.name),
        btn('Uygula', async () => { for (const k of LAYOUT_KEYS) if (k in l.values) app.settings[k] = l.values[k]; await app.setSetting('accent', app.settings.accent); toast(`"${l.name}" düzeni uygulandı`); s.close(); app.openSettings('layouts'); }, { cls: 'sm' }),
        iconBtn('trash', 'Sil', async () => { await app.setSetting('layouts', list.filter(x => x.id !== l.id)); drawLayouts(); }, 'sm'))),
      btn('Şu anki düzeni kaydet', async () => { const n = await (await import('./dom.js')).promptBox('Düzenin adı', 'Emlak düzenleme'); if (!n) return;
        const values = {}; for (const k of LAYOUT_KEYS) values[k] = app.settings[k] ?? null;
        await app.setSetting('layouts', [...list, { id: uid('lay'), name: n.slice(0, 40), values }]); drawLayouts(); toast('Düzen kaydedildi'); }, { icon: 'plus', cls: 'sm', id: 'set-layout-save' }));
  };
  drawLayouts();

  // Editör
  const edg = group('editor', 'Editör');
  edg.append(toggle('Instagram ölü alanlarını göster', app.settings.showZones !== false, v => app.setSetting('showZones', v)),
    toggle('Akıllı hizalama (mıknatıs)', app.settings.snap !== false, v => app.setSetting('snap', v)),
    h('div', { class: 'tiny' }, 'Sürüklerken Alt (⌥) tuşu mıknatısı geçici kapatır. Döndürürken 45° açılara kendiliğinden oturur.'));

  // Yardım: ilk kullanım ipuçları
  const hg = group('help', 'Yardım ve ipuçları');
  hg.append(toggle('İlk kullanım ipuçlarını göster', app.settings.hints !== false, v => app.setSetting('hints', v)),
    btn('İpuçlarını yeniden göster', async () => { const { resetHints } = await import('./hints.js'); await resetHints(); await app.setSetting('hints', true); toast('İpuçları yeniden görünecek', { kind: 'ok' }); }, { icon: 'help', cls: 'block', id: 'set-hints-reset' }),
    h('div', { class: 'tiny' }, 'Bir şeyi bulamazsan sağ üstteki büyüteç (Nerede bulurum?) her ekranda var: ne aradığını kendi kelimelerinle yaz.'));

  // Kütüphanem: yüklenen fontlar, atmosfer paketleri, ön ayarlar, efekt setleri
  const lib = group('library', 'Kütüphanem');
  const libRow = (label, sub, onDel) => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('b', { class: 'small' }, label), sub ? h('div', { class: 'tiny' }, sub) : null), iconBtn('trash', 'Sil', onDel, 'sm'));
  const drawLib = async () => {
    const fonts = (await kv.get('customFonts').catch(() => null)) || [];
    await loadCustomLuts(); const luts = customLuts();
    const presets = await listPresets(); const fx = await listFxSets();
    lib.replaceChildren(h('h3', {}, 'Kütüphanem'),
      h('div', { class: 'lbl' }, `Yüklediğin fontlar (${fonts.length})`),
      fonts.length ? fonts.map(f => libRow(f.family, 'Silince bu fontu kullanan yazılar benzer bir fonta döner', async () => { if (!(await confirmBox('Font silinsin mi?', f.family, { ok: 'Sil', danger: true }))) return; await kv.set('customFonts', fonts.filter(x => x.family !== f.family)); if (f.assetId) await store.del('assets', f.assetId).catch(() => {}); drawLib(); toast('Silindi. Uygulama yeniden açılınca listeden kalkar.'); })) : h('div', { class: 'tiny' }, 'Yok. Yazı panelindeki font listesinden "Font yükle" ile ekleyebilirsin.'),
      h('div', { class: 'lbl' }, `Atmosfer paketlerim (${luts.length})`),
      luts.length ? luts.map(l => libRow(l.label, '.cube dosyasından', async () => { const all = (await kv.get('customLuts')) || []; await kv.set('customLuts', all.filter(x => x.id !== l.id)); toast('Silindi. Uygulama yeniden açılınca listeden kalkar.'); lib.querySelectorAll('.row').forEach(r => { if (r.textContent.startsWith(l.label)) r.style.opacity = '.4'; }); })) : h('div', { class: 'tiny' }, 'Yok. Fotoğraf düzenleme › Atmosfer paketleri › .cube yükle.'),
      h('div', { class: 'lbl' }, `Ön ayarlarım (${presets.length})`),
      presets.length ? presets.map(p => libRow(p.name, 'Fotoğraf düzenleme ayarı', async () => { await store.del('presets', p.id); drawLib(); })) : h('div', { class: 'tiny' }, 'Yok.'),
      h('div', { class: 'lbl' }, `Efekt setlerim (${fx.length})`),
      fx.length ? fx.map(p => libRow(p.name, `${(p.effects || []).length} efekt`, async () => { await store.del('presets', p.id); drawLib(); })) : h('div', { class: 'tiny' }, 'Yok.'));
  };
  await drawLib();

  // Performans
  const perf = group('perf', 'Performans');
  perf.append(h('div', { class: 'tiny' }, 'Uygulama hız için hazırladığı ara görüntüleri bellekte tutar. Yavaşlarsa ya da cihaz ısınırsa temizleyebilirsin; çalışmaların etkilenmez.'),
    btn('Önbelleği temizle', async () => { clearFxCache(); try { (await import('../core/devcache.js')).clearDevCache?.(); } catch {} toast('Önbellek temizlendi'); }, { icon: 'restore', cls: 'sm', id: 'set-cache-clear' }),
    btn('Dışa aktarma ayarlarını sıfırla', async () => { await kv.del('exportLast').catch(() => {}); toast('Dışa aktarma ayarları varsayılana döndü'); }, { cls: 'sm ghost' }));

  // Tanıma modeli (cihaz içi, internetsiz)
  const aig = group('ai', 'Tanıma modeli');
  const aiBox = h('div', { class: 'col', id: 'set-ai-box' });
  aig.append(h('div', { class: 'tiny' }, 'Pencereyi, insanı, arabayı, eşyayı kenarlarıyla tanır: dokunarak seçme, nesne silme, arka plan kaldırma, yazıyı arkaya alma ve gece stüdyosu bununla çalışır. İçindeki güçlü ayırma motoru konuyu saç teline kadar arka plandan ayırır. Telefonda çalışır; fotoğrafların hiçbir yere gönderilmez. Bir kere iner, sonra internetsiz çalışır.'), aiBox,
    h('div', { class: 'row' }, h('span', { class: 'grow small' }, 'İlk açılışta kendiliğinden indir'), toggle('', app.settings.aiAuto !== false, v => app.setSetting('aiAuto', v))));
  let offAI = null;
  // son ayırmanın süresi (bu cihazda ölçülür): ekran kartında mı işlemcide mi çalıştığı da yazar
  const segLine = () => { const t = segStats(); return h('div', { class: 'tiny', id: 'set-seg-stat' }, t.runs ? `Son ayırma: ${(t.ms / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} sn (${t.backend === 'webgpu' ? 'ekran kartında' : 'işlemcide'}, ${t.size} piksel)` : 'Güçlü ayırma motoru hazır. İlk ayırmadan sonra bu cihazdaki süresi burada yazar.'); };
  const drawAI = st => {
    if (offAI && !body.isConnected) { offAI(); return; } // ayarlar kapandı
    const size = formatBytes(st.total || aiDownloadSize());
    const line = { ready: 'Hazır, internetsiz çalışıyor', downloading: `İniyor… %${Math.round((st.progress || 0) * 100)} (${formatBytes(st.bytes || 0)} / ${size})`, missing: st.base && !st.seg ? `Güçlü ayırma motoru eksik (${formatBytes(st.left || 0)} inecek)` : `Henüz inmedi (${size})`, error: 'İndirilemedi: ' + (st.error || ''), unsupported: 'Bu tarayıcı desteklemiyor', unknown: 'Bakılıyor…' }[st.status] || st.status;
    aiBox.replaceChildren(h('div', { class: 'row' }, icon(st.status === 'ready' ? 'check' : 'info'), h('span', { class: 'grow small', id: 'set-ai-status' }, line)),
      st.status === 'ready' ? segLine() : null,
      st.status === 'downloading' ? h('div', { class: 'meter' }, h('i', { style: { width: Math.round((st.progress || 0) * 100) + '%' } })) : null,
      st.status === 'missing' || st.status === 'error' ? btn('Şimdi indir', () => downloadAI().then(() => toast('Tanıma modeli hazır')).catch(e => toast('İndirilemedi: ' + (e.message || e), { kind: 'bad' })), { icon: 'download', cls: 'sm', id: 'set-ai-dl' }) : null,
      st.status === 'ready' ? btn('Modeli sil', async () => { if (!(await confirmBox('Tanıma modeli silinsin mi?', `${size} yer açılır. Dokunarak seçme ve tam şekilli pencere ışığı model tekrar inene kadar çalışmaz.`, { ok: 'Sil', danger: true }))) return; await deleteAI(); toast('Tanıma modeli silindi'); }, { cls: 'sm ghost', id: 'set-ai-del' }) : null);
  };
  offAI = onAI(drawAI); checkAI();

  // Depolama
  const st = group('storage', 'Depolama ve yedek');
  const info = await storageInfo();
  const pct = info.quota ? Math.min(100, (info.usage / info.quota) * 100) : 0;
  st.append(
    h('div', { class: 'row' }, h('span', { class: 'grow' }, 'Kullanılan alan'), h('b', {}, info.usage != null ? `${formatBytes(info.usage)} / ${formatBytes(info.quota)}` : 'bilinmiyor')),
    h('div', { class: 'meter' }, h('i', { style: { width: pct + '%' } })),
    h('div', { class: 'row' }, icon(info.persisted ? 'check' : 'info'), h('span', { class: 'grow small' }, storeMode === 'memory' ? 'Bu ortamda cihaz depolaması kapalı; sayfa kapanınca değişiklikler kaybolur.' : info.persisted ? 'Kalıcı depolama açık: tarayıcı çalışmalarını kendiliğinden silmez.' : 'Kalıcı depolama henüz açık değil. iPhone’da uygulamayı ana ekrana eklemek bunu sağlar.'),
      info.persisted ? null : btn('İste', async () => { const ok = await requestPersist(); toast(ok ? 'Kalıcı depolama açıldı' : 'Tarayıcı şimdilik izin vermedi; ana ekrana ekleyip tekrar dene'); }, { cls: 'sm' })),
    h('div', { class: 'tiny' }, 'Yedek dosyası bütün çalışmalarını, fotoğraflarını, fontlarını ve ayarlarını tek dosyada toplar. iCloud Drive’a kaydedersen cihaz değişse de kaybolmaz.'),
    h('div', { class: 'btnrow' }, btn('Yedek al', () => exportBackup(), { icon: 'backup', id: 'cmd-backup' }), btn('Yedekten geri yükle', () => importBackup(app, s), { icon: 'restore' })));

  // Silinenler
  const tr = group('trash', 'Silinenler');
  const trashed = await listProjects({ trashed: true }).catch(() => []);
  if (!trashed.length) tr.append(h('div', { class: 'tiny' }, 'Silinen çalışma yok.'));
  for (const p of trashed) {
    const row = h('div', { class: 'row' }, h('div', { class: 'lth', style: { width: '44px', height: '44px', background: `#222 url("${p.thumb || ''}") center/contain no-repeat` } }),
      h('div', { class: 'grow' }, h('b', { class: 'small' }, p.name), h('div', { class: 'tiny' }, 'Silinme: ' + formatDateTR(p.trashedAt))),
      btn('Geri getir', async () => { await restoreProject(p.id); row.remove(); toast('Geri getirildi'); }, { cls: 'sm' }),
      btn('Kalıcı sil', async () => { if (!(await confirmBox('Kalıcı olarak silinsin mi?', 'Bu işlem geri alınamaz. Fotoğraflar başka çalışmada kullanılmıyorsa onlar da silinir.', { ok: 'Kalıcı sil', danger: true }))) return; await deleteProject(p.id); row.remove(); }, { cls: 'sm danger' }));
    tr.append(row);
  }

  // Hakkında
  const ab = group('about', 'Hakkında');
  const errs = (await kv.get('errors').catch(() => null)) || [];
  const consent = await kv.get('consent').catch(() => null);
  ab.append(
    h('div', { class: 'row' }, h('img', { src: 'icons/icon-192.png', alt: '', style: { width: '44px', height: '44px', borderRadius: '11px' } }), h('div', { class: 'grow' }, h('b', {}, 'Layerline ' + VERSION), h('div', { class: 'tiny' }, 'Kişisel kullanım için fotoğraf düzenleme ve Instagram tasarım uygulaması'))),
    btn('Kullanım onay metnini oku', () => app.showConsent(true), { icon: 'info', cls: 'block' }),
    h('div', { class: 'tiny' }, consent ? `Onay: ${formatDateTR(consent.at)} (metin sürümü ${consent.version})` : `Metin sürümü ${CONSENT_VERSION}`),
    h('h3', { style: { marginTop: '8px' } }, 'Yenilikler'), changelogList(3));
  // Güncelleme
  const updRow = h('div', { class: 'col' });
  ab.append(h('h3', { style: { marginTop: '8px' } }, 'Güncelleme'), updRow);
  if (!upd.supported) updRow.append(h('div', { class: 'tiny' }, 'Güncelleme ve internetsiz çalışma, uygulama kendi adresinden açıldığında etkin olur.'));
  else {
    updRow.append(btn('Güncellemeleri denetle', async () => { const r = await checkNow(); toast(r === 'found' ? 'Yeni sürüm iniyor; hazır olunca üstte düğme çıkacak' : 'En güncel sürümü kullanıyorsun'); }, { icon: 'restore', cls: 'block' }));
    const vs = await listVersions();
    if (vs.length > 1 || vs.some(v => v.pinned)) {
      updRow.append(h('div', { class: 'tiny' }, 'Yeni sürümde sorun çıkarsa önceki sürüme dönebilirsin. Çalışmaların etkilenmez.'));
      for (const v of vs) updRow.append(h('div', { class: 'row' }, h('span', { class: 'grow small' }, `Sürüm ${v.version}` + (v.pinned ? ' (şu an bu kullanılıyor)' : '')), v.pinned ? btn('En yeniye dön', () => pinVersion(null), { cls: 'sm' }) : btn('Bu sürümü kullan', () => pinVersion(v.cache), { cls: 'sm' })));
    }
  }
  // Lisanslar
  const lic = h('div', {});
  const byLic = {};
  for (const f of fontState.list.filter(f => !f.custom)) (byLic[f.license] = byLic[f.license] || []).push(f);
  lic.append(h('div', { class: 'tiny' }, `${fontState.list.filter(f => !f.custom).length} hazır font, hepsi ücretsiz ve ticari kullanıma açık lisanslıdır. Uygulamaya gömülüdür, internet gerektirmez.`));
  for (const [l, fs] of Object.entries(byLic)) {
    lic.append(h('h4', { style: { margin: '10px 0 4px', fontSize: '.8em', color: 'var(--tx2)' } }, `${l} (${fs.length})`));
    for (const f of fs) lic.append(h('div', { class: 'license' }, h('span', {}, f.family), h('span', { class: 'tiny' }, f.replaces ? `${f.replaces} yerine` : ''), h('small', {}, f.copyright || '')));
  }
  lic.append(h('div', { class: 'license' }, h('span', {}, 'Arayüz ikonları'), h('span', {}), h('small', {}, 'Layerline için çizildi.')));
  lic.append(h('div', { class: 'license' }, h('span', {}, 'Ayırma modeli (IS-Net)'), h('span', { class: 'tiny' }, 'Apache 2.0'), h('small', {}, 'Xuebin Qin ve ark., DIS. Layerline için 8 bite sıkıştırıldı.')));
  lic.append(h('div', { class: 'license' }, h('span', {}, 'ONNX Runtime Web'), h('span', { class: 'tiny' }, 'MIT'), h('small', {}, 'Microsoft Corporation.')));
  lic.append(h('div', { class: 'license' }, h('span', {}, 'Tanıma modeli (MediaPipe)'), h('span', { class: 'tiny' }, 'Apache 2.0'), h('small', {}, 'Google LLC. Magic Touch, EfficientDet-Lite0, Selfie Segmenter.')));
  ab.append(h('h3', { style: { marginTop: '8px' } }, 'Lisanslar'), lic);
  if (errs.length) ab.append(h('h3', { style: { marginTop: '8px' } }, 'Hata kaydı'), h('div', { class: 'tiny' }, `${errs.length} kayıt. Bir sorun yaşarsan bunu bana iletebilirsin.`),
    btn('Hata kaydını kopyala', async () => { try { await navigator.clipboard.writeText(errs.map(e => `${new Date(e.at).toISOString()} v${e.v} ${e.msg}`).join('\n')); toast('Kopyalandı'); } catch { toast('Kopyalanamadı', { kind: 'bad' }); } }, { cls: 'sm' }));

  if (section && groups[section]) setTimeout(() => { groups[section].scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(groups[section]); }, 300);
}

// ---------- Yedek dosyası (.layerline) ----------
// Biçim: "LAYERLINE1\n" + 10 haneli başlık uzunluğu + JSON başlık + art arda dosyalar
async function exportBackup() {
  toast('Yedek hazırlanıyor…', { ms: 1500 });
  const blob = await buildBackup();
  await shareOrDownload([new File([blob], backupName('all'), { type: 'application/octet-stream' })], { title: 'Layerline yedeği' });
  await kv.set('lastBackup', Date.now()).catch(() => {});
}

export async function importBackupFile(app, f, onDone) {
  try {
    const un = await unpackBackup(f);
    const sm = await summarizeBackup(un.head);
    const ok = await confirmBox('Yedek geri yüklensin mi?', `${sm.projects} çalışma, ${sm.assets} dosya. ${sm.clash ? `${sm.clash} çalışma zaten var; yedekteki haliyle değiştirilecek. ` : ''}Mevcut diğer çalışmaların silinmez.`, { ok: 'Geri yükle' });
    if (!ok) return false;
    await restoreBackup(un);
    toast('Yedek geri yüklendi', { kind: 'ok' });
    onDone?.();
    return true;
  } catch (e) { toast(e.message || 'Yedek okunamadı', { kind: 'bad' }); return false; }
}

async function importBackup(app, s) {
  const [f] = await pickFiles({ accept: '.layerline,application/octet-stream,*/*' });
  if (!f) return;
  await importBackupFile(app, f, () => { s.close(); app.openStart(); });
}
