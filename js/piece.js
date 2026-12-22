// 写真から取った部品と、重ねてできた字の形。絵は写真そのもの。
// 部品 leaf: { id, k, name, at, photo, box:[x,y,w,h]（写真の中の場所）, cw, ch, strokes:[[x,y,…]…]（切り抜きの中の座標）, bw, img, ink }
// 字 node: { id } または { k, a:node, b:node }
import { recipeOf, boxesOf } from './data.js';

export const PAD = .75; // 線のまわりに残す幅（線の太さに対して）
export function hull(pts) {
  const p = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = l => { const h = []; for (const q of l) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}
const inflate = (pts, r) => hull(pts.flatMap(([x, y]) => Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * Math.PI / 4) * r, y + Math.sin(i * Math.PI / 4) * r])));
const pairs = s => { const o = []; for (let i = 0; i < s.length; i += 2) o.push([s[i], s[i + 1]]); return o; };

/** 部品の外形（切り抜きの中の座標） */
export function outline(l) {
  if (!l.strokes?.length) return [[0, 0], [l.cw, 0], [l.cw, l.ch], [0, l.ch]];
  return inflate(l.strokes.flatMap(pairs), l.bw * (.5 + PAD)).map(([x, y]) => [Math.min(l.cw, Math.max(0, x)), Math.min(l.ch, Math.max(0, y))]);
}
export const keyOf = (n, leaves) => (n.id ? leaves[n.id]?.k : n.k);
export const leafIds = n => (n.id ? [n.id] : [...leafIds(n.a), ...leafIds(n.b)]);

/** 字の中で、どの部品がどこに来るか。大きいほうの辺を1とする */
export function compose(n, leaves) {
  if (n.id) { const l = leaves[n.id], m = Math.max(l.cw, l.ch); return { w: l.cw / m, h: l.ch / m, items: [{ l, x: 0, y: 0, w: l.cw / m, h: l.ch / m }] }; }
  const r = recipeOf(n.k), H = n.k === '天国' ? .5 : 1, [ba, bb] = boxesOf(r), items = [];
  const put = (node, [X, Y, W, h]) => { const c = compose(node, leaves), s = Math.min(W / c.w, h / c.h), w = Math.min(W, c.w * s * 1.55), hh = Math.min(h, c.h * s * 1.55), x = X + (W - w) / 2, y = Y + (h - hh) / 2; for (const i of c.items) items.push({ l: i.l, x: x + i.x / c.w * w, y: y + i.y / c.h * hh, w: i.w / c.w * w, h: i.h / c.h * hh }); return [x, y, w, hh]; };
  const A = put(n.a, [ba[0], ba[1] * H, ba[2], ba[3] * H]);
  if ('om'.includes(r.lay[0])) put(n.b, [A[0] + bb[0] * A[2], A[1] + bb[1] * A[3], bb[2] * A[2], bb[3] * A[3]]); else put(n.b, [bb[0], bb[1] * H, bb[2], bb[3] * H]);
  return { w: 1, h: H, items };
}
/** 当たり判定用の外形。中心が原点、大きいほうの辺が1 */
export function shape(n, leaves) {
  const c = compose(n, leaves); let p = hull(c.items.flatMap(i => outline(i.l).map(([x, y]) => [i.x + x / i.l.cw * i.w - c.w / 2, i.y + y / i.l.ch * i.h - c.h / 2])));
  while (p.length > 12) { let b = 0, m = 1e9; for (let i = 0; i < p.length; i++) { const a = p.at(i - 1), q = p[i], d = p[(i + 1) % p.length], s = Math.abs((q[0] - a[0]) * (d[1] - a[1]) - (q[1] - a[1]) * (d[0] - a[0])); if (s < m) { m = s; b = i; } } p.splice(b, 1); }
  return { p, w: c.w, h: c.h };
}
export function strokePath(c, strokes) { c.beginPath(); for (const s of strokes) { c.moveTo(s[0], s[1]); if (s.length < 4) c.lineTo(s[0] + .1, s[1]); for (let i = 2; i < s.length; i += 2) c.lineTo(s[i], s[i + 1]); } }
export const canvas = (w, h = w) => { const k = document.createElement('canvas'); k.width = Math.max(1, Math.round(w)); k.height = Math.max(1, Math.round(h)); return k; };

