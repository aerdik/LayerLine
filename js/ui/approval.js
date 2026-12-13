// Onay linki (sahip tarafı): tasarımları seç, linki oluştur, müşteriye gönder, yanıtları gör.
import { h, sheet, btn, toast, confirmBox, icon } from './dom.js';
import { kv, listProjects, loadProject } from '../core/store.js';
import { listClients, getClient } from '../core/clients.js';
import { renderToCanvas } from '../core/render.js';
import { assetIdsOf } from '../core/doc.js';
import { loadAssets, cache as assetCache } from './assets.js';
import { ensureDocFonts } from './fonts.js';
import { newApprovalId, buildApproval, fitJpeg, DOC_BUDGET, MAX_IMGS, approvalStatus, STATUS_TEXT, latestDecisions, approvalBytes } from '../core/approval.js';
import { approvalApi } from '../cloud/approval.js';
import { cloudConfig, getSession, freshToken, appUrl } from '../cloud/auth.js';
import { formatDateTR } from '../core/util.js';

export function api() {
  const c = cloudConfig().firebase;
  return approvalApi({
    projectId: c.projectId, apiKey: c.apiKey,
    token: async () => { const s = await getSession(); if (!s?.uid || !s.refreshToken) return null; return (await freshToken(s)).idToken; },
  });
}
export const approvalLink = id => `${appUrl()}?onay=${id}`;
export async function listApprovals() { return ((await kv.get('approvals').catch(() => null)) || []).filter(a => a && a.id); }
async function saveList(list) { await kv.set('approvals', list.slice(0, 100)).catch(() => {}); }

// Bir tasarımı bütçeye sığan JPEG'e çevirir
export async function designJpeg(doc, budget) {
  await loadAssets(assetIdsOf(doc));
  await ensureDocFonts(doc).catch(() => {});
  return fitJpeg(async (size, q) => {
    const k = Math.min(1, size / Math.max(doc.w, doc.h)), w = Math.max(1, Math.round(doc.w * k)), hh = Math.max(1, Math.round(doc.h * k));
    const c = renderToCanvas(doc, assetCache, w, hh);
    return { src: c.toDataURL('image/jpeg', q), w, h: hh };
  }, budget);
}

// Yanıtları sunucudan yeniler; yeni yanıt gelenleri döndürür
export async function refreshApprovals({ ids = null } = {}) {
  const list = await listApprovals(); const a = api(); const fresh = [];
  for (const it of list) {
    if (ids && !ids.includes(it.id)) continue;
    if (!ids && (it.status === 'onaylandi' || it.status === 'suresi-doldu' || it.gone)) continue;
    try {
      const d = await a.get(it.id);
      const before = it.answeredAt || 0;
      it.answers = d.answers || []; it.answeredAt = d.answeredAt || 0; it.status = approvalStatus({ ...d, imgs: d.imgs || [] }); it.checkedAt = Date.now();
      if (it.answeredAt > before) { it.unseen = true; fresh.push(it); }
    } catch (e) { if (e.code === 'missing') { it.gone = true; it.status = 'suresi-doldu'; } else if (ids) throw e; }
  }
  await saveList(list);
  return fresh;
}
// Uygulama açılınca arada bir: yeni yanıt varsa haber ver
export async function checkApprovalsQuietly() {
  const last = (await kv.get('approvalCheck').catch(() => 0)) || 0;
  if (Date.now() - last < 10 * 60 * 1000 || navigator.onLine === false) return [];
  await kv.set('approvalCheck', Date.now()).catch(() => {});
  const list = await listApprovals();
  if (!list.some(a => a.status !== 'onaylandi' && !a.gone)) return [];
  const fresh = await refreshApprovals().catch(() => []);
  if (fresh.length) toast(`${fresh.map(a => a.client || a.title).join(', ')} onay linkine yanıt verdi. Başlangıç › Onay linkleri`, { kind: 'ok', ms: 6000 });
  return fresh;
}

