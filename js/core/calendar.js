// İçerik takvimi: hangi müşteriye hangi gün ne paylaşılacak.
// Her kayıt cihazda: { id, date 'YYYY-MM-DD', time 'HH:MM', clientId, projectId, title, caption, status, createdAt }
import { store } from './store.js';
import { uid } from './util.js';

export const STATUSES = [
  { id: 'plan', label: 'Planlandı' },
  { id: 'ready', label: 'Hazır' },
  { id: 'posted', label: 'Paylaşıldı' },
];
export const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export function fmtDay(s) { const d = parseYmd(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'][d.getDay()]}`; }

// Ay ızgarası: pazartesiden başlayan 6 hafta (42 gün)
export function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const shift = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - shift);
  const out = [];
  for (let i = 0; i < 42; i++) { const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i); out.push({ date: ymd(d), day: d.getDate(), inMonth: d.getMonth() === month }); }
  return out;
}

export function normalizePost(p) {
  return {
    id: p.id || uid('post'), date: p.date || ymd(new Date()), time: /^\d{2}:\d{2}$/.test(p.time || '') ? p.time : '19:00',
    clientId: p.clientId || null, projectId: p.projectId || null, title: (p.title || '').slice(0, 120), caption: p.caption || '',
    status: STATUSES.some(s => s.id === p.status) ? p.status : 'plan', createdAt: p.createdAt || Date.now(),
    ...(p.specialDay ? { specialDay: String(p.specialDay).slice(0, 40) } : {}),
  };
}
export async function listPosts({ clientId = null, from = null, to = null } = {}) {
  const all = await store.all('posts');
  return all.filter(p => (!clientId || p.clientId === clientId) && (!from || p.date >= from) && (!to || p.date <= to))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
export async function savePost(p) { const n = normalizePost(p); await store.put('posts', n); return n; }
export async function deletePost(id) { await store.del('posts', id); }

// Profil önizlemesi: Instagram'da en yeni gönderi sol üstte görünür; paylaşılmış + planlanmış, tarihe göre yeniden eskiye
export function profileOrder(posts) {
  return posts.slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
}
// Bugün paylaşılacak ama henüz paylaşılmamış olanlar (başlangıç ekranındaki hatırlatma için)
export function dueToday(posts, today = ymd(new Date())) {
  return posts.filter(p => p.date === today && p.status !== 'posted');
}
// Geciken: tarihi geçmiş ama paylaşıldı işaretlenmemiş
export function overdue(posts, today = ymd(new Date())) {
  return posts.filter(p => p.date < today && p.status !== 'posted');
}
