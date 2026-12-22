// 島のある景色を描く。paintWorld は一枚の絵、Scene は動く画面（送り・指・拍子）を受け持つ。
import { palette, sunPosition, moonPosition, mix } from './sky.js';
import { dyer, drawSprite, HEIGHT, rng, hash } from './sprites.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;

export function skyAt(date, place) {
  const sun = sunPosition(date, place), moon = moonPosition(date, place);
  return { date, sun, moon, env: palette(sun), month: date.getMonth() + 1 };
}

// ───────── 空 ─────────
function drawSky(g, W, hz, sky, t, u, skyTop) {
  const { env, sun, moon } = sky;
  const a = g.createLinearGradient(0, 0, 0, hz);
  a.addColorStop(0, env.top); a.addColorStop(0.62, env.mid); a.addColorStop(1, env.low);
  g.fillStyle = a; g.fillRect(0, 0, W, hz + 1);
  // 天の一文字ぼかし（版画の空の、いちばん上の濃い帯）
  const b = g.createLinearGradient(0, 0, 0, hz * 0.44); b.addColorStop(0, rgba(mix(env.top, '#071436', 0.58), 0.9)); b.addColorStop(1, rgba(env.top, 0));
  g.fillStyle = b; g.fillRect(0, 0, W, hz * 0.44);
  // 星
  const dark = clamp((-4 - sun.alt) / 10, 0, 1);
  if (dark > 0) {
    const r = rng(77); g.fillStyle = '#fff';
    for (let i = 0; i < 150; i++) {
      const x = r() * W, y = Math.pow(r(), 1.3) * hz * 0.92, s = 0.5 + r() * r() * 1.5;
      g.globalAlpha = dark * (0.35 + 0.65 * r()) * (0.75 + 0.25 * Math.sin(t * (0.6 + r()) + i));
      g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  const spot = p => ({ x: W * (0.5 + p.ha / 230), y: hz - (p.alt / 80) * (hz - skyTop - 24 * u) }); // 見出しに重ならない高さに収める
  // 月
  if (moon.alt > -3) {
    const { x, y } = spot(moon), R = 15 * u, day = clamp((sun.alt + 4) / 10, 0, 1), e = moon.elongation;
    const h = g.createRadialGradient(x, y, R * 0.8, x, y, R * 5);
    h.addColorStop(0, `rgba(255,250,225,${0.3 * (1 - day) * (1 - Math.cos(e * Math.PI / 180)) / 2})`); h.addColorStop(1, 'rgba(255,250,225,0)');
    g.fillStyle = h; g.fillRect(x - R * 5, y - R * 5, R * 10, R * 10);
    g.fillStyle = rgba(mix(env.top, '#ffffff', 0.14), 0.55 * (1 - day)); g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
    g.globalAlpha = 1 - day * 0.45; g.fillStyle = '#fff6d8';
    const k = Math.cos(e * Math.PI / 180), right = e < 180; // 満ちるときは右が光る
    g.beginPath(); g.arc(x, y, R, -Math.PI / 2, Math.PI / 2, !right);
    g.ellipse(x, y, Math.abs(k) * R, R, 0, Math.PI / 2, -Math.PI / 2, right ? k > 0 : k < 0); g.fill();
    g.globalAlpha = 1;
  }
  // 日
  if (sun.alt > -4) {
    const { x, y } = spot(sun), low = clamp(1 - sun.alt / 16, 0, 1), R = lerp(15, 25, low) * u, col = low < 0.5 ? mix('#fffbe6', '#ffc65a', low * 2) : mix('#ffc65a', '#ee3d22', low * 2 - 1);
    const h = g.createRadialGradient(x, y, R * 0.7, x, y, R * 7);
    h.addColorStop(0, rgba(mix('#fff7cf', '#ffb07a', low), 0.6)); h.addColorStop(1, rgba('#ffd9a0', 0));
    g.fillStyle = h; g.fillRect(x - R * 7, y - R * 7, R * 14, R * 14);
    g.fillStyle = col; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
  }
  return spot;
}

/** すやり霞。両端の丸い帯を重ねた、絵巻の雲 */
export function mist(g, x, y, w, h, color, alpha, seed) {
  const r = rng(seed), n = 3 + Math.floor(r() * 2);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const bw = w * (0.45 + r() * 0.55), bx = x + (w - bw) * r(), by = y + i * h * 0.86;
    g.roundRect(bx, by, bw, h, h / 2);
  }
  const a = g.createLinearGradient(0, y, 0, y + n * h);
  a.addColorStop(0, rgba(color, alpha)); a.addColorStop(1, rgba(color, alpha * 0.35));
  g.fillStyle = a; g.fill();
}

function drawFar(g, W, hz, sky, cam, u, t, c) {
  const { env, month } = sky;
  // 大きな山
  const mx = W * 0.27 - cam * 0.05, mh = Math.min(hz * 0.36, 190 * u), mw = mh * 1.75, top = hz - mh;
  const m = g.createLinearGradient(0, top, 0, hz);
  m.addColorStop(0, mix(env.far, env.top, 0.42)); m.addColorStop(0.75, env.far); m.addColorStop(1, mix(env.far, env.low, 0.6));
  const cone = () => {
    g.beginPath(); g.moveTo(mx - mw, hz);
    g.bezierCurveTo(mx - mw * 0.48, hz - mh * 0.24, mx - mw * 0.23, hz - mh * 0.72, mx - mw * 0.1, top);
    g.quadraticCurveTo(mx - mw * 0.05, top + mh * 0.035, mx, top + mh * 0.01); g.quadraticCurveTo(mx + mw * 0.05, top + mh * 0.04, mx + mw * 0.1, top);
    g.bezierCurveTo(mx + mw * 0.23, hz - mh * 0.72, mx + mw * 0.48, hz - mh * 0.24, mx + mw, hz); g.closePath();
  };
  cone(); g.fillStyle = m; g.fill();
  if (month >= 10 || month <= 6) { // 雪
    const deep = month >= 12 || month <= 4 ? 0.4 : 0.24;
    g.save(); cone(); g.clip(); g.fillStyle = c('#ffffff'); g.globalAlpha = 0.94; g.beginPath(); g.moveTo(mx - mw, top - 5);
    const r = rng(5), n = 11; g.lineTo(mx - mw * 0.36, top + mh * deep);
    for (let i = 0; i <= n; i++) { const x = mx + mw * (-0.34 + 0.68 * i / n); g.lineTo(x, top + mh * (deep * (i % 2 ? 0.62 : 1.12) + r() * 0.06)); }
    g.lineTo(mx + mw, top - 5); g.closePath(); g.fill();
    g.globalAlpha = 0.16; g.fillStyle = env.top; g.beginPath(); g.moveTo(mx + mw * 0.02, top); g.lineTo(mx + mw, top); g.lineTo(mx + mw, hz); g.lineTo(mx + mw * 0.12, hz); g.closePath(); g.fill(); g.restore();
  }
  // 遠い霞
  const drift = t * 1.6;
  mist(g, ((W * 0.02 - cam * 0.08 + drift) % (W * 1.6)) - W * 0.2, hz - mh * 0.5, W * 0.62, 9 * u, env.mist, 0.8, 21);
  mist(g, W * 0.62 - cam * 0.1 + Math.sin(t * 0.05) * 14, hz * 0.4, W * 0.5, 10 * u, env.mist, 0.72, 8);
  mist(g, -W * 0.16 - cam * 0.07 + Math.sin(t * 0.04 + 2) * 12, hz * 0.27, W * 0.44, 8 * u, env.mist, 0.5, 13);
  // 近い山なみ
  g.fillStyle = env.near; g.beginPath(); g.moveTo(-10, hz + 1);
  for (let x = -10; x <= W + 10; x += 6) {
    const q = (x + cam * 0.14) / (100 * u), f = x / W - 0.46, edge = Math.pow(Math.abs(f) * 2, 1.5) * (f > 0 ? 0.32 : 1);
    g.lineTo(x, hz - (6 + 30 * edge + (8 * Math.sin(q * 1.7) + 5 * Math.sin(q * 3.9 + 1)) * (0.3 + edge)) * u);
  }
  g.lineTo(W + 10, hz + 1); g.closePath(); g.fill();
}

function drawSea(g, W, H, hz, sky, t, u, spot, cam) {
  const { env, sun, moon } = sky;
  const a = g.createLinearGradient(0, hz, 0, H);
  a.addColorStop(0, env.seaFar); a.addColorStop(0.55, mix(env.seaFar, env.seaNear, 0.72)); a.addColorStop(1, env.seaNear);
  g.fillStyle = a; g.fillRect(0, hz, W, H - hz);
  const lamp = sun.alt > -3 ? { x: spot(sun).x, c: mix('#fff7d6', '#ff9a63', clamp(1 - sun.alt / 14, 0, 1)), k: 0.75 }
    : moon.alt > 2 ? { x: spot(moon).x, c: '#fff3cf', k: 0.55 * (1 - Math.cos(moon.elongation * Math.PI / 180)) / 2 } : null;
  const depth = H - hz;
  if (lamp) { // 光の道
    g.fillStyle = lamp.c;
    for (let i = 0; i < 26; i++) {
      const k = i / 26, y = hz + 3 + k * k * depth * 0.72, w = (10 + 46 * k) * u * (0.6 + 0.4 * Math.sin(t * 1.4 + i * 2.1));
      g.globalAlpha = lamp.k * (1 - k) * 0.9; g.beginPath(); g.roundRect(lamp.x - w / 2 + Math.sin(t * 0.9 + i * 1.7) * 5 * u, y, w, 1.6 + 2 * k, 2); g.fill();
    }
  }
  // さざ波
  const r = rng(31); g.strokeStyle = env.mist; g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const k = r(), y = hz + 5 + Math.pow(k, 1.35) * depth, w = (8 + 34 * k) * u, span = W + 120;
    const x = ((r() * span + t * (2 + 5 * k) - cam * (0.25 + 0.75 * k)) % span + span) % span - 60;
    g.globalAlpha = (0.12 + 0.2 * r()) * (0.7 + 0.3 * Math.sin(t + i)); g.lineWidth = 0.8 + k * 1.1;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - (1 + 2.4 * k) * u, x + w, y); g.stroke();
  }
  g.globalAlpha = 1; g.lineCap = 'butt';
}

