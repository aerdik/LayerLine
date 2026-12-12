// Font eşleşmeleri: başlık + el yazısı vurgu + metin üçlüleri. Tek dokunuşla çalışmadaki bütün yazılara uygulanır.
// Hangi yazının başlık, hangisinin metin olduğu boyutundan anlaşılır; el yazısıyla yazılmış olan vurgu sayılır.
export const FONT_PAIRS = [
  { id: 'kampanya', name: 'Kampanya', note: 'Kalın dar başlık, el yazısı slogan', head: { family: 'Anton', weight: 400, upper: true }, accent: { family: 'Great Vibes' }, body: { family: 'Montserrat', weight: 500 } },
  { id: 'luks', name: 'Lüks', note: 'İnce tırnaklı, geniş aralıklı', head: { family: 'Cormorant Garamond', weight: 600, upper: true, tracking: 120 }, accent: { family: 'Pinyon Script' }, body: { family: 'Manrope', weight: 400 } },
  { id: 'modern', name: 'Modern emlak', note: 'Dar başlık, sade metin', head: { family: 'Bebas Neue', weight: 400, upper: true, tracking: 20 }, accent: { family: 'Allura' }, body: { family: 'Inter', weight: 400 } },
  { id: 'sicak', name: 'Sıcak yuva', note: 'Yumuşak tırnaklı, samimi', head: { family: 'Playfair Display', weight: 700 }, accent: { family: 'Dancing Script', weight: 600 }, body: { family: 'Lato', weight: 400 } },
  { id: 'kurumsal', name: 'Kurumsal', note: 'Güvenilir ve net', head: { family: 'Montserrat', weight: 800, upper: true }, accent: { family: 'Parisienne' }, body: { family: 'Open Sans', weight: 400 } },
  { id: 'guclu', name: 'Dar ve güçlü', note: 'Afiş gibi iri başlık', head: { family: 'League Gothic', weight: 400, upper: true }, accent: { family: 'Yellowtail' }, body: { family: 'Barlow', weight: 500 } },
  { id: 'editoryal', name: 'Dergi', note: 'Dergi kapağı havası', head: { family: 'DM Serif Display', weight: 400 }, accent: { family: 'Italianno' }, body: { family: 'DM Sans', weight: 400 } },
  { id: 'minimal', name: 'Minimal', note: 'İnce, havadar, aralıklı', head: { family: 'Outfit', weight: 300, upper: true, tracking: 160 }, accent: { family: 'Ms Madi' }, body: { family: 'Outfit', weight: 400 } },
  { id: 'klasik', name: 'Klasik', note: 'Taş yazıt gibi büyük harf', head: { family: 'Cinzel', weight: 600 }, accent: { family: 'Pinyon Script' }, body: { family: 'EB Garamond', weight: 400 } },
  { id: 'genc', name: 'Genç ve canlı', note: 'Yuvarlak hatlı, enerjik', head: { family: 'Unbounded', weight: 700 }, accent: { family: 'Pacifico' }, body: { family: 'Figtree', weight: 400 } },
  { id: 'dinamik', name: 'Dinamik', note: 'Hareketli, satış odaklı', head: { family: 'Oswald', weight: 700, upper: true }, accent: { family: 'Kaushan Script' }, body: { family: 'Work Sans', weight: 400 } },
  { id: 'zarif', name: 'Zarif', note: 'Moda ve butik', head: { family: 'Bodoni Moda', weight: 600 }, accent: { family: 'Sacramento' }, body: { family: 'Jost', weight: 400 } },
  { id: 'yazlik', name: 'Yazlık', note: 'Tatil evi, deniz kenarı', head: { family: 'Fraunces', weight: 700 }, accent: { family: 'Caveat', weight: 600 }, body: { family: 'Nunito', weight: 400 } },
  { id: 'teknoloji', name: 'Teknoloji', note: 'Keskin ve çağdaş', head: { family: 'Sora', weight: 700 }, accent: { family: 'Birthstone' }, body: { family: 'Sora', weight: 300 } },
  { id: 'restoran', name: 'Restoran', note: 'Menü ve kampanya', head: { family: 'Abril Fatface', weight: 400 }, accent: { family: 'Courgette' }, body: { family: 'Raleway', weight: 500 } },
  { id: 'otomotiv', name: 'Otomotiv', note: 'Galeri ve servis', head: { family: 'Big Shoulders Display', weight: 800, upper: true }, accent: { family: 'Yellowtail' }, body: { family: 'Barlow Condensed', weight: 400 } },
  { id: 'butik', name: 'Butik', note: 'Geometrik ve sevimli', head: { family: 'Josefin Sans', weight: 600, upper: true, tracking: 80 }, accent: { family: 'Great Vibes' }, body: { family: 'Josefin Sans', weight: 400 } },
  { id: 'sert', name: 'Sert', note: 'İnşaat, sanayi', head: { family: 'Archivo Black', weight: 400, upper: true }, accent: { family: 'Alex Brush' }, body: { family: 'Archivo Narrow', weight: 500 } },
];

// Yazıların rolünü bul: el yazısı fontlu olan vurgu; kalanlardan en büyük(ler) başlık, diğerleri metin
export function textRoles(layers, catOf = () => '') {
  const texts = layers.filter(l => l.type === 'text' && !l.locked);
  const roles = new Map();
  const rest = [];
  for (const l of texts) { if (catOf(l.font) === 'el') roles.set(l.id, 'accent'); else rest.push(l); }
  if (!rest.length) return roles;
  const max = Math.max(...rest.map(l => l.size || 0));
  for (const l of rest) roles.set(l.id, rest.length === 1 || (l.size || 0) >= max * 0.75 ? 'head' : 'body');
  return roles;
}

// Uygulanacak değişiklikler: { katmanId: { font, weight, upper?, tracking? } }
export function pairPatches(layers, pair, catOf, weightOf = (f, w) => w) {
  const out = {};
  for (const [id, role] of textRoles(layers, catOf)) {
    const r = pair[role]; if (!r) continue;
    const L = layers.find(l => l.id === id);
    const p = { font: r.family, weight: weightOf(r.family, r.weight ?? (role === 'accent' ? 400 : L.weight || 400)) };
    if (role === 'head') { p.upper = !!r.upper; p.tracking = r.tracking ?? 0; }
    else if (role === 'accent') { p.upper = false; p.tracking = 0; }
    out[id] = p;
  }
  return out;
}
export function pairFamilies(pair) { return [pair.head, pair.accent, pair.body].filter(Boolean).map(r => r.family); }
