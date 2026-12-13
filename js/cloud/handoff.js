// Google girişini ana ekran uygulamasına geri taşıma.
// iPhone'da ana ekrana eklenmiş uygulama Google'a gidince giriş ayrı bir Safari penceresinde biter;
// o pencerenin depolaması uygulamanınkinden ayrıdır, oturum uygulamaya geçemez.
// Çözüm: uygulama yola çıkmadan bir anahtar çifti üretir, açık anahtarı Google'a giden "state" içine koyar.
// Girişin bittiği pencere oturum bilgisini bu açık anahtarla şifreler ve Firestore'daki tek kullanımlık
// bir kutuya bırakır. Şifreyi yalnız uygulamadaki gizli anahtar çözebilir; uygulama kutuyu okuyup siler.
// Ücretsiz katman yeter (Firestore Spark planında açılır). Firestore yoksa uygulama eski yolla çalışır.

const FS = 'https://firestore.googleapis.com/v1/';
const enc = new TextEncoder(), dec = new TextDecoder();
export const HANDOFF_TTL = 15 * 60 * 1000;

export const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = s => { const t = String(s).replace(/-/g, '+').replace(/_/g, '/'); const b = atob(t + '==='.slice((t.length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');

const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
// Yeni anahtar çifti: açık anahtar (state'e girer) + gizli anahtar (yalnız bu cihazda, JWK)
export async function newHandoffKeys() {
  const kp = await crypto.subtle.generateKey(ECDH, true, ['deriveKey']);
  const pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  return { pub, priv, box: await boxId(pub) };
}
export async function boxId(pub) { return hex(await crypto.subtle.digest('SHA-256', enc.encode('layerline-handoff:' + pub))); }

const aesFrom = (priv, pub) => crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

// Girişin bittiği pencerede: veriyi uygulamanın açık anahtarıyla şifrele
export async function sealFor(pubB64, data) {
  const pub = await crypto.subtle.importKey('raw', unb64u(pubB64), ECDH, false, []);
  const eph = await crypto.subtle.generateKey(ECDH, true, ['deriveKey']);
  const key = await aesFrom(eph.privateKey, pub);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(data)));
  return [b64u(await crypto.subtle.exportKey('raw', eph.publicKey)), b64u(iv), b64u(ct)].join('.');
}
// Uygulamada: gizli anahtarla aç
export async function openSealed(privJwk, sealed) {
  const [e, iv, ct] = String(sealed).split('.');
  if (!e || !iv || !ct) throw new Error('bozuk');
  const priv = await crypto.subtle.importKey('jwk', privJwk, ECDH, false, ['deriveKey']);
  const pub = await crypto.subtle.importKey('raw', unb64u(e), ECDH, false, []);
  const key = await aesFrom(priv, pub);
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv) }, key, unb64u(ct))));
}

// state = "lg-" + rastgele + "." + açık anahtar. Eski biçim (yalnız rastgele) de geçerli.
export const statePub = state => { const m = /^lg-[0-9a-f]+\.([A-Za-z0-9_-]{80,100})$/.exec(String(state || '')); return m ? m[1] : null; };

// ——— Firestore kutusu (REST, oturumsuz; kurallar yalnız tek belge okuma/yazma/silmeye izin verir) ———
const docUrl = (cfg, id) => `${FS}projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/handoff/${id}?key=${encodeURIComponent(cfg.apiKey)}`;
async function fsFetch(url, opts = {}) {
  let r;
  try { r = await fetch(url, opts); } catch { const e = new Error('İnternet yok'); e.net = true; throw e; }
  let j = null; try { j = await r.json(); } catch {}
  return { ok: r.ok, status: r.status, j };
}
// Firestore hazır mı? 'ready' | 'no-db' | 'no-rules' | 'offline'
export function relayStateFrom(res) {
  if (!res) return 'offline';
  if (res.ok) return 'ready';
  const msg = String(res.j?.error?.message || '');
  if (res.status === 404 && /^Document /.test(msg)) return 'ready'; // belge yok = kutu çalışıyor
  if (res.status === 403 && /insufficient permissions/i.test(msg)) return 'no-rules';
  if (res.status === 404 || res.status === 403 || res.status === 400) return 'no-db';
  return 'offline';
}
export async function relayState(cfg) {
  try { return relayStateFrom(await fsFetch(docUrl(cfg, '0'.repeat(64)))); } catch { return 'offline'; }
}
export async function putBox(cfg, id, sealed) {
  const body = { fields: { c: { stringValue: sealed }, e: { integerValue: String(Date.now() + HANDOFF_TTL) } } };
  const url = `${FS}projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/handoff?documentId=${id}&key=${encodeURIComponent(cfg.apiKey)}`;
  const r = await fsFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) { const e = new Error(r.j?.error?.message || 'Kutuya yazılamadı'); e.relay = relayStateFrom(r); throw e; }
}
export async function takeBox(cfg, id) {
  const r = await fsFetch(docUrl(cfg, id));
  if (!r.ok) return null;
  const c = r.j?.fields?.c?.stringValue, e = +(r.j?.fields?.e?.integerValue || 0);
  fsFetch(docUrl(cfg, id), { method: 'DELETE' }).catch(() => {});
  if (!c || (e && e < Date.now() - 60000)) return null;
  return c;
}