// ───────── 島 ─────────
const GROUND = m => m === 12 || m <= 2 ? ['#7fa08a', '#5c8272', '#a5bd9f'] : m <= 4 ? ['#9ccb68', '#74aa52', '#c6e491'] : m <= 6 ? ['#74b955', '#4f9548', '#a9da7c']
  : m <= 8 ? ['#4fa153', '#34804a', '#87c873'] : m <= 10 ? ['#b3b150', '#8d9041', '#dcd47c'] : ['#c4a14e', '#9c7c3c', '#e6cb80'];
// 三段の丘。奥ほど高く狭い
const ROWS = [{ w: 0.6, h: 1, s: 0.86 }, { w: 0.83, h: 0.62, s: 0.94 }, { w: 1, h: 0.29, s: 1.04 }];
const SLOTS = [[2, -.12], [1, .22], [0, -.02], [2, .42], [1, -.4], [2, -.58], [0, .5], [1, .62], [2, .16], [0, -.52], [1, -.1], [2, .7], [2, -.36], [1, -.68], [0, .24], [1, .42], [0, -.27], [2, -.8], [1, .04], [2, .86], [1, -.24]];
export const MAX_GROUND = SLOTS.length;

export function layout(items) {
  const ground = items.filter(i => i.kind !== 'give').slice(-MAX_GROUND), air = items.filter(i => i.kind === 'give').slice(-9);
  const n = ground.length + air.length * 0.5;
  return { ground, air, half: n ? 84 + 82 * Math.min(1, Math.pow(n / 15, 0.75)) : 50 };
}
const rowY = (row, x, hh) => -hh * ROWS[row].h * (1 - Math.pow(Math.abs(x / ROWS[row].w), 2.3));

