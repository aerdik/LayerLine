// Layer AI: cihazda çalışan, internetsiz komut anlayıcı. Ücretli yapay zeka ya da dış servis kullanmaz.
// Günlük Türkçe cümleyi ("parlaklığı biraz artır", "logoyu %20 büyüt", "yazıyı lacivert yap", "hikâye boyutu yap")
// eylem tarifine çevirir. Tarifler saf veridir; uygulamayı arayüz (ui/layerai.js) yapar. Bu dosya tarayıcısız test edilir.
import { normTR } from './util.js';

// ——— Sayılar: rakam, yüzde, yazıyla sayı ———
const NUMW = { sifir: 0, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90, yuz: 100 };
export function readNumber(q) {
  // q: normTR edilmiş metin. "-15", "+20", "20", "yuzde 20", "on bes" → sayı (işaretli). Yoksa null.
  const m = q.match(/(^|\s)([+-]?)\s?(\d+(?:[.,]\d+)?)(\s|$)/);
  if (m) return { n: parseFloat(m[3].replace(',', '.')), sign: m[2] === '-' ? -1 : m[2] === '+' ? 1 : 0 };
  const ws = q.split(' '); let n = null;
  for (let i = 0; i < ws.length; i++) {
    const v = NUMW[ws[i]]; if (v === undefined || (ws[i] === 'bir' && !/^(on|yirmi|otuz|kirk|elli|derece|kat|yuzde)/.test(ws[i + 1] || '') && n === null)) continue;
    if (ws[i] === 'bir' && n === null && /^(derece|kat)/.test(ws[i + 1] || '')) { n = 1; break; }
    n = (n || 0) + v;
    if (NUMW[ws[i + 1]] === undefined) break;
  }
  return n === null ? null : { n, sign: 0 };
}

// ——— Renkler ———
export const COLOR_WORDS = [
  ['kirmizi', '#e5262b'], ['bordo', '#7a1428'], ['pembe', '#ec5b9b'], ['fusya', '#d81b7f'], ['turuncu', '#f47b20'], ['sari', '#f6c90e'],
  ['altin', '#c9a24a'], ['yesil', '#2e9d4f'], ['haki', '#6f7442'], ['zumrut', '#0f7d5a'], ['turkuaz', '#18a6a6'], ['camgobegi', '#22b8cf'],
  ['acik mavi', '#5aa9e6'], ['mavi', '#1f6fd1'], ['lacivert', '#13254f'], ['mor', '#6c3bb3'], ['lila', '#b49ae0'], ['kahverengi', '#6b4226'],
  ['kahve', '#6b4226'], ['bej', '#e8dcc4'], ['krem', '#f5efe0'], ['gri', '#8a8f98'], ['gumus', '#c0c4c9'], ['antrasit', '#2f3237'],
  ['siyah', '#0b0b0c'], ['beyaz', '#ffffff'],
];
function findColor(q, ctx) {
  if (/\bmarka(nin)? ren/.test(q) || /\bkurumsal ren/.test(q)) return ctx.brandColor ? { hex: ctx.brandColor, name: 'marka rengi' } : { hex: null, name: 'marka rengi' };
  const hex = q.match(/\b([0-9a-f]{6}|[0-9a-f]{3})\b/);
  if (hex && /[a-f]/.test(hex[1]) || (hex && /\b(renk|kod|hex)/.test(q))) { let x = hex[1]; if (x.length === 3) x = x.split('').map(c => c + c).join(''); return { hex: '#' + x, name: '#' + x }; }
  for (const [w, hx] of COLOR_WORDS) { const re = new RegExp('(^|\\s)' + w.replace(' ', '\\s') + '[a-z]*'); if (re.test(q)) return { hex: hx, name: w.replace('camgobegi', 'camgöbeği').replace('kirmizi', 'kırmızı').replace('sari', 'sarı').replace('gumus', 'gümüş').replace('zumrut', 'zümrüt').replace('fusya', 'fuşya').replace('acik', 'açık').replace('altin', 'altın') }; }
  return null;
}

