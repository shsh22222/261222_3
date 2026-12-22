// 島に立つものたち。原点は足もとの中央、上がマイナス。色は昼の色で書き、c() が時刻の色に染める。
import { mix } from './sky.js';

export const rng = seed => { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296); };
export const hash = str => { let h = 2166136261; for (const ch of String(str)) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };

export function dyer(env) {
  const memo = new Map();
  return h => { let v = memo.get(h); if (!v) memo.set(h, v = mix(h, env.tint, env.amt)); return v; };
}
const INK = '#1d2c50';

/** 塗ってから細い墨線で囲む */
function shape(g, c, fill, path, line = 0.9) {
  g.beginPath(); path(g); g.fillStyle = c(fill); g.fill();
  if (line) { g.strokeStyle = c(INK); g.lineWidth = line; g.stroke(); }
}
const flat = (g, c, fill, path) => shape(g, c, fill, path, 0);
const rect = (x, y, w, h) => g => g.rect(x, y, w, h);
const oval = (x, y, a, b, r = 0) => g => g.ellipse(x, y, a, b, r, 0, 7);

/** 明かり。夜だけ、染めずに灯す */
function glow(g, env, x, y, r, color = '255,190,90', k = 1) {
  if (env.lamp <= 0.02) return;
  const a = g.createRadialGradient(x, y, 0, x, y, r);
  a.addColorStop(0, `rgba(${color},${0.55 * env.lamp * k})`); a.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = a; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
const lit = (env, c, day, night) => mix(c(day), night, env.lamp);

function shop(g, c, env, r) {
  const noren = ['#c93a22', '#24508c', '#c93a22'][Math.floor(r() * 3)];
  glow(g, env, 0, -10, 38);
  shape(g, c, '#ecd6ae', rect(-19, -20, 38, 20));
  flat(g, c, '#cfb384', rect(9, -19.5, 9.5, 19));
  g.fillStyle = lit(env, c, '#6a4a35', '#ffd88a'); g.fillRect(-15, -15, 23, 15);
  g.strokeStyle = c('#4a3324'); g.lineWidth = 1; g.beginPath(); g.moveTo(-3.5, -15); g.lineTo(-3.5, 0); g.stroke();
  for (let i = 0; i < 4; i++) shape(g, c, noren, rect(-15 + i * 5.8, -19, 5.4, 9), 0.6);
  g.fillStyle = c('#fff6e2'); g.beginPath(); g.arc(-3.6, -14.6, 2.3, 0, 7); g.fill();
  shape(g, c, '#46668c', p => { p.moveTo(-28, -18); p.bezierCurveTo(-20, -20, -15, -26, -13, -35); p.lineTo(13, -35); p.bezierCurveTo(15, -26, 20, -20, 28, -18); p.closePath(); });
  flat(g, c, '#33507a', p => { p.moveTo(3, -34.5); p.lineTo(13, -34.5); p.bezierCurveTo(15, -26, 20, -20, 27, -18.5); p.lineTo(9, -18.5); p.closePath(); });
  g.strokeStyle = c('#6f8fb3'); g.lineWidth = 0.7; g.beginPath();
  for (let i = -2; i <= 2; i++) { g.moveTo(i * 4.6, -34); g.quadraticCurveTo(i * 5.4, -26, i * 8.6, -19.5); } g.stroke();
  shape(g, c, '#33507a', p => p.roundRect(-16, -38, 32, 4, 2));
  // 提灯
  glow(g, env, 22, -9, 18, '255,120,70');
  g.strokeStyle = c(INK); g.lineWidth = 0.8; g.beginPath(); g.moveTo(22, -19); g.lineTo(22, -15); g.stroke();
  g.fillStyle = lit(env, c, '#dc4228', '#ff7a4a'); g.beginPath(); g.ellipse(22, -9.5, 4.4, 5.6, 0, 0, 7); g.fill();
  g.strokeStyle = c('#8f2213'); g.lineWidth = 0.6; g.stroke();
  g.beginPath(); for (const y of [-12, -9.5, -7]) { g.moveTo(18.2, y); g.lineTo(25.8, y); } g.stroke();
}

function house(g, c, env, r, t) {
  const thatch = r() < 0.55, roof = thatch ? '#c49a58' : ['#b8472f', '#3f5f88'][Math.floor(r() * 2)];
  const shade = thatch ? '#9b7439' : mix(roof, '#14224a', 0.3);
  glow(g, env, 0, -8, 34);
  g.strokeStyle = c('#ffffff'); g.lineCap = 'round';
  for (let i = 0; i < 4; i++) { // けむり
    const k = (t * 0.12 + i / 4) % 1; g.globalAlpha = 0.5 * (1 - k); g.lineWidth = 3 + k * 5;
    g.beginPath(); g.moveTo(8 + Math.sin(k * 5 + i) * 3 + k * 10, -34 - k * 34); g.lineTo(11 + Math.sin(k * 5 + i) * 3 + k * 12, -36 - k * 34); g.stroke();
  }
  g.globalAlpha = 1; g.lineCap = 'butt';
  shape(g, c, '#f7eedb', rect(-15, -15, 30, 15));
  flat(g, c, '#d5c6ab', rect(8, -14.5, 6.5, 14));
  g.fillStyle = lit(env, c, '#fdf6e6', '#ffd27a'); g.fillRect(-11, -11, 14, 9);
  g.strokeStyle = c('#7a5636'); g.lineWidth = 0.8; g.strokeRect(-11, -11, 14, 9);
  g.beginPath(); g.moveTo(-6.4, -11); g.lineTo(-6.4, -2); g.moveTo(-1.6, -11); g.lineTo(-1.6, -2); g.moveTo(-11, -6.5); g.lineTo(3, -6.5); g.stroke();
  g.fillStyle = c('#7a4e30'); g.fillRect(7, -10, 5, 10);
  shape(g, c, roof, p => { p.moveTo(-22, -12); p.quadraticCurveTo(-9, -21, -4, -38); p.lineTo(4, -38); p.quadraticCurveTo(9, -21, 22, -12); p.closePath(); });
  flat(g, c, shade, p => { p.moveTo(1, -37.5); p.lineTo(4, -37.5); p.quadraticCurveTo(9, -21, 21, -12.5); p.lineTo(8, -12.5); p.quadraticCurveTo(3, -24, 1, -37.5); });
  shape(g, c, shade, p => p.roundRect(-6, -40.5, 12, 3.6, 1.6));
  g.fillStyle = lit(env, c, '#4a3a33', '#ffcf73'); g.beginPath(); g.arc(-1, -22, 2.6, 0, 7); g.fill();
}

function spring(g, c, env, r, t) {
  // 岩と湯
  shape(g, c, '#7c8794', oval(0, -5, 25, 10.5));
  shape(g, c, '#86d3d0', oval(0, -6.5, 20, 7.5), 0.7);
  flat(g, c, '#b9ece4', oval(-4, -7.6, 12, 3.6));
  [[-22, -5, 6.5, 5], [-15, 0, 6.5, 4.8], [-4, 2, 7, 4.6], [8, 1.4, 6.5, 4.8], [18, -1.6, 6.8, 5], [23, -8, 5, 4.5], [-19, -12, 5, 3.8]].forEach(([x, y, a, b], i) => {
    shape(g, c, ['#98a3ad', '#828e9b', '#aab3b8'][i % 3], oval(x, y - 1, a, b));
    flat(g, c, '#c6cdd0', oval(x - a * 0.25, y - 1 - b * 0.4, a * 0.45, b * 0.3));
  });
  // のれん「ゆ」
  g.fillStyle = c('#6b4a31'); g.fillRect(6, -34, 1.8, 24); g.fillRect(24, -34, 1.8, 26); g.fillRect(3.5, -35.5, 25, 2.4);
  const sway = Math.sin(t * 1.3 + r() * 6) * 0.8;
  shape(g, c, '#2458a0', p => { p.moveTo(8, -33); p.lineTo(24, -33); p.lineTo(24 + sway, -19); p.lineTo(16.6 + sway, -19); p.lineTo(16, -23); p.lineTo(15.4 + sway, -19); p.lineTo(8 + sway, -19); p.closePath(); }, 0.7);
  g.fillStyle = c('#ffffff'); g.font = '700 11px "Kaisei Tokumin",serif'; g.textAlign = 'center'; g.fillText('ゆ', 16, -23.5);
  // 湯気
  g.strokeStyle = c('#ffffff'); g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const k = (t * 0.16 + i / 4) % 1, x = -13 + i * 7;
    g.globalAlpha = 0.65 * Math.sin(k * Math.PI); g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(x, -10 - k * 22); g.bezierCurveTo(x - 4, -15 - k * 22, x + 5, -19 - k * 22, x + 1, -25 - k * 22); g.stroke();
  }
  g.globalAlpha = 1; g.lineCap = 'butt';
}

