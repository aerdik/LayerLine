// Bildirim merkezi: onay notları, yaklaşan özel günler, yedek durumu, yeni sürüm. Saf, test edilebilir.
import { latestDecisions, isUnseen } from './approval.js';

const SYNC_BAD = {
  error: ['Yedek alınamadı', 'Son yedekleme sırasında bir hata oldu; internet gelince yeniden denenecek.'],
  'no-rules': ['Otomatik yedek bekliyor', 'Firestore kurallarının bir kez yenilenmesi gerekiyor: Ayarlar › Hesap.'],
  'no-db': ['Otomatik yedek kapalı', 'Firestore açılmalı: Ayarlar › Hesap › Kurulum adım 9.'],
  quota: ['Yedek alanı dolmak üzere', 'Yeni fotoğraflar yedeklenmiyor; projeler, müşteriler ve ayarlar yedeklenmeye devam ediyor.'],
};
// approvals: onay listesi; specials: dueSoon() sonucu; sync: syncState(); update: yeni sürüm bekliyor mu; seen: { id: zaman }
export function buildNotifs({ approvals = [], specials = [], sync = null, signedIn = false, update = false, seen = {}, now = Date.now() } = {}) {
  const list = [];
  if (update) list.push({ id: 'upd', kind: 'update', title: 'Yeni sürüm hazır', text: 'Dokununca uygulama güncellenir; çalışmaların silinmez.', at: now, unread: !seen.upd });
  for (const it of approvals) {
    const dec = latestDecisions({ imgs: it.names || [], answers: it.answers || [] });
    const fixes = dec.map((d, i) => d && d.s === 'fix' && !((it.done?.[it.projectIds?.[i]] || 0) >= d.at) ? { i, d } : null).filter(Boolean);
    const unseen = isUnseen(it);
    if (!fixes.length && !unseen) continue;
    const who = it.client || (it.answers || []).at(-1)?.name || 'Müşterin';
    const oks = dec.filter(d => d && d.s === 'ok').length;
    list.push({
      id: 'ap-' + it.id, kind: fixes.length ? 'fix' : 'ok', aid: it.id,
      title: fixes.length ? `${who} düzeltme istedi` : `${who} onayladı`,
      text: fixes.length ? fixes.map(({ i, d }) => `${it.names?.[i] || (i + 1) + '. tasarım'}: ${d.note || 'düzeltme istendi'}`).join('\n') : `${it.title || 'Onay linki'}: ${oks} tasarım onaylandı.`,
      pid: fixes.length ? it.projectIds?.[fixes[0].i] || null : null,
      at: it.answeredAt || it.created || now, unread: unseen,
    });
  }
  for (const d of specials) {
    const id = `sd-${d.id}-${d.date}`;
    list.push({ id, kind: 'special', title: d.inDays === 0 ? `Bugün: ${d.name}` : d.inDays === 1 ? `Yarın: ${d.name}` : `${d.inDays} gün sonra: ${d.name}`, text: 'Gönderisini şimdiden hazırlayıp takvime koyabilirsin.', at: now - d.inDays, dayId: d.id, unread: !seen[id] });
  }
  if (signedIn && sync && SYNC_BAD[sync.status]) {
    const [title, text] = SYNC_BAD[sync.status];
    const id = 'sync-' + sync.status;
    list.push({ id, kind: 'sync', title, text, at: now, unread: !seen[id] });
  }
  const rank = { update: 0, fix: 1, sync: 2, ok: 3, special: 4 };
  return list.sort((a, b) => (b.unread - a.unread) || (rank[a.kind] - rank[b.kind]) || (b.at - a.at));
}
export const unreadCount = list => list.filter(n => n.unread).length;
// Okundu bilgisi: yalnız hâlâ geçerli olanlar saklanır (liste şişmesin)
export function markAllSeen(seen = {}, list = [], now = Date.now()) {
  const out = {};
  for (const n of list) if (!n.id.startsWith('ap-')) out[n.id] = seen[n.id] || now;
  return out;
}
