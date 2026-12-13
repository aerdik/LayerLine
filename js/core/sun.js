// Güneş konumu ve çekim saatleri (NOAA yaklaşımı, internet gerekmez).
// Altın saat: güneş ufkun 6° üstü ile 4° altı arası; mavi saat: 4°–6° altı.
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

export function sunPosition(date, lat, lon) {
  const jd = date.getTime() / 86400000 + 2440587.5, T = (jd - 2451545) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(rad(M)) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(rad(2 * M)) * (0.019993 - 0.000101 * T) + Math.sin(rad(3 * M)) * 0.000289;
  const trueLong = L0 + C, omega = 125.04 - 1934.136 * T;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(rad(omega));
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(rad(omega));
  const decl = deg(Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lambda))));
  const y = Math.tan(rad(eps / 2)) ** 2;
  const eqTime = 4 * deg(y * Math.sin(2 * rad(L0)) - 2 * e * Math.sin(rad(M)) + 4 * e * y * Math.sin(rad(M)) * Math.cos(2 * rad(L0)) - 0.5 * y * y * Math.sin(4 * rad(L0)) - 1.25 * e * e * Math.sin(2 * rad(M)));
  const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  let tst = (utcMin + eqTime + 4 * lon) % 1440; if (tst < 0) tst += 1440;
  let ha = tst / 4 - 180; if (ha < -180) ha += 360;
  const zen = deg(Math.acos(Math.max(-1, Math.min(1, Math.sin(rad(lat)) * Math.sin(rad(decl)) + Math.cos(rad(lat)) * Math.cos(rad(decl)) * Math.cos(rad(ha))))));
  const elev = 90 - zen;
  let az = deg(Math.atan2(Math.sin(rad(ha)), Math.cos(rad(ha)) * Math.sin(rad(lat)) - Math.tan(rad(decl)) * Math.cos(rad(lat)))) + 180;
  az = (az + 360) % 360;
  return { elevation: elev, azimuth: az };
}

// Gün içinde güneşin verilen yüksekliği geçtiği anlar (dakika adımlı tarama + ikiye bölme)
function crossings(day, lat, lon, target) {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0).getTime();
  const el = t => sunPosition(new Date(t), lat, lon).elevation - target;
  const out = [];
  let prevT = start, prev = el(start);
  for (let m = 5; m <= 1440; m += 5) {
    const t = start + m * 60000, v = el(t);
    if ((prev < 0) !== (v < 0)) {
      let a = prevT, b = t, fa = prev;
      for (let i = 0; i < 20; i++) { const mid = (a + b) / 2, fm = el(mid); if ((fa < 0) === (fm < 0)) { a = mid; fa = fm; } else b = mid; }
      out.push({ t: new Date((a + b) / 2), rising: v > prev });
    }
    prevT = t; prev = v;
  }
  return out;
}
export function sunTimes(day, lat, lon) {
  const at = (target, rising) => crossings(day, lat, lon, target).find(c => c.rising === rising)?.t || null;
  return {
    blueStart: at(-6, true), sunrise: at(-0.833, true), goldenMorningEnd: at(6, true),
    goldenEveningStart: at(6, false), sunset: at(-0.833, false), blueEnd: at(-6, false),
    noon: (() => { const s = at(-0.833, true), e = at(-0.833, false); return s && e ? new Date((s.getTime() + e.getTime()) / 2) : null; })(),
  };
}
export const hhmm = d => (d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '—');
// Pusula yönü (Türkçe)
export function compass(az) { return ['kuzey', 'kuzeydoğu', 'doğu', 'güneydoğu', 'güney', 'güneybatı', 'batı', 'kuzeybatı'][Math.round(((az % 360) + 360) % 360 / 45) % 8]; }

export const CITIES = [
  { id: 'turgutlu', name: 'Turgutlu', lat: 38.5, lon: 27.7 }, { id: 'manisa', name: 'Manisa', lat: 38.614, lon: 27.429 },
  { id: 'izmir', name: 'İzmir', lat: 38.423, lon: 27.143 }, { id: 'istanbul', name: 'İstanbul', lat: 41.008, lon: 28.978 },
  { id: 'ankara', name: 'Ankara', lat: 39.933, lon: 32.86 }, { id: 'bursa', name: 'Bursa', lat: 40.183, lon: 29.067 },
  { id: 'antalya', name: 'Antalya', lat: 36.897, lon: 30.713 }, { id: 'aydin', name: 'Aydın', lat: 37.845, lon: 27.845 },
  { id: 'denizli', name: 'Denizli', lat: 37.776, lon: 29.086 }, { id: 'usak', name: 'Uşak', lat: 38.682, lon: 29.408 },
  { id: 'balikesir', name: 'Balıkesir', lat: 39.648, lon: 27.882 }, { id: 'mugla', name: 'Muğla', lat: 37.215, lon: 28.364 },
  { id: 'bodrum', name: 'Bodrum', lat: 37.034, lon: 27.43 }, { id: 'cesme', name: 'Çeşme', lat: 38.324, lon: 26.303 },
  { id: 'eskisehir', name: 'Eskişehir', lat: 39.776, lon: 30.52 }, { id: 'konya', name: 'Konya', lat: 37.874, lon: 32.493 },
  { id: 'adana', name: 'Adana', lat: 37.0, lon: 35.321 }, { id: 'kocaeli', name: 'Kocaeli', lat: 40.765, lon: 29.94 },
  { id: 'trabzon', name: 'Trabzon', lat: 41.003, lon: 39.717 }, { id: 'gaziantep', name: 'Gaziantep', lat: 37.066, lon: 37.383 },
  { id: 'kayseri', name: 'Kayseri', lat: 38.732, lon: 35.485 }, { id: 'samsun', name: 'Samsun', lat: 41.286, lon: 36.33 },
  { id: 'diyarbakir', name: 'Diyarbakır', lat: 37.914, lon: 40.23 }, { id: 'erzurum', name: 'Erzurum', lat: 39.904, lon: 41.267 },
];

// Cephe güneş alır mı: güneşin cepheye göre açısı < 60° ve yükseklik 3°–55° arası olan zaman aralıkları
export function facadeWindows(day, lat, lon, facingDeg, step = 10) {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0).getTime();
  const out = []; let cur = null;
  for (let m = 0; m <= 1440; m += step) {
    const t = new Date(start + m * 60000), p = sunPosition(t, lat, lon);
    const diff = Math.abs(((p.azimuth - facingDeg + 540) % 360) - 180);
    const ok = diff < 60 && p.elevation > 3 && p.elevation < 55;
    if (ok && !cur) cur = { from: t, to: t };
    else if (ok) cur.to = t;
    else if (cur) { out.push(cur); cur = null; }
  }
  if (cur) out.push(cur);
  return out;
}
export const FACINGS = [['kuzey', 0], ['kuzeydoğu', 45], ['doğu', 90], ['güneydoğu', 135], ['güney', 180], ['güneybatı', 225], ['batı', 270], ['kuzeybatı', 315]];