/** 字を描く。size は大きいほうの辺の長さ。images は部品の番号から写真の切れはし */
export function paint(c, n, leaves, images, x, y, size) {
  const m = compose(n, leaves), edge = Math.max(2, size * .018);
  for (const pass of [0, 1]) for (const i of m.items) {
    const { l } = i, w = i.w * size, h = i.h * size, sx = w / l.cw, sy = h / l.ch, im = images.get(l.id); c.save(); c.translate(x + i.x * size, y + i.y * size);
    if (!pass) { // まわりごと切った紙。写真はうす暗く残す
      const o = outline(l); c.beginPath(); o.forEach(([px, py], j) => c[j ? 'lineTo' : 'moveTo'](px * sx, py * sy)); c.closePath(); c.lineJoin = 'round'; c.strokeStyle = '#ffffff'; c.lineWidth = edge * 2; c.stroke(); c.save(); c.clip();
      if (im) c.drawImage(im, 0, 0, w, h); else { c.fillStyle = '#8d8a83'; c.fillRect(0, 0, w, h); } if (l.strokes?.length) { c.fillStyle = l.ink ? 'rgba(255,255,255,.0)' : 'rgba(14,13,12,.52)'; c.fillRect(0, 0, w, h); } c.restore();
    } else if (l.strokes?.length) { // 書いた線。ここだけ写真が明るい
      const k = canvas(w + edge * 4, h + edge * 4), q = k.getContext('2d'), o = edge * 2; q.lineCap = q.lineJoin = 'round'; q.translate(o, o); q.scale(sx, sy); strokePath(q, l.strokes); q.lineWidth = l.bw; q.stroke(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-in';
      if (l.ink) { q.fillStyle = l.ink; q.fillRect(0, 0, k.width, k.height); } else if (im) { q.drawImage(im, o, o, w, h); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(255,255,255,.1)'; q.fillRect(0, 0, k.width, k.height); }
      if (!l.ink) { c.save(); c.scale(sx, sy); c.lineCap = c.lineJoin = 'round'; strokePath(c, l.strokes); c.strokeStyle = '#ffffff'; c.lineWidth = l.bw + edge * 1.5 / Math.sqrt(sx * sy); c.stroke(); c.restore(); } c.drawImage(k, -o, -o);
    }
    c.restore();
  }
  return m;
}
/** 写真と、書いた線（写真の座標）から部品をつくる */
export function cut(photo, strokes, bw, rect) {
  const W = photo.width, H = photo.height; let x0, y0, x1, y1;
  if (rect) [x0, y0, x1, y1] = [rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]]; else { const p = strokes.flatMap(pairs), r = bw * (.5 + PAD) + 1; x0 = Math.min(...p.map(q => q[0])) - r; y0 = Math.min(...p.map(q => q[1])) - r; x1 = Math.max(...p.map(q => q[0])) + r; y1 = Math.max(...p.map(q => q[1])) + r; }
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1); const w = x1 - x0, h = y1 - y0, s = Math.min(1, 380 / Math.max(w, h)), k = canvas(w * s, h * s), r1 = v => Math.round(v * 10) / 10; k.getContext('2d').drawImage(photo, x0, y0, w, h, 0, 0, k.width, k.height);
  return { box: [x0, y0, w, h].map(r1), cw: k.width, ch: k.height, bw: r1(bw * s), strokes: rect ? [] : strokes.map(t => t.map((v, i) => r1((v - (i % 2 ? y0 : x0)) * s))), img: k.toDataURL('image/jpeg', .84) };
}
/** 写真の、くり抜いた跡。c は写真の座標に合わせておく */
export function hole(c, l) {
  c.save(); c.translate(l.box[0], l.box[1]); const s = l.box[2] / l.cw; c.scale(s, s); c.lineCap = c.lineJoin = 'round';
  if (l.strokes?.length) { strokePath(c, l.strokes); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = l.bw + 5 / s; c.stroke(); c.strokeStyle = '#0b0a09'; c.lineWidth = l.bw; c.stroke(); } else { c.fillStyle = '#0b0a09'; c.fillRect(0, 0, l.cw, l.ch); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3 / s; c.strokeRect(0, 0, l.cw, l.ch); } c.restore();
}
