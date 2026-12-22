// 次にやること。いま画面に出ている字を見て、一手だけ返す。
import { RECIPES, PARTS, recipeOf, leavesOf, needsFind } from './data.js';

/** goal をつくるための次の一手。 {type:'part', k} 撮って取る / {type:'join', a, b, k} 重ねる */
export function nextStep(goal, have) {
  const stock = [...have], take = k => { const i = stock.indexOf(k); return i >= 0 && (stock.splice(i, 1), true); };
  const need = (k, top) => {
    if (!top && take(k)) return null; const r = recipeOf(k); if (!r) return { type: 'part', k };
    const order = k === '天国' ? [r.b, r.a] : [r.a, r.b]; // 「国」が先。すぐに1つできるように
    return need(order[0]) || need(order[1]) || { type: 'join', a: r.a, b: r.b, k };
  };
  return need(goal, true);
}
/** goal の途中の字のうち、いますぐ重ねられる物。順番を待たせない */
export function joinable(goal, have) {
  const n = nextStep(goal, have); if (n.type === 'join') return n; const walk = k => { const r = recipeOf(k); if (!r) return null; const h = [...have], both = [r.a, r.b].every(x => { const i = h.indexOf(x); return i >= 0 && h.splice(i, 1); }); return (both && !have.includes(k) ? { type: 'join', a: r.a, b: r.b, k } : null) || walk(r.a) || walk(r.b); }; return walk(goal);
}
/** まだ取っていない部品（同じ字も数える） */
export function missing(goal, have) {
  const stock = [...have], out = []; const walk = (k, top) => { if (!top) { const i = stock.indexOf(k); if (i >= 0) { stock.splice(i, 1); return; } } const r = recipeOf(k); if (r) { walk(r.a); walk(r.b); } else out.push(k); };
  walk(goal, true); return out;
}
/** 次のおすすめ。すぐ終わる物から。本物の字は、天国が1つできてから。夕方だけの字は、夕方だけ */
export function suggest({ made, open, have, dusk, skip = [] }) {
  const c = RECIPES.filter(r => !made[r.k] && !skip.includes(r.k) && (open || !needsFind(r.k)) && (dusk || !leavesOf(r.k).includes('夕')));
  const cost = r => missing(r.k, have).reduce((n, p) => n + (PARTS.get(p).way === 'find' ? 1.6 : 1), 0) - (dusk && leavesOf(r.k).includes('夕') ? 2 : 0);
  return c.map((r, i) => [cost(r) + i * .03, r.k]).sort((x, y) => x[0] - y[0])[0]?.[1] || '天国';
}
