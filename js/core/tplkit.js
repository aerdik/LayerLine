// Kurumsal şablon yapı taşları (0.43+): kişi çerçeveleri (kesik, daire, kemer, altıgen, yıldız/daire/kemer taşmalı,
// polaroid), ad plakası, başlık, hap düğme, rozet, damga, kurdele, zemin çeşitleri ve alt bantlar. Her şablon kendi
// kompozisyonunu bu parçalardan kurar; görünüm (Neon, Cam, Krom, Altın, 3D) efektleri tplpack6.look ile gelir.
import { makeFx } from './effects.js';
import { resolveColor } from './tplengine.js';
import { look, STILLER } from './tplpack6.js';

export const SIZES = ['post45', 'post11', 'post34', 'story'];
export const stilF = def => ({ key: 'stil', label: 'Görünüm (efekt stili)', type: 'choice', options: STILLER, def });
export const personF = (key = 'kisi', label = 'Kişi (danışman)') => ({ key, label, type: 'person' });
const HEX = [[0.5, 0], [1, 0.25], [1, 0.75], [0.5, 1], [0, 0.75], [0, 0.25]];
const DIAMOND = [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]];

export function kit(ctx, k) {
  const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1;
  const hex = t => resolveColor(t, ctx.colors).slice(0, 7);
  const T = (bind, box, o = {}) => k.text(bind, box, { ...o, size: (o.size || 40) * s, minSize: o.minSize ?? Math.max(10, Math.round((o.size || 40) * 0.38)) });
  const firstKey = b => (String(b).match(/\{([^}|:]+)/) || [])[1];
  const fx = (L, list) => { L.effects = list.map(([t, o]) => makeFx(t, o)); return L; };
  const fh = 86 * u * s;
  const K = {
    lk, s, W, H, u, sq, hex, fx,
    // alt bandın üstü (kesik kişiler buraya oturur)
    bandTop: H - fh - 48 * u,
    // yazılar
    head: (b, box, o = {}) => lk.head(T(b, box, { font: 'heading', w: 900, color: 'light', upper: true, maxLines: 2, lh: 1, align: 'center', ...o })),
    text: (b, box, o = {}) => lk.soft(T(b, box, { font: 'body', w: 600, color: 'light', maxLines: 1, align: 'center', ...o })),
    plain: (b, box, o = {}) => T(b, box, { font: 'body', w: 600, color: 'light', maxLines: 1, align: 'center', ...o }),
    script: (b, box, o = {}) => lk.soft(T(b, box, { font: 'script', color: 'secondary^dark', maxLines: 1, align: 'center', size: 60, ...o })),
    pill: (b, box, o = {}) => [
      lk.accent(k.rect(box, { fill: o.fill || 'secondary', radius: box[3] / 2, showIf: o.showIf ?? (firstKey(b) ? `{${firstKey(b)}}` : undefined), name: (o.name || 'Hap') + ' zemini' })),
      T(b, box, { font: 'heading', w: 800, color: 'on:' + (o.fill || 'secondary'), align: 'center', maxLines: 1, upper: o.upper ?? true, tr: o.tr ?? 50, size: o.size || 30, name: o.name || 'Hap yazısı', key: o.key }),
    ],
    // kişi: shape = cut | circle | rounded | arch | hex | diamond | polaroid | popCircle | popStar | popArch
    person(key, box, shape = 'cut', o = {}) {
      const [x, y, w, h] = box, nm = o.name || 'Kişi fotoğrafı', out = [];
      if (shape === 'cut') { out.push(k.photo(key, box, { cutout: true, name: nm })); return out; }
      if (shape === 'circle' || shape === 'rounded') {
        const r = shape === 'circle' ? Math.min(w, h) / 2 : (o.radius || 36 * u);
        if (o.ring !== false) out.push(lk.accent(k.rect([x - 8 * u, y - 8 * u, w + 16 * u, h + 16 * u], { stroke: o.ringColor || 'secondary', sw: 6 * u, radius: shape === 'circle' ? (Math.min(w, h) + 16 * u) / 2 : r + 8 * u, name: 'Çerçeve' })));
        out.push(k.photo(key, box, { radius: r, name: nm }));
        return out;
      }
      if (shape === 'arch' || shape === 'hex' || shape === 'diamond') {
        if (o.ring !== false) {
          const pad = 10 * u;
          const fr = shape === 'arch' ? k.rect([x - pad, y - pad, w + pad * 2, h + pad * 2], { stroke: o.ringColor || 'secondary', sw: 6 * u, radius: (w + pad * 2) / 2, name: 'Kemer çerçeve' })
            : k.poly(shape === 'hex' ? HEX : DIAMOND, [x - pad, y - pad, w + pad * 2, h + pad * 2], { stroke: o.ringColor || 'secondary', sw: 6 * u, name: shape === 'hex' ? 'Altıgen çerçeve' : 'Elmas çerçeve' });
          out.push(lk.accent(fr));
        }
        const P = k.photo(key, box, { mask: shape === 'arch' ? 'arch' : 'poly', name: nm });
        if (shape !== 'arch') P.maskPoly = (shape === 'hex' ? HEX : DIAMOND).map(p => [...p]);
        out.push(P); return out;
      }
      if (shape === 'polaroid') {
        // kart döner; fotoğraf kartın merkezine göre döndürülmüş yerde kurulur (kutu merkezi = döndürülmüş merkez)
        const rot = o.rot ?? -4, pad = Math.min(w, h) * 0.06, ch = h + pad * 4.2;
        const cx = x + w / 2, cy = y - pad + ch / 2, a = rot * Math.PI / 180, dy = (y + h / 2) - cy;
        const card = k.rect([x - pad, y - pad, w + pad * 2, ch], { fill: '#ffffff', name: 'Polaroid kart' }); card.rot = rot; card.roles.fill = null;
        card.effects = [makeFx('drop', { dx: 0, dy: Math.round(14 * u), blur: Math.round(30 * u), opacity: 45, color: '#000000' })];
        const px = cx - dy * Math.sin(a), py = cy + dy * Math.cos(a);
        const P = k.photo(key, [px - w / 2, py - h / 2, w, h], { name: nm }); P.rot = rot;
        out.push(card, P);
        if (o.caption) {
          const cdy = (y + h + pad * 1.9) - cy, qx = cx - cdy * Math.sin(a), qy = cy + cdy * Math.cos(a);
          const cap = T(o.caption, [qx - w / 2, qy - pad * 1.3, w, pad * 2.6], { font: 'script', color: '#1b1d22', size: 44, maxLines: 1, name: 'Polaroid notu' }); cap.rot = rot; cap.roles.fill = null; out.push(cap);
        }
        return out;
      }
      // taşmalı: kişi şeklin içinde, başı şeklin dışında; şeklin alt kısmı önde
      const d = o.d || w * 1.0;
      const shapeBox = o.shapeBox || (shape === 'popStar' ? [x - w * 0.06, y + h * 0.16, w * 1.12, h * 0.84]
        : shape === 'popArch' ? [x, y + h * 0.22, w, h * 0.78] : [x + (w - d) / 2, y + h - d, d, d]);
      const [sx, sy, sw, sh] = shapeBox;
      const fillS = shape === 'popStar' ? k.star(shapeBox, { fill: o.fill || 'secondary@0.18', name: 'Yıldız (dolgu)' })
        : shape === 'popArch' ? k.rect(shapeBox, { fill: o.fill || 'secondary@0.22', radius: sw / 2, name: 'Kemer (dolgu)' })
        : k.ellipse(shapeBox, { fill: o.fill || 'secondary@0.22', name: 'Daire (dolgu)' });
      fx(fillS, [['glow', { size: Math.round(40 * u), opacity: 40, color: hex('secondary') }]]);
      const lineS = shape === 'popStar' ? k.star([sx + sw * 0.04, sy + sh * 0.04, sw * 0.92, sh * 0.92], { stroke: 'secondary', sw: 10 * u, name: 'Yıldız çizgisi' })
        : shape === 'popArch' ? k.rect([sx, sy, sw, sh], { stroke: 'secondary', sw: 8 * u, radius: sw / 2, name: 'Kemer çizgisi' })
        : k.ellipse([sx, sy, sw, sh], { stroke: 'secondary', sw: 8 * u, name: 'Daire çizgisi' });
      lk.accent(lineS);
      const P = k.photo(key, box, { cutout: true, name: nm });
      P.merge = { mode: 'pop', shape: fillS.id, line: o.line ?? 0.3, soft: 10, paint: [] };
      if (o.front !== false) P.front = { on: true, shape: lineS.id, line: shape === 'popStar' ? 0.62 : 0.72, soft: 6, paint: [] };
      out.push(fillS, lineS, P); return out;
    },
    // ad + unvan (+ telefon)
    plate(key, box, o = {}) {
      const [x, y, w, h] = box, al = o.align || 'center', out = [];
      if (o.band) out.push(K.lk.panel(k.rect([x, y, w, h], { fill: o.band, radius: o.radius ?? 0, name: 'Ad bandı' })));
      out.push(K.head(`{${key}}`, [x + (o.band ? 24 * u : 0), y + h * 0.06, w - (o.band ? 48 * u : 0), h * 0.5], { size: o.size || 52, maxLines: 1, align: al, name: o.nameLabel || 'Ad soyad' }));
      out.push(K.text(`{${key}.unvan}`, [x + (o.band ? 24 * u : 0), y + h * 0.56, w - (o.band ? 48 * u : 0), h * 0.32], { size: (o.size || 52) * 0.5, w: 500, align: al, upper: !!o.upperTitle, tr: o.upperTitle ? 80 : 0, color: o.titleColor || 'light', name: 'Unvan' }));
      if (o.phone) out.push(K.text(`{${key}.telefon|telefon}`, [x, y + h + 6 * u, w, h * 0.36], { size: (o.size || 52) * 0.5, w: 700, align: al, name: 'Telefon' }));
      return out;
    },
    icon: (id, box, o = {}) => k.icon(id, box, { fill: o.fill || 'secondary', name: o.name || 'İkon' }),
    // zeminler
    bg(kind = 'grad', o = {}) {
      const out = [];
      if (kind === 'photo') { out.push(k.photo(o.slot || 'foto1', [0, 0, W, H], { name: 'Fotoğraf' }), k.rect([0, H * (o.from ?? 0.35), W, H * (1 - (o.from ?? 0.35))], { fill: 'dark@0', fill2: 'dark@0.9', angle: 180, name: 'Koyu geçiş' })); return out; }
      const dark = lk.dark;
      out.push(k.rect([0, 0, W, H], { fill: dark ? 'dark' : 'primary', fill2: dark ? 'primary' : 'dark', angle: o.angle ?? 160, name: 'Zemin' }));
      if (kind === 'spot') out.push(k.ellipse([W * (o.x ?? 0.5) - W * 0.8, H * (o.y ?? 0.4) - W * 0.8, W * 1.6, W * 1.6], { fill: 'secondary@0.38', fill2: 'secondary@0', radial: true, name: 'Işık' }));
      if (kind === 'split') out.push(k.rect(o.vertical ? [W * (o.at ?? 0.5), 0, W * (1 - (o.at ?? 0.5)), H] : [0, H * (o.at ?? 0.5), W, H * (1 - (o.at ?? 0.5))], { fill: o.fill || 'secondary@0.16', name: 'İkinci renk alan' }));
      if (kind === 'diag') out.push(k.poly(o.pts || [[0, 0.62], [1, 0.38], [1, 1], [0, 1]], [0, 0, W, H], { fill: o.fill || 'secondary@0.18', name: 'Eğik alan' }));
      if (kind === 'rays') { for (let i = 0; i < (o.n || 12); i++) { const a = i * 360 / (o.n || 12); const r = k.poly([[0.5, 0.5], [0.47, 0], [0.53, 0]], [W * (o.x ?? 0.5) - H, H * (o.y ?? 0.4) - H, H * 2, H * 2], { fill: 'light@0.05', name: 'Işın' }); r.rot = a; out.push(r); } }
      if (kind === 'dots') { let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < (o.n || 40); i++) { const r = (4 + rnd() * 10) * u; out.push(k.ellipse([rnd() * W, rnd() * H, r, r], { fill: (i % 3 ? 'secondary@' : 'light@') + (0.25 + rnd() * 0.5).toFixed(2), name: 'Konfeti' })); } }
      if (kind === 'stripes') for (let i = 0; i < 6; i++) { const b = k.rect([-W * 0.2 + i * W * 0.26, -H * 0.2, W * 0.08, H * 1.4], { fill: 'light@0.04', name: 'Çizgi deseni' }); b.rot = 20; out.push(b); }
      if (kind === 'frame') out.push(lk.accent(k.rect([W * 0.04, H * 0.03, W * 0.92, H * 0.94], { stroke: 'secondary', sw: 4 * u, radius: 10 * u, name: 'Dış çerçeve' })), k.rect([W * 0.06, H * 0.045, W * 0.88, H * 0.91], { stroke: 'secondary@0.5', sw: 2 * u, radius: 6 * u, name: 'İç çerçeve' }));
      return out;
    },
    // alt bantlar
    foot(v = 'split', o = {}) {
      const h = (o.h || 86) * u * s, y = o.y ?? H - h - 30 * u;
      if (v === 'center') return [k.logo([W * 0.3, y, W * 0.4, h], 'photo', { align: 'c' })];
      if (v === 'band') return [k.rect([0, y - 18 * u, W, h + 48 * u], { fill: 'dark@0.82', name: 'Alt bant' }), k.logo([W * 0.05, y, W * 0.3, h], 'photo', { align: 'l' }), K.plain('{telefon}', [W * 0.4, y, W * 0.55, h * 0.55], { size: 32, w: 700, align: 'right', name: 'Telefon' }), K.plain('{web|instagram}', [W * 0.4, y + h * 0.55, W * 0.55, h * 0.45], { size: 24, w: 500, align: 'right', color: 'light@0.85', name: 'Web / Instagram' })];
      if (v === 'logo') return [k.logo([W * 0.06, y, W * 0.3, h], 'photo', { align: 'l' })];
      return [k.logo([W * 0.06, y, W * 0.3, h], 'photo', { align: 'l' }), K.text('{telefon}', [W * 0.4, y, W * 0.54, h * 0.55], { size: 32, w: 700, align: 'right', name: 'Telefon' }), K.text('{web|instagram}', [W * 0.4, y + h * 0.55, W * 0.54, h * 0.45], { size: 24, w: 500, align: 'right', color: 'light@0.85', name: 'Web / Instagram' })];
    },
    stamp(b, box, rot = -10) { const f = lk.accent(k.rect(box, { stroke: 'secondary', sw: 10 * u, radius: 18 * u, name: 'Damga çerçevesi' })); f.rot = rot; const t = K.head(b, box, { size: 110, maxLines: 1, tr: 60, name: 'Damga yazısı' }); t.rot = rot; return [f, t]; },
    ribbon(b, box, o = {}) {
      const [x, y, w, h] = box;
      const tl = k.poly([[0, 0], [1, 0], [0.75, 0.5], [1, 1], [0, 1]], [x - h * 0.9, y + h * 0.25, h * 1.1, h], { fill: o.dark || 'primary', name: 'Kurdele ucu' });
      const tr = k.poly([[0, 0], [1, 0], [1, 1], [0, 1], [0.25, 0.5]], [x + w - h * 0.2, y + h * 0.25, h * 1.1, h], { fill: o.dark || 'primary', name: 'Kurdele ucu' });
      const band = lk.accent(k.rect(box, { fill: o.fill || 'secondary', name: 'Kurdele' }));
      return [tl, tr, band, T(b, box, { font: 'heading', w: 900, color: 'on:' + (o.fill || 'secondary'), align: 'center', maxLines: 1, upper: true, size: o.size || 48, tr: 40, name: 'Kurdele yazısı', key: o.key })];
    },
    medal(b, box) {
      const [x, y, w] = box;
      return [
        k.poly([[0.2, 0], [0.45, 0], [0.45, 1], [0.32, 0.86], [0.2, 1]], [x, y + w * 0.7, w, w * 0.7], { fill: 'primary', name: 'Madalya kurdelesi' }),
        k.poly([[0.55, 0], [0.8, 0], [0.8, 1], [0.68, 0.86], [0.55, 1]], [x, y + w * 0.7, w, w * 0.7], { fill: 'primary', name: 'Madalya kurdelesi' }),
        lk.accent(k.ellipse([x, y, w, w], { fill: 'secondary', name: 'Madalya' })),
        k.ellipse([x + w * 0.1, y + w * 0.1, w * 0.8, w * 0.8], { stroke: 'on:secondary', sw: 4 * u, name: 'Madalya iç halka' }),
        T(b, [x, y + w * 0.18, w, w * 0.64], { font: 'heading', w: 900, color: 'on:secondary', align: 'center', maxLines: 1, size: 120, name: 'Madalya yazısı' }),
      ];
    },
  };
  return K;
}
