// Google Drive: çalışmayı ya da tüm yedeği kullanıcının kendi Drive'ına kaydeder, oradan açar.
// İzin: yalnız "drive.file" — uygulama sadece kendi oluşturduğu dosyaları görür, Drive'daki
// diğer dosyalarına dokunamaz. Giriş Google'ın kendi penceresiyle olur (Google Identity Services).
import { cloudConfig } from './auth.js';
import { kv } from '../core/store.js';
import { DRIVE_BLOCKED_HELP } from './setup.js';

const GIS = 'https://accounts.google.com/gsi/client';
const API = 'https://www.googleapis.com/drive/v3/';
const UP = 'https://www.googleapis.com/upload/drive/v3/files';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const FOLDER_NAME = 'Layerline';
// Google "erişim engellendi / uygulama test aşamasında" derse: izin ekranı Test modunda kalmıştır
export { DRIVE_BLOCKED_HELP };
export function driveDeniedText(code) {
  if (code === 'access_denied') return 'Google, Drive iznini vermedi. ' + DRIVE_BLOCKED_HELP;
  if (code === 'scope') return 'Drive izni verilmedi. Google ekranında Drive kutusunu işaretleyip tekrar dene.';
  if (code === 'state') return 'Google’dan dönüş eşleşmedi. Drive’a bir kez daha dokun.';
  return 'Google Drive bağlanamadı (' + code + '). Tekrar dene.';
}
const MIME = 'application/octet-stream';

let gisP = null, tok = null;
function loadGIS() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisP) return gisP;
  gisP = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = GIS; s.async = true; s.onload = () => res(); s.onerror = () => { gisP = null; rej(new Error('Google girişi yüklenemedi. İnternet bağlantını kontrol et.')); };
    document.head.append(s);
  });
  return gisP;
}

// Ana ekrana eklenmiş uygulamada (iPhone) açılır pencere güvenilir değil: aynı pencerede Google'a gidip dönülür.
export const isStandalone = () => !!(navigator.standalone || window.matchMedia?.('(display-mode: standalone)').matches);
export function redirectUri() { return location.origin + location.pathname.replace(/[^/]*$/, ''); }

export function authUrl({ clientId, state, hint = '', redirect = redirectUri() }) {
  const p = new URLSearchParams({ client_id: clientId, redirect_uri: redirect, response_type: 'token', scope: DRIVE_SCOPE, include_granted_scopes: 'true', state, prompt: '' });
  if (hint) p.set('login_hint', hint);
  if (!p.get('prompt')) p.delete('prompt');
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + p.toString();
}
// Google'dan dönüşte adres çubuğundaki #access_token'ı al (açılışta çağrılır)
export function parseRedirect(hash, expectedState) {
  const h = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  if (!h.get('access_token') && !h.get('error')) return null;
  if (!expectedState || h.get('state') !== expectedState) return { error: 'state' };
  if (h.get('error')) return { error: h.get('error') };
  const scopes = (h.get('scope') || '').split(/\s+/);
  if (!scopes.includes(DRIVE_SCOPE)) return { error: 'scope' };
  return { access: h.get('access_token'), exp: Date.now() + (Number(h.get('expires_in') || 3600) - 120) * 1000 };
}
export async function handleDriveRedirect() {
  if (!/access_token=|error=/.test(location.hash) || /(^|[#&])state=lg-/.test(location.hash)) return null;
  const st = localStorage.getItem('ll.driveState');
  const r = parseRedirect(location.hash, st);
  localStorage.removeItem('ll.driveState');
  history.replaceState(null, '', location.pathname + location.search);
  if (!r) return null;
  if (r.access) { tok = r; await kv.set('driveTok', r).catch(() => {}); await kv.set('driveGranted', Date.now()).catch(() => {}); }
  return r;
}

// Erişim anahtarı (1 saat). İlk seferde Google'ın kendi ekranı açılır.
export async function driveToken({ interactive = true, hint = '' } = {}) {
  if (tok && tok.exp > Date.now()) return tok.access;
  const saved = await kv.get('driveTok').catch(() => null);
  if (saved && saved.exp > Date.now()) { tok = saved; return tok.access; }
  const clientId = cloudConfig().google.clientId;
  if (!clientId) throw new Error('Google Drive bağlantısı henüz kurulmadı (Ayarlar › Hesap › Kurulum).');
  if (!interactive) throw new Error('Drive bağlı değil');
  if (isStandalone()) {
    const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('ll.driveState', state);
    location.assign(authUrl({ clientId, state, hint }));
    return new Promise(() => {}); // sayfa Google'a gidiyor
  }
  await loadGIS();
  const granted = await kv.get('driveGranted').catch(() => null);
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId, scope: DRIVE_SCOPE, login_hint: hint || undefined,
      callback: r => {
        if (r.error) return reject(new Error(driveDeniedText(r.error)));
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(r, DRIVE_SCOPE)) return reject(new Error('Drive izni verilmedi. Google penceresinde Drive kutusunu işaretle.'));
        tok = { access: r.access_token, exp: Date.now() + (Number(r.expires_in || 3600) - 120) * 1000 };
        kv.set('driveTok', tok).catch(() => {}); kv.set('driveGranted', Date.now()).catch(() => {});
        resolve(tok.access);
      },
      error_callback: e => reject(new Error(e?.type === 'popup_closed' ? 'Google penceresi kapatıldı.' : e?.type === 'popup_failed_to_open' ? 'Google penceresi açılamadı. Tarayıcının açılır pencere engelini kaldır.' : 'Google girişi tamamlanmadı.')),
    });
    client.requestAccessToken({ prompt: granted ? '' : 'consent' });
  });
}
export function driveSignOut() {
  if (tok && window.google?.accounts?.oauth2) try { window.google.accounts.oauth2.revoke(tok.access, () => {}); } catch {}
  tok = null; kv.del('driveTok').catch(() => {}); return kv.del('driveGranted').catch(() => {});
}
export const driveConnected = async () => !!(await kv.get('driveGranted').catch(() => null));

