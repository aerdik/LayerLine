// Yazıyı konunun arkasına alma: saf yardımcılar (arayüzden bağımsız, testli)
import { uid } from './util.js';

// Sıralama: konu kopyası başlığın hemen üstüne konur. Başlık: şablonun "arkada kalsın" dediği yazı, yoksa
// fotoğrafın üstündeki en büyük yazı. Başlığın üstündeki küçük yazılar (telefon, alt bant) konunun önünde kalır.
export function behindOrder(layers, photoId) {
  const pi = layers.findIndex(l => l.id === photoId);
  let pick = -1, best = -1;
  for (let i = pi + 1; i < layers.length; i++) {
    const l = layers[i]; if (l.type !== 'text' || l.visible === false) continue;
    const score = (l.behind ? 1e9 : 0) + (l.size || 0);
    if (score >= best) { best = score; pick = i; }
  }
  return { photoIndex: pi, insertAt: pick >= 0 ? pick + 1 : pi + 1, hasText: pick >= 0 };
}
export function makeSubjectLayer(L, asset) {
  const c = JSON.parse(JSON.stringify(L));
  return { ...c, id: uid('ly'), name: 'Önde: konu', assetId: asset.id, natW: asset.w, natH: asset.h, follow: L.id, followAsset: L.assetId,
    locked: true, effects: [], slot: undefined, autoFill: false, origAssetId: null, origNat: null, edits: [], altered: false, wm: null };
}