function wheels(g, c, env, r, t) {
  const cols = [['#e0452b', '#ff9a7c'], ['#f2b632', '#ffe08a'], ['#2f74b8', '#9fd0ee'], ['#e77aa0', '#ffd0dc']];
  const off = Math.floor(r() * 4);
  [[-14, -26, 8.5], [13, -23, 7.5], [0, -39, 11]].forEach(([x, y, s], i) => {
    const [a, b] = cols[(i + off) % 4];
    g.strokeStyle = c('#7a5636'); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x * 0.55, 0); g.lineTo(x, y); g.stroke();
    g.save(); g.translate(x, y); g.rotate(t * (1.1 + i * 0.35) + i);
    for (let k = 0; k < 4; k++) {
      g.rotate(Math.PI / 2);
      shape(g, c, a, p => { p.moveTo(0, 0); p.lineTo(0, -s); p.quadraticCurveTo(s * 0.9, -s, s * 0.72, -s * 0.36); p.closePath(); }, 0.6);
      flat(g, c, b, p => { p.moveTo(0, 0); p.lineTo(s * 0.72, -s * 0.36); p.lineTo(s * 0.3, -s * 0.05); p.closePath(); });
    }
    shape(g, c, '#fff3d6', oval(0, 0, 1.8, 1.8), 0.6);
    g.restore();
  });
}