// Firestore kuralları (Firebase'de bir kez yapıştırılır, kalıcı): her hesabın kendi alanı, giriş kutusu,
// müşteriye açılan linkler ve ekip alanı. Yeni özellikler bu yolların içinde kalır, kural değişikliği istemez.
export const RELAY_RULES = `rules_version = '2';
// Layerline kuralları · kalıcı sürüm (v3). Yeni özellikler için yeniden yapıştırmak gerekmez.
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }
    function isOwner(uid) { return signedIn() && request.auth.uid == uid; }

    // 1. Her hesabın kendi alanı: yedek, eşitleme ve ileride eklenecek bütün kişisel veriler
    match /users/{uid}/{rest=**} {
      allow read, write: if isOwner(uid);
    }

    // 2. Başka cihaza giriş aktarma kutusu (kısa ömürlü, tahmin edilemez kimlik)
    match /handoff/{id} {
      allow get, delete: if id.size() == 64;
      allow create: if id.size() == 64
        && request.resource.data.keys().hasOnly(['c', 'e'])
        && request.resource.data.c is string && request.resource.data.c.size() < 8000
        && request.resource.data.e is int;
      allow list, update: if false;
    }

    // 3. Müşteriye açılan linkler (onay linki ve ileride gelecek her paylaşım):
    //    yalnız sahibi oluşturur ve değiştirir; linki bilen okur ve yalnız yanıt ekleyebilir; süresi dolunca kapanır.
    function publicDoc(id) { return id.size() >= 24 && id.size() <= 64; }
    function ownerCreate() {
      return signedIn() && request.resource.data.owner == request.auth.uid && request.resource.data.exp is int;
    }
    function ownerEdit() {
      return signedIn() && resource.data.owner == request.auth.uid && request.resource.data.owner == resource.data.owner;
    }
    function guestAnswer() {
      return request.resource.data.diff(resource.data).affectedKeys().hasOnly(['answers', 'answeredAt'])
        && request.resource.data.answers is list && request.resource.data.answers.size() <= 40
        && request.resource.data.answers.size() >= resource.data.answers.size()
        && request.resource.data.answeredAt is int
        && request.time.toMillis() < resource.data.exp;
    }
    match /approvals/{id} {
      allow get: if publicDoc(id);
      allow list: if false;
      allow create: if publicDoc(id) && ownerCreate();
      allow update: if ownerEdit() || guestAnswer();
      allow delete: if signedIn() && resource.data.owner == request.auth.uid;
    }
    match /pub/{kind}/items/{id} {
      allow get: if publicDoc(id);
      allow list: if false;
      allow create: if publicDoc(id) && ownerCreate();
      allow update: if ownerEdit() || guestAnswer();
      allow delete: if signedIn() && resource.data.owner == request.auth.uid;
    }

    // 4. Ekip alanı (ileride: aynı müşteri kartlarını birden fazla kişinin kullanması)
    match /teams/{tid} {
      allow get: if signedIn() && request.auth.uid in resource.data.members;
      allow create: if signedIn() && request.resource.data.owner == request.auth.uid
        && request.resource.data.members is list && request.auth.uid in request.resource.data.members;
      allow update, delete: if signedIn() && resource.data.owner == request.auth.uid;
      allow list: if false;
      match /{coll}/{rest=**} {
        allow read, write: if signedIn() && request.auth.uid in get(/databases/$(database)/documents/teams/$(tid)).data.members;
      }
    }
  }
}`;