// ——— Hedef (hangi öğe) ———
const TARGETS = [
  { t: 'logo', re: /\blogo/ },
  { t: 'title', re: /\b(basli[kg]|manset)/ },
  { t: 'text', re: /\b(yazi|metin|text|kelime|harf|telefon numara|fiyat yazi)/ },
  { t: 'image', re: /\b(fotograf|foto|resim|gorsel|goruntu)/ },
  { t: 'shape', re: /\b(sekil|kutu|serit|bant|daire|cerceve)/ },
  { t: 'bg', re: /\b(arka ?plan|arkaplan|zemin|fon\b)/ },
  { t: 'all', re: /\b(hepsi|tum|butun|her sey|herseyi)/ },
  { t: 'sel', re: /\b(bunu|bunun|secili|sectigim|onu|onun)\b/ },
];
function findTarget(q) { for (const x of TARGETS) if (x.re.test(q)) return x.t; return null; }

// ——— Fotoğraf ayarları ———
// key, eş anlamlılar, varsayılan adım, birim çevirisi (kullanıcının sayısı → ayar değeri)
const ADJ = [
  { key: 'exposure', label: 'Pozlama', re: /\b(parlaklik|parlakligi|pozlama|aydinlik|isik|isigi|isigini)/, step: 0.3, conv: n => n / 50, unit: 'EV' },
  { key: 'contrast', label: 'Kontrast', re: /\bkontrast/, step: 15, conv: n => n },
  { key: 'shadows', label: 'Gölgeler', re: /\b(golge|karanlik alan)/, step: 20, conv: n => n },
  { key: 'highlights', label: 'Parlak alanlar', re: /\b(parlak alan|yanik|highlight)/, step: 20, conv: n => n },
  { key: 'temp', label: 'Sıcaklık', re: /\b(sicaklik|sicakligi|renk isisi)/, step: 12, conv: n => n },
  { key: 'vibrance', label: 'Canlılık', re: /\b(canlilik|canliligi)/, step: 15, conv: n => n },
  { key: 'saturation', label: 'Doygunluk', re: /\b(doygunluk|doygunlugu|renkleri|renk doyg)/, step: 15, conv: n => n },
  { key: 'clarity', label: 'Netlik', re: /\b(netlik|netligi|clarity)/, step: 15, conv: n => n },
  { key: 'dehaze', label: 'Pus giderme', re: /\b(pus|sis|bulaniklik)/, step: 20, conv: n => n },
  { key: 'vignette', label: 'Vinyet', re: /\b(vinyet|kenar karart)/, step: 15, conv: n => n },
  { key: 'sharpen', label: 'Keskinlik', re: /\b(keskinlik|keskinligi|keskinlestir)/, step: 20, conv: n => n },
];
// sıfat kalıpları: "daha parlak", "daha sıcak"…
const ADJ_WORDS = [
  { re: /\b(daha )?(parlak|aydinlik|acik)( yap| olsun|las)/, key: 'exposure', dir: 1 },
  { re: /\b(daha )?(karanlik|koyu|los)( yap| olsun|las)/, key: 'exposure', dir: -1 },
  { re: /\b(daha )?sicak( yap| olsun| renk|las)/, key: 'temp', dir: 1 },
  { re: /\b(daha )?soguk( yap| olsun| renk|las)/, key: 'temp', dir: -1 },
  { re: /\b(daha )?canli( yap| olsun|las)/, key: 'vibrance', dir: 1 },
  { re: /\b(daha )?(soluk|mat)( yap| olsun|las)/, key: 'saturation', dir: -1 },
  { re: /\b(daha )?net( yap| olsun|les)/, key: 'clarity', dir: 1 },
  { re: /\bsiyah ?beyaz/, key: 'saturation', set: -100 },
];
const UP = /\b(artir|arttir|yukselt|cogalt|fazla|daha cok|ac\b|acik|kuvvetlendir|guclendir|ekle|yukari|\+)/;
const DOWN = /\b(azalt|dusur|kis\b|kis |eksilt|hafiflet|zayiflat|daha az|asagi|indir|kapat)/;
const AMOUNT = q => (/\b(biraz|azicik|hafif|az)\b/.test(q) ? 0.5 : 1) * (/\b(cok|epey|baya|iyice|asiri)\b/.test(q) ? 2 : 1);

