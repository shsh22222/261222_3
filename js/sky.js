// 太陽と月の位置、日の出入り、太陽黄経、月相。すべて端末の中で計算する（通信なし）。
// 式は Meeus "Astronomical Algorithms" の簡略式。日の出入りは1分前後、黄経は0.01度ほどの精度。

const R = Math.PI / 180;
const DAY = 86400000;
const sin = d => Math.sin(d * R), cos = d => Math.cos(d * R);
const mod = (a, n) => ((a % n) + n) % n;
const jd = date => +date / DAY + 2440587.5;

/** 太陽の見かけの黄経（度） */
export function sunLongitude(date) {
  const T = (jd(date) - 2451545) / 36525;
  const L = 280.46646 + 36000.76983 * T;
  const M = 357.52911 + 35999.05029 * T;
  const C = (1.914602 - 0.004817 * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  return mod(L + C - 0.00569 - 0.00478 * sin(125.04 - 1934.136 * T), 360);
}

function moonEcliptic(date) {
  const T = (jd(date) - 2451545) / 36525;
  const L = 218.3164 + 481267.8812 * T;
  const D = 297.8502 + 445267.1115 * T;
  const M = 357.5291 + 35999.0503 * T;
  const m = 134.9634 + 477198.8676 * T;
  const F = 93.2721 + 483202.0175 * T;
  const lon = L + 6.289 * sin(m) + 1.274 * sin(2 * D - m) + 0.658 * sin(2 * D) + 0.214 * sin(2 * m)
    - 0.186 * sin(M) - 0.114 * sin(2 * F) + 0.059 * sin(2 * D - 2 * m) + 0.057 * sin(2 * D - M - m);
  const lat = 5.128 * sin(F) + 0.281 * sin(m + F) + 0.278 * sin(m - F) + 0.173 * sin(2 * D - F);
  return { lon: mod(lon, 360), lat };
}

/** 黄経・黄緯から、その場所での高度と時角（度）。時角は西がプラス。 */
function horizontal(date, lon, lat, place) {
  const e = 23.4393;
  const ra = Math.atan2(sin(lon) * cos(e) - Math.tan(lat * R) * sin(e), cos(lon)) / R;
  const dec = Math.asin(sin(lat) * cos(e) + cos(lat) * sin(e) * sin(lon)) / R;
  const gmst = 280.46061837 + 360.98564736629 * (jd(date) - 2451545);
  const ha = mod(gmst + place.lon - ra + 180, 360) - 180;
  const alt = Math.asin(sin(place.lat) * sin(dec) + cos(place.lat) * cos(dec) * cos(ha)) / R;
  return { alt, ha };
}

export const sunPosition = (date, place) => horizontal(date, sunLongitude(date), 0, place);

export function moonPosition(date, place) {
  const { lon, lat } = moonEcliptic(date);
  const p = horizontal(date, lon, lat, place);
  // elongation: 0=新月 90=上弦 180=満月 270=下弦
  return { ...p, elongation: mod(lon - sunLongitude(date), 360) };
}

/** その日（端末の暦日）の日の出・日の入り。極端な緯度で起きない日は null */
export function sunTimes(date, place) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const f = ms => sunPosition(new Date(ms), place).alt + 0.833;
  const cross = (a, b) => {
    for (let i = 0; i < 24; i++) { const c = (a + b) / 2; (f(a) < 0) === (f(c) < 0) ? a = c : b = c; }
    return new Date((a + b) / 2);
  };
  let rise = null, set = null;
  for (let t = +start, step = 20 * 60000; t < +start + DAY; t += step) {
    const a = f(t), b = f(t + step);
    if (a < 0 && b >= 0) rise = cross(t, t + step);
    if (a >= 0 && b < 0) set = cross(t, t + step);
  }
  return { rise, set };
}

/** k番目の朔(0)・上弦(.25)・望(.5)・下弦(.75) のうち、朔と望だけを正確に求める */
function lunation(k) {
  const T = k / 1236.85, full = mod(k, 1) > 0.25;
  const M = 2.5534 + 29.1053567 * k, m = 201.5643 + 385.81693528 * k, F = 160.7108 + 390.67050284 * k;
  const O = 124.7746 - 1.56375588 * k;
  const E = 1 - 0.002516 * T;
  let j = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T;
  j += (full ? -0.40614 : -0.4072) * sin(m) + (full ? 0.17302 : 0.17241) * E * sin(M)
    + 0.0161 * sin(2 * m) + 0.0104 * sin(2 * F) + 0.0074 * E * sin(m - M) - 0.0051 * E * sin(m + M)
    + 0.0021 * E * E * sin(2 * M) - 0.0011 * sin(m - 2 * F) - 0.0006 * sin(m + 2 * F) - 0.0002 * sin(O);
  return new Date((j - 2440587.5) * DAY - 70000); // 力学時→世界時 およそ70秒
}

