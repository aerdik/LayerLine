// Editörün alt araç çubuğu: hangi araçlar görünsün, hangi sırayla (Ayarlar › Araç çubuğu).
export const TOOL_LIST = [
  { id: 'add', icon: 'plus', label: 'Ekle' },
  { id: 'photo', icon: 'image', label: 'Fotoğraf' },
  { id: 'text', icon: 'text', label: 'Yazı' },
  { id: 'shape', icon: 'shape', label: 'Şekil' },
  { id: 'logo', icon: 'logo', label: 'Logo' },
  { id: 'brand', icon: 'palette', label: 'Marka' },
  { id: 'layers', icon: 'layers', label: 'Katmanlar' },
  { id: 'canvas', icon: 'frame', label: 'Tuval' },
  { id: 'develop', rail: true, icon: 'sun', label: 'Düzenle', extra: true },
  { id: 'advanced', rail: true, icon: 'brush', label: 'İleri', extra: true },
  { id: 'draw', icon: 'pen', label: 'Çizim', extra: true },
  { id: 'night', rail: true, icon: 'moon', label: 'Gece', extra: true },
  { id: 'weather', rail: true, icon: 'cloud', label: 'Hava', extra: true },
  { id: 'logostudio', icon: 'sparkle', label: 'Logo stüdyosu', extra: true },
  { id: 'versions', icon: 'restore', label: 'Sürümler', extra: true },
  { id: 'calendar', icon: 'clock', label: 'Takvime ekle', extra: true },
  { id: 'fx', rail: true, icon: 'fx', label: 'Efekt', extra: true },
  { id: 'hide', rail: true, icon: 'blur', label: 'Gizle', extra: true },
  { id: 'undo', icon: 'undo', label: 'Geri al', extra: true },
  { id: 'redo', icon: 'redo', label: 'Yinele', extra: true },
  { id: 'export', icon: 'share', label: 'Dışa aktar', extra: true },
  { id: 'finder', icon: 'sparkle', label: 'Layer AI', extra: true },
];
const IDS = TOOL_LIST.map(t => t.id);
// Sol çubukta ilk açılışta görünenler: temel araçlar + sık kullanılan fotoğraf araçları (rail)
export const DEFAULT_HIDDEN = TOOL_LIST.filter(t => t.extra && !t.rail).map(t => t.id);

// settings.tools = { order: [...], hidden: [...] }
export function toolOrder(settings = {}) {
  const cfg = settings.tools || {};
  const ord = Array.isArray(cfg.order) ? cfg.order.filter(x => IDS.includes(x)) : [];
  for (const x of IDS) if (!ord.includes(x)) { if (x === 'add') ord.unshift(x); else ord.push(x); }
  const hidden = new Set(Array.isArray(cfg.hidden) ? cfg.hidden : DEFAULT_HIDDEN);
  return ord.map(id => ({ ...TOOL_LIST.find(t => t.id === id), hidden: hidden.has(id) }));
}
export function visibleTools(settings) { return toolOrder(settings).filter(t => !t.hidden); }
// Logo çalışmasında Logo stüdyosu her zaman görünsün (Çizim'den önce, yoksa sona)
export function withLogoTool(list) {
  if (list.some(t => t.id === 'logostudio')) return list;
  const t = TOOL_LIST.find(x => x.id === 'logostudio'), i = list.findIndex(x => x.id === 'layers');
  const out = [...list]; out.splice(i >= 0 ? i : out.length, 0, t); return out;
}

// Klavye kısayolları (iPad klavyesi / bilgisayar). Ayarlar › Kısayollar'dan değiştirilebilir.
export const SHORTCUTS = [
  { id: 'undo', label: 'Geri al', def: 'mod+z' },
  { id: 'redo', label: 'Yinele', def: 'mod+shift+z' },
  { id: 'duplicate', label: 'Kopyasını oluştur', def: 'mod+d' },
  { id: 'save', label: 'Kaydet', def: 'mod+s' },
  { id: 'export', label: 'Dışa aktar', def: 'mod+e' },
  { id: 'fit', label: 'Ekrana sığdır', def: 'mod+0' },
  { id: 'add', label: 'Ekle menüsü', def: 'a' },
  { id: 'text', label: 'Yazı ekle', def: 't' },
  { id: 'shape', label: 'Şekil ekle', def: 's' },
  { id: 'photo', label: 'Fotoğraf ekle', def: 'p' },
  { id: 'hide', label: 'Gizleme alanı ekle', def: 'b' },
  { id: 'develop', label: 'Fotoğrafı düzenle', def: 'd' },
  { id: 'advanced', label: 'İleri araçlar (silme, kumlanma…)', def: 'e' },
  { id: 'night', label: 'Gece stüdyosu', def: 'g' },
  { id: 'weather', label: 'Hava stüdyosu', def: 'h' },
  { id: 'layers', label: 'Katmanlar', def: 'l' },
  { id: 'zoomIn', label: 'Yakınlaştır', def: '=' },
  { id: 'zoomOut', label: 'Uzaklaştır', def: '-' },
  { id: 'zones', label: 'Ölü alanları aç/kapa', def: 'z' },
  { id: 'finder', label: 'Layer AI (yaz, yapsın)', def: 'mod+k' },
];
export function keyName(e) {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
  if (['meta', 'control', 'shift', 'alt'].includes(k)) return '';
  return (e.metaKey || e.ctrlKey ? 'mod+' : '') + (e.altKey ? 'alt+' : '') + (e.shiftKey && k.length > 1 ? 'shift+' : e.shiftKey && /[a-z0-9]/.test(k) ? 'shift+' : '') + (k === '+' ? '=' : k);
}
export function shortcutMap(settings = {}) {
  const over = settings.shortcuts || {};
  const m = new Map();
  for (const s of SHORTCUTS) { const key = over[s.id] ?? s.def; if (key) m.set(key, s.id); }
  return m;
}
// ⌘ basılı tutunca açılan kısayol listesi: ayarlanabilir olanlar + sabit olanlar
export const FIXED_KEYS = [
  { label: 'Hepsini seç', key: 'mod+a' }, { label: 'Grupla', key: 'mod+g' }, { label: 'Grubu çöz', key: 'mod+shift+g' },
  { label: 'Seçileni sil', key: 'backspace' }, { label: 'Kaydır (1 px, ⇧ ile 10 px)', key: 'arrowleft' }, { label: 'Seçimi bırak', key: 'escape' },
  { label: 'Bu listeyi aç', key: '?' },
];
export function shortcutList(settings = {}) {
  const over = settings.shortcuts || {};
  return [...SHORTCUTS.map(s => ({ id: s.id, label: s.label, key: over[s.id] ?? s.def })).filter(s => s.key), ...FIXED_KEYS.map(f => ({ ...f, fixed: true }))];
}
export function prettyKey(k) {
  if (!k) return '—';
  return k.split('+').map(p => ({ mod: '⌘', shift: '⇧', alt: '⌥', '=': '+', arrowleft: '←', arrowright: '→', arrowup: '↑', arrowdown: '↓', ' ': 'Boşluk', backspace: '⌫', escape: 'Esc' }[p] || p.toUpperCase())).join(' ');
}