export function drawIsland(g, cx, wy, u, isle, sky, t, c, hits, pop) {
  const { env } = sky, { ground, air, half } = layout(isle.items), month = isle.month, hh = half * 0.56 * (isle.items.length ? 1 : 0.62), snow = month === 12 || month <= 2;
  const [base, dark, high] = GROUND(month);
  g.save(); g.translate(cx, wy); g.scale(u, u); g.lineJoin = 'round';
  // 水に映る影
  g.fillStyle = mix(env.seaNear, c('#1c3f4c'), 0.55);
  for (let i = 0; i < 7; i++) { const k = i / 7, w = half * 2.05 * (1 - k * 0.62) + Math.sin(t * 1.1 + i * 1.9) * 5; g.globalAlpha = 0.5 * (1 - k); g.beginPath(); g.roundRect(-w / 2 + Math.sin(t * 0.8 + i) * 3, 1 + i * 6, w, 4.6, 3); g.fill(); }
  g.globalAlpha = 1;
  const born = item => { if (!pop || pop.id !== item.id) return 1; const k = clamp(pop.k, 0, 1); return k === 1 ? 1 : 1 - Math.pow(2, -9 * k) * Math.cos(k * 11); };
  const place = (item, row, x, y, s) => {
    const k = s * (0.86 + 0.13 * ((item.level || 2) - 1)) * born(item);
    if (k > 0.02) { g.save(); g.translate(x, y); g.scale(k, k); drawSprite(g, item.kind, { env, c, seed: hash(item.id), t, month: item.month || month }); if (item.level === 3) sparkle(g, t, hash(item.id), HEIGHT[item.kind]); g.restore(); }
    hits && hits.push({ id: item.id, x: cx + x * u, y: wy + (y - HEIGHT[item.kind] * k * 0.5) * u, r: Math.max(24, HEIGHT[item.kind] * k * 0.55 * u) });
  };
  ROWS.forEach((row, ri) => {
    // 立つもの（この段の稜線の上、段の土より先に描いて足もとを埋める）
    ground.map((item, i) => [item, SLOTS[i]]).filter(([, s]) => s[0] === ri).sort((a, b) => Math.abs(b[1][1]) - Math.abs(a[1][1]))
      .forEach(([item, s]) => { const x = s[1] * row.w * half * 0.95, y = rowY(ri, s[1] * row.w * 0.95, hh) + 2.5; place(item, ri, x, y, row.s); });
    const top = p => { p.moveTo(-half * row.w, 3); for (let i = 0; i <= 28; i++) { const x = (-1 + i / 14) * row.w; p.lineTo(x * half, rowY(ri, x, hh) + Math.sin(i * 2.3 + ri * 2) * 0.9 * (i % 28 ? 1 : 0)); } };
    const fill = ri === 0 ? dark : ri === 1 ? mix(base, dark, 0.35) : base;
    g.beginPath(); top(g); g.lineTo(half * row.w, 3); g.closePath();
    const q = g.createLinearGradient(0, -hh * row.h, 0, 2); q.addColorStop(0, c(snow ? '#ffffff' : mix(fill, high, 0.45))); q.addColorStop(snow ? 0.42 : 0.5, c(snow ? '#e3ecf2' : fill)); q.addColorStop(1, c(snow ? mix(fill, '#c9d8de', 0.35) : dark));
    g.fillStyle = q; g.fill(); g.strokeStyle = c('#1d2c50'); g.lineWidth = 1; g.beginPath(); top(g); g.stroke();
  });
  // 磯と砂
  g.fillStyle = c('#e8d5a6'); g.beginPath(); g.ellipse(0, 3, half * 1.02, 6, 0, Math.PI, 0); g.lineTo(half * 1.02, 5); g.quadraticCurveTo(0, 13, -half * 1.02, 5); g.closePath(); g.fill();
  const r = rng(hash(isle.key) + 3);
  for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, x = s * half * (0.6 + r() * 0.42), a = 4 + r() * 7; g.fillStyle = c(['#8a7f78', '#a4998d', '#6f6a6c'][i % 3]); g.beginPath(); g.moveTo(x - a, 7); g.quadraticCurveTo(x - a * 0.7, 5 - a * 0.9, x, 5 - a * 0.8); g.quadraticCurveTo(x + a * 0.8, 5 - a * 0.7, x + a, 7); g.closePath(); g.fill(); g.strokeStyle = c('#1d2c50'); g.lineWidth = 0.8; g.stroke(); }
  if (!isle.items.length) { g.save(); g.translate(4, -hh * 0.93); g.scale(0.95, 0.95); drawSprite(g, 'nature', { env, c, seed: 9, t, month: 12 }); g.restore(); }
  // 波打ちぎわ
  g.strokeStyle = c('#ffffff'); g.lineCap = 'round';
  for (let i = 0; i < 2; i++) { g.globalAlpha = 0.75 - i * 0.35; g.lineWidth = 1.8 - i * 0.6; g.beginPath(); const w = half * (1.05 + i * 0.05 + 0.012 * Math.sin(t * 1.2 + i)); g.ellipse(0, 6 + i * 2, w, 5 + i * 2.4, 0, 0.12, Math.PI - 0.12); g.stroke(); }
  g.globalAlpha = 1; g.lineCap = 'butt';
  air.forEach((item, i) => { const x = ((i * 0.618 + 0.18) % 1 * 2 - 1) * half * 0.86, y = -hh - 52 - (i * 37) % 62; place(item, 0, x, y, 0.95); });
  g.restore();
}
function sparkle(g, t, seed, h) {
  const r = rng(seed); g.fillStyle = '#fff6c8';
  for (let i = 0; i < 4; i++) { const k = (t * 0.35 + r()) % 1, x = (r() - 0.5) * 40, y = -h * (0.3 + r() * 0.9), s = 3.2 * Math.sin(k * Math.PI); g.beginPath(); g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.fill(); }
}

