// 思い出を一枚の絵はがきにする。写真がなければ、その瞬間の空（太陽と月の位置）を計算して描く。
import { paintWorld, skyAt } from './scene.js';
import { kouOf } from './koyomi.js';

/** その瞬間の空と島の絵 */
export function momentScene(canvas, m, place, w, h) {
  const d = Math.min(2, devicePixelRatio || 1); canvas.width = w * d; canvas.height = h * d;
  const g = canvas.getContext('2d'); g.scale(d, d); draw(g, w, h, m, place);
}
const draw = (g, w, h, m, place) => { const at = new Date(m.at); paintWorld(g, w, h, { sky: skyAt(at, place), isles: [{ key: m.id, month: at.getMonth() + 1, items: [m] }], t: 4, horizon: 0.58, water: 0.82, unit: h / 300 }); };

function wrap(g, text, width, max) {
  const lines = ['']; 
  for (const ch of text) {
    if (ch === '\n') { lines.push(''); continue; }
    const i = lines.length - 1;
    if (g.measureText(lines[i] + ch).width > width && !'、。」』）！？ー・…っゃゅょぁぃぅぇぉッャュョァィゥェォ'.includes(ch)) lines.push(ch); else lines[i] += ch;
  }
  if (lines.length > max) { lines.length = max; lines[max - 1] = lines[max - 1].slice(0, -1) + '…'; }
  return lines;
}

export async function makePostcard(m, place, photo) {
  const W = 1080, P = 990, c = document.createElement('canvas'), g = c.getContext('2d');
  await Promise.all(['800 58px "Kaisei Tokumin"', '500 30px "Zen Kaku Gothic New"'].map(f => document.fonts.load(f, m.text || '天')).map(p => p.catch(() => {})));
  g.font = '800 58px "Kaisei Tokumin",serif'; const lines = wrap(g, m.text, W - 300, 4), H = P + 210 + lines.length * 82;
  c.width = W; c.height = H; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  g.save(); g.beginPath(); g.rect(40, 40, W - 80, P - 40); g.clip(); g.translate(40, 40);
  if (photo) { const b = await createImageBitmap(photo), w = W - 80, h = P - 40, s = Math.max(w / b.width, h / b.height); g.drawImage(b, (w - b.width * s) / 2, (h - b.height * s) / 2, b.width * s, b.height * s); }
  else draw(g, W - 80, P - 40, m, place);
  g.restore();
  g.fillStyle = '#14264d'; g.font = '800 58px "Kaisei Tokumin",serif'; g.textBaseline = 'alphabetic';
  lines.forEach((l, i) => g.fillText(l, 60, P + 100 + i * 82));
  const at = new Date(m.at), k = kouOf(at);
  g.font = '500 36px "Zen Kaku Gothic New",sans-serif'; g.fillStyle = '#5a6884';
  g.fillText(`${at.getFullYear()}年${at.getMonth() + 1}月${at.getDate()}日　${k.sekki}・${k.name}`, 60, H - 62);
  // 朱の印
  g.save(); g.translate(W - 128, P + 96); g.rotate(-0.05); g.fillStyle = '#d53a20'; g.beginPath(); g.roundRect(-58, -58, 116, 116, 18); g.fill();
  g.fillStyle = '#fff'; g.font = '800 46px "Kaisei Tokumin",serif'; g.textAlign = 'center'; g.fillText('ここ', 0, -6); g.fillText('天国', 0, 43); g.restore();
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
