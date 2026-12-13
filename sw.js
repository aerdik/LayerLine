// Layerline servis çalışanı: uygulamayı internetsiz açar, güncellemeyi kullanıcı onayıyla yapar.
// Bu dosya scripts/build.mjs tarafından üretilir; elle değiştirme.
const VERSION = '0.33.0';
const CACHE = 'layerline-v' + VERSION + '-41221c06bd';
const ASSETS = ["./","manifest.webmanifest","css/app.css","js/app.js","js/cloud/approval.js","js/cloud/auth.js","js/cloud/config.js","js/cloud/drive.js","js/cloud/handoff.js","js/cloud/setup.js","js/cloud/sync.js","js/cloud/syncrun.js","js/cloud/wipe.js","js/core/advanced.js","js/core/advanced.worker.js","js/core/ai.js","js/core/approval.js","js/core/arrange.js","js/core/art.js","js/core/autosave.js","js/core/backup.js","js/core/beforeafter.js","js/core/behind.js","js/core/bgfill.js","js/core/blend.js","js/core/brand.js","js/core/calendar.js","js/core/captionwriter.js","js/core/clients.js","js/core/clock.js","js/core/collage.js","js/core/colormatch.js","js/core/cull.js","js/core/curve.js","js/core/deadzones.js","js/core/denoise.js","js/core/detail.js","js/core/devcache.js","js/core/develop.js","js/core/doc.js","js/core/effects.js","js/core/exif.js","js/core/exportcore.js","js/core/floorplan.js","js/core/fontpairs.js","js/core/geometry.js","js/core/gestures.js","js/core/glyphs.js","js/core/guided.js","js/core/hdr.js","js/core/highlights.js","js/core/history.js","js/core/icons2.js","js/core/imgpdf.js","js/core/infocard.js","js/core/legible.js","js/core/listings.js","js/core/localtone.js","js/core/luts.js","js/core/materials.js","js/core/matshapes.js","js/core/memsafe.js","js/core/mockup.js","js/core/night.js","js/core/notifs.js","js/core/numfmt.js","js/core/pano.js","js/core/pano.worker.js","js/core/parcel.js","js/core/pathops.js","js/core/perspective.js","js/core/phrases.js","js/core/places.js","js/core/plate.js","js/core/precheck.js","js/core/qr.js","js/core/raw.js","js/core/render.js","js/core/report.js","js/core/retouch.js","js/core/search.js","js/core/seg.js","js/core/seg.worker.js","js/core/shotlist.js","js/core/sky.js","js/core/snap.js","js/core/social.js","js/core/socialicons.js","js/core/specialdays.js","js/core/split.js","js/core/stack.js","js/core/stickers.js","js/core/store.js","js/core/sun.js","js/core/svgpath.js","js/core/syncpack.js","js/core/templates.js","js/core/text.js","js/core/tplcampaign.js","js/core/tplengine.js","js/core/tpllook.js","js/core/tplpack1.js","js/core/tplpack2.js","js/core/tplpack3.js","js/core/tplpack4.js","js/core/tplspecial.js","js/core/trades.js","js/core/userparts.js","js/core/usertpl.js","js/core/util.js","js/core/vector.js","js/core/versions.js","js/core/vexport.js","js/core/weather.js","js/core/windows.js","js/core/zip.js","js/ui/account.js","js/ui/addmenu.js","js/ui/advanced.js","js/ui/approval.js","js/ui/approvalpage.js","js/ui/assets.js","js/ui/batch.js","js/ui/beforeafter.js","js/ui/behind.js","js/ui/brandsheet.js","js/ui/bulkposts.js","js/ui/calendar.js","js/ui/clients.js","js/ui/collage.js","js/ui/commands.js","js/ui/desk.js","js/ui/develop.js","js/ui/dom.js","js/ui/draw.js","js/ui/editor.js","js/ui/exportview.js","js/ui/finder.js","js/ui/floorplan.js","js/ui/fonts.js","js/ui/fxpanel.js","js/ui/highlights.js","js/ui/hints.js","js/ui/icons.js","js/ui/importer.js","js/ui/infocard.js","js/ui/logo.js","js/ui/lookui.js","js/ui/materials.js","js/ui/metaclean.js","js/ui/mockups.js","js/ui/night.js","js/ui/notice.js","js/ui/panels.js","js/ui/pano.js","js/ui/parcel.js","js/ui/personcut.js","js/ui/phrasebank.js","js/ui/placepicker.js","js/ui/plate.js","js/ui/qr.js","js/ui/report.js","js/ui/settings.js","js/ui/share.js","js/ui/shotlist.js","js/ui/social.js","js/ui/specialdays.js","js/ui/start.js","js/ui/toolbar.js","js/ui/topstatus.js","js/ui/tplhooks.js","js/ui/tplpick.js","js/ui/tradepick.js","js/ui/update.js","js/ui/vectortools.js","js/ui/versions.js","js/ui/vexportui.js","js/ui/watermark.js","js/ui/weather.js","js/version.js","fonts/abril-fatface-400.woff2","fonts/albert-sans-var.woff2","fonts/alex-brush-400.woff2","fonts/alfa-slab-one-400.woff2","fonts/allison-400.woff2","fonts/allura-400.woff2","fonts/alumni-sans-var.woff2","fonts/anton-400.woff2","fonts/antonio-var.woff2","fonts/archivo-black-400.woff2","fonts/archivo-narrow-var.woff2","fonts/arizonia-400.woff2","fonts/asap-condensed-400.woff2","fonts/asap-condensed-700.woff2","fonts/audiowide-400.woff2","fonts/bad-script-400.woff2","fonts/baloo-2-var.woff2","fonts/baloo-bhai-2-var.woff2","fonts/bangers-400.woff2","fonts/barlow-400.woff2","fonts/barlow-700.woff2","fonts/barlow-condensed-400.woff2","fonts/barlow-condensed-700.woff2","fonts/be-vietnam-pro-400.woff2","fonts/be-vietnam-pro-700.woff2","fonts/bebas-neue-400.woff2","fonts/big-shoulders-display-var.woff2","fonts/birthstone-400.woff2","fonts/black-ops-one-400.woff2","fonts/bodoni-moda-var.woff2","fonts/bonheur-royale-400.woff2","fonts/bowlby-one-sc-400.woff2","fonts/bricolage-grotesque-var.woff2","fonts/bungee-400.woff2","fonts/bungee-inline-400.woff2","fonts/bungee-shade-400.woff2","fonts/caveat-var.woff2","fonts/chakra-petch-400.woff2","fonts/chakra-petch-700.woff2","fonts/changa-var.woff2","fonts/cinzel-var.woff2","fonts/climate-crisis-400.woff2","fonts/comfortaa-var.woff2","fonts/comforter-400.woff2","fonts/corinthia-400.woff2","fonts/corinthia-700.woff2","fonts/cormorant-garamond-var.woff2","fonts/cormorant-var.woff2","fonts/courgette-400.woff2","fonts/crimson-pro-var.woff2","fonts/damion-400.woff2","fonts/dancing-script-var.woff2","fonts/dela-gothic-one-400.woff2","fonts/dm-sans-var.woff2","fonts/dm-serif-display-400.woff2","fonts/dm-serif-text-400.woff2","fonts/eb-garamond-var.woff2","fonts/encode-sans-condensed-400.woff2","fonts/encode-sans-condensed-700.woff2","fonts/ephesis-400.woff2","fonts/exo-2-var.woff2","fonts/figtree-var.woff2","fonts/fira-sans-extra-condensed-400.woff2","fonts/fira-sans-extra-condensed-700.woff2","fonts/fjalla-one-400.woff2","fonts/fonts.json","fonts/fraunces-var.woff2","fonts/gilda-display-400.woff2","fonts/grandstander-var.woff2","fonts/great-vibes-400.woff2","fonts/hanken-grotesk-var.woff2","fonts/ibm-plex-sans-condensed-400.woff2","fonts/ibm-plex-sans-condensed-700.woff2","fonts/imperial-script-400.woff2","fonts/instrument-sans-var.woff2","fonts/inter-var.woff2","fonts/italianno-400.woff2","fonts/jetbrains-mono-var.woff2","fonts/josefin-sans-var.woff2","fonts/jost-var.woff2","fonts/kalam-400.woff2","fonts/kalam-700.woff2","fonts/kanit-400.woff2","fonts/kanit-700.woff2","fonts/kaushan-script-400.woff2","fonts/khand-400.woff2","fonts/khand-700.woff2","fonts/kodchasan-400.woff2","fonts/kodchasan-700.woff2","fonts/lato-400.woff2","fonts/lato-700.woff2","fonts/lavishly-yours-400.woff2","fonts/league-gothic-400.woff2","fonts/lexend-var.woff2","fonts/libre-baskerville-var.woff2","fonts/lobster-400.woff2","fonts/lora-var.woff2","fonts/luckiest-guy-400.woff2","fonts/luxurious-script-400.woff2","fonts/m-plus-rounded-1c-400.woff2","fonts/m-plus-rounded-1c-700.woff2","fonts/mali-400.woff2","fonts/mali-700.woff2","fonts/manrope-var.woff2","fonts/marcellus-400.woff2","fonts/marck-script-400.woff2","fonts/mea-culpa-400.woff2","fonts/merriweather-var.woff2","fonts/michroma-400.woff2","fonts/mohave-var.woff2","fonts/monoton-400.woff2","fonts/montserrat-var.woff2","fonts/ms-madi-400.woff2","fonts/mulish-var.woff2","fonts/nunito-var.woff2","fonts/onest-var.woff2","fonts/open-sans-var.woff2","fonts/oswald-var.woff2","fonts/outfit-var.woff2","fonts/oxanium-var.woff2","fonts/pacifico-400.woff2","fonts/parisienne-400.woff2","fonts/passions-conflict-400.woff2","fonts/pathway-gothic-one-400.woff2","fonts/patrick-hand-400.woff2","fonts/paytone-one-400.woff2","fonts/petit-formal-script-400.woff2","fonts/pinyon-script-400.woff2","fonts/playball-400.woff2","fonts/playfair-display-var.woff2","fonts/plus-jakarta-sans-var.woff2","fonts/poppins-400.woff2","fonts/poppins-700.woff2","fonts/public-sans-var.woff2","fonts/quicksand-var.woff2","fonts/rajdhani-400.woff2","fonts/rajdhani-700.woff2","fonts/raleway-var.woff2","fonts/rammetto-one-400.woff2","fonts/red-hat-display-var.woff2","fonts/righteous-400.woff2","fonts/roboto-condensed-var.woff2","fonts/roboto-var.woff2","fonts/rubik-mono-one-400.woff2","fonts/rubik-var.woff2","fonts/russo-one-400.woff2","fonts/sacramento-400.woff2","fonts/saira-condensed-400.woff2","fonts/saira-condensed-700.woff2","fonts/saira-stencil-one-400.woff2","fonts/sassy-frass-400.woff2","fonts/shadows-into-light-two-400.woff2","fonts/shrikhand-400.woff2","fonts/six-caps-400.woff2","fonts/smooch-sans-var.woff2","fonts/sofia-sans-condensed-var.woff2","fonts/sofia-sans-extra-condensed-var.woff2","fonts/sora-var.woff2","fonts/space-grotesk-var.woff2","fonts/space-mono-400.woff2","fonts/space-mono-700.woff2","fonts/staatliches-400.woff2","fonts/syne-var.woff2","fonts/teko-var.woff2","fonts/ultra-400.woff2","fonts/unbounded-var.woff2","fonts/urbanist-var.woff2","fonts/varela-round-400.woff2","fonts/windsong-400.woff2","fonts/work-sans-var.woff2","fonts/yellowtail-400.woff2","fonts/yesteryear-400.woff2","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable.png"];
const META = 'layerline-meta';
const AI = 'layerline-ai-v1';
const OUT = 'layerline-outlines-v1'; // yazıları çizgiye çevirmek için yazı tipi verisi: ilk kullanımda iner, sonra internetsiz
let pin; // undefined: okunmadı

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
});
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  if (d.type === 'PIN') pin = d.cache || null;
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // Son 3 sürümün dosyalarını sakla (eski sürüme dönebilmek için), daha eskileri temizle
    const meta = await caches.open(META);
    const r = await meta.match('history');
    let hist = r ? await r.json() : [];
    hist = hist.filter(x => x !== CACHE); hist.push(CACHE); hist = hist.slice(-3);
    await meta.put('history', new Response(JSON.stringify(hist)));
    for (const k of await caches.keys()) if (k.startsWith('layerline-v') && !hist.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});
async function getPin() {
  if (pin !== undefined) return pin;
  try { const r = await (await caches.open(META)).match('pin'); pin = r ? (await r.json()).cache : null; } catch { pin = null; }
  return pin;
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const p = await getPin();
    const order = p && p !== CACHE && (await caches.has(p)) ? [p, CACHE] : [CACHE];
    for (const name of order) {
      const c = await caches.open(name);
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') { const idx = await c.match('./'); if (idx) return idx; }
    }
    // tanıma modeli ayrı önbellekte durur (bir kere iner, sürüm güncellemesinde silinmez)
    if (url.pathname.includes('/outlines/')) {
      const oc = await caches.open(OUT), hit = await oc.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try { const r = await fetch(req); if (r.ok) await oc.put(req, r.clone()); return r; } catch { return new Response('', { status: 503 }); }
    }
    if (url.pathname.includes('/ai/')) { const hit = await (await caches.open(AI)).match(req, { ignoreSearch: true }); if (hit) return hit; }
    try { return await fetch(req); } catch { return new Response('Layerline çevrimdışı ve bu dosya önbellekte yok.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
  })());
});
