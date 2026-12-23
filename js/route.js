// 現在地。やった指示の分だけ「いつもの世界」から離れていく様子を、荷物の配送状況の形で出す。
import { orderOf, bare, worldOf } from './orders.js';
export const nameOfWorld = d => d.w || (d.f ? '失敗を、万歳でむかえた世界' : '') || worldOf(d.t || (orderOf(d.id) ? bare(orderOf(d.id)) : '指示をやってください。'));
/** 引き返した分（合わなかった）を除いた、違いの数 */
export const gap = done => done.filter(d => d.h !== 'bad').length;
const NS = 'http://www.w3.org/2000/svg', s = (t, a) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); return n; };
/** 下の灰色の線が、なにもしなかった場合の世界。赤い線が、いまいる世界 */
export function map(done, passed = 0) {
  const W = 340, H = 150, l = done.slice(-24), n = l.length, x0 = 14, base = 122, dx = Math.min(30, (W - 104) / Math.max(1, n)), dy = Math.min(16, 88 / Math.max(1, n)), v = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `いつもの世界から、${gap(done)}個はなれた所にいます` }); let x = x0, y = base, d = `M${x} ${y}`; const stops = [];
  for (const o of l) { d += `H${x + dx * .4}`; if (o.h === 'bad') { d += `v${-dy * .5}h${dx * .3}v${dy * .5}`; x += dx; d += `H${x}`; continue; } y -= dy; d += `L${x + dx * .75} ${y}H${x + dx}`; x += dx; stops.push([x, y]); }
  for (let i = 0; i < passed; i++) { const a = 40 - i % 2 * 8, c = Math.min(y, 104) - 6 + i * 12; v.append(s('path', { d: `M${x} ${y}L${x + a} ${c}`, class: 'other' }), s('circle', { cx: x + a, cy: c, r: 4.5, class: 'missed' })); }
  v.append(s('path', { d: `M${x0} ${base}H${W - 6}`, class: 'usual' }), s('path', { d, class: 'mine' })); for (const [a, b] of stops) v.append(s('circle', { cx: a, cy: b, r: 3.4, class: 'stop' })); v.append(s('circle', { cx: x, cy: y, r: 9, class: 'here' }));
  const t = (a, b, c, k) => { const e = s('text', { x: a, y: b, class: k || '' }); e.textContent = c; return e; }; v.append(t(x0, base + 20, 'いつもの世界'), passed ? t(Math.max(6, Math.min(W - 70, x - 28)), y - 16, 'いまここ', 'b') : t(Math.min(W - 70, x + 14), y + 5, 'いまここ', 'b')); return v;
}