function light(g, c, env, r, t) {
  if (env.lamp > 0.05) { // 光の帯
    const a = Math.sin(t * 0.5 + r() * 6), len = 105 * (0.45 + 0.55 * Math.abs(a)), d = a < 0 ? -1 : 1;
    const q = g.createLinearGradient(0, 0, d * len, 0);
    q.addColorStop(0, `rgba(255,240,180,${0.6 * env.lamp})`); q.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = q; g.beginPath(); g.moveTo(0, -55); g.lineTo(d * len, -55 - 15); g.lineTo(d * len, -55 + 13); g.closePath(); g.fill();
    glow(g, env, 0, -55, 24, '255,236,170', 1.4);
  }
  shape(g, c, '#ffffff', p => { p.moveTo(-10, 0); p.quadraticCurveTo(-7, -26, -6, -48); p.lineTo(6, -48); p.quadraticCurveTo(7, -26, 10, 0); p.closePath(); });
  flat(g, c, '#d43d26', p => { p.moveTo(-7.6, -17); p.lineTo(7.6, -17); p.lineTo(6.9, -28); p.lineTo(-6.9, -28); p.closePath(); });
  g.globalAlpha = 0.22; flat(g, c, '#1d3a6e', p => { p.moveTo(3, 0); p.quadraticCurveTo(3, -26, 2.4, -48); p.lineTo(6, -48); p.quadraticCurveTo(7, -26, 10, 0); p.closePath(); }); g.globalAlpha = 1;
  shape(g, c, '#33507a', rect(-8.5, -50.5, 17, 3));
  g.fillStyle = lit(env, c, '#bfe3f0', '#fff0b0'); g.fillRect(-4.8, -59, 9.6, 8.5); g.strokeStyle = c(INK); g.lineWidth = 0.8; g.strokeRect(-4.8, -59, 9.6, 8.5);
  shape(g, c, '#d43d26', p => { p.moveTo(-7, -58.5); p.quadraticCurveTo(-5, -65, 0, -66.5); p.quadraticCurveTo(5, -65, 7, -58.5); p.closePath(); });
  g.fillStyle = lit(env, c, '#46668c', '#ffe08a'); g.fillRect(-1.6, -38, 3.2, 5); g.fillStyle = c('#7a4e30'); g.beginPath(); g.roundRect(-3, -8, 6, 8, [3, 3, 0, 0]); g.fill();
}

