// Hesap sistemi: Firebase Authentication REST API (SDK yok, ücretsiz katman).
// Kayıt → onay e-postası → onaylı e-postayla giriş. Oturum cihazda saklanır; bir kez onaylı giriş
// yapıldıktan sonra internetsiz de çalışır. Cihazdaki çalışmalar hesaba taşınmaz, yerinde kalır.
import { CLOUD } from './config.js';
import { kv } from '../core/store.js';
import { newHandoffKeys, sealFor, openSealed, statePub, putBox, takeBox, relayState, boxId, HANDOFF_TTL } from './handoff.js';

const IDT = 'https://identitytoolkit.googleapis.com/v1/';
const STS = 'https://securetoken.googleapis.com/v1/token';

let override = null; // Ayarlar'dan yapıştırılan yapılandırma (deneme için)
export async function loadCloudConfig() {
  override = (await kv.get('cloudConfig').catch(() => null)) || null;
  return cloudConfig();
}
export function cloudConfig() {
  const o = override || {};
  const pick = (a, b) => (String(a || '').trim() ? String(a).trim() : String(b || '').trim());
  return {
    firebase: { apiKey: pick(CLOUD.firebase.apiKey, o.firebase?.apiKey), authDomain: pick(CLOUD.firebase.authDomain, o.firebase?.authDomain), projectId: pick(CLOUD.firebase.projectId, o.firebase?.projectId) },
    google: { clientId: pick(CLOUD.google.clientId, o.google?.clientId) },
  };
}
export const authConfigured = () => !!cloudConfig().firebase.apiKey;
export const driveConfigured = () => !!cloudConfig().google.clientId;

