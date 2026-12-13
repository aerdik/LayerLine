// 3D çizim motoru (WebGL, three.js). Yalnızca 3D katman kullanılınca yüklenir.
// Şekiller kalınlaştırılır (extrude) ve kenarları pahlanır (bevel); PBR malzeme, oda ışığı ortamı (RoomEnvironment,
// dış dosya indirmez), yumuşak gölge. Sonuç katman biriminde bir bölgeye düşen 2D tuvaldir; büyük dışa aktarmalar
// parça parça (karo) çizilip birleştirilir, kenarlar için 2 kat örnekleme yapılır.
import * as THREE from '../../vendor/three/three3d.min.js';
import { normalizeO3, materialById, lightById, geomKey, renderRegion, cameraFor } from './obj3d.js';

let R = null;
const geos = new Map(); // geomKey → { geo, gw, gh, gd }
const texs = new Map();

function makeRenderer() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 16;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }); }
  catch (e) { const err = new Error('nogl'); err.cause = e; throw err; }
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const glc = renderer.getContext();
  const maxRB = Math.min(glc.getParameter(glc.MAX_RENDERBUFFER_SIZE) || 4096, (glc.getParameter(glc.MAX_VIEWPORT_DIMS) || [4096])[0] || 4096);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new THREE.RoomEnvironment(), 0.035).texture;
  pmrem.dispose();
  const st = { renderer, env, tile: Math.max(256, Math.min(2048, maxRB)), lost: false };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); st.lost = true; }, false);
  return st;
}
function gl() {
  if (R && !R.lost) return R;
  if (R) { try { R.renderer.dispose(); } catch {} R = null; }
  R = makeRenderer();
  return R;
}
export function webglOk() { try { gl(); return true; } catch { return false; } }

// ——— Geometri ———
const BEVEL_MAX = { text: 0.045, logo: 0.035, shape: 0.09 };
function geometryFor(o, src) {
  const key = geomKey(o);
  if (geos.has(key)) { const g = geos.get(key); geos.delete(key); geos.set(key, g); return g; }
  let geo, gw, gh, gd;
  const S = 100; // creased normal hesabı için büyük ölçekte kur, sonra küçült
  if (src.solid === 'sphere') { geo = new THREE.SphereGeometry(0.5 * S, 96, 64); }
  else if (src.solid === 'cylinder') { geo = new THREE.CylinderGeometry(0.5 * S, 0.5 * S, 1.1 * S, 96, 1); }
  else {
    const min = Math.min(src.w, src.h);
    const shapes = src.shapes.map(q => { const sh = new THREE.Shape(q.outer.map(([x, y]) => new THREE.Vector2(x * S, y * S))); for (const hp of q.holes) sh.holes.push(new THREE.Path(hp.map(([x, y]) => new THREE.Vector2(x * S, y * S)))); return sh; });
    const depthAll = Math.max(0.004, o.depth * min) * S;
    const bs = o.bevel.on ? o.bevel.size * (BEVEL_MAX[o.src.kind] || 0.05) * min * S : 0;
    const bt = o.bevel.on ? Math.min(bs * 1.1, depthAll * 0.42) : 0;
    geo = new THREE.ExtrudeGeometry(shapes, { depth: Math.max(0.002 * S, depthAll - 2 * bt), steps: 1, curveSegments: 4, bevelEnabled: o.bevel.on && bs > 0, bevelThickness: bt, bevelSize: bs, bevelOffset: -bs, bevelSegments: o.bevel.seg });
  }
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  geo.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2);
  if (!src.solid) { const g2 = THREE.toCreasedNormals(geo, (32 * Math.PI) / 180); if (g2 !== geo) geo.dispose(); geo = g2; }
  geo.scale(1 / S, 1 / S, 1 / S);
  geo.computeBoundingBox();
  const bb = geo.boundingBox; gw = bb.max.x - bb.min.x; gh = bb.max.y - bb.min.y; gd = bb.max.z - bb.min.z;
  const rec = { geo, gw, gh, gd };
  geos.set(key, rec);
  while (geos.size > 24) { const k0 = geos.keys().next().value; geos.get(k0).geo.dispose(); geos.delete(k0); }
  return rec;
}

