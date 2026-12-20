// Photoshop'a / Illustrator'a gönder: Drive › Layerline › Müşteri › Projeler › Proje adı klasörüne katmanlı dosya,
// önizleme, Layerline dosyası, özgün görseller ve Oku beni. Drive bağlı değilse aynı klasör zip olarak iner
// (iPhone/iPad'de paylaş menüsü: AirDrop, Dosyalar…). Uygulama içinde çalışmak aynen sürer.
import { h, btn, toast, sheet } from './dom.js';
import { shareOrDownload } from './share.js';
import { makeZip } from '../core/zip.js';
import { renderToCanvas } from '../core/render.js';
import { getAsset } from '../core/store.js';
import { getClient } from '../core/clients.js';
import { fullResAssets } from './assets.js';
import { TARGETS, IMG_DIR, README, safeName, folderParts, nextVersion, versionName, imageFiles, plan, readme } from '../core/handoff.js';
import { buildProjectFiles } from './projectexport.js';

const kvKey = id => 'handoffV:' + id;
const memo = { get: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

// Dosyaları üret: [{ name, mime, data (Uint8Array|Blob), dir? , role, assetId? }]
export async function buildHandoff(doc, target, { version = 1, folder = [], onProgress = () => {} } = {}) {
  const t = TARGETS[target], base = safeName(doc.name), out = [], notes = [];
  for (const m of t.main) {
    const r = await buildProjectFiles(doc, m.ext, { onProgress });
    notes.push(...r.notes);
    out.push({ name: versionName(base, version, m.ext), mime: m.mime, data: r.files[0].data, role: 'main' });
  }
  onProgress('Önizleme…');
  const assets = await fullResAssets(doc, 1);
  const c = renderToCanvas(doc, assets, doc.w);
  const png = await new Promise(res => c.toBlob(res, 'image/png'));
  out.push({ name: versionName(base, version, 'png'), mime: 'image/png', data: png, role: 'main' });
  try {
    const { buildBackup } = await import('../core/backup.js');
    out.push({ name: versionName(base, version, 'layerline'), mime: 'application/octet-stream', data: await buildBackup({ projectIds: [doc.id] }), role: 'main' });
  } catch { /* kaydedilmemiş çalışma: Layerline dosyası olmadan */ }
  onProgress('Görseller…');
  const recs = new Map();
  for (const L of doc.layers) if (L.assetId && !recs.has(L.assetId)) { const r = await getAsset(L.assetId).catch(() => null); if (r) recs.set(L.assetId, r); }
  const images = imageFiles(doc, recs);
  for (const im of images) out.push({ name: im.name, mime: im.mime, data: recs.get(im.assetId).blob, dir: IMG_DIR, role: 'image', assetId: im.assetId });
  out.push({ name: README, mime: 'text/plain', data: new TextEncoder().encode(readme(doc, target, { version, images, folder, notes })), role: 'readme' });
  return { files: out, notes, images };
}

const bytesOf = async d => (d instanceof Uint8Array ? d : new Uint8Array(await d.arrayBuffer()));
const blobOf = (d, mime) => (d instanceof Blob ? d : new Blob([d], { type: mime }));

// Drive'a gönder: aynı klasör, sürüm numarası, görseller bir kez
export async function sendToDrive(doc, target, clientName, { onProgress = () => {} } = {}) {
  const D = await import('../cloud/drive.js');
  const parts = folderParts(clientName, doc.name), base = safeName(doc.name);
  onProgress('Drive klasörü hazırlanıyor…');
  const folderId = await D.ensurePath(parts);
  const kids = await D.driveChildren(folderId);
  const version = nextVersion(kids.map(f => f.name), base);
  const r = await buildHandoff(doc, target, { version, folder: parts, onProgress });
  let imgFolder = null, imgKids = [];
  if (r.images.length) { imgFolder = await D.ensurePath([...parts, IMG_DIR]); imgKids = await D.driveChildren(imgFolder); }
  const props = { scope: 'handoff', projectId: String(doc.id || ''), target, version: String(version) };
  const todo = r.files.filter(f => f.role !== 'image' || !imgKids.some(k => k.appProperties?.assetId === f.assetId));
  let i = 0, skipped = r.files.length - todo.length;
  for (const f of todo) {
    onProgress(`Yükleniyor ${++i}/${todo.length}: ${f.name}`);
    if (f.role === 'image') {
      const taken = imgKids.some(k => k.name === f.name);
      const name = taken ? f.name.replace(/(\.[^.]+)$/, ` ${String(f.assetId).slice(-4)}$1`) : f.name;
      await D.driveUploadResumable(blobOf(f.data, f.mime), name, f.mime, imgFolder, { props: { scope: 'handoff-image', assetId: f.assetId, projectId: props.projectId } });
    } else if (f.role === 'readme') {
      const ex = kids.find(k => k.name === README);
      await D.driveUploadResumable(blobOf(f.data, f.mime), README, f.mime, folderId, { props: { scope: 'handoff-readme', projectId: props.projectId }, existingId: ex?.id || null });
    } else await D.driveUploadResumable(blobOf(f.data, f.mime), f.name, f.mime, folderId, { props });
  }
  memo.set(kvKey(doc.id), version);
  return { version, parts, folderId, link: await D.driveFolderLink(folderId), uploaded: todo.length, skipped, notes: r.notes };
}

// Drive yoksa: aynı klasör yapısı tek zip
export async function handoffZip(doc, target, clientName, { onProgress = () => {} } = {}) {
  const parts = folderParts(clientName, doc.name), base = safeName(doc.name);
  const version = (memo.get(kvKey(doc.id)) || 0) + 1;
  const r = await buildHandoff(doc, target, { version, folder: parts, onProgress });
  const entries = [];
  for (const f of r.files) entries.push({ name: `${base}/${f.dir ? f.dir + '/' : ''}${f.name}`, data: await bytesOf(f.data) });
  memo.set(kvKey(doc.id), version);
  return { file: new File([makeZip(entries)], `${base} v${version} (${TARGETS[target].app}).zip`, { type: 'application/zip' }), version, notes: r.notes };
}

export async function openHandoff(ed, target = 'ps', { doc = ed?.doc } = {}) {
  if (!doc) return toast('Önce bir çalışma aç');
  ed?.api?.flush?.();
  const t = TARGETS[target];
  const client = doc.clientId ? await getClient(doc.clientId).catch(() => null) : null;
  const D = await import('../cloud/drive.js').catch(() => null);
  const configured = !!D && (await import('../cloud/auth.js').then(m => m.driveConfigured()).catch(() => false));
  let connected = configured && (await D.driveConnected().catch(() => false));
  const parts = folderParts(client?.name, doc.name);
  const recs = new Map();
  for (const L of doc.layers) if (L.assetId && !recs.has(L.assetId)) { const r = await getAsset(L.assetId).catch(() => null); if (r) recs.set(L.assetId, r); }
  const images = imageFiles(doc, recs);
  const guessV = (memo.get(kvKey(doc.id)) || 0) + 1;

  const status = h('p', { class: 'tiny', id: 'ho-status' });
  const where = h('p', { class: 'ho-where', id: 'ho-where' });
  const list = h('div', { class: 'ho-list', id: 'ho-list' });
  const drawPlan = () => {
    where.textContent = connected ? 'Google Drive › Layerline › ' + parts.join(' › ') : 'Bu cihaza zip olarak (içinde aynı klasör)';
    list.replaceChildren(...plan(doc, target, { version: guessV, images }).map(p => h('div', { class: 'ho-row' }, h('b', {}, p.name), h('small', {}, p.what))));
  };
  const busy = on => { [goDrive, goZip, connectB].forEach(b => b && (b.disabled = on)); };
  const done = h('div', { class: 'col', id: 'ho-done', hidden: true });

  const goDrive = btn(`${t.app}’a gönder (Drive)`, async () => {
    busy(true);
    try {
      const r = await sendToDrive(doc, target, client?.name, { onProgress: x => { status.textContent = x; } });
      status.textContent = '';
      done.hidden = false;
      done.replaceChildren(
        h('p', {}, `Gönderildi: sürüm ${r.version}. ${r.skipped ? r.skipped + ' görsel zaten klasördeydi, tekrar yüklenmedi.' : ''}`),
        h('p', { class: 'tiny' }, 'Bilgisayarda Google Drive masaüstü kuruluysa klasör birkaç dakika içinde gelir: Layerline › ' + r.parts.join(' › ') + '.'),
        btn('Drive’da klasörü aç', () => window.open(r.link, '_blank', 'noopener'), { icon: 'folder', cls: 'block', id: 'ho-open' }));
      if (r.notes.length) toast('Bazı efektler resim katmanı olarak gitti (cam, bulanıklık, 3D gibi)', { ms: 3600 });
    } catch (e) { status.textContent = 'Gönderilemedi: ' + (e?.message || e); }
    busy(false);
  }, { icon: 'cloud', cls: 'primary block', id: 'ho-drive' });

  const connectB = configured ? btn('Google Drive’ı bağla', async () => {
    busy(true);
    try { await D.driveToken({}); connected = await D.driveConnected(); drawPlan(); sync(); } catch (e) { status.textContent = e?.message || String(e); }
    busy(false);
  }, { icon: 'cloud', cls: 'primary block', id: 'ho-connect' }) : null;

  const goZip = btn(connected ? 'Drive yerine zip olarak indir' : 'Zip olarak indir / paylaş', async () => {
    busy(true);
    try {
      const r = await handoffZip(doc, target, client?.name, { onProgress: x => { status.textContent = x; } });
      status.textContent = '';
      await shareOrDownload([r.file], { title: doc.name });
    } catch (e) { status.textContent = 'Hazırlanamadı: ' + (e?.message || e); }
    busy(false);
  }, { icon: 'share', cls: 'block', id: 'ho-zip' });

  const sync = () => {
    const show = (el, on) => { if (el) el.style.display = on ? '' : 'none'; };
    show(goDrive, connected); show(connectB, !connected);
    goZip.querySelector('span').textContent = connected ? 'Drive yerine zip olarak indir' : 'Zip olarak indir / paylaş';
  };
  drawPlan(); sync();
  return sheet({ title: `${t.app}’a gönder`, body: h('div', { class: 'col', id: 'ho' },
    h('p', { class: 'tiny' }, target === 'ps'
      ? 'Bilgisayarda Photoshop’ta katman katman, kaldığın yerden devam etmek için. Uygulamadaki çalışman olduğu gibi kalır.'
      : 'Bilgisayarda Illustrator’da katmanlar adıyla, yazılar düzenlenebilir devam etmek için. Uygulamadaki çalışman olduğu gibi kalır.'),
    h('h4', {}, 'Nereye'), where,
    h('h4', {}, 'Giden dosyalar'), list,
    h('p', { class: 'tiny muted' }, 'Aynı projeyi tekrar gönderince aynı klasöre yeni sürüm numarasıyla eklenir, eskiler silinmez.'),
    goDrive, connectB, goZip, status, done,
    !configured ? h('p', { class: 'tiny' }, 'Google Drive bağlantısı bu uygulamada kurulmamış; zip olarak indirebilirsin.') : null) });
}