const LEAF = { // 月ごとの葉の色 [地, 陰, 光]
  2: ['#ef8fa9', '#d3688a', '#ffd0db'], 3: ['#f6a9bd', '#de7f9d', '#ffdce5'], 4: ['#fbd3dc', '#eeaebf', '#fff3f5'], 5: ['#8ec955', '#62a53c', '#c5e88e'],
  6: ['#62ab4f', '#40873f', '#9bd07a'], 7: ['#3f9150', '#286c40', '#79bf72'], 8: ['#3a8a4c', '#24653c', '#73b86d'], 9: ['#8aa845', '#66873a', '#c0cf74'],
  10: ['#eba03a', '#c87a26', '#ffcf73'], 11: ['#dd4b2c', '#b02f20', '#ff8c5a'],
};
function pine(g, c, r, snow) {
  shape(g, c, '#7d5539', p => { p.moveTo(-4, 0); p.bezierCurveTo(-3, -12, 6, -18, 1, -34); p.lineTo(4.4, -35); p.bezierCurveTo(10, -18, 2, -12, 4, 0); p.closePath(); });
  const pad = (x, y, a, b) => {
    shape(g, c, '#2f7258', p => { p.moveTo(x - a, y); p.bezierCurveTo(x - a, y - b, x - a * 0.5, y - b * 1.5, x - a * 0.3, y - b * 1.1); p.bezierCurveTo(x - a * 0.1, y - b * 1.9, x + a * 0.4, y - b * 1.9, x + a * 0.45, y - b * 1.1); p.bezierCurveTo(x + a * 0.8, y - b * 1.4, x + a, y - b * 0.6, x + a, y); p.quadraticCurveTo(x, y + b * 0.35, x - a, y); });
    flat(g, c, snow ? '#ffffff' : '#5b9f78', oval(x - a * 0.1, y - b * 1.02, a * 0.62, b * (snow ? 0.42 : 0.26)));
  };
  pad(13, -15, 12, 7); pad(-11, -23, 14, 7.5); pad(9, -32, 13, 7); pad(1, -43, 11, 7);
}
function tree(g, c, env, r, t, month) {
  if (month === 12 || month === 1 || r() < 0.18) return pine(g, c, r, month === 12 || month <= 2);
  const [base, dark, high] = LEAF[month];
  const s = 0.92 + r() * 0.2, sway = Math.sin(t * 0.7 + r() * 6) * 0.7;
  shape(g, c, '#7a5138', p => { p.moveTo(-4, 0); p.quadraticCurveTo(-1.5, -12, -9, -24); p.lineTo(-6.6, -25); p.quadraticCurveTo(-1, -18, 0, -27); p.lineTo(2.4, -27); p.quadraticCurveTo(2, -17, 9, -23); p.lineTo(10, -21); p.quadraticCurveTo(2.4, -12, 4, 0); p.closePath(); });
  const blobs = [[-12, -27, 10], [11, -26, 10.5], [-6, -38, 11.5], [8, -39, 10.5], [0, -30, 12]];
  g.save(); g.translate(sway, 0); g.scale(s, s);
  g.beginPath(); blobs.forEach(([x, y, b]) => { g.moveTo(x + b, y); g.arc(x, y, b, 0, 7); }); g.strokeStyle = c(INK); g.lineWidth = 1.8; g.stroke();
  g.fillStyle = c(base); g.fill();
  g.save(); g.clip(); flat(g, c, dark, p => { p.moveTo(-26, -20); p.quadraticCurveTo(2, -24, 14, -46); p.lineTo(30, -46); p.lineTo(30, -8); p.lineTo(-26, -8); }); g.restore();
  g.fillStyle = c(high); for (let i = 0; i < 15; i++) { g.beginPath(); g.arc(-15 + r() * 25, -45 + r() * 22, 0.9 + r() * 1.3, 0, 7); g.fill(); }
  g.restore();
}