// ——— Yordamsal dokular (mermer, ahşap): gri tonlu, renk ile boyanır, kenarları birleşik (tekrar eder) ———
function hash2(x, y, p) { x = ((x % p) + p) % p; y = ((y % p) + p) % p; let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, p) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const s = t => t * t * (3 - 2 * t), u = s(xf), v = s(yf);
  const a = hash2(xi, yi, p), b = hash2(xi + 1, yi, p), c = hash2(xi, yi + 1, p), d = hash2(xi + 1, yi + 1, p);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(u, v, base = 4, oct = 5) { let s = 0, amp = 0.5, f = base; for (let i = 0; i < oct; i++) { s += amp * vnoise(u * f, v * f, f); amp *= 0.5; f *= 2; } return s; }
function texFor(kind) {
  if (texs.has(kind)) return texs.get(kind);
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), id = x.createImageData(N, N), d = id.data;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N; let g;
    if (kind === 'mermer') {
      const n = fbm(u, v, 3, 6);
      const t = Math.sin(2 * Math.PI * (2 * u + v) + n * 9);
      const vein = Math.pow(1 - Math.abs(t), 10), fine = Math.pow(1 - Math.abs(Math.sin(2 * Math.PI * (5 * u - 3 * v) + fbm(v, u, 6, 5) * 12)), 28);
      g = 0.97 - 0.42 * vein - 0.22 * fine - 0.06 * n;
    } else {
      const n = fbm(u, v, 4, 5), grain = fbm(u, v * 1, 32, 3);
      const ring = (v * 9 + n * 1.6 + Math.sin(2 * Math.PI * u) * 0.15) % 1;
      const band = Math.pow(Math.sin(ring * Math.PI), 0.6);
      g = 0.55 + 0.3 * band + 0.12 * (grain - 0.5);
    }
    const k = (j * N + i) * 4, val = Math.max(0, Math.min(255, Math.round(g * 255)));
    d[k] = d[k + 1] = d[k + 2] = val; d[k + 3] = 255;
  }
  x.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.repeat.set(kind === 'mermer' ? 0.7 : 0.9, kind === 'mermer' ? 0.7 : 0.9);
  texs.set(kind, t);
  return t;
}

// ——— Malzeme ———
const darker = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return c; };
function makeMaterials(o, envK) {
  const m = o.mat, P = materialById(m.preset);
  const color = m.color || P.color || '#cccccc';
  const base = { roughness: m.rough ?? P.rough, metalness: m.metal ?? P.metal, clearcoat: m.clear ?? P.clear, clearcoatRoughness: 0.06, envMapIntensity: envK };
  const sideColor = m.side ? m.side : (base.metalness > 0.5 ? color : '#' + darker(color, P.tex ? 0.9 : 0.72).getHexString());
  const mk = (col, extra = {}) => new THREE.MeshPhysicalMaterial({ ...base, color: new THREE.Color(col), ...extra });
  if (P.glass) {
    const g = (side, col) => {
      const mt = mk(col, { transparent: true, opacity: P.glass, side, depthWrite: side !== THREE.BackSide, ior: 1.5, specularIntensity: 1, reflectivity: 0.6, envMapIntensity: envK * 1.6 });
      mt.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float llFr = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.2);\n diffuseColor.a = mix(diffuseColor.a, 1.0, llFr * 0.8);\n#include <opaque_fragment>'); };
      mt.customProgramCacheKey = () => 'll-glass';
      return mt;
    };
    return { glass: true, back: [g(THREE.BackSide, color), g(THREE.BackSide, sideColor)], front: [g(THREE.FrontSide, color), g(THREE.FrontSide, sideColor)] };
  }
  if (P.glow) {
    const c = new THREE.Color(color), hot = c.clone().lerp(new THREE.Color('#ffffff'), 0.45);
    return { list: [mk(darker(color, 0.25), { emissive: hot, emissiveIntensity: 2.4 }), mk(darker(color, 0.2), { emissive: c, emissiveIntensity: 1.5 })], glow: true };
  }
  if (P.tex) {
    const t = texFor(P.tex);
    return { list: [mk(color, { map: t }), mk(sideColor, { map: t })] };
  }
  return { list: [mk(color), mk(sideColor)] };
}