/** from以降で最初の満月（phase=.5）か新月（phase=0） */
export function nextMoon(from, phase = 0.5) {
  let k = Math.floor((jd(from) - 2451550.1) / 29.530588861) - 1 + phase;
  for (; ; k++) { const d = lunation(k); if (d >= from) return d; }
}

export function moonName(e) {
  const names = [[10, '新月'], [40, '三日月'], [80, '五日月'], [100, '上弦の月'], [150, '十日夜の月'], [172, '十三夜の月'],
    [188, '満月'], [202, '十六夜の月'], [214, '立待月'], [228, '居待月'], [260, '寝待月'], [280, '下弦の月'], [345, '有明の月'], [361, '新月']];
  return names.find(n => e < n[0])[1];
}

// ───────── 空の色 ─────────
// 太陽の高さごとの色。朝と夕で別の刷り。[高度, 天, 中, 地平, 海の奥, 海の手前, 遠山, 近山, 霞, 染まる色, 染まる強さ]
const NIGHT = [
  [-90, '#0a1838', '#142c5a', '#2a4c80', '#1b3767', '#0a1734', '#20406f', '#15305a', '#3c5c8f', '#0f2350', .62],
  [-15, '#0a1838', '#15305f', '#32568c', '#1f3d70', '#0b1938', '#23457a', '#173461', '#43649a', '#0f2350', .62],
];
const HIGH = [
  [22, '#2a78bd', '#7fc3e6', '#dcf2f3', '#6db4d3', '#1c5f97', '#8fc0d6', '#5f9fb9', '#ffffff', '#fff3d0', .04],
  [90, '#1566b0', '#5db2e2', '#d3eff4', '#57aad0', '#14548c', '#86bbd4', '#5598b5', '#ffffff', '#ffffff', 0],
];
const EVE = [
  ...NIGHT,
  [-7, '#1a2b66', '#5d5897', '#e98a78', '#6d5f97', '#182555', '#4c4f8a', '#34396f', '#a883a8', '#2c2f6b', .5],
  [-1, '#31559a', '#d38f98', '#ff8a4e', '#d8806f', '#2a3f78', '#7f6795', '#574f80', '#ffc3a0', '#c4574a', .34],
  [5, '#3f7cba', '#e9c3a4', '#ffb765', '#d9a27d', '#2f5f93', '#94889f', '#6c7793', '#fff0d6', '#f08a4a', .2],
  [12, '#2f7dc0', '#9fd0e2', '#ffeabf', '#84bccf', '#22669d', '#8db4c8', '#6496b0', '#fffaf0', '#ffce85', .1],
  ...HIGH,
];
const MORN = [
  ...NIGHT,
  [-7, '#1f3b78', '#6f7fb5', '#f0b3ae', '#7e86b4', '#1d3568', '#5a6a9f', '#405084', '#c3b0cc', '#33407a', .46],
  [-1, '#4a80bd', '#e4c3cb', '#ffb59a', '#d3a7ab', '#35608f', '#8a90b3', '#647297', '#ffe3d8', '#d8847c', .24],
  [5, '#4c93cc', '#cfe2e6', '#ffdcb0', '#b3cbd0', '#2f719f', '#9bb4c8', '#7097af', '#fff8ee', '#ffc79a', .12],
  [12, '#3b8bc9', '#a8d8e8', '#fff0d2', '#8cc4d6', '#26699c', '#92bccf', '#689db6', '#ffffff', '#ffe5b8', .06],
  ...HIGH,
];
const KEYS = ['top', 'mid', 'low', 'seaFar', 'seaNear', 'far', 'near', 'mist', 'tint'];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => {
  const x = hex(a), y = hex(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
};

/** 太陽の高さと時角から、その時刻の刷り色を作る */
export function palette(sun) {
  const table = sun.ha < 0 ? MORN : EVE;
  let i = 0;
  while (i < table.length - 2 && table[i + 1][0] < sun.alt) i++;
  const a = table[i], b = table[i + 1];
  const k = Math.min(1, Math.max(0, (sun.alt - a[0]) / (b[0] - a[0])));
  const env = {};
  KEYS.forEach((n, j) => env[n] = mix(a[j + 1], b[j + 1], k));
  env.amt = a[10] + (b[10] - a[10]) * k;
  env.lamp = Math.min(1, Math.max(0, (4 - sun.alt) / 8)); // 灯りのともり具合
  env.night = sun.alt < -3;
  return env;
}