async function call(path, { method = 'GET', body, headers = {}, raw = false, base = API } = {}) {
  const access = await driveToken();
  let r;
  try { r = await fetch(base + path, { method, body, headers: { Authorization: 'Bearer ' + access, ...headers } }); }
  catch { throw new Error('İnternet bağlantısı yok.'); }
  if (r.status === 401) { tok = null; kv.del('driveTok').catch(() => {}); throw new Error('Google oturumu yenilenmeli. Tekrar dene.'); }
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(driveError(r.status, j?.error?.message)); }
  return raw ? r : r.status === 204 ? null : r.json();
}
export function driveError(status, msg = '') {
  if (status === 403 && /quota|storage/i.test(msg)) return 'Drive’da yer kalmadı.';
  if (status === 403 && /has not been used|disabled/i.test(msg)) return 'Google Drive API açılmamış (kurulum adımı 5).';
  if (status === 404) return 'Dosya Drive’da bulunamadı.';
  return 'Drive hatası (' + status + ')' + (msg ? ': ' + msg : '');
}

// Drive sorgusu için tırnak kaçışı
export const q = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

export async function ensureFolder() {
  const saved = await kv.get('driveFolder').catch(() => null);
  if (saved) {
    const f = await call(`files/${saved}?fields=id,trashed`).catch(() => null);
    if (f && !f.trashed) return saved;
  }
  const found = await call(`files?q=${encodeURIComponent(`name='${q(FOLDER_NAME)}' and mimeType='application/vnd.google-apps.folder' and trashed=false`)}&fields=files(id)&spaces=drive`);
  let id = found.files?.[0]?.id;
  if (!id) id = (await call('files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }) })).id;
  await kv.set('driveFolder', id).catch(() => {});
  return id;
}

// Dosyayı yükle (aynı projeye ait dosya varsa üstüne yazar: sürüm Drive'da saklanır)
export async function driveUpload(blob, name, { projectId = '', scope = 'projects', onProgress } = {}) {
  const folder = await ensureFolder();
  let existing = null;
  if (projectId) {
    const r = await call(`files?q=${encodeURIComponent(`'${q(folder)}' in parents and trashed=false and appProperties has { key='projectId' and value='${q(projectId)}' }`)}&fields=files(id)`);
    existing = r.files?.[0]?.id || null;
  }
  const meta = { name, mimeType: MIME, appProperties: { app: 'layerline', scope, ...(projectId ? { projectId } : {}) }, ...(existing ? {} : { parents: [folder] }) };
  const access = await driveToken();
  const start = await fetch(`${UP}${existing ? '/' + existing : ''}?uploadType=resumable&fields=id,name,size,modifiedTime`, {
    method: existing ? 'PATCH' : 'POST',
    headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': MIME, 'X-Upload-Content-Length': String(blob.size) },
    body: JSON.stringify(meta),
  }).catch(() => null);
  if (!start || !start.ok) throw new Error(driveError(start?.status || 0, (await start?.json().catch(() => ({})))?.error?.message));
  const loc = start.headers.get('Location');
  if (!loc) throw new Error('Drive yükleme adresi vermedi.');
  const res = await new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PUT', loc); x.setRequestHeader('Content-Type', MIME);
    x.upload.onprogress = e => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve(JSON.parse(x.responseText || '{}')) : reject(new Error(driveError(x.status))));
    x.onerror = () => reject(new Error('Yükleme yarıda kesildi. İnternet bağlantını kontrol et.'));
    x.send(blob);
  });
  return { ...res, updated: !!existing };
}