// Firebase'in "web uygulaması yapılandırması" metnini (JS nesnesi ya da JSON) okur
export function parseFirebaseConfig(text) {
  const t = String(text || '');
  const get = k => { const m = t.match(new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`)); return m ? m[1].trim() : ''; };
  const out = { apiKey: get('apiKey'), authDomain: get('authDomain'), projectId: get('projectId') };
  if (!/^AIza[0-9A-Za-z_-]{30,}$/.test(out.apiKey)) throw new Error('apiKey bulunamadı. Firebase’deki yapılandırma metninin tamamını yapıştır.');
  return out;
}
export function parseClientId(text) {
  const m = String(text || '').match(/[0-9]+-[0-9a-z]+\.apps\.googleusercontent\.com/i);
  if (!m) throw new Error('İstemci kimliği “…apps.googleusercontent.com” ile bitmeli.');
  return m[0];
}

// Firebase hata kodları → sade Türkçe
const ERR = {
  EMAIL_EXISTS: 'Bu e-postayla zaten bir hesap var. Giriş yap ya da şifreni sıfırla.',
  EMAIL_NOT_FOUND: 'E-posta ya da şifre yanlış.',
  INVALID_PASSWORD: 'E-posta ya da şifre yanlış.',
  INVALID_LOGIN_CREDENTIALS: 'E-posta ya da şifre yanlış.',
  INVALID_EMAIL: 'E-posta adresi geçerli görünmüyor.',
  MISSING_PASSWORD: 'Şifreyi yaz.',
  MISSING_EMAIL: 'E-postayı yaz.',
  WEAK_PASSWORD: 'Şifre en az 6 karakter olmalı.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Çok fazla deneme oldu. Biraz bekleyip tekrar dene.',
  USER_DISABLED: 'Bu hesap kapatılmış.',
  USER_NOT_FOUND: 'Hesap bulunamadı. Yeniden giriş yap.',
  TOKEN_EXPIRED: 'Oturumun süresi doldu. Yeniden giriş yap.',
  INVALID_REFRESH_TOKEN: 'Oturumun süresi doldu. Yeniden giriş yap.',
  INVALID_ID_TOKEN: 'Oturumun süresi doldu. Yeniden giriş yap.',
  CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Güvenlik için yeniden giriş yapman gerekiyor.',
  OPERATION_NOT_ALLOWED: 'E-posta ile giriş Firebase’de açılmamış (kurulum adımı 2).',
  GOOGLE_NOT_ALLOWED: 'Google ile giriş Firebase’de açılmamış (kurulum adımı 8).',
  INVALID_IDP_RESPONSE: 'Google girişi Firebase’e tanıtılmamış. Kurulum adımı 8’deki istemci kimliği satırını kontrol et.',
  GOOGLE_CANCELLED: 'Google ile giriş yarıda kaldı. Tekrar dokunabilirsin.',
  GOOGLE_FAILED: 'Google ile giriş olmadı. Tekrar dene.',
  NEED_PASSWORD_FIRST: 'Bu e-postayla şifreli bir hesap var. Önce e-posta ve şifrenle gir; sonra Google ile de girebilirsin.',
  API_KEY_INVALID: 'Firebase anahtarı geçersiz. Ayarlar › Hesap’taki yapılandırmayı kontrol et.',
  'API key not valid. Please pass a valid API key.': 'Firebase anahtarı geçersiz. Ayarlar › Hesap’taki yapılandırmayı kontrol et.',
};
export function authError(code) {
  const c = String(code || '');
  const key = Object.keys(ERR).find(k => c === k || c.startsWith(k + ' ') || c.startsWith(k + ':'));
  return key ? ERR[key] : c.includes('UNAUTHORIZED_DOMAIN') || c.includes('DOMAIN') ? 'Bu alan adı Firebase’de izinli değil (kurulum adımı 3).' : 'Bir sorun oldu: ' + (c || 'bağlantı yok');
}
export class AuthError extends Error { constructor(code, net = false) { super(authError(code)); this.code = code; this.net = net; } }

async function post(url, body, form = false, extra = {}) {
  let r;
  try {
    r = await fetch(url, { method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json', ...extra }, body: form ? new URLSearchParams(body).toString() : JSON.stringify(body) });
  } catch { throw new AuthError('İnternet bağlantısı yok', true); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new AuthError(j?.error?.message || ('HTTP ' + r.status));
  return j;
}
const idt = (method, body, extra) => post(`${IDT}${method}?key=${encodeURIComponent(cloudConfig().firebase.apiKey)}`, body, false, extra);
// Firebase e-postaları Türkçe gelsin (şablon dili)
const TR = { 'X-Firebase-Locale': 'tr' };
// Onay bağlantısına dokununca "Devam et" düğmesi uygulamaya geri getirsin
export function appUrl() { try { return location.origin + location.pathname.replace(/[^/]*$/, ''); } catch { return ''; } }

// Oturum kaydı: { uid, email, verified, idToken, refreshToken, exp, checkedAt }
export async function getSession() { return (await kv.get('account').catch(() => null)) || null; }
async function setSession(s) { await kv.set('account', s); return s; }
export async function signOut() { await kv.del('account').catch(() => {}); }

const sessFrom = (j, extra = {}) => ({ uid: j.localId || j.user_id, email: j.email, idToken: j.idToken || j.id_token, refreshToken: j.refreshToken || j.refresh_token, exp: Date.now() + (Number(j.expiresIn || j.expires_in || 3600) - 60) * 1000, verified: false, checkedAt: 0, ...extra });

export function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim()); }

export async function signUp(email, password) {
  email = String(email || '').trim();
  if (!validEmail(email)) throw new AuthError('INVALID_EMAIL');
  if (String(password || '').length < 8) throw Object.assign(new Error('Şifre en az 8 karakter olsun.'), { code: 'WEAK_PASSWORD' });
  const j = await idt('accounts:signUp', { email, password, returnSecureToken: true });
  const s = await setSession(sessFrom(j, { email }));
  await sendVerify(s).catch(() => {});
  return s;
}
export async function signIn(email, password) {
  const j = await idt('accounts:signInWithPassword', { email: String(email || '').trim(), password, returnSecureToken: true });
  const s = await setSession(sessFrom(j, { email: j.email || email }));
  return refreshVerified(s);
}
export async function sendVerify(s) {
  s = s || await getSession(); if (!s) throw new AuthError('USER_NOT_FOUND'); s = await freshToken(s);
  const body = { requestType: 'VERIFY_EMAIL', idToken: s.idToken }, back = appUrl();
  // Dönüş adresi Firebase'de izinli değilse (kurulum adımı 3) dönüşsüz tekrar gönder
  try { await idt('accounts:sendOobCode', /^(https:\/\/|http:\/\/localhost[:/])/.test(back) ? { ...body, continueUrl: back } : body, TR); }
  catch (e) { if (!/CONTINUE_URI|DOMAIN|URL/i.test(String(e.code || ''))) throw e; await idt('accounts:sendOobCode', body, TR); }
  await kv.set('verifySentAt', Date.now()).catch(() => {});
}
export async function sendReset(email) { if (!validEmail(email)) throw new AuthError('INVALID_EMAIL'); await idt('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email: String(email).trim() }, TR); }

export async function freshToken(s) {
  if (s.idToken && s.exp > Date.now()) return s;
  const j = await post(`${STS}?key=${encodeURIComponent(cloudConfig().firebase.apiKey)}`, { grant_type: 'refresh_token', refresh_token: s.refreshToken }, true);
  return setSession({ ...s, idToken: j.id_token, refreshToken: j.refresh_token || s.refreshToken, exp: Date.now() + (Number(j.expires_in || 3600) - 60) * 1000 });
}
// Sunucudan e-posta onay durumunu oku
export async function refreshVerified(s) {
  s = await freshToken(s || await getSession());
  const j = await idt('accounts:lookup', { idToken: s.idToken });
  const u = j.users?.[0];
  if (!u) throw new AuthError('USER_NOT_FOUND');
  return setSession({ ...s, email: u.email || s.email, verified: !!u.emailVerified, checkedAt: Date.now() });
}
// Önce buluttaki yedeği ve onay linklerini siler, sonra hesabı. Yedek silinemezse hesap silinmez (veri sahipsiz kalmasın).
export async function deleteAccount({ approvalIds = [], onProgress } = {}) {
  let s = await getSession(); if (!s) return;
  s = await freshToken(s);
  const { wipeCloud } = await import('./wipe.js');
  await wipeCloud({ fetch: (...a) => fetch(...a), projectId: cloudConfig().firebase.projectId, uid: s.uid, token: async () => (s = await freshToken(s)).idToken, approvalIds, onProgress });
  await idt('accounts:delete', { idToken: s.idToken });
  await signOut();
}
// Verilen onay linklerini buluttan siler (oturum yoksa ya da internet yoksa sessizce 0 döner)
export async function closeApprovalLinks(ids = []) {
  if (!ids.length || !authConfigured()) return 0;
  let s = await getSession(); if (!s) return 0;
  try {
    s = await freshToken(s);
    const { deleteApprovalDocs } = await import('./wipe.js');
    return await deleteApprovalDocs({ fetch: (...a) => fetch(...a), projectId: cloudConfig().firebase.projectId, token: async () => (s = await freshToken(s)).idToken, ids });
  } catch (e) { console.warn('onay linkleri kapatılamadı', e); return 0; }
}
export async function changePassword(newPassword) {
  if (String(newPassword || '').length < 8) throw Object.assign(new Error('Şifre en az 8 karakter olsun.'), { code: 'WEAK_PASSWORD' });
  let s = await freshToken(await getSession());
  const j = await idt('accounts:update', { idToken: s.idToken, password: newPassword, returnSecureToken: true });
  await setSession({ ...s, ...sessFrom(j, { email: s.email, verified: s.verified, checkedAt: s.checkedAt }) });
}

// Kapı kararı (saf): kurulum yoksa açık; oturum yoksa giriş; onaysızsa onay; onaylıysa içeri.
export function gateState({ configured, session }) {
  if (!configured) return 'open';
  if (!session || !session.uid || !session.refreshToken) return 'signin';
  if (!session.verified) return 'verify';
  return 'ok';
}
// Açılışta: internet varsa oturumu sessizce tazele; hesap silinmiş/kapatılmışsa çıkış yap.
// İnternet yoksa son bilinen durumla devam (onaylı hesap çevrimdışı da çalışır).
export const HARD_FAIL = ['USER_NOT_FOUND', 'USER_DISABLED', 'TOKEN_EXPIRED', 'INVALID_REFRESH_TOKEN', 'INVALID_ID_TOKEN', 'CREDENTIAL_TOO_OLD_LOGIN_AGAIN'];
export async function revalidate() {
  const s = await getSession();
  if (!s) return null;
  if (s.verified && Date.now() - (s.checkedAt || 0) < 6 * 3600 * 1000) return s;
  try { return await refreshVerified(s); }
  catch (e) {
    if (!e.net && HARD_FAIL.some(k => String(e.code || '').startsWith(k))) { await signOut(); return null; }
    return s;
  }
}

// ——— Google ile giriş (her cihazda aynı hesap) ———
// Açılır pencere yerine aynı pencerede Google'a gidip dönülür: iPhone ana ekran uygulamasında da çalışır.
// Google yalnız kimlik bilgisini (openid, e-posta, ad) verir; Drive izni ayrıca, ilk kayıtta istenir.
export const googleLoginReady = () => authConfigured() && !!cloudConfig().google.clientId;
export const loginRedirectUri = () => location.origin + location.pathname.replace(/[^/]*$/, '');
const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
export function googleLoginUrl({ clientId, state, nonce, hint = '', redirect = loginRedirectUri() }) {
  const p = new URLSearchParams({ client_id: clientId, redirect_uri: redirect, response_type: 'id_token', scope: 'openid email profile', state, nonce, prompt: 'select_account' });
  if (hint) p.set('login_hint', hint);
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + p.toString();
}
// JWT gövdesini oku (imza Firebase tarafında doğrulanır; burada yalnız nonce ve son kullanma kontrolü)
export function jwtPayload(t) {
  try { const b = String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4))))); } catch { return null; }
}
export const isLoginHash = hash => /(^|[#&])state=lg-/.test(String(hash || ''));
// Dönüşte adres çubuğundaki #id_token'ı al. Saf: test edilebilir.
export function parseGoogleLogin(hash, expected) {
  const h = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const st = h.get('state') || '';
  if (!st.startsWith('lg-')) return null;
  if (!expected || st !== expected.state) return { error: 'state' };
  if (h.get('error')) return { error: h.get('error') === 'access_denied' ? 'GOOGLE_CANCELLED' : 'GOOGLE_FAILED' };
  const t = h.get('id_token'); const j = jwtPayload(t);
  if (!t || !j) return { error: 'GOOGLE_FAILED' };
  if (j.nonce !== expected.nonce) return { error: 'state' };
  if (j.exp && j.exp * 1000 < Date.now() - 60000) return { error: 'GOOGLE_FAILED' };
  return { idToken: t, email: j.email || '' };
}
// Google sağlayıcısı Firebase'de açık mı? (hesap oluşturmaz; yalnız sorar). İnternet yoksa "bilinmiyor" = açık say.
let provP = null;
export function googleProviderOn() {
  if (!googleLoginReady()) return Promise.resolve(false);
  if (!provP) provP = idt('accounts:createAuthUri', { providerId: 'google.com', continueUri: loginRedirectUri() })
    .then(() => true, e => { if (!e.net && String(e.code || '').startsWith('OPERATION_NOT_ALLOWED')) return false; provP = null; return true; });
  return provP;
}
export async function startGoogleLogin({ hint = '' } = {}) {
  const clientId = cloudConfig().google.clientId;
  if (!clientId) throw new Error('Google ile giriş henüz kurulmadı (kurulum adımları 5–8).');
  let keys = null;
  try { if (crypto?.subtle) keys = await newHandoffKeys(); } catch { keys = null; }
  const exp = { state: 'lg-' + rnd() + (keys ? '.' + keys.pub : ''), nonce: rnd() };
  localStorage.setItem('ll.loginState', JSON.stringify(exp));
  if (keys) localStorage.setItem('ll.handoff', JSON.stringify({ box: keys.box, priv: keys.priv, at: Date.now() }));
  location.assign(googleLoginUrl({ clientId, ...exp, hint }));
}
const signInIdp = async idToken => {
  try { return await idt('accounts:signInWithIdp', { postBody: 'id_token=' + encodeURIComponent(idToken) + '&providerId=google.com', requestUri: loginRedirectUri(), returnSecureToken: true, returnIdpCredential: true }); }
  catch (e) { if (String(e.code || '').startsWith('OPERATION_NOT_ALLOWED')) throw new AuthError('GOOGLE_NOT_ALLOWED'); if (String(e.code || '').startsWith('INVALID_IDP_RESPONSE')) throw new AuthError('INVALID_IDP_RESPONSE'); throw e; }
};
const googleSession = j => setSession(sessFrom(j, { email: j.email, verified: j.emailVerified !== false, checkedAt: Date.now(), provider: 'google' }));
export async function signInWithGoogle(idToken) {
  const j = await signInIdp(idToken);
  if (j.needConfirmation) throw new AuthError('NEED_PASSWORD_FIRST');
  // Google e-postası Google tarafından onaylıdır; ayrıca onay e-postası gerekmez.
  const s = await googleSession(j);
  return refreshVerified(s).catch(() => s);
}
// Dönüş başka bir pencereye düştüyse (iPhone ana ekran uygulaması): yalnız açık anahtar sahibine şifreli teslim et.
// Bu pencerede oturum açılmaz; böylece başkasının hazırladığı bir bağlantı bu cihazı yabancı hesaba sokamaz.
export function foreignLogin(hash) {
  const h = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const state = h.get('state') || '', pub = statePub(state);
  if (!pub) return null;
  if (h.get('error')) return { error: h.get('error') === 'access_denied' ? 'GOOGLE_CANCELLED' : 'GOOGLE_FAILED' };
  const t = h.get('id_token'), j = jwtPayload(t);
  if (!t || !j || !j.nonce) return { error: 'GOOGLE_FAILED' };
  const now = Date.now();
  if ((j.exp && j.exp * 1000 < now - 60000) || (j.iat && j.iat * 1000 < now - HANDOFF_TTL)) return { error: 'GOOGLE_FAILED' };
  return { idToken: t, pub, email: j.email || '' };
}
async function deliverForeign(f) {
  const cfg = cloudConfig().firebase;
  const j = await signInIdp(f.idToken);
  if (j.needConfirmation) throw new AuthError('NEED_PASSWORD_FIRST');
  const data = { localId: j.localId, email: j.email, idToken: j.idToken, refreshToken: j.refreshToken, expiresIn: j.expiresIn, emailVerified: j.emailVerified !== false };
  await putBox(cfg, await boxId(f.pub), await sealFor(f.pub, data));
  return { email: j.email };
}
// Uygulama tarafı: yarıda kalan Google girişi var mı, varsa kutuyu yokla
export function pendingGoogleLogin() {
  try { const p = JSON.parse(localStorage.getItem('ll.handoff') || 'null'); if (p && p.box && p.priv && Date.now() - (p.at || 0) < HANDOFF_TTL) return p; } catch {}
  return null;
}
export function clearPendingGoogleLogin() { localStorage.removeItem('ll.handoff'); }
export async function pollGoogleHandoff() {
  const p = pendingGoogleLogin(); if (!p) return null;
  const sealed = await takeBox(cloudConfig().firebase, p.box).catch(() => null);
  if (!sealed) return null;
  let data; try { data = await openSealed(p.priv, sealed); } catch { return null; }
  clearPendingGoogleLogin(); localStorage.removeItem('ll.loginState');
  const s = await googleSession({ ...data, emailVerified: data.emailVerified });
  return refreshVerified(s).catch(() => s);
}
export const googleRelayState = () => relayState(cloudConfig().firebase);

// Açılışta: Google'dan dönüldüyse oturumu aç. Sonuç: null (dönüş yok) | {session} | {error}
export async function handleLoginRedirect() {
  if (!isLoginHash(location.hash)) return null;
  const hash = location.hash;
  let exp = null; try { exp = JSON.parse(localStorage.getItem('ll.loginState') || 'null'); } catch {}
  history.replaceState(null, '', location.pathname + location.search);
  const r = parseGoogleLogin(hash, exp);
  if (r && !r.error) {
    localStorage.removeItem('ll.loginState'); clearPendingGoogleLogin();
    await loadCloudConfig();
    try { return { session: await signInWithGoogle(r.idToken) }; }
    catch (e) { return { error: e.message || authError('GOOGLE_FAILED') }; }
  }
  // Bu pencere girişi başlatan pencere değil: ana ekran uygulamasına şifreli teslim et
  const f = r?.error === 'state' ? foreignLogin(hash) : null;
  if (f && !f.error) {
    await loadCloudConfig();
    try { const d = await deliverForeign(f); return { handoff: 'sent', email: d.email }; }
    catch (e) { return { handoff: 'failed', relay: e.relay || '', error: e.relay ? '' : (e.message || authError('GOOGLE_FAILED')) }; }
  }
  if (f?.error) return { error: authError(f.error) };
  if (!r) return null;
  localStorage.removeItem('ll.loginState');
  return { error: r.error === 'state' ? authError('GOOGLE_FAILED') : authError(r.error) };
}