// ——— Işıklar ———
function addLights(scene, o, Rr, power) {
  const Lp = lightById(o.light.preset);
  const az = (o.light.angle * Math.PI) / 180, el = (Math.max(-10, Math.min(89, o.light.elev)) * Math.PI) / 180;
  const dir = (a, e, d) => new THREE.Vector3(Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d);
  const key = new THREE.DirectionalLight(new THREE.Color(Lp.warm), Lp.key * power);
  key.position.copy(dir(az, el, Rr * 3));
  scene.add(key); scene.add(key.target);
  const fill = new THREE.DirectionalLight(new THREE.Color(Lp.cool), Lp.fill * power);
  fill.position.copy(dir(az + Math.PI * 0.85, 0.15, Rr * 3)); scene.add(fill);
  if (o.light.preset === 'night') {
    const r1 = new THREE.DirectionalLight(new THREE.Color(Lp.warm), Lp.rim * power); r1.position.set(-Rr * 2, Rr * 1.2, -Rr * 2); scene.add(r1);
    const r2 = new THREE.DirectionalLight(new THREE.Color(Lp.cool), Lp.rim * power); r2.position.set(Rr * 2, Rr * 0.6, -Rr * 2); scene.add(r2);
  } else {
    const rim = new THREE.DirectionalLight(new THREE.Color('#ffffff'), Lp.rim * power); rim.position.copy(dir(az + Math.PI, 0.9, Rr * 3)); scene.add(rim);
  }
  scene.add(new THREE.HemisphereLight(new THREE.Color('#ffffff'), new THREE.Color('#444852'), Lp.amb * power * 2));
  return key;
}

// Neon: parlamanın yayılması (küçült-büyüt bulanıklığı, Safari'de tuval filtresi gerekmez)
function glowInto(dst, src, amount) {
  const w = src.width, h = src.height, x = dst.getContext('2d');
  for (const [div, a] of [[6, 0.9], [16, 0.8], [40, 0.7]]) {
    const sw = Math.max(1, Math.round(w / div)), sh = Math.max(1, Math.round(h / div));
    const s = document.createElement('canvas'); s.width = sw; s.height = sh;
    const sx = s.getContext('2d'); sx.imageSmoothingQuality = 'high';
    // kademeli küçült
    let cur = src, cw = w, ch = h;
    while (cw / 2 > sw && ch / 2 > sh) { const t = document.createElement('canvas'); t.width = Math.max(1, cw >> 1); t.height = Math.max(1, ch >> 1); const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(cur, 0, 0, t.width, t.height); cur = t; cw = t.width; ch = t.height; }
    sx.drawImage(cur, 0, 0, sw, sh);
    x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, a * amount); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(s, 0, 0, w, h); x.restore();
  }
}

