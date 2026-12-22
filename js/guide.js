// 案内。いま世界にある字を見て、「次にやること」を一つだけ、操作のことばで返す。
import { MATERIALS, recipeOf, hintOf } from './data.js';

const BASE = new Set(MATERIALS.flatMap(g => g[1].map(m => m[0])));
const SEASON = {
  春: 'いちばん低いところから、ゆっくり高く持ち上げる', 夏: 'まっすぐ、いちばん高くまで持ち上げる',
  秋: 'いちばん高くまで持ち上げてから、ゆっくり下げる', 冬: '高く持ち上げてから、低いところまで下げる',
};

/** @param w { count(字), sunUp, moonUp, season, boxes:[{k,parts}], teachSplit } */
export function nextStep(k, w, keep = []) {
  const r = recipeOf(k); if (!r) return null; const { a, b } = r;
  const sky = c => c === '日' || (c === '月' && w.moonUp), hasA = w.count(a) > 0 || sky(a), hasB = a === b ? w.count(a) > 1 : w.count(b) > 0 || sky(b);
  if (hasA && hasB) return join(a, b, k, w);
  const c = hasA ? b : a, step = get(c, w, [...keep, c === a ? b : a], a === b && w.count(a) > 0); return step && { make: k, ...step };
}
function join(a, b, k, w) {
  if (a === b) return { kind: 'join', a, b, text: `「${a}」を指でつかんで、もう1つの「${a}」に重ねる`, make: k };
  const inSky = c => (c === '日' || c === '月') && !w.count(c); if (inSky(b) && !(inSky(a) && a === '日')) [a, b] = [b, a]; // a が空のもの
  if (inSky(a) && inSky(b)) return { kind: 'join', a, b, text: `${w.sunUp ? '空の' : '地面に埋まっている'}「日」をつかんで、「月」に重ねる`, make: k };
  if (inSky(a)) return w.sunUp || a === '月' ? { kind: 'join', a: b, b: a, text: `「${b}」を指でつかんで、空の「${a}」に重ねる`, make: k } : { kind: 'join', a, b, text: `地面に埋まっている「日」をつかんで引き抜き、「${b}」に重ねる`, make: k };
  return { kind: 'join', a, b, text: `「${a}」を指でつかんで、「${b}」に重ねる`, make: k };
}
/** 足りない字 c の手に入れかた */
function get(c, w, keep, more) {
  const lack = `「${c}」が${more ? 'もう1つ要ります' : 'ありません'}。`;
  if (w.teachSplit) { const x = w.boxes.find(x => x.parts.includes(c) && !keep.includes(x.k)); if (x) return { kind: 'split', a: x.k, text: `${lack}「${x.k}」を2回つづけてたたいて割ると、「${c}」が出てくる` }; }
  if (recipeOf(c)) return nextStep(c, w, keep);
  if (c === '月') return { kind: 'down', text: '「日」をつかんで地面の中まで下げ、「月」が出たら、そのまま「日」を「月」に重ねる' };
  if (c === '雨') return { kind: 'rub', text: `${lack}「雲」をつかんで、左右に何度も振ると降ってくる` };
  if (SEASON[c]) return { kind: c === '冬' ? 'down2' : 'lift', text: `${lack}空の「日」をつかんで、${SEASON[c]}と降ってくる` };
  if (c === 'ヨ') return { kind: 'yoshi', need: '', text: `${lack}下の「ヨシ！」で何か1つ確認すると、いっしょに落ちてくる` };
  if (c === 'ネ') return { kind: 'pet', text: `${lack}「猫」の上で指を動かして、なでつづけると落ちてくる` };
  return BASE.has(c) ? { kind: 'yoshi', need: c, text: `${lack}下の「ヨシ！」を押して、「${c}」を選ぶ`, hint: hintOf(c) } : null;
}
