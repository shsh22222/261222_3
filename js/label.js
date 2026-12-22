// できた字を、食品表示ラベルの形の1枚の画像にする。
import { paint, compose, hole, leafIds, canvas } from './piece.js';
const F = '"BIZ UDPGothic","Hiragino Sans","Noto Sans JP",sans-serif';
export const jp = t => { const j = new Date(t + 324e5); return `${j.getUTCFullYear()}年${j.getUTCMonth() + 1}月${j.getUTCDate()}日`; };
/** ラベルの中身。事実だけを書く */
export function facts(x, leaves) {
  const l = leafIds(x.n).map(i => leaves[i]).filter(Boolean), names = [...new Set(l.map(v => v.name))], photos = new Set(l.map(v => v.photo).filter(Boolean)).size, also = [...new Set(x.also || [])].filter(n => !names.includes(n)).slice(0, 6);
  return [['名称', x.k + (x.no ? `（第${x.no}号）` : '')], ['原材料名', names.join('、') + (also.length ? `、（一部に${also.join('・')}を含む）` : '')], ['使った写真', photos ? `${photos}枚` : 'なし（紙に書いた字）'], ['製造日', jp(x.at)], ['製造所', x.place], ['保存方法', '本物は元の場所で、引き続きご使用ください。']];
}
function wrap(c, s, w) { const out = []; let l = ''; for (const ch of s) { if (c.measureText(l + ch).width > w && !'、。）'.includes(ch)) { out.push(l); l = ch; } else l += ch; } return [...out, l]; }
export async function drawLabel(cv, x, stage) {
  const { store, images } = stage, ids = leafIds(x.n), W = 1080; await stage.ready(x.n); await Promise.all([document.fonts.load(`700 40px ${F}`, '名'), document.fonts.load(`400 40px ${F}`, '名')]).catch(() => {});
  const m = canvas(10).getContext('2d'); m.font = `400 39px ${F}`; const rows = facts(x, store.leaves).map(([a, b]) => { const w = m.measureText(b).width, z = w > 716 && w < 880 ? 39 * 716 / w : 39; return [a, z < 39 ? [b] : wrap(m, b, 716), z]; }), top = 740, rh = r => r[1].length * 55 + 32, H = top + 60 + rows.reduce((s, r) => s + rh(r), 0) + 130; cv.width = W; cv.height = H; const c = cv.getContext('2d');
  c.fillStyle = '#26231f'; c.fillRect(0, 0, W, top); // 上：元の写真を並べた上に、できた字
  const ph = [...new Set(ids.map(i => store.leaves[i].photo).filter(Boolean))].slice(0, 6), cols = Math.min(ph.length, ph.length > 4 ? 3 : ph.length === 4 ? 2 : ph.length), rws = Math.ceil(ph.length / (cols || 1));
  for (const [i, id] of ph.entries()) { const b = await store.photo(id), im = b && await createImageBitmap(b).catch(() => null), w = W / (i >= cols * (rws - 1) ? ph.length - cols * (rws - 1) : cols), h = top / rws, X = (i % cols) * w, Y = Math.floor(i / cols) * h; if (!im) continue; c.save(); c.beginPath(); c.rect(X, Y, w, h); c.clip(); const s = Math.max(w / im.width, h / im.height); c.translate(X + (w - im.width * s) / 2, Y + (h - im.height * s) / 2); c.scale(s, s); c.drawImage(im, 0, 0); c.fillStyle = 'rgba(12,11,10,.42)'; c.fillRect(0, 0, im.width, im.height); for (const l of Object.values(store.leaves)) if (l.photo === id && ids.includes(l.id)) hole(c, l); c.restore(); }
  const q = compose(x.n, store.leaves), size = Math.min(900 / q.w, 600 / q.h), k = canvas(q.w * size + 80, q.h * size + 80), kc = k.getContext('2d'); paint(kc, x.n, store.leaves, images, 40, 40, size); c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40; c.shadowOffsetY = 16; c.drawImage(k, (W - k.width) / 2, (top - k.height) / 2); c.restore();
  c.fillStyle = '#fdfdf9'; c.fillRect(0, top, W, H - top); c.strokeStyle = c.fillStyle = '#111'; c.lineWidth = 3; let y = top + 50; c.strokeRect(44, y, W - 88, rows.reduce((s, r) => s + rh(r), 0)); c.textBaseline = 'middle';
  for (const [i, r] of rows.entries()) { const h = rh(r); if (i) { c.beginPath(); c.moveTo(44, y); c.lineTo(W - 44, y); c.stroke(); } c.font = `700 36px ${F}`; c.fillText(r[0], 64, y + 44); c.font = `400 ${r[2]}px ${F}`; r[1].forEach((t, j) => c.fillText(t, 298, y + 44 + j * 55)); y += h; }
  c.beginPath(); c.moveTo(280, top + 50); c.lineTo(280, y); c.stroke(); c.font = `400 32px ${F}`; c.fillText('天国ひろい', 46, y + 48); return cv;
}