// ——— Çizim ———
// L: katman (w, h), src: obj3dsrc şekil verisi. k: katman birimi başına piksel. ss: örnekleme katı.
// Dönüş: { canvas, region } — region katman biriminde, merkez 0, y aşağı.
export function render3D(L, o3, src, { k = 1, ss = 2, interactive = false } = {}) {
  const st = gl();
  const o = normalizeO3(o3);
  const Lw = Math.max(1, Math.abs(L.w)), Lh = Math.max(1, Math.abs(L.h));
  const G = geometryFor(o, src);
  const sx = Lw / G.gw, sy = Lh / G.gh, sz = Math.min(sx, sy);
  const depthW = G.gd * sz;
  const region = renderRegion(L, o, depthW);
  // piksel sınırı (iPhone): bölge en çok ~12M piksel, örneklemeli ara tuval 16M
  let kr = k; const area = region.w * region.h;
  if (area * kr * kr > 12e6) kr = Math.sqrt(12e6 / area);
  let s2 = interactive ? 1 : ss;
  while (s2 > 1 && area * kr * kr * s2 * s2 > 16e6) s2 -= 0.5;
  const W = Math.max(1, Math.round(region.w * kr)), H = Math.max(1, Math.round(region.h * kr));
  const Ws = Math.max(1, Math.round(W * s2)), Hs = Math.max(1, Math.round(H * s2));
  const px = Ws / region.w; // katman birimi başına (örneklemeli) piksel

  const scene = new THREE.Scene();
  scene.environment = st.env;
  const { D, fovN, R: Rr } = cameraFor(Lw, Lh, o.fov);
  const group = new THREE.Group();
  group.rotation.set((o.rot.x * Math.PI) / 180, (o.rot.y * Math.PI) / 180, (o.rot.z * Math.PI) / 180, 'XYZ');
  scene.add(group);
  const Lp = lightById(o.light.preset);
  const mats = makeMaterials(o, Lp.env * (o.light.env ?? 1));
  const meshes = [];
  const add = (mat, order) => { const ms = new THREE.Mesh(G.geo, mat); ms.scale.set(sx, sy, sz); ms.castShadow = !!o.shadow.on; ms.receiveShadow = false; ms.renderOrder = order; group.add(ms); meshes.push(ms); return ms; };
  const one = m => (src.solid ? m[0] : m);
  if (mats.glass) { add(one(mats.back), 0); add(one(mats.front), 1); } else add(one(mats.list), 0);
  const key = addLights(scene, o, Rr, o.light.power ?? 1);
  scene.updateMatrixWorld(true);

  // gölge: zemin ya da arka duvar
  let plane = null;
  if (o.shadow.on) {
    const box = new THREE.Box3().setFromObject(group);
    plane = new THREE.Mesh(new THREE.PlaneGeometry(Rr * 8, Rr * 8), new THREE.ShadowMaterial({ opacity: Math.max(0, Math.min(1, o.shadow.opacity ?? 0.45)), transparent: true, depthWrite: false }));
    plane.receiveShadow = true;
    if (o.shadow.mode === 'wall') plane.position.set(0, 0, box.min.z - Math.min(Lw, Lh) * (0.12 + o.shadow.soft * 0.12));
    else { plane.rotation.x = -Math.PI / 2; plane.position.set(0, box.min.y - Math.min(Lw, Lh) * 0.01, 0); }
    scene.add(plane);
    key.castShadow = true;
    const ms = interactive ? 1024 : 2048;
    key.shadow.mapSize.set(ms, ms);
    const c = key.shadow.camera, e = Rr * 1.1;
    c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = Rr * 0.5; c.far = Rr * 7; c.updateProjectionMatrix();
    key.shadow.radius = 2 + (o.shadow.soft ?? 0.5) * 22;
    key.shadow.blurSamples = interactive ? 8 : 20;
    key.shadow.bias = -0.0004;
  }

  const cam = new THREE.PerspectiveCamera(fovN, Lw / Lh, D * 0.02, D * 30);
  cam.position.set(0, 0, D); cam.lookAt(0, 0, 0);

  const big = document.createElement('canvas'); big.width = Ws; big.height = Hs;
  const bx = big.getContext('2d');
  const T = st.tile, rr = st.renderer;
  const fullW = Lw * px, fullH = Lh * px, offX = (region.x0 + Lw / 2) * px, offY = (region.y0 + Lh / 2) * px;
  try {
    for (let ty = 0; ty < Hs; ty += T) for (let tx = 0; tx < Ws; tx += T) {
      const tw = Math.min(T, Ws - tx), th = Math.min(T, Hs - ty);
      cam.setViewOffset(fullW, fullH, offX + tx, offY + ty, tw, th);
      cam.updateProjectionMatrix();
      rr.setSize(tw, th, false);
      rr.clear();
      rr.render(scene, cam);
      bx.drawImage(rr.domElement, 0, 0, tw, th, tx, ty, tw, th);
    }
  } finally {
    for (const ms of meshes) { const mm = Array.isArray(ms.material) ? ms.material : [ms.material]; for (const m of mm) m.dispose(); }
    if (plane) { plane.geometry.dispose(); plane.material.dispose(); }
    if (key.shadow && key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
    if (key.shadow && key.shadow.mapPass) { key.shadow.mapPass.dispose(); key.shadow.mapPass = null; }
  }
  if (st.lost) throw new Error('3D çizim bağlamı kayboldu');
  let out = big;
  if (s2 > 1) {
    out = document.createElement('canvas'); out.width = W; out.height = H;
    const ox = out.getContext('2d'); ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high';
    // 2 kat: tek adım; daha fazlası olursa kademeli
    ox.drawImage(big, 0, 0, W, H);
    big.width = big.height = 1;
  }
  if (mats.glow) {
    const g = document.createElement('canvas'); g.width = out.width; g.height = out.height;
    glowInto(g, out, 0.9);
    g.getContext('2d').drawImage(out, 0, 0);
    out = g;
  }
  return { canvas: out, region, Lw, Lh, aspect: G.gw / G.gh };
}

export function clearGL() { for (const g of geos.values()) g.geo.dispose(); geos.clear(); }
