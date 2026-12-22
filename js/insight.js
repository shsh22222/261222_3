// 残した瞬間から、その人の天国の傾向を読む。数えて比べるだけの、素直な集計。
import { KINDS, WHO, partOfDay } from './invites.js';
export const PARTS = [['a', '朝'], ['d', '昼'], ['e', '夕方'], ['n', '夜']];
export const NEED = 5;

const rank = (keys, count) => keys.map(([id, name]) => ({ id, name, n: count[id] || 0 })).filter(x => x.n).sort((a, b) => b.n - a.n);
const tally = values => values.reduce((o, v) => (o[v] = (o[v] || 0) + 1, o), {});

export function insight(moments, now = new Date()) {
  const kinds = rank(KINDS.map(k => [k.id, k.name]), tally(moments.map(m => m.kind)));
  const parts = rank(PARTS, tally(moments.map(m => partOfDay(new Date(m.at)))));
  const who = rank(WHO, tally(moments.flatMap(m => m.who || [])));
  let headline = null;
  if (moments.length >= NEED) {
    const lead = r => r.length === 1 || r[0]?.n > r[1]?.n ? r[0] : null; // 同数なら言い切らない
    const bits = [lead(parts) && `${lead(parts).name}に`, lead(who) && `${{ alone: 'ひとりで', animal: '動物と', others: 'まわりの人と' }[lead(who).id] || lead(who).name + 'と'}`].filter(Boolean);
    const k = lead(kinds);
    const say = { nature: '「自然」のなかにいるときに', people: '「人」といるときに', give: '「おすそわけ」したときに' };
    headline = ['あなたの天国は、', ...(k ? [...bits.map(b => b + '、'), say[k.id] || `「${k.name}」ときに`, '多い。'] : bits.length ? [...bits.slice(0, -1).map(b => b + '、'), bits.at(-1), '過ごすときに', '多い。'] : ['いろいろな時に、', 'まんべんなくある。'])]; // 文節ごと
  }
  const month = +now - 30 * 86400000, recent = new Set(moments.filter(m => m.at > month).map(m => m.kind));
  const missing = moments.length >= NEED ? KINDS.filter(k => !recent.has(k.id)) : [];
  return { headline, kinds, parts, who, missing, left: Math.max(0, NEED - moments.length) };
}

/** 便りの舟が運ぶ一件。去年の今日 → ひと月前の今日 → 一週間より前のどれか */
export function letterFor(moments, now = new Date(), random = Math.random) {
  const day = 86400000, start = +new Date(now.getFullYear(), now.getMonth(), now.getDate()), old = moments.filter(m => m.at < start);
  if (old.length < 3) return null;
  const same = old.find(m => { const d = new Date(m.at); return d.getMonth() === now.getMonth() && d.getDate() === now.getDate() && d.getFullYear() < now.getFullYear(); });
  if (same) return { m: same, note: `${now.getFullYear() - new Date(same.at).getFullYear()}年前の今日` };
  const lm = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()), mo = old.find(m => new Date(m.at).toDateString() === lm.toDateString());
  if (mo) return { m: mo, note: 'ひと月前の今日' };
  const pool = old.filter(m => m.at < start - 6 * day), from = pool.length ? pool : old, bag = from.flatMap(m => Array(m.level || 2).fill(m)), m = bag[Math.floor(random() * bag.length)];
  return { m, note: `${Math.max(1, Math.round((start - +new Date(new Date(m.at).setHours(0, 0, 0, 0))) / day))}日前` };
}