// ───────── 島が育つと起きること ─────────
export const EVENTS = [{ at: 10, name: '鶴が渡ってくる' }, { at: 25, name: '昼の空に虹がかかる' }, { at: 50, name: '夜に花火が上がる' }];
function drawEvents(g, W, hz, sky, t, u, total, c) {
  const { sun } = sky;
  if (total >= 25 && sun.alt > 4) {
    g.lineWidth = 3.4 * u; ['#e8584a', '#f4a34a', '#f7dc6a', '#7cc27a', '#5aa9d8', '#8a7fc8'].forEach((k, i) => { g.globalAlpha = 0.42; g.strokeStyle = k; g.beginPath(); g.arc(W * 0.6, hz + 40 * u, (W * 0.56 + 40 * u) - i * 3.3 * u, Math.PI, 0); g.stroke(); }); g.globalAlpha = 1;
  }
  if (total >= 10 && sun.alt > -5) for (let i = 0; i < 3; i++) {
    const x = ((t * 9 + i * 34) % (W + 260)) - 130, y = hz * 0.5 + i * 13 * u + Math.sin(t * 0.5 + i) * 6, f = Math.sin(t * 3.2 + i * 1.3) * 8;
    g.save(); g.translate(x, y); g.scale(u * 0.9, u * 0.9); g.strokeStyle = c('#1d2c50'); g.lineWidth = 0.7; g.fillStyle = c('#ffffff');
    g.beginPath(); g.moveTo(-14, 1); g.quadraticCurveTo(-2, -3, 9, -1); g.quadraticCurveTo(16, -4, 22, -3); g.lineTo(22, -2); g.quadraticCurveTo(14, 0, 8, 3); g.quadraticCurveTo(0, 5, -14, 1); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(-6, -7 - f, -16, -11 - f * 1.5); g.quadraticCurveTo(2, -9 - f, 6, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = c('#1d2c50'); g.beginPath(); g.moveTo(-16, -11 - f * 1.5); g.lineTo(-6, -7 - f * 0.9); g.lineTo(-9, -5.5 - f * 0.9); g.closePath(); g.fill();
    g.fillStyle = c('#d43d26'); g.beginPath(); g.arc(20.5, -3.4, 1.4, 0, 7); g.fill(); g.restore();
  }
  if (total >= 50 && sun.alt < -6) for (let i = 0; i < 3; i++) {
    const T = t / 4.2 + i / 3, n = Math.floor(T), k = T - n, r = rng(n * 7 + i * 131 + 1), x = W * (0.15 + r() * 0.7), y = hz * (0.2 + r() * 0.32), col = ['#ffb35c', '#ff7a6b', '#9fd8ff', '#ffe58a', '#f7a7cf'][Math.floor(r() * 5)];
    if (k < 0.22) { g.globalAlpha = 0.8; g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(x, lerp(hz, y, k / 0.22), 1.6, 0, 7); g.fill(); }
    else { const q = (k - 0.22) / 0.78, R = (1 - Math.pow(1 - q, 3)) * 62 * u; g.globalAlpha = Math.pow(1 - q, 1.3); g.fillStyle = col; for (let ring = 1; ring <= 3; ring++) for (let a = 0; a < 18; a++) { const w = a / 18 * 6.283 + ring * 0.17; g.beginPath(); g.arc(x + Math.cos(w) * R * ring / 3, y + Math.sin(w) * R * ring / 3 + q * q * 14, 1.7 * u, 0, 7); g.fill(); } }
    g.globalAlpha = 1;
  }
}

/** 便りを運ぶ舟 */
export function drawBoat(g, x, y, u, t, c, env) {
  g.save(); g.translate(x, y + Math.sin(t * 1.1) * 1.5); g.scale(u, u); g.rotate(Math.sin(t * 0.9) * 0.03);
  g.fillStyle = c('#b9824f'); g.strokeStyle = c('#1d2c50'); g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(-20, -5); g.quadraticCurveTo(0, 0, 22, -8); g.quadraticCurveTo(16, 5, 6, 5.5); g.lineTo(-11, 5.5); g.quadraticCurveTo(-18, 3, -20, -5); g.fill(); g.stroke();
  g.fillStyle = c('#7a5636'); g.fillRect(-1, -38, 1.8, 36);
  g.fillStyle = c('#ffffff'); g.beginPath(); g.moveTo(-13, -36); g.lineTo(13, -36); g.quadraticCurveTo(16, -22, 12, -9); g.lineTo(-12, -9); g.quadraticCurveTo(-8, -22, -13, -36); g.fill(); g.stroke();
  g.fillStyle = c('#d43d26'); g.beginPath(); g.arc(1, -23, 5.4, 0, 7); g.fill();
  if (env.lamp > 0.05) { const a = g.createRadialGradient(-15, -9, 0, -15, -9, 22); a.addColorStop(0, `rgba(255,200,110,${0.7 * env.lamp})`); a.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = a; g.beginPath(); g.arc(-15, -9, 22, 0, 7); g.fill(); }
  g.restore();
}

/** 一枚の景色を描く。isles は {key, month, items}、cam は島いくつ分ずれているか */
export function paintWorld(g, W, H, { sky, isles, cam = 0, t = 0, total = 0, hits, pop, boat, horizon = 0.5, water = 0.64, unit, skyTop = 0 }) {
  const u = unit || clamp(Math.min(W / 390, H / 760), 0.8, 1.45), hz = Math.round(H * horizon), wy = H * water, gap = islandGap(W, u), c = dyer(sky.env);
  const spot = drawSky(g, W, hz, sky, t, u, skyTop);
  drawEvents(g, W, hz, sky, t, u, total, c);
  drawFar(g, W, hz, sky, cam * gap, u, t, c);
  drawSea(g, W, H, hz, sky, t, u, spot, cam * gap);
  isles.forEach((isle, i) => { const x = W / 2 + (i - cam) * gap; if (x > -gap * 0.75 && x < W + gap * 0.75) drawIsland(g, x, wy, u, isle, sky, t, c, hits, pop); });
  if (boat) { const x = W * 0.83, y = wy + 44 * u; drawBoat(g, x, y, u, t, c, sky.env); hits && hits.unshift({ id: 'boat', x, y: y - 14 * u, r: 30 * u }); }
}
export const islandGap = (W, u) => Math.max(362 * u, Math.min(W * 0.86, 640));

// ───────── 動く画面 ─────────
export class Scene {
  constructor(canvas, { onPick, onMove }) {
    Object.assign(this, { canvas, g: canvas.getContext('2d'), onPick, onMove, isles: [], cam: 0, goal: 0, hits: [], total: 0, pop: null, boat: false, active: true, unit: 1, water: 0.6, horizon: 0.46, waterGoal: 0.6, horizonGoal: 0.46 });
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.resize = this.resize.bind(this); this.frame = this.frame.bind(this);
    this.observer = new ResizeObserver(this.resize); this.observer.observe(canvas);
    this.pointer(); requestAnimationFrame(this.frame);
  }
  resize() {
    const b = this.canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (!b.width) return;
    this.W = b.width; this.H = b.height; this.canvas.width = Math.round(b.width * d); this.canvas.height = Math.round(b.height * d); this.d = d; this.dirty = true;
  }
  set(props) { Object.assign(this, props); this.dirty = true; }
  /** 島を置ける範囲（上端と水ぎわ、画面のpx）を受けとって、水平線と大きさを決める */
  fit(top, bottom, jump) {
    if (!this.H) return;
    this.skyTop = Math.max(0, top); this.unit = clamp(Math.min(this.W / 390, (bottom - top) / 260), 0.6, 1.5); const w = bottom / this.H, h = (bottom - 96 * this.unit) / this.H;
    this.waterGoal = w; this.horizonGoal = h; if (jump || this.still.matches) { this.water = w; this.horizon = h; } this.dirty = true;
  }
  goto(i, jump) { this.goal = clamp(i, 0, Math.max(0, this.isles.length - 1)); if (jump || this.still.matches) this.cam = this.goal; this.dirty = true; this.onMove?.(this.goal); }
  grow(id) { this.pop = { id, k: this.still.matches ? 1 : 0, wait: 0.45 }; this.dirty = true; }
  pointer() {
    const el = this.canvas; let s = null;
    addEventListener('pointerdown', () => this.touched = performance.now(), { passive: true, capture: true });
    el.addEventListener('pointerdown', e => { s = { x: e.clientX, y: e.clientY, cam: this.cam, t: performance.now(), moved: false }; });
    addEventListener('pointermove', e => {
      if (!s) return; const dx = e.clientX - s.x;
      if (Math.abs(dx) > 8) s.moved = true;
      if (s.moved) { this.cam = clamp(s.cam - dx / islandGap(this.W, this.unit), -0.25, this.isles.length - 0.75); this.dragging = true; this.dirty = true; }
    });
    const end = e => {
      if (!s) return; const dx = e.clientX - s.x, v = dx / Math.max(16, performance.now() - s.t); this.dragging = false;
      if (s.moved) this.goto(Math.abs(v) > 0.35 ? Math.round(s.cam) - Math.sign(dx) : Math.round(this.cam));
      else if (e.type === 'pointerup') { const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; const hit = this.hits.map(h => ({ h, d: Math.hypot(h.x - x, h.y - y) - h.r })).filter(o => o.d < 4).sort((a, b) => a.d - b.d)[0]; if (hit) this.onPick?.(hit.h.id); }
      s = null;
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  frame(now) {
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000), still = this.still.matches;
    if (!this.W || !this.sky || document.hidden) { this.last = now; return; }
    // ふだんは30コマ/秒。描くのに時間がかかる端末や、しばらく触っていないときは、ゆっくりにして電池を守る
    if (now - (this.last || 0) < Math.max(30, (this.cost || 0) * 1.7, now - (this.touched || now) > 40000 ? 80 : 0)) return;
    this.touched ||= now;
    if ((still || !this.active) && !this.dirty) { this.last = now; return; }
    this.last = now; this.dirty = false; this.t = still ? 3 : (this.t || 3) + dt;
    if (!this.dragging) this.cam += (this.goal - this.cam) * (still ? 1 : Math.min(1, dt * 6));
    const k = still ? 1 : Math.min(1, dt * 5); this.water += (this.waterGoal - this.water) * k; this.horizon += (this.horizonGoal - this.horizon) * k;
    if (this.pop && this.pop.k < 1) { if (this.pop.wait > 0) this.pop.wait -= dt; else this.pop.k += dt / 1.1; }
    const began = performance.now(); this.hits = []; const g = this.g; g.setTransform(this.d, 0, 0, this.d, 0, 0);
    paintWorld(g, this.W, this.H, { sky: this.sky, isles: this.isles, cam: this.cam, t: this.t, total: this.total, hits: this.hits, pop: this.pop, boat: this.boat, horizon: this.horizon, water: this.water, unit: this.unit, skyTop: this.skyTop || 0 });
    this.cost = lerp(this.cost || 0, performance.now() - began, 0.1);
  }
}