export async function openApproval(app, { projectIds = [], clientId = null } = {}) {
  const clients = await listClients().catch(() => []);
  const prefs = (await kv.get('approvalPrefs').catch(() => null)) || {};
  const st = { clientId: clientId || null, picked: new Set(projectIds), from: prefs.from || '', note: '', title: '' };
  if (!st.clientId && projectIds.length) { const d = await loadProject(projectIds[0]).catch(() => null); st.clientId = d?.clientId || null; }
  const all = (await listProjects()).filter(p => p.w);
  const pickBox = h('div', { class: 'ap-pick', id: 'ap-pick' });
  const count = h('div', { class: 'tiny', id: 'ap-count' });
  const result = h('div', { class: 'col', id: 'ap-result' });
  const sentBox = h('div', { class: 'col', id: 'ap-sent' });
  const titleIn = h('input', { class: 'inp', id: 'ap-title', placeholder: 'Başlık (ör. Mart kampanyası)', oninput: () => { st.title = titleIn.value; } });
  const fromIn = h('input', { class: 'inp', id: 'ap-from', value: st.from, placeholder: 'Gönderen (senin adın ya da firman)', oninput: () => { st.from = fromIn.value; } });
  const noteIn = h('textarea', { class: 'inp', id: 'ap-note', rows: 3, placeholder: 'Müşteriye not (isteğe bağlı)', oninput: () => { st.note = noteIn.value; } });

  function drawPick() {
    const list = all.filter(p => !st.clientId || p.clientId === st.clientId || st.picked.has(p.id)).slice(0, 60);
    pickBox.replaceChildren(...(list.length ? list.map(p => {
      const on = st.picked.has(p.id);
      return h('button', { class: 'ap-tile' + (on ? ' on' : ''), type: 'button', id: 'ap-p-' + p.id, onclick: () => {
        if (on) st.picked.delete(p.id); else if (st.picked.size >= MAX_IMGS) return toast(`Bir linke en çok ${MAX_IMGS} tasarım`); else st.picked.add(p.id);
        drawPick();
      } }, p.thumb ? h('img', { src: p.thumb, alt: '' }) : h('div', { class: 'ph' }), h('small', {}, p.name), on ? h('i', { class: 'ap-check' }, icon('check')) : null);
    }) : [h('div', { class: 'empty' }, 'Bu müşteriye ait çalışma yok. Müşteri seçimini “Bütün çalışmalar” yap.')]));
    count.textContent = `${st.picked.size} tasarım seçili (en çok ${MAX_IMGS})`;
  }
  async function create() {
    if (!st.picked.size) return toast('Önce en az bir tasarım seç');
    const client = st.clientId ? await getClient(st.clientId).catch(() => null) : null;
    const b = h('div', { class: 'tiny', id: 'ap-progress' }, 'Tasarımlar hazırlanıyor…'); result.replaceChildren(b);
    try {
      const ids = [...st.picked], per = Math.floor(DOC_BUDGET / ids.length);
      const imgs = [];
      for (const [n, id] of ids.entries()) {
        const d = await loadProject(id).catch(() => null); if (!d?.layers) continue;
        b.textContent = `Tasarımlar hazırlanıyor… ${n + 1}/${ids.length}`;
        const j = await designJpeg(d, per);
        imgs.push({ name: d.name || `Tasarım ${n + 1}`, ...j, pid: id });
      }
      if (!imgs.length) throw new Error('Seçilen tasarımlar açılamadı.');
      const s = await getSession(); if (!s?.uid) throw Object.assign(new Error('Onay linki için hesabına giriş yapman gerekiyor.'), { code: 'auth' });
      const title = st.title.trim() || (client ? `${client.name} tasarım onayı` : 'Tasarım onayı');
      const data = buildApproval({ owner: s.uid, title, from: st.from.trim(), note: st.note.trim(), imgs });
      if (approvalBytes(data) > 1_000_000) throw Object.assign(new Error('Tasarımlar tek linke sığmadı. Daha az tasarım seç.'), { code: 'size' });
      b.textContent = 'Link oluşturuluyor…';
      const id = newApprovalId();
      await api().create(id, data);
      await kv.set('approvalPrefs', { from: st.from.trim() }).catch(() => {});
      const list = await listApprovals();
      list.unshift({ id, title, client: client?.name || '', clientId: st.clientId, projectIds: imgs.map(m => m.pid), names: imgs.map(m => m.name), thumbs: await Promise.all(imgs.map(m => thumbOf(m.src))), created: data.created, exp: data.exp, status: 'bekliyor', answers: [], answeredAt: 0 });
      await saveList(list);
      showLink(id, title, client);
      drawSent();
    } catch (e) {
      result.replaceChildren(h('div', { class: 'warn-box', id: 'ap-error' }, h('p', {}, e.message || 'Link oluşturulamadı.'),
        e.code === 'rules' ? h('ol', { class: 'setup-steps' },
          h('li', {}, h('span', {}, 'Aşağıdaki “Kuralları kopyala”ya dokun.')),
          h('li', {}, h('span', {}, 'console.firebase.google.com › layerline › Build (Oluştur) › Firestore Database › Rules (Kurallar).')),
          h('li', {}, h('span', {}, 'Oradaki yazının tamamını silip yapıştır, Publish (Yayınla) de. Sonra burada tekrar dene. Bu kurallar kalıcıdır; bir daha yapıştırman gerekmez.'))) : null,
        e.code === 'rules' ? btn('Kuralları kopyala', async () => (await import('./account.js')).copyRules(), { cls: 'sm primary', id: 'ap-rules' }) : null));
    }
  }
  function showLink(id, title, client) {
    const url = approvalLink(id);
    const msg = `Merhaba${client ? ' ' + client.name : ''}, “${title}” tasarımlarını bu linkten görüp onaylayabilir ya da düzeltme isteyebilirsiniz: ${url}`;
    result.replaceChildren(h('div', { class: 'ap-link', id: 'ap-link' },
      h('b', {}, 'Link hazır'), h('input', { class: 'inp', id: 'ap-url', value: url, readonly: true, onfocus: e => e.target.select() }),
      h('div', { class: 'btnrow' },
        btn('Kopyala', async () => { try { await navigator.clipboard.writeText(msg); toast('Mesaj ve link kopyalandı', { kind: 'ok' }); } catch { toast('Kopyalanamadı'); } }, { icon: 'clipboard', cls: 'primary', id: 'ap-copy' }),
        navigator.share ? btn('Paylaş', () => navigator.share({ text: msg }).catch(() => {}), { icon: 'share', id: 'ap-share' }) : null,
        h('a', { class: 'btn', id: 'ap-wa', href: 'https://wa.me/?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener' }, h('span', {}, 'WhatsApp'))),
      h('p', { class: 'tiny' }, 'Müşteri hesap açmadan açar. Link 60 gün geçerli. Yanıt gelince uygulama açılışta haber verir; aşağıdaki listeden de bakabilirsin.')));
  }
  async function drawSent() {
    const list = await listApprovals();
    sentBox.replaceChildren(h('h4', {}, 'Gönderilen onay linkleri'),
      ...(list.length ? list.slice(0, 30).map(it => {
        const dec = latestDecisions({ imgs: it.names || [], answers: it.answers || [] });
        return h('div', { class: 'ap-sent st-' + (it.status || 'bekliyor'), id: 'ap-s-' + it.id },
          h('div', { class: 'row' }, h('b', { class: 'grow' }, it.title), h('span', { class: 'badge' }, STATUS_TEXT[it.status] || STATUS_TEXT.bekliyor)),
          h('small', {}, `${it.client ? it.client + ' · ' : ''}${formatDateTR(it.created)}${it.answeredAt ? ' · son yanıt ' + formatDateTR(it.answeredAt) : ''}`),
          h('div', { class: 'ap-dec' }, ...(it.names || []).map((n, i) => h('div', { class: 'ap-dec-row' },
            it.thumbs?.[i] ? h('img', { src: it.thumbs[i], alt: '' }) : null,
            h('span', { class: 'grow' }, h('b', {}, n), dec[i] ? h('small', { class: dec[i].s === 'ok' ? 'ok' : 'fix' }, (dec[i].s === 'ok' ? 'Onaylandı' : 'Düzeltme: ') + (dec[i].note ? ' ' + dec[i].note : '') + (dec[i].name ? ` (${dec[i].name})` : '')) : h('small', {}, 'Yanıt yok')),
            it.projectIds?.[i] ? btn('', () => { s.close(); app.openEditor(it.projectIds[i]); }, { icon: 'right', cls: 'icon sm ghost', title: 'Tasarımı aç' }) : null))),
          h('div', { class: 'btnrow' },
            btn('Linki kopyala', async () => { try { await navigator.clipboard.writeText(approvalLink(it.id)); toast('Link kopyalandı', { kind: 'ok' }); } catch { toast('Kopyalanamadı'); } }, { icon: 'clipboard', cls: 'sm', id: 'ap-cp-' + it.id }),
            btn('Sil', async () => {
              if (!await confirmBox('Onay linki silinsin mi?', 'Müşteri bu linki artık açamaz.', { ok: 'Sil', danger: true })) return;
              try { await api().remove(it.id); } catch (e) { return toast(e.message, { kind: 'bad' }); }
              await saveList((await listApprovals()).filter(x => x.id !== it.id)); drawSent();
            }, { icon: 'trash', cls: 'sm ghost', id: 'ap-del-' + it.id })));
      }) : [h('div', { class: 'empty' }, 'Henüz onay linki göndermedin.')]),
      list.length ? btn('Yanıtları yenile', async () => {
        try { const ids = (await listApprovals()).map(x => x.id); const fresh = await refreshApprovals({ ids }); toast(fresh.length ? `${fresh.length} yeni yanıt` : 'Yeni yanıt yok', { kind: 'ok' }); drawSent(); }
        catch (e) { toast(e.message, { kind: 'bad' }); }
      }, { icon: 'restore', cls: 'block', id: 'ap-refresh' }) : null);
    const l2 = await listApprovals(); if (l2.some(x => x.unseen)) { l2.forEach(x => { x.unseen = false; }); saveList(l2); }
  }
  const cSel = h('select', { class: 'inp', id: 'ap-client', onchange: () => { st.clientId = cSel.value || null; drawPick(); } },
    h('option', { value: '' }, 'Bütün çalışmalar'), clients.map(c => h('option', { value: c.id, selected: st.clientId === c.id }, c.name)));
  const s = sheet({
    title: 'Onay linki', full: true, cls: 'ap-sheet',
    body: h('div', { class: 'col', id: 'ap-edit' },
      h('p', { class: 'tiny' }, 'Tasarımları seç, link oluştur, WhatsApp’tan gönder. Müşteri hesap açmadan her tasarım için “Onaylıyorum” ya da “Düzeltme istiyorum” der, notunu yazar.'),
      cSel, pickBox, count, titleIn, fromIn, noteIn,
      btn('Onay linki oluştur', create, { icon: 'share', cls: 'primary block', id: 'ap-create' }),
      result, sentBox),
  });
  drawPick(); drawSent();
  return { create, close: () => s.close(), refresh: drawSent };
}
function thumbOf(src) {
  // listede göstermek için çok küçük kopya (eşitlemede yer tutmasın)
  try {
    const im = new Image(); im.src = src;
    return new Promise(r => { im.onload = () => { const k = 96 / Math.max(im.width, im.height), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); r(c.toDataURL('image/jpeg', 0.7)); }; im.onerror = () => r(''); });
  } catch { return ''; }
}
