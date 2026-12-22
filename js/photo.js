// 工事写真。写真の左下に、施工を記した黒板を入れる。画像は端末の外に出ない。
const FONT = '"Dela Gothic One","Hiragino Sans","Noto Sans JP",sans-serif', MARU = '"Zen Maru Gothic","Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP",sans-serif';
export const KINDS = ['夕焼け', '空', '猫', '犬', 'ごはん', '木かげ', '花', '道', '湯気', '家族', '自分'];
export const STATES = ['異常なし', '完成', '想定以上', '仕様どおり', '手直し不要', 'まだ伸びる'];

function cover(c, img, W, H) { const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.max(W / w, H / h); c.drawImage(img, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); }
function fit(c, s, x, y, w, size, font) { let f = size; do { c.font = `700 ${f}px ${font}`; f -= 2; } while (c.measureText(s).width > w && f > 16); c.fillText(s, x, y); }

/** @param {{img:any, kind:string, state:string, place:string, date:string, title:string}} o */
export function drawPhoto(cv, o) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height; c.fillStyle = '#1c98e6'; c.fillRect(0, 0, W, H); if (o.img) cover(c, o.img, W, H);
  const x = 44, w = 620, h = 440, y = o.up ? 44 : H - h - 44, row = h / 5; c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(-.012); c.translate(-w / 2, -h / 2);
  c.fillStyle = 'rgba(10,14,40,.35)'; c.fillRect(8, 12, w, h); c.fillStyle = '#a8713a'; c.fillRect(-14, -14, w + 28, h + 28); c.fillStyle = '#0f5a41'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.fillStyle = '#ffffff'; c.lineWidth = 3; c.textBaseline = 'middle';
  [['工事名', '天国 新築工事'], ['工種', o.kind], ['場所', o.place], ['状況', o.state], ['施工', o.title]].forEach(([a, b], i) => { const m = row * (i + .5) + 2; if (i) { c.beginPath(); c.moveTo(0, row * i); c.lineTo(w, row * i); c.stroke(); } c.textAlign = 'center'; fit(c, a, 80, m, 140, 32, MARU); c.textAlign = 'left'; fit(c, b, 184, m, w - 204, i === 1 ? 58 : 38, i === 1 ? FONT : MARU); });
  c.beginPath(); c.moveTo(160, 0); c.lineTo(160, h); c.stroke(); c.restore();
  c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.font = `700 40px ${MARU}`; c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = 'rgba(10,14,40,.6)'; c.fillStyle = '#ffb02e'; c.strokeText(o.date, W - 44, H - 48); c.fillText(o.date, W - 44, H - 48);
}
export const toBlob = cv => new Promise((ok, ng) => cv.toBlob(b => b ? ok(b) : ng(new Error('画像にできません')), 'image/jpeg', .92));
export async function readImage(file) { const url = URL.createObjectURL(file); try { const i = new Image(); i.src = url; await i.decode(); const k = Math.min(1, 1800 / Math.max(i.naturalWidth, i.naturalHeight)), cv = document.createElement('canvas'); cv.width = Math.round(i.naturalWidth * k); cv.height = Math.round(i.naturalHeight * k); cv.getContext('2d').drawImage(i, 0, 0, cv.width, cv.height); return cv; } finally { URL.revokeObjectURL(url); } }
