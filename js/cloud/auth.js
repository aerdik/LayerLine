// Hesap sistemi: Firebase Authentication REST API (SDK yok, ücretsiz katman).
// Kayıt → onay e-postası → onaylı e-postayla giriş. Oturum cihazda saklanır; bir kez onaylı giriş
// yapıldıktan sonra internetsiz de çalışır. Cihazdaki çalışmalar hesaba taşınmaz, yerinde kalır.
import { CLOUD } from './config.js';
import { kv } from '../core/store.js';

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
  API_KEY_INVALID: 'Firebase anahtarı geçersiz. Ayarlar › Hesap’taki yapılandırmayı kontrol et.',
  'API key not valid. Please pass a valid API key.': 'Firebase anahtarı geçersiz. Ayarlar › Hesap’taki yapılandırmayı kontrol et.',
};
export function authError(code) {
  const c = String(code || '');
  const key = Object.keys(ERR).find(k => c === k || c.startsWith(k + ' ') || c.startsWith(k + ':'));
  return key ? ERR[key] : c.includes('UNAUTHORIZED_DOMAIN') || c.includes('DOMAIN') ? 'Bu alan adı Firebase’de izinli değil (kurulum adımı 3).' : 'Bir sorun oldu: ' + (c || 'bağlantı yok');
}
export class AuthError extends Error { constructor(code, net = false) { super(authError(code)); this.code = code; this.net = net; } }

async function post(url, body, form = false) {
  let r;
  try {
    r = await fetch(url, { method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? new URLSearchParams(body).toString() : JSON.stringify(body) });
  } catch { throw new AuthError('İnternet bağlantısı yok', true); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new AuthError(j?.error?.message || ('HTTP ' + r.status));
  return j;
}
const idt = (method, body) => post(`${IDT}${method}?key=${encodeURIComponent(cloudConfig().firebase.apiKey)}`, body);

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
export async function sendVerify(s) { s = s || await getSession(); if (!s) throw new AuthError('USER_NOT_FOUND'); s = await freshToken(s); await idt('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: s.idToken }); await kv.set('verifySentAt', Date.now()).catch(() => {}); }
export async function sendReset(email) { if (!validEmail(email)) throw new AuthError('INVALID_EMAIL'); await idt('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email: String(email).trim() }); }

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
export async function deleteAccount() {
  let s = await getSession(); if (!s) return;
  s = await freshToken(s);
  await idt('accounts:delete', { idToken: s.idToken });
  await signOut();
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
