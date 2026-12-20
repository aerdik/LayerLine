// Hesap ekranları: giriş / kayıt kapısı, e-posta onayı, Ayarlar › Hesap bölümü ve Google Drive.
import { h, btn, toast, confirmBox, sheet, field, promptBox, toggle } from './dom.js';
import { authConfigured, driveConfigured, getSession, signIn, signUp, signOut, sendVerify, sendReset, refreshVerified, revalidate, gateState, deleteAccount, changePassword, cloudConfig, parseFirebaseConfig, parseClientId, loadCloudConfig, validEmail, googleLoginReady, startGoogleLogin, handleLoginRedirect, googleProviderOn, pendingGoogleLogin, clearPendingGoogleLogin, pollGoogleHandoff, googleRelayState } from '../cloud/auth.js';
import { RELAY_RULES } from '../cloud/handoff.js';
import { SETUP_STEPS, DRIVE_BLOCKED_HELP, MAIL_TIPS } from '../cloud/setup.js';
import { kv, listProjects } from '../core/store.js';
import { formatBytes, formatDateTR } from '../core/util.js';

// ——— Giriş kapısı ———
// Kurulum yoksa hemen geçer. Onaylı oturum varsa (internetsiz de) geçer. Yoksa ekranı gösterir.
export async function ensureSignedIn() {
  await loadCloudConfig();
  if (!authConfigured()) return { state: 'open' };
  let note = '';
  const back = await handleLoginRedirect().catch(e => ({ error: e.message }));
  if (back?.session) { toast('Google hesabınla girdin. Hoş geldin!', { kind: 'ok' }); return { state: 'ok', session: back.session }; }
  if (back?.handoff) { const r = await showHandoffDone(back); if (r) return r; }
  if (back?.error) note = back.error;
  let s = await getSession();
  if (s && navigator.onLine !== false) s = await revalidate();
  const st = gateState({ configured: true, session: s });
  if (st === 'ok') return { state: 'ok', session: s };
  return showGate(st, s, note);
}

function passInput(id, ph, auto) {
  const i = h('input', { class: 'inp', id, type: 'password', placeholder: ph, autocomplete: auto, autocapitalize: 'off', spellcheck: 'false' });
  const eye = h('button', { type: 'button', class: 'btn ghost sm pw-eye', title: 'Şifreyi göster', onclick: () => { i.type = i.type === 'password' ? 'text' : 'password'; eye.textContent = i.type === 'password' ? 'Göster' : 'Gizle'; } }, 'Göster');
  return { i, el: h('div', { class: 'pw-row' }, i, eye) };
}

// Google girişi başka bir pencerede (iPhone'da Safari penceresi) bittiyse: uygulamaya dönmesini söyle
function showHandoffDone(back) {
  return new Promise(resolve => {
    const wrap = h('div', { class: 'consent auth-gate', role: 'dialog', 'aria-modal': 'true', id: 'auth-handoff' });
    const done = back.handoff === 'sent';
    const close = v => { wrap.remove(); resolve(v); };
    wrap.append(h('div', { class: 'card' }, h('img', { class: 'logo', src: 'icons/icon-192.png', alt: '' }),
      done ? h('h1', {}, 'Giriş tamam') : h('h1', {}, 'Bir ayar eksik'),
      done ? h('p', {}, `Google hesabın (${back.email || ''}) doğrulandı. Bu pencereyi kapat (sol üstteki “Bitti” ya da “Kapat”), ana ekrandaki Layerline uygulamasına dön. Hesabın orada kendiliğinden açılır.`)
        : h('p', {}, 'Ana ekrandaki Layerline uygulamasına Google ile girebilmek için Firebase’de bir kerelik bir ayar (Firestore) gerekiyor. O ayar yapılana kadar uygulamada e-posta ve şifreyle girebilirsin.'),
      done ? h('p', { class: 'tiny' }, 'Uygulama açık değilse ana ekrandan Layerline’ı aç; birkaç saniye içinde girer.') : null,
      btn('Bu pencerede devam et', () => close(null), { cls: done ? 'ghost block' : 'primary block', id: 'auth-handoff-here' })));
    document.body.append(wrap);
    if (done) setTimeout(() => { try { window.close(); } catch {} }, 1200);
  });
}