// ——— Boyutlar ———
const SIZES = [
  { re: /\b(hikaye|story|reels|dikey 9|9 16|916)/, w: 1080, h: 1920, label: 'Hikâye / Reels (1080×1920)' },
  { re: /\b(kare|1 1\b|11 boyut)/, w: 1080, h: 1080, label: 'Kare gönderi (1080×1080)' },
  { re: /\b(4 5|45 boyut|dikey gonderi|portre gonderi|gonderi boyut|post boyut)/, w: 1080, h: 1350, label: 'Dikey gönderi 4:5 (1080×1350)' },
  { re: /\b(yatay|16 9|kapak foto)/, w: 1920, h: 1080, label: 'Yatay 16:9 (1920×1080)' },
];

// ——— Ana çevirici ———
// ctx: { inEditor, hasSel, selType, brandColor } (hepsi isteğe bağlı)
// Dönüş: en olası ilk olacak şekilde [{ op, label, score }]
export function interpret(text, ctx = {}) {
  const raw = String(text || '').trim();
  const q = normTR(raw.replace(/%\s?(\d+)/g, ' $1 ').replace(/[“”"]/g, '"'));
  const out = [];
  const add = (op, label, score) => out.push({ op, label, score });
  if (!q) return out;
  const num = readNumber(q);
  const target = findTarget(q);
  const amt = AMOUNT(q);
  const allFlag = /\b(tum|butun|hepsi|her)\b/.test(q);

  // 1) Geri al / yinele
  if (/\b(geri al|geri don|undo|son islemi iptal)/.test(q)) add({ t: 'undo' }, 'Son işlemi geri al', 0.95);
  if (/\b(yinele|ileri al|redo|tekrar uygula)/.test(q)) add({ t: 'redo' }, 'Yinele', 0.9);

  // 2) Yazı ekle: tırnak içi ya da "yaz: …" / "… yazısı ekle"
  const quoted = raw.match(/["“'‘]([^"”'’]{1,120})["”'’]/);
  const yaz = raw.match(/^\s*(?:yaz|yazı ekle|metin ekle)\s*[:\-]?\s+(.{1,120})$/i);
  const ekle = raw.match(/^(.{1,80}?)\s+(?:yazısı|yazisi|diye yazı|diye yaz)\s*(?:ekle|koy|yaz)?\s*$/i);
  const txt = quoted?.[1] || yaz?.[1] || ekle?.[1];
  if (txt && /\b(yaz|ekle|koy|metin)/.test(q)) add({ t: 'addText', text: txt.trim() }, `Yazı ekle: “${txt.trim()}”`, 0.93);

  // 3) Boyut
  if (/\b(boyut|olcu|format|yap|cevir|donustur)/.test(q) || /\b(hikaye|story|reels)\b/.test(q)) {
    for (const s of SIZES) if (s.re.test(q)) { add({ t: 'size', w: s.w, h: s.h }, 'Tuvali çevir: ' + s.label, 0.86); break; }
  }

  // 4) Renk değiştir
  const col = findColor(q, ctx);
  const colorVerb = /\b(yap|olsun|boya|cevir|degistir|renkli|rengini|rengi)/.test(q);
  if (col && colorVerb && !/\bsiyah ?beyaz/.test(q)) {
    const tg = target === 'bg' ? 'bg' : target === 'shape' ? 'shape' : target === 'logo' ? 'logo' : target === 'title' ? 'title' : target === 'text' ? 'text' : target === 'all' ? 'text' : 'sel';
    const where = allFlag && tg === 'text' ? 'Tüm yazılar' : { bg: 'Arka plan', shape: 'Şekil', logo: 'Logo', title: 'Başlık', text: 'Yazı', sel: 'Seçili öğe' }[tg];
    if (col.hex) add({ t: 'color', target: tg, color: col.hex, all: allFlag || target === 'all' }, `${where}: ${col.name}`, 0.9);
    else add({ t: 'note', text: 'Müşteri kartında marka rengi yok. Önce müşteriyi seç ya da kartına renk ekle.' }, 'Marka rengi bulunamadı', 0.5);
  }

  // 5) Katman işlemleri (hedef + fiil)
  const scaleUp = /\b(buyut|buyusun|genislet|iri yap|daha buyuk)/.test(q), scaleDown = /\b(kucult|kucuk yap|daha kucuk|daralt)/.test(q);
  if (scaleUp || scaleDown) {
    let k;
    if (/\b(iki kat|2 kat|ikiye katla)/.test(q)) k = 2; else if (/\b(yarisi|yariya|yari yari)/.test(q)) k = 0.5;
    else { const p = num ? num.n : 15 * amt; k = scaleUp ? 1 + p / 100 : 1 / (1 + p / 100); }
    if (scaleDown && k > 1) k = 1 / k;
    add({ t: 'scale', target: target || 'sel', k: +k.toFixed(3) }, `${tName(target)} ${scaleUp ? 'büyüt' : 'küçült'} (%${Math.round(Math.abs(k - 1) * 100)})`, 0.88);
  }
  const ALIGN = [
    [/\b(ortala|ortaya al|ortaya koy|merkeze)/, 'center', 'ortala'], [/\b(sola (yasla|hizala|al|koy|yanastir)|sol tarafa)/, 'left', 'sola yasla'],
    [/\b(saga (yasla|hizala|al|koy|yanastir)|sag tarafa)/, 'right', 'sağa yasla'], [/\b(uste (al|tasi|yasla|hizala|koy)|yukari tasi|en uste tasi)/, 'top', 'üste yasla'],
    [/\b(alta (al|tasi|yasla|hizala|koy)|asagi tasi|en alta tasi)/, 'bottom', 'alta yasla'],
  ];
  for (const [re, where, lab] of ALIGN) if (re.test(q)) { add({ t: 'align', target: target || 'sel', where }, `${tName(target)} ${lab}`, 0.87); break; }
  if (/\bdondur|egik yap|cevir \d+ derece|\d+ derece/.test(q) && num) add({ t: 'rotate', target: target || 'sel', deg: (num.sign || (/\b(sola|ters)/.test(q) ? -1 : 1)) * num.n }, `${tName(target)} ${num.n}° döndür`, 0.84);
  if (/\b(sil|kaldir|yok et|at\b)/.test(q) && !/\b(arka ?plan[a-z]* (sil|kaldir|temizle)|(zemin|fon)[a-z]* (sil|kaldir|temizle)|damlalik|nesne sil|leke|kumlanma|gurultu|plaka)/.test(q) && target !== 'bg')
    add({ t: 'layer', target: target || 'sel', do: 'delete' }, `${tName(target)} sil`, 0.8);
  if (/\b(kopyala|cogalt|bir tane daha|ikizle)/.test(q)) add({ t: 'layer', target: target || 'sel', do: 'duplicate' }, `${tName(target)} kopyala`, 0.82);
  if (/\b(one getir|en one|uste getir|one al)/.test(q)) add({ t: 'layer', target: target || 'sel', do: 'front' }, `${tName(target)} en öne getir`, 0.83);
  if (/\b(arkaya (al|gonder|at)|en arkaya|alta gonder)/.test(q) && !/\byaziyi arkaya|nesnenin arkas|binanin arkas|arabanin arkas/.test(q)) add({ t: 'layer', target: target || 'sel', do: 'back' }, `${tName(target)} en arkaya gönder`, 0.8);
  if (/\b(gizle|gorunmez yap|sakla)\b/.test(q) && !/\b(plaka|yuz)/.test(q)) add({ t: 'layer', target: target || 'sel', do: 'hide' }, `${tName(target)} gizle`, 0.78);
  if (/\b(kilitle|sabitle)/.test(q)) add({ t: 'layer', target: target || 'sel', do: 'lock' }, `${tName(target)} kilitle`, 0.78);
  if (/\b(saydam|seffaf|opakli|gorunurlu)/.test(q) && num) add({ t: 'opacity', target: target || 'sel', v: Math.max(0, Math.min(100, num.n)) }, `${tNom(target)} görünürlüğü %${num.n}`, 0.85);

  // 6) Fotoğraf ayarları
  let adjDone = ['text', 'title', 'logo', 'shape'].includes(target);
  for (const w of ADJ_WORDS) if (w.re.test(q)) {
    const a = ADJ.find(x => x.key === w.key);
    if (w.set !== undefined) add({ t: 'adjust', key: w.key, set: w.set }, 'Siyah beyaz yap', 0.88);
    else { const d = num ? a.conv(num.n) * w.dir : a.step * amt * w.dir; add({ t: 'adjust', key: w.key, delta: round(d) }, `${a.label} ${w.dir > 0 ? '+' : '−'}${fmt(Math.abs(d), a)}`, 0.85); }
    adjDone = true; break;
  }
  if (!adjDone) for (const a of ADJ) if (a.re.test(q) && !(a.key === 'exposure' && /\b(parlak alan)/.test(q))) {
    if (/\b(sifirla|sifir yap|kaldir|iptal|eski haline|normale)/.test(q)) { add({ t: 'adjust', key: a.key, set: 0 }, `${a.label} sıfırla`, 0.86); break; }
    let dir = DOWN.test(q) ? -1 : UP.test(q) ? 1 : 0;
    if (num && num.sign) dir = num.sign;
    if (!dir && !num) { add({ t: 'adjust', key: a.key, delta: round(a.step * amt) }, `${a.label} +${fmt(a.step * amt, a)}`, 0.6); break; }
    if (!dir && num) { add({ t: 'adjust', key: a.key, set: round(a.conv(num.n)) }, `${a.label} = ${fmt(a.conv(num.n), a)}`, 0.82); break; }
    const d = (num ? a.conv(num.n) : a.step * amt) * dir;
    add({ t: 'adjust', key: a.key, delta: round(d) }, `${a.label} ${dir > 0 ? '+' : '−'}${fmt(Math.abs(d), a)}`, 0.87);
    break;
  }
  if (/\b(ayarlari sifirla|tum ayarlari sifirla|duzenlemeleri sifirla|fotografi eski haline|orijinal haline)/.test(q)) add({ t: 'adjustReset' }, 'Fotoğraf ayarlarını sıfırla', 0.9);

  // 7) Tek dokunuş araçları (doğal cümle → komut)
  const TOOLS = [
    [/\b(otomatik (ayarla|duzelt|iyilestir)|fotografi (duzelt|guzellestir|iyilestir)|sihirli|tek dokunus)/, 'auto-fix', 'Fotoğrafı otomatik düzelt'],
    [/\b(arka ?plan[a-z]* (sil|kaldir|temizle|beyaz yap)|dekupe|arkasini sil|transparan yap)/, 'remove-bg', 'Arka planı kaldır'],
    [/\b(gokyuzu|gok yuzu|bulut)/, 'sky', 'Gökyüzü değiştir'],
    [/\b(gece|aksam (yap|cekimi))/, 'night', 'Gece stüdyosu'],
    [/\b(egri|yamuk|dikey(leri)? duzelt|bina egik|perspektif duzelt)/, 'perspective', 'Perspektif düzeltme'],
    [/\b(kumlanma|gurultu|noise|grenli)/, 'denoise', 'Kumlanma sil'],
    [/\b(nesne sil|istemedigim|cop kutusu sil|kabloyu sil|leke sil|aradan cikar)/, 'smart-fill', 'Nesne sil'],
    [/\b(plaka)/, 'plate', 'Plaka kapat'],
    [/\b(filigran)/, 'watermark', 'Filigran'],
    [/\b(3 ?d|uc boyut)/, '3d-text', '3D yazı'],
    [/\b(kaydet|disa aktar|indir|paylas|instagrama (hazirla|gonder|at))/, 'export', 'Dışa aktar / paylaş'],
    [/\b(hdr)/, 'hdr', 'HDR'],
    [/\b(yuz rotus|cilt|sivilce|yuz guzellestir)/, 'skin', 'Yüz rötuşu'],
    [/\b(logo ekle|logoyu ekle|logo koy)/, 'add-logo', 'Logo ekle'],
    [/\b(fotograf ekle|foto ekle|resim ekle)/, 'add-photo', 'Fotoğraf ekle'],
    [/\b(bilgisayar ?[ae]?|masaustu ?[ne]?e?|drive ?[ae]?) (gonder|yolla|aktar|at|yukle)/, 'send-pc', 'Bilgisayara gönder'],
    [/\bphotoshop ?[ae]? (gonder|yolla|aktar|at|gec)|psd (gonder|yolla)/, 'send-ps', 'Photoshop’a gönder'],
    [/\billustrator ?[ae]? (gonder|yolla|aktar|at|gec)/, 'send-ai', 'Illustrator’a gönder'],
    [/\b(photoshop|illustrator|psd|katmanli (gonder|kaydet|disa)|projeyi gonder|tasarimciya gonder)/, 'project-export', 'Projeyi gönder (Photoshop, Illustrator)'],
    [/\b(qr)/, 'add-qr', 'QR kod ekle'],
    [/\b(yaziya golge|golge ver|golgeli yap|golgesi olsun)/, 'text-shadow', 'Yazıya gölge'],
    [/\b(yaziya kontur|cerceve ciz|kenar cizgisi|dis cizgi)/, 'text-stroke', 'Yazıya kontur'],
    [/\b(font|yazi tipi)/, 'font', 'Yazı tipini değiştir'],
    [/\b(sablon(dan)? (ac|sec|baslat|bul)|sablon goster|sablonlar)/, 'templates', 'Şablonları aç'],
  ];
  if (/\bdamlalik/.test(q) || (/\b(beyaz|duz) ?(fon|zemin)/.test(q) && /\b(sil|kaldir|temizle|at\b)/.test(q))) add({ t: 'cmd', id: 'color-key' }, 'Beyaz damlalıkla zemini sil', 0.9);
  if (/\b(kisi|danisman|emlakci)/.test(q) && /\b(sec|degistir|koy)/.test(q) && /\b(vesikal|foto)/.test(q)) add({ t: 'cmd', id: 'person-pick' }, 'Kişiden seç', 0.85);
  if (/\b(logo|gorsel)/.test(q) && /\b(arka ?plan|zemin|beyaz|seffaf|saydam|transparan|dekupe)/.test(q) && /\b(sil|kaldir|temizle|yap|at\b)/.test(q)) add({ t: 'cmd', id: 'logo-bg' }, 'Logonun arka planını sil', 0.92);
  for (const [re, id, lab] of TOOLS) if (re.test(q)) add({ t: 'cmd', id }, lab, 0.8);

  // tekrarları ayıkla, sırala
  const seen = new Set();
  return out.filter(a => { const k = JSON.stringify(a.op); if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => b.score - a.score);
}
const round = v => Math.round(v * 100) / 100;
function fmt(v, a) { return a.unit === 'EV' ? (Math.round(v * 100) / 100).toString().replace('.', ',') + ' EV' : String(Math.round(v)); }
function tNom(t) { return { logo: 'Logo', title: 'Başlık', text: 'Yazı', image: 'Fotoğraf', shape: 'Şekil', bg: 'Arka plan', all: 'Hepsinin', sel: 'Seçili öğe' }[t] || 'Seçili öğe'; }
function tName(t) { return { logo: 'Logoyu', title: 'Başlığı', text: 'Yazıyı', image: 'Fotoğrafı', shape: 'Şekli', bg: 'Arka planı', all: 'Hepsini', sel: 'Seçili öğeyi' }[t] || 'Seçili öğeyi'; }

// ——— Eylemin uygulanacağı katman(lar) ———
// doc katmanları üzerinde saf seçim: hedef türü ve seçili katmana göre
export function pickTargets(doc, target, selId, { all = false } = {}) {
  const Ls = (doc?.layers || []).filter(L => L.visible !== false);
  const sel = Ls.find(L => L.id === selId) || null;
  const byType = type => Ls.filter(L => L.type === type);
  const texts = byType('text');
  switch (target) {
    case 'logo': { const l = byType('logo'); return sel && sel.type === 'logo' ? [sel] : l.slice(-1); }
    case 'title': { if (sel && sel.type === 'text') return [sel]; const t = [...texts].sort((a, b) => (b.size || 0) * (b.h || 0) - (a.size || 0) * (a.h || 0)); return t.slice(0, 1); }
    case 'text': return all ? texts : sel && sel.type === 'text' ? [sel] : texts.length === 1 ? texts : texts.length ? [[...texts].sort((a, b) => (b.size || 0) - (a.size || 0))[0]] : [];
    case 'image': { if (sel && sel.type === 'image') return [sel]; const im = byType('image').filter(L => L.assetId); return im.length ? [im.reduce((a, b) => (a.w * a.h >= b.w * b.h ? a : b))] : []; }
    case 'shape': return sel && sel.type === 'shape' ? [sel] : byType('shape').slice(-1);
    case 'all': return Ls.filter(L => !L.locked);
    default: return sel ? [sel] : [];
  }
}
// Fotoğraf ayarı için hedef: seçili fotoğraf, yoksa en büyük fotoğraf
export function adjustTarget(doc, selId) { return pickTargets(doc, 'image', selId)[0] || null; }

// ——— Öneriler: duruma göre, dokununca uygulanan çipler ———
// ctx: { inEditor, photo: { mean, p5, p95, sat, tilt } | null, hasLogo, clientLogo, hasText, edgeText, doc:{w,h}, special: {name, days} | null, last: {name, id} | null, adjusted }
export function suggest(ctx = {}) {
  const s = [];
  const push = (label, op, why) => s.push({ label, op, why });
  if (!ctx.inEditor) {
    if (ctx.last) push(`“${ctx.last.name}” devam et`, { t: 'open', id: ctx.last.id }, 'Son çalıştığın tasarım');
    if (ctx.special) push(`${ctx.special.name} için gönderi`, { t: 'cmd', id: 'templates', query: ctx.special.name }, ctx.special.days === 0 ? 'Bugün' : `${ctx.special.days} gün sonra`);
    push('Yeni ilan gönderisi', { t: 'cmd', id: 'templates', query: 'satılık' }, 'Şablondan başla');
    push('Fotoğraf düzelt', { t: 'cmd', id: 'new' }, 'Fotoğrafı aç, ışığı ve rengi ayarla');
    push('Listeden gönderi', { t: 'cmd', id: 'bulk-posts' }, 'Birden çok ilan');
    return s.slice(0, 5);
  }
  const p = ctx.photo;
  if (p) {
    if (p.mean < 0.33 || p.p95 < 0.7) push('Karanlık: ışığı aç', { t: 'adjust', key: 'smartLight', delta: 40 }, 'Fotoğraf karanlık görünüyor');
    else if (p.p95 > 0.985 && p.mean > 0.62) push('Yanık alanları geri getir', { t: 'adjust', key: 'highlights', delta: -35 }, 'Parlak yerler patlamış');
    if (p.p5 > 0.12 && p.p95 < 0.9) push('Kontrastı artır', { t: 'adjust', key: 'contrast', delta: 18 }, 'Fotoğraf soluk');
    if (p.sat !== undefined && p.sat < 0.12) push('Renkleri canlandır', { t: 'adjust', key: 'vibrance', delta: 25 }, 'Renkler donuk');
    if (p.tilt && Math.abs(p.tilt) > 1.2) push('Eğikliği düzelt', { t: 'cmd', id: 'perspective' }, `Dikey çizgiler ${Math.abs(p.tilt).toFixed(1).replace('.', ',')}° eğik`);
    if (!ctx.adjusted && !s.length) push('Tek dokunuşla iyileştir', { t: 'cmd', id: 'auto-fix' }, 'Işık ve renk otomatik');
  }
  if (!ctx.hasLogo && ctx.clientLogo) push('Müşteri logosunu ekle', { t: 'cmd', id: 'brand' }, 'Logo yok');
  if (ctx.edgeText) push('Yazıları kenardan içeri al', { t: 'cmd', id: 'zones' }, 'Bazı yazılar Instagram’ın kestiği kenara yakın');
  if (ctx.doc && ctx.doc.w === ctx.doc.h) push('Hikâye boyutu da çıkar', { t: 'cmd', id: 'other-sizes' }, 'Aynı tasarım, diğer boyutlar');
  if (ctx.hasText) push('Fiyat ve ölçüleri biçimle', { t: 'cmd', id: 'numfmt' }, '3450000 → 3.450.000');
  push('Dışa aktar', { t: 'cmd', id: 'export' }, 'Instagram’a hazır kaydet');
  return s.slice(0, 6);
}

// Fotoğraf ölçümü (tarayıcıda küçültülmüş piksel dizisinden): ortalama ışık, %5 ve %95 dilimleri, doygunluk
export function photoStats(data) {
  const n = data.length / 4; if (!n) return null;
  const hist = new Uint32Array(256); let sum = 0, satSum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b); hist[y]++; sum += y;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); satSum += mx ? (mx - mn) / mx : 0;
  }
  const pct = f => { let c = 0; const t = n * f; for (let i = 0; i < 256; i++) { c += hist[i]; if (c >= t) return i / 255; } return 1; };
  return { mean: sum / n / 255, p5: pct(0.05), p95: pct(0.95), sat: satSum / n };
}