export async function driveList() {
  const folder = await ensureFolder();
  const r = await call(`files?q=${encodeURIComponent(`'${q(folder)}' in parents and trashed=false`)}&orderBy=modifiedTime desc&pageSize=100&fields=files(id,name,size,modifiedTime,appProperties)`);
  return (r.files || []).filter(f => /\.layerline$/i.test(f.name) || f.appProperties?.app === 'layerline');
}
export async function driveDownload(id, onProgress) {
  const r = await call(`files/${encodeURIComponent(id)}?alt=media`, { raw: true });
  const total = Number(r.headers.get('Content-Length')) || 0;
  if (!r.body || !total || !onProgress) return r.blob();
  const reader = r.body.getReader(), chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onProgress(got / total); }
  return new Blob(chunks, { type: MIME });
}
export async function driveTrash(id) { return call(`files/${encodeURIComponent(id)}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }); }

// --- Çıktı klasörü: Layerline/<Müşteri>/<YYYY-AA> ---
export function exportFolderParts(clientName = '', date = new Date()) {
  const c = String(clientName || '').replace(/[\\/]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Genel';
  const ay = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  return [c, ay];
}
const FOLDER_MIME = 'application/vnd.google-apps.folder';
async function childFolder(parent, name) {
  const found = await call(`files?q=${encodeURIComponent(`'${q(parent)}' in parents and name='${q(name)}' and mimeType='${FOLDER_MIME}' and trashed=false`)}&fields=files(id)`);
  const id = found.files?.[0]?.id;
  if (id) return id;
  return (await call('files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parent] }) })).id;
}
// Kök Layerline klasörünün altında alt klasörleri bulur, yoksa açar (kimliği önbellekte tutar)
export async function ensurePath(parts) {
  let id = await ensureFolder();
  const key = 'drivePath:' + parts.join('/');
  const cached = await kv.get(key).catch(() => null);
  if (cached) {
    const f = await call(`files/${cached}?fields=id,trashed`).catch(() => null);
    if (f && !f.trashed) return cached;
  }
  for (const p of parts) id = await childFolder(id, p);
  await kv.set(key, id).catch(() => {});
  return id;
}
// Görsel dosyasını (JPG/PNG) verilen klasöre yükler
export async function driveUploadFile(blob, name, mime, parentId) {
  const access = await driveToken();
  const boundary = 'll' + Math.random().toString(36).slice(2);
  const meta = { name, mimeType: mime, parents: [parentId], appProperties: { app: 'layerline', scope: 'export' } };
  const body = new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`, blob, `\r\n--${boundary}--`]);
  const r = await fetch(`${UP}?uploadType=multipart&fields=id,name`, { method: 'POST', headers: { Authorization: 'Bearer ' + access, 'Content-Type': `multipart/related; boundary=${boundary}` }, body }).catch(() => null);
  if (!r || !r.ok) throw new Error(driveError(r?.status || 0, (await r?.json().catch(() => ({})))?.error?.message));
  return r.json();
}
export async function driveUploadExports(files, clientName, onProgress) {
  const parts = exportFolderParts(clientName);
  const parent = await ensurePath(parts);
  for (let i = 0; i < files.length; i++) { await driveUploadFile(files[i], files[i].name, files[i].type || 'image/jpeg', parent); onProgress?.((i + 1) / files.length); }
  return parts.join(' / ');
}

// --- Photoshop'a / Illustrator'a gönder: Layerline/<Müşteri>/Projeler/<Proje> ---
// Bir klasördeki dosyalar (yalnız uygulamanın kendi açtıkları görünür: drive.file izni)
export async function driveChildren(parentId) {
  const r = await call(`files?q=${encodeURIComponent(`'${q(parentId)}' in parents and trashed=false`)}&pageSize=1000&fields=files(id,name,mimeType,appProperties)`);
  return r.files || [];
}
// Büyük dosya da olabilir (PSD): parça parça (resumable) yükleme; existingId verilirse o dosyanın yeni sürümü olur
export async function driveUploadResumable(blob, name, mime, parentId, { props = {}, existingId = null, onProgress } = {}) {
  const access = await driveToken();
  const meta = { name, mimeType: mime, appProperties: { app: 'layerline', ...props }, ...(existingId ? {} : { parents: [parentId] }) };
  const start = await fetch(`${UP}${existingId ? '/' + existingId : ''}?uploadType=resumable&fields=id,name`, {
    method: existingId ? 'PATCH' : 'POST',
    headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(blob.size) },
    body: JSON.stringify(meta),
  }).catch(() => null);
  if (!start || !start.ok) throw new Error(driveError(start?.status || 0, (await start?.json().catch(() => ({})))?.error?.message));
  const loc = start.headers.get('Location');
  if (!loc) throw new Error('Drive yükleme adresi vermedi.');
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PUT', loc); x.setRequestHeader('Content-Type', mime);
    x.upload.onprogress = e => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve(JSON.parse(x.responseText || '{}')) : reject(new Error(driveError(x.status))));
    x.onerror = () => reject(new Error('Yükleme yarıda kesildi. İnternet bağlantını kontrol et.'));
    x.send(blob);
  });
}
export async function driveFolderLink(id) { return `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`; }