export function showGate(initial = 'signin', session = null, note = '') {
  let initialMsg = note;
  return new Promise(resolve => {
    let mode = initial === 'verify' ? 'verify' : 'signin';
    const wrap = h('div', { class: 'consent auth-gate', role: 'dialog', 'aria-modal': 'true', id: 'auth-gate' });
    const card = h('div', { class: 'card' });
    wrap.append(card);
    const msg = h('p', { class: 'auth-msg', id: 'auth-msg', role: 'status' });
    const say = (t, kind = '') => { msg.textContent = t || ''; msg.className = 'auth-msg ' + kind; };
    const busy = async (b, fn) => { const lbl = b.textContent; b.disabled = true; b.textContent = 'Bekle…'; try { await fn(); } catch (e) { say(e.message || 'Olmadı', 'bad'); } finally { b.disabled = false; b.textContent = lbl; } };
    let pollT = 0, stopped = false;
    const stopPoll = () => { stopped = true; clearTimeout(pollT); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', onVis); window.removeEventListener('pageshow', onVis); };
    const finish = s => { stopPoll(); wrap.remove(); resolve({ state: 'ok', session: s }); };
    // Google'a gidip başka pencerede dönüldüyse (iPhone ana ekran): şifreli kutuyu yokla
    const poll = async () => {
      clearTimeout(pollT); if (stopped) return;
      if (!pendingGoogleLogin()) { waitBox.hidden = true; return; }
      waitBox.hidden = false;
      if (document.visibilityState === 'visible') {
        try { const s = await pollGoogleHandoff(); if (s) { toast('Google hesabınla girdin. Hoş geldin!', { kind: 'ok' }); return finish(s); } } catch {}
      }
      pollT = setTimeout(poll, 2500);
    };
    const onVis = () => { if (document.visibilityState === 'visible') poll(); };
    document.addEventListener('visibilitychange', onVis); window.addEventListener('focus', onVis); window.addEventListener('pageshow', onVis);
    const waitBox = h('div', { class: 'auth-wait', id: 'auth-wait', hidden: true },
      h('p', {}, h('b', {}, 'Google’dan dönmeni bekliyorum…')),
      h('p', { class: 'tiny' }, 'Google penceresinde hesabını seçtiysen o pencereyi kapatıp buraya dön; birkaç saniyede girersin.'),
      btn('Vazgeç', () => { clearPendingGoogleLogin(); waitBox.hidden = true; }, { cls: 'ghost sm', id: 'auth-wait-cancel' }));

    // Google ile tek dokunuş: aynı pencerede Google'a gidilir, dönünce oturum açılır (her cihazda aynı hesap)
    // Firebase'de Google açılmadıysa düğme kendini gizler (bozuk düğme gösterilmez)
    const googleBlock = () => {
      if (!googleLoginReady()) return [];
      const g = btn('Google ile devam et', async () => { say('Google’a gidiliyor…'); try { await startGoogleLogin(); setTimeout(poll, 1500); } catch (e) { say(e.message, 'bad'); } }, { cls: 'block google-btn', id: 'auth-google', icon: 'google' });
      const sep = h('div', { class: 'or-sep' }, h('span', {}, 'ya da e-postayla'));
      googleProviderOn().then(on => { if (!on) { g.remove(); sep.remove(); } }).catch(() => {});
      return [g, waitBox, sep];
    };
    const draw = async () => {
      say(initialMsg); initialMsg = '';
      const head = [h('img', { class: 'logo', src: 'icons/icon-192.png', alt: '' })];
      if (mode === 'verify') {
        const s = session || await getSession();
        const sentAt = await kv.get('verifySentAt').catch(() => 0);
        const check = btn('E-postamı onayladım', null, { cls: 'primary block', id: 'auth-verified' });
        check.onclick = () => busy(check, async () => { const ns = await refreshVerified(); session = ns; if (ns.verified) { toast('Hesabın onaylandı. Hoş geldin!', { kind: 'ok' }); finish(ns); } else say('Henüz onaylanmamış görünüyor. E-postadaki bağlantıya dokunduktan sonra tekrar dene.', 'bad'); });
        const again = btn('Onay e-postasını tekrar gönder', null, { cls: 'block', id: 'auth-resend' });
        again.onclick = () => busy(again, async () => { const last = await kv.get('verifySentAt').catch(() => 0); if (Date.now() - (last || 0) < 60000) return say('Az önce gönderildi. Bir dakika sonra tekrar deneyebilirsin.'); await sendVerify(); say('Gönderildi. Gelen kutuna ve gereksiz (spam) klasörüne bak.', 'ok'); });
        card.replaceChildren(...head, h('h1', {}, 'E-postanı onayla'),
          h('p', {}, 'Onay bağlantısını şu adrese gönderdik:'), h('p', { class: 'auth-email' }, h('b', {}, s?.email || '')),
          h('p', { class: 'muted' }, `E-postadaki bağlantıya dokun, sonra buraya dönüp aşağıdaki düğmeye bas.${sentAt ? '' : ' E-posta gelmediyse tekrar gönderebilirsin.'}`),
          h('p', { class: 'tiny auth-spam', id: 'auth-spam' }, 'Birkaç dakikada gelmezse gereksiz (spam) klasörüne bak. Orada bulursan “Spam değil” de, sonrakiler gelen kutusuna düşer. Gönderen: noreply@' + (cloudConfig().firebase.authDomain || 'firebaseapp.com')),
          msg, check, again,
          btn('Başka bir hesapla gir', async () => { await signOut(); session = null; mode = 'signin'; draw(); }, { cls: 'ghost block', id: 'auth-switch' }));
        return;
      }
      const email = h('input', { class: 'inp', id: 'auth-email', type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false', placeholder: 'ornek@mail.com' });
      const pw = passInput('auth-pass', mode === 'signup' ? 'En az 8 karakter' : 'Şifren', mode === 'signup' ? 'new-password' : 'current-password');
      const tabs = h('div', { class: 'seg full' },
        h('button', { type: 'button', class: mode === 'signin' ? 'on' : '', id: 'auth-tab-in', onclick: () => { mode = 'signin'; draw(); } }, h('span', {}, 'Giriş yap')),
        h('button', { type: 'button', class: mode === 'signup' ? 'on' : '', id: 'auth-tab-up', onclick: () => { mode = 'signup'; draw(); } }, h('span', {}, 'Hesap aç')));
      if (mode === 'signin') {
        const go = btn('Giriş yap', null, { cls: 'primary block', id: 'auth-go' });
        const submit = () => busy(go, async () => { if (!validEmail(email.value)) return say('E-posta adresini kontrol et.', 'bad'); const s = await signIn(email.value, pw.i.value); session = s; if (s.verified) finish(s); else { await sendVerify(s).catch(() => {}); mode = 'verify'; draw(); } });
        go.onclick = submit;
        const form = h('form', { class: 'col', onsubmit: e => { e.preventDefault(); submit(); } }, field('E-posta', email), field('Şifre', pw.el), msg, go);
        card.replaceChildren(...head, h('h1', {}, 'Layerline’a hoş geldin'), h('p', { class: 'muted' }, 'Devam etmek için hesabınla giriş yap.'), ...googleBlock(), tabs, form,
          btn('Şifremi unuttum', async () => { const e = email.value.trim() || await promptBox('Şifre sıfırlama', '', { ok: 'Bağlantı gönder', placeholder: 'E-posta adresin' }); if (!e) return; try { await sendReset(e); say('Şifre sıfırlama bağlantısını e-postana gönderdik.', 'ok'); } catch (er) { say(er.message, 'bad'); } }, { cls: 'ghost block', id: 'auth-forgot' }));
      } else {
        const pw2 = passInput('auth-pass2', 'Şifreyi tekrar yaz', 'new-password');
        const go = btn('Hesap aç', null, { cls: 'primary block', id: 'auth-go' });
        const submit = () => busy(go, async () => {
          if (!validEmail(email.value)) return say('E-posta adresini kontrol et.', 'bad');
          if (pw.i.value.length < 8) return say('Şifre en az 8 karakter olsun.', 'bad');
          if (pw.i.value !== pw2.i.value) return say('İki şifre aynı değil.', 'bad');
          session = await signUp(email.value, pw.i.value);
          mode = 'verify'; draw();
        });
        go.onclick = submit;
        const form = h('form', { class: 'col', onsubmit: e => { e.preventDefault(); submit(); } }, field('E-posta', email), field('Şifre', pw.el), field('Şifre tekrar', pw2.el), msg, go);
        card.replaceChildren(...head, h('h1', {}, 'Hesap aç'), h('p', { class: 'muted' }, 'Hesap ücretsiz. Google ile açarsan onay e-postası gerekmez; e-postayla açarsan gelen bağlantıyla onaylarsın.'), ...googleBlock(), tabs, form,
          h('p', { class: 'tiny' }, 'Çalışmaların yine bu cihazda saklanır. İstersen Ayarlar › Hesap’tan Google Drive’ına da kaydedebilirsin.'),
          h('p', { class: 'tiny', id: 'auth-legal' }, 'Hesap açarak ', h('a', { href: 'https://aerdik.github.io/kosullar.html', target: '_blank', rel: 'noopener' }, 'kullanım koşullarını'), ' ve ', h('a', { href: 'https://aerdik.github.io/gizlilik.html', target: '_blank', rel: 'noopener' }, 'gizlilik politikasını'), ' görmüş olursun.'));
      }
      setTimeout(() => email.focus?.(), 50);
    };
    document.body.append(wrap);
    draw().then(() => poll());
  });
}

// ——— Ayarlar › Hesap ———
export async function accountSection(app, rerender) {
  await loadCloudConfig();
  const box = h('div', { class: 'col', id: 'acct-sec' });
  const s = await getSession();
  if (authConfigured() && s) {
    box.append(
      h('div', { class: 'acct-card' }, h('b', {}, s.email || ''), h('small', {}, s.provider === 'google' ? 'Google hesabıyla giriş · her cihazda aynı hesap' : s.verified ? 'E-posta onaylı' : 'E-posta onay bekliyor')),
      h('div', { class: 'btnrow' },
        btn('Çıkış yap', async () => { if (!(await confirmBox('Çıkış yapılsın mı?', s.provider === 'google' ? 'Çalışmaların bu cihazda kalır. Tekrar girmek için Google ile devam et’e dokunman yeter.' : 'Çalışmaların bu cihazda kalır. Tekrar girmek için e-posta ve şifren gerekir.', { ok: 'Çıkış yap' }))) return; await signOut(); location.reload(); }, { cls: 'sm', id: 'acct-out' }),
        s.provider === 'google' ? null : btn('Şifreyi değiştir', async () => { const p = await promptBox('Yeni şifre', '', { ok: 'Değiştir', placeholder: 'En az 8 karakter' }); if (!p) return; try { await changePassword(p); toast('Şifren değişti', { kind: 'ok' }); } catch (e) { if (e.code === 'CREDENTIAL_TOO_OLD_LOGIN_AGAIN') { await sendReset(s.email).catch(() => {}); toast('Güvenlik için şifre sıfırlama bağlantısını e-postana gönderdik.', { ms: 4000 }); } else toast(e.message, { kind: 'bad' }); } }, { cls: 'sm', id: 'acct-pass' }),
        btn('Hesabı sil', async () => {
          if (!(await confirmBox('Hesabın silinsin mi?', 'Hesabın, buluttaki yedeğin ve açtığın onay linkleri kalıcı olarak silinir. Bu cihazdaki çalışmaların silinmez; Drive’daki dosyaların da senin Drive’ında kalır.', { ok: 'Hesabı sil', danger: true }))) return;
          try {
            const { listApprovals } = await import('./approval.js');
            toast('Buluttaki yedek siliniyor…', { ms: 1500 });
            await deleteAccount({ approvalIds: (await listApprovals()).map(a => a.id) });
            await kv.del('syncState').catch(() => {}); await kv.del('syncOutbox').catch(() => {});
            toast('Hesabın ve buluttaki yedeğin silindi'); location.reload();
          } catch (e) { toast(e.code === 'CREDENTIAL_TOO_OLD_LOGIN_AGAIN' ? 'Güvenlik için çıkış yapıp tekrar gir, sonra yeniden dene.' : e.code ? e.message : 'Buluttaki yedek silinemedi, hesabın da silinmedi. İnternet bağlantını kontrol edip tekrar dene.', { kind: 'bad', ms: 5000 }); }
        }, { cls: 'sm danger', id: 'acct-del' })));
    box.append(await syncBlock(app));
  } else if (!authConfigured()) {
    box.append(h('p', { class: 'tiny' }, 'Hesap sistemi henüz kurulmadı: uygulama şu an hesapsız açılıyor. Kurulum bir kez, uygulama sahibi tarafından yapılır. Kurulunca herkes iPhone, iPad ya da bilgisayarda aynı hesapla, isterse Google ile tek dokunuşla girer.'));
  }
  // Drive
  box.append(h('h4', {}, 'Google Drive'));
  if (driveConfigured()) box.append(btn('Drive’daki Layerline dosyaları', () => openDrive(app), { icon: 'upload', cls: 'block', id: 'acct-drive' }));
  if (driveConfigured()) box.append(h('p', { class: 'tiny', id: 'acct-drive-help' }, DRIVE_BLOCKED_HELP));
  else box.append(h('p', { class: 'tiny' }, 'Drive bağlantısı henüz kurulmadı (aşağıdaki adımlar 5–7).'));
  // Kurulum adımları
  const cfg = cloudConfig();
  const relayLine = h('p', { class: 'tiny', id: 'acct-relay' }, 'Ana ekran uygulamasında Google girişi: denetleniyor…');
  const relayNote = h('p', { class: 'warn-box', id: 'acct-relay-note', hidden: true }, '');
  if (cfg.firebase.apiKey) googleRelayState().then(st => {
    if (st === 'no-db' || st === 'no-rules') { relayNote.hidden = false; relayNote.textContent = 'iPhone’da ana ekrana eklenen uygulamada Google ile girişin tamamlanması için bir ayar eksik. Aşağıda Kurulum › adım 9.'; }
    relayLine.textContent = 'Ana ekran uygulamasında Google girişi: ' + ({ ready: 'hazır', 'no-db': 'Firestore açılmamış (adım 9)', 'no-rules': 'Firestore açık ama kurallar yapıştırılmamış (adım 9’un sonu)', offline: 'internet yokken denetlenemedi' }[st] || st); }).catch(() => {});
  else relayLine.textContent = '';
  const steps = h('ol', { class: 'setup-steps' }, SETUP_STEPS.map(([t, d]) => h('li', {}, h('b', {}, t), h('span', {}, d))));
  const det = h('details', { class: 'setup', id: 'acct-setup', open: !authConfigured() ? true : undefined }, h('summary', {}, 'Kurulum (uygulama sahibi için)'), steps,
    h('h4', {}, 'Onay e-postası spama düşüyorsa'), h('ul', { class: 'setup-steps', id: 'acct-mail-tips' }, MAIL_TIPS.map(t => h('li', {}, h('span', {}, t)))),
    h('p', { class: 'tiny' }, `Durum: giriş ${cfg.firebase.apiKey ? 'kurulu (' + cfg.firebase.projectId + ')' : 'kurulmadı'}, Google ile giriş ve Drive ${cfg.google.clientId ? 'kimliği girildi (Google ile giriş için adım 8 de yapılmış olmalı)' : 'kurulmadı'}.`),
    relayLine,
    btn('Kuralları kopyala', copyRules, { cls: 'sm', id: 'acct-rules' }),
    btn('Kurulum değerlerini yapıştır', async () => {
      const t = await promptBox('Firebase yapılandırması', '', { ok: 'Kaydet', placeholder: 'firebaseConfig metninin tamamı (boş bırakırsan atlanır)' });
      const t2 = await promptBox('Google istemci kimliği', '', { ok: 'Kaydet', placeholder: '…apps.googleusercontent.com (boş bırakırsan atlanır)' });
      try {
        const cur = (await kv.get('cloudConfig').catch(() => null)) || {};
        if (t && t.trim()) cur.firebase = parseFirebaseConfig(t);
        if (t2 && t2.trim()) cur.google = { clientId: parseClientId(t2) };
        await kv.set('cloudConfig', cur);
        toast('Kaydedildi. Uygulama yeniden açılıyor…', { kind: 'ok' });
        setTimeout(() => location.reload(), 900);
      } catch (e) { toast(e.message, { kind: 'bad', ms: 4500 }); }
    }, { cls: 'sm', id: 'acct-paste' }),
    btn('Yapıştırılan değerleri temizle', async () => { await kv.del('cloudConfig').catch(() => {}); toast('Temizlendi'); rerender?.(); }, { cls: 'sm ghost' }));
  box.append(h('p', { class: 'tiny', id: 'acct-legal' },
    h('a', { href: 'https://aerdik.github.io/gizlilik.html', target: '_blank', rel: 'noopener' }, 'Gizlilik politikası'), '  ·  ',
    h('a', { href: 'https://aerdik.github.io/kosullar.html', target: '_blank', rel: 'noopener' }, 'Kullanım koşulları')));
  box.append(relayNote, det);
  return box;
}

// ——— Otomatik yedek ve eşitleme ———
export const copyRules = async () => { try { await navigator.clipboard.writeText(RELAY_RULES); toast('Kalıcı Firestore kuralları kopyalandı', { kind: 'ok' }); } catch { promptBox('Firestore kuralları', RELAY_RULES, { ok: 'Tamam' }); } };
async function syncBlock(app) {
  const sr = await import('../cloud/syncrun.js');
  const line = h('p', { class: 'tiny', id: 'sync-state' }, '');
  const usage = h('p', { class: 'tiny muted', id: 'sync-usage' }, '');
  const warn = h('div', { class: 'warn-box', id: 'sync-warn', hidden: true },
    h('p', {}, 'Eşitleme için Firestore kurallarının yenisi gerekiyor. Bu son kez: kurallar artık kalıcı, sonraki özellikler için yeniden yapıştırmak gerekmeyecek.'),
    h('ol', { class: 'setup-steps' },
      h('li', {}, h('span', {}, 'Aşağıdaki “Kuralları kopyala”ya dokun.')),
      h('li', {}, h('span', {}, 'console.firebase.google.com › layerline › Build (Oluştur) › Firestore Database › Rules (Kurallar).')),
      h('li', {}, h('span', {}, 'Oradaki yazının tamamını silip yapıştır, Publish (Yayınla) de.'))),
    btn('Kuralları kopyala', copyRules, { cls: 'sm primary', id: 'sync-rules' }));
  const draw = st => {
    if (!line.isConnected && line.dataset.on) return off();
    line.dataset.on = '1';
    line.textContent = sr.syncLabel(st);
    line.classList.toggle('bad', ['no-db', 'no-rules', 'quota'].includes(st.status));
    warn.hidden = st.status !== 'no-rules';
    usage.textContent = st.usage ? `Bulutta kullanılan: ${formatBytes(st.usage)} / 1 GB (ücretsiz)` : '';
  };
  const off = sr.onSyncState(draw);
  return h('div', { class: 'col', id: 'sync-sec' },
    h('h4', {}, 'Otomatik yedek ve eşitleme'),
    h('p', { class: 'tiny' }, 'Her değişiklik hesabına yedeklenir. Aynı hesapla başka bir cihazda (iPhone, iPad, bilgisayar) girince projelerin, müşteri kartların, şablonların, Parçalarım ve ayarların oraya kendiliğinden gelir.'),
    toggle('Otomatik yedekle ve cihazlarım arasında eşitle', app.settings.sync !== false, async v => { await app.setSetting('sync', v); sr.syncNow(); }, { id: 'set-sync' }),
    line, usage, warn,
    btn('Şimdi eşitle', async () => { const st = await sr.syncNow(); if (st.status === 'ok') toast('Eşitlendi', { kind: 'ok' }); }, { cls: 'sm', id: 'sync-now', icon: 'restore' }),
    h('p', { class: 'tiny muted' }, 'Büyük fotoğrafların bulutta 2048 piksellik kopyası durur, bu cihazdaki özgün dosyaya dokunulmaz. Başka cihazda dışa aktarırken bu kopya kullanılır; Instagram için yeterlidir. Tek bir çalışmayı özgün çözünürlükle taşımak için Google Drive’a kaydet.'));
}

// ——— Google Drive ekranı ———
export async function openDrive(app, { doc = null } = {}) {
  const drive = await import('../cloud/drive.js');
  const backup = await import('../core/backup.js');
  const sess = await getSession();
  const list = h('div', { class: 'col drive-list', id: 'drive-list' });
  const status = h('p', { class: 'tiny', id: 'drive-status' });
  const prog = h('progress', { max: 1, value: 0, class: 'drive-prog', hidden: true });
  const progress = v => { prog.hidden = v == null; if (v != null) prog.value = v; };
  const refresh = async () => {
    list.replaceChildren(h('p', { class: 'tiny' }, 'Drive okunuyor…'));
    try {
      const files = await drive.driveList();
      if (!files.length) { list.replaceChildren(h('p', { class: 'tiny' }, 'Drive’daki Layerline klasörü boş. Yukarıdan bir çalışma ya da tüm yedeği kaydet.')); return; }
      list.replaceChildren(...files.map(f => h('div', { class: 'drive-row', id: 'drive-f-' + f.id },
        h('div', { class: 'grow' }, h('b', {}, f.name.replace(/\.layerline$/i, '')), h('small', {}, `${formatBytes(+f.size || 0)} · ${formatDateTR ? formatDateTR(Date.parse(f.modifiedTime)) : f.modifiedTime}${f.appProperties?.scope === 'all' ? ' · tüm yedek' : ''}`)),
        btn('Aç', async () => {
          try {
            status.textContent = 'İndiriliyor…'; progress(0);
            const blob = await drive.driveDownload(f.id, progress);
            progress(null); status.textContent = '';
            const { importBackupFile } = await import('./settings.js');
            const ok = await importBackupFile(app, blob);
            if (ok) { s.close(); const pid = f.appProperties?.projectId; if (pid && f.appProperties?.scope !== 'all') app.openEditor(pid); else app.openStart(); }
          } catch (e) { progress(null); status.textContent = e.message; }
        }, { cls: 'sm primary' }),
        btn('Sil', async () => { if (!(await confirmBox('Drive’dan silinsin mi?', `“${f.name}” Drive çöp kutusuna gider. 30 gün içinde Drive’dan geri alabilirsin.`, { ok: 'Çöpe at', danger: true }))) return; try { await drive.driveTrash(f.id); refresh(); } catch (e) { toast(e.message, { kind: 'bad' }); } }, { cls: 'sm ghost' }))));
    } catch (e) { list.replaceChildren(h('p', { class: 'tiny bad' }, e.message)); }
  };
  const up = async (projectIds, label) => {
    try {
      status.textContent = 'Hazırlanıyor…';
      await drive.driveToken({ hint: sess?.email || '' });
      const blob = await backup.buildBackup({ projectIds });
      const scope = projectIds ? 'projects' : 'all';
      const name = backup.backupName(scope, label);
      status.textContent = `Gönderiliyor (${formatBytes(blob.size)})…`; progress(0);
      const r = await drive.driveUpload(blob, name, { projectId: projectIds?.length === 1 ? projectIds[0] : '', scope, onProgress: progress });
      progress(null);
      status.textContent = r.updated ? 'Drive’daki kopya güncellendi.' : 'Drive’a kaydedildi: Layerline klasörü.';
      toast(status.textContent, { kind: 'ok' });
      refresh();
    } catch (e) { progress(null); status.textContent = e.message; }
  };
  const recent = doc ? null : (await listProjects().catch(() => [])).slice(0, 8);
  const body = h('div', { class: 'col', id: 'drive-sheet' },
    h('p', { class: 'tiny' }, 'Dosyalar kendi Google Drive’ında “Layerline” klasörüne gider. Uygulama yalnız kendi kaydettiği dosyaları görebilir.'),
    h('p', { class: 'tiny muted' }, DRIVE_BLOCKED_HELP),
    doc ? h('div', { class: 'col' },
      h('p', { class: 'tiny' }, 'Photoshop ya da Illustrator’da açmak için:'),
      h('div', { class: 'btnrow' },
        btn('Photoshop’a gönder', () => { s.close(); import('./handoff.js').then(m => m.openHandoff(null, 'ps', { doc })); }, { icon: 'cloud', cls: 'primary', id: 'drive-send-ps' }),
        btn('Illustrator’a gönder', () => { s.close(); import('./handoff.js').then(m => m.openHandoff(null, 'ai', { doc })); }, { icon: 'cloud', cls: 'primary', id: 'drive-send-ai' }))) : null,
    doc ? btn('Bu çalışmayı Drive’a yedekle (.layerline)', () => up([doc.id], doc.name), { icon: 'upload', cls: 'block', id: 'drive-up-doc' }) : null,
    doc ? h('p', { class: 'tiny muted' }, '.layerline yedeği yalnız Layerline’da açılır; Photoshop ve Illustrator bu dosyayı açmaz.') : null,
    recent?.length ? h('div', { class: 'col' }, h('h4', {}, 'Bir çalışmayı kaydet'), h('div', { class: 'chips wrap' }, recent.map(p => h('button', { type: 'button', class: 'chip', onclick: () => up([p.id], p.doc?.name || p.name) }, p.doc?.name || p.name || 'Çalışma')))) : null,
    btn('Tüm yedeği Drive’a kaydet', () => up(null, ''), { icon: 'stack', cls: 'block', id: 'drive-up-all' }),
    prog, status,
    h('h4', {}, 'Drive’daki dosyalar'), list,
    h('div', { class: 'btnrow' }, btn('Yenile', refresh, { cls: 'sm' }), btn('Drive bağlantısını kes', async () => { await drive.driveSignOut(); toast('Drive bağlantısı kesildi'); s.close(); }, { cls: 'sm ghost', id: 'drive-out' })));
  const s = sheet({ title: 'Google Drive', body });
  if (await drive.driveConnected()) refresh();
  else list.replaceChildren(btn('Google hesabını bağla', async () => { try { await drive.driveToken({ hint: sess?.email || '' }); refresh(); } catch (e) { status.textContent = e.message; } }, { cls: 'primary block', id: 'drive-connect' }));
  return s;
}
