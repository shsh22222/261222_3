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

const SEKKI = '立春 雨水 啓蟄 春分 清明 穀雨 立夏 小満 芒種 夏至 小暑 大暑 立秋 処暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至 小寒 大寒'.split(' ');
/** 太陽の黄経から、二十四節気の名前 */
export const sekkiOf = lon => SEKKI[Math.floor(mod(lon - 315, 360) / 15)];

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
  return { alt, ha, dec };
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