const BLOOM = month => month === 12 || month <= 2 ? ['#ffffff', '#f5c02c', 6, 3.1] // 水仙
  : month <= 4 ? ['#ffd83d', '#f0a81e', 4, 3] : month === 5 ? ['#e24b5f', '#ffd98a', 5, 3.4] : month === 6 ? ['#7f9be6', '#dfe7ff', 9, 4.4]
  : month <= 8 ? ['#ffc21f', '#7a4a1c', 11, 4.6] : month <= 10 ? ['#f08cb6', '#ffe07a', 8, 3.6] : ['#f4b63a', '#c9601d', 10, 3.4];
function flowers(g, c, env, r, t, month) {
  const [petal, eye, n, s] = BLOOM(month);
  const spots = [[-15, -13], [-8, -20], [-1, -14], [6, -22], [13, -15], [18, -9], [-20, -8]];
  spots.forEach(([x, y], i) => {
    const w = Math.sin(t * 0.9 + i + r() * 3) * 1.1; y -= r() * 4;
    g.strokeStyle = c('#3f8a4b'); g.lineWidth = 1.3; g.beginPath(); g.moveTo(x * 0.8, 1); g.quadraticCurveTo(x * 0.85, y * 0.5, x + w, y); g.stroke();
    flat(g, c, '#59a857', oval(x * 0.85 + (i % 2 ? 2.4 : -2.4), y * 0.35, 3, 1.2, i % 2 ? -0.6 : 0.6));
    g.save(); g.translate(x + w, y);
    g.fillStyle = c(petal); g.strokeStyle = c(INK); g.lineWidth = 0.45;
    for (let k = 0; k < n; k++) { g.rotate(6.2832 / n); g.beginPath(); g.ellipse(0, -s * 0.72, s * (n > 6 ? 0.34 : 0.5), s * 0.66, 0, 0, 7); g.fill(); g.stroke(); }
    flat(g, c, eye, oval(0, 0, s * 0.42, s * 0.42)); g.restore();
  });
}

function lantern(g, c, env, r, t) { // 天灯は宙に浮く
  g.translate(Math.sin(t * 0.4 + r() * 6) * 4, Math.sin(t * 0.6 + r() * 6) * 4);
  glow(g, env, 0, -10, 40, '255,160,80', 1.2);
  const a = g.createLinearGradient(0, -24, 0, 2);
  a.addColorStop(0, lit(env, c, '#fff0cf', '#ffb45e')); a.addColorStop(1, lit(env, c, '#ffb27a', '#fff0b8'));
  g.beginPath(); g.moveTo(-8, 1); g.bezierCurveTo(-13, -12, -12, -24, 0, -25); g.bezierCurveTo(12, -24, 13, -12, 8, 1); g.closePath();
  g.fillStyle = a; g.fill(); g.strokeStyle = c('#a8552e'); g.lineWidth = 0.9; g.stroke();
  g.globalAlpha = 0.5; g.beginPath(); g.moveTo(-3, 1); g.bezierCurveTo(-5, -12, -4, -22, 0, -25); g.moveTo(3, 1); g.bezierCurveTo(5, -12, 4, -22, 0, -25); g.stroke(); g.globalAlpha = 1;
  shape(g, c, '#c4622f', p => p.roundRect(-8.6, 0, 17.2, 2.6, 1.2), 0.6);
}

const DRAW = { taste: shop, people: house, rest: spring, play: wheels, art: light, nature: tree, small: flowers, give: lantern };
export function drawSprite(g, kind, { env, c, seed = 1, t = 0, month = 5 }) {
  g.save(); g.lineJoin = 'round'; (DRAW[kind] || flowers)(g, c, env, rng(seed), t, month); g.restore();
}
/** 当たり判定と絵の大きさの目安 */
export const HEIGHT = { taste: 38, people: 40, rest: 34, play: 50, art: 66, nature: 50, small: 26, give: 26 };
