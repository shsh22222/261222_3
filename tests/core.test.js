// 天体計算・字の表・記録の確認。天体の期待値は、天文ライブラリ ephem で別に求めたもの（日本時間）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { sunTimes, nextMoon, sunLongitude, moonPosition, sekkiOf } from '../js/sky.js';
import { placeOf, PLACES } from '../js/places.js';
import { RECIPES, EXTRA, FINAL, MATERIALS, WISHES, MIRACLES, GOLD, combine, recipeOf, hintOf } from '../js/data.js';
import { GLYPHS } from '../js/glyphs.js';
import { merge, clean, fresh } from '../js/save.js';

const jst = s => new Date(s + '+09:00');
const near = (d, s, min) => assert.ok(Math.abs(d - jst(s)) <= min * 60000, `${d.toISOString()} と ${s} が離れすぎ`);
const base = [...MATERIALS.flatMap(g => g[1].map(m => m[0])).filter(k => k !== '猫'), ...'日月春夏秋冬ヨシネ'];

test('日の出・日の入りは2分以内で合う', () => {
  for (const [p, day, rise, set] of [['東京', '2026-12-22', '06:47', '16:31'], ['東京', '2026-06-21', '04:25', '19:00'], ['北海道', '2026-12-22', '07:03', '16:02'], ['沖縄', '2026-06-21', '05:37', '19:24']]) {
    const t = sunTimes(jst(day + 'T12:00'), placeOf(p)); near(t.rise, `${day}T${rise}`, 2); near(t.set, `${day}T${set}`, 2);
  }
  assert.equal(PLACES.length, 47);
});
test('月と節気', () => {
  near(nextMoon(jst('2026-12-22T00:00')), '2026-12-24T10:28', 5);
  assert.ok(Math.abs(moonPosition(jst('2026-12-24T10:28'), placeOf('東京')).elongation - 180) < 1);
  assert.equal(sekkiOf(sunLongitude(jst('2026-12-22T12:00'))), '冬至'); assert.equal(sekkiOf(sunLongitude(jst('2026-06-22T12:00'))), '夏至'); assert.equal(sekkiOf(sunLongitude(jst('2027-02-05T12:00'))), '立春');
});
test('字の表：重なりがなく、組み合わせと結果が一対一', () => {
  assert.equal(new Set(RECIPES.map(r => r.k)).size, RECIPES.length); const seen = new Set();
  for (const r of [...RECIPES, ...EXTRA, FINAL]) { const k = [r.a, r.b].sort().join(''); assert.ok(!seen.has(k), k); seen.add(k); assert.equal(combine(r.a, r.b), r); assert.equal(combine(r.b, r.a), r); assert.ok(r.fx && (r.say || r === FINAL), r.k); }
  assert.equal(combine('シ', '毎').k, '海'); assert.equal(combine('木', '猫'), null);
});
test('どの字も、手に入る材料だけで必ずつくれる', () => {
  const have = new Set(base); for (let i = 0; i < 6; i++) for (const r of RECIPES) if (have.has(r.a) && have.has(r.b)) have.add(r.k);
  assert.deepEqual(RECIPES.filter(r => !have.has(r.k)).map(r => r.k), []); assert.ok(have.has('天') && have.has('国'));
  for (const k of base) assert.ok(hintOf(k), `${k} の見つけ方がない`);
});
test('使う字には、すべて形がある', () => {
  for (const k of [...base, ...GOLD, ...'猫雲！', ...RECIPES.map(r => r.k)]) { const g = GLYPHS[k]; assert.ok(g && g.h.length >= 8 && g.h.every(Number.isFinite), k); }
});
test('要望はすべてかなえられる', () => {
  const events = ['yoshi', 'pet', 'rain', 'wind', 'heaven', 'sun:high', 'sun:down', 'season:夏'];
  for (const w of WISHES) { assert.ok(w.how && w.thanks, w.id); if (w.need.startsWith('make:')) assert.ok(recipeOf(w.need.slice(5)), w.need); else assert.ok(events.includes(w.need), w.need); }
  for (const l of [WISHES, MIRACLES]) assert.equal(new Set(l.map(x => x.id)).size, l.length);
});
test('記録：二台ぶんを合わせても減らず、やり直しは新しいほうを取る', () => {
  const a = { ...fresh(), at: 5, start: 10, made: { 林: 3 }, seen: { 木: 2 }, place: '東京' }, b = { ...fresh(), at: 9, start: 4, made: { 林: 1, 森: 8 }, seen: { 木: 1, 水: 4 }, place: '沖縄' }, m = merge(a, b);
  assert.deepEqual([m.made, m.seen, m.start, m.place], [{ 林: 1, 森: 8 }, { 木: 2, 水: 4 }, 4, '沖縄']); assert.deepEqual(merge(b, a).made, m.made);
  assert.deepEqual(merge(b, { ...fresh(), reset: 99, at: 1 }).made, {}); assert.equal(merge(a, null), a); assert.equal(merge(fresh(), fresh()).start, 0);
});
test('記録：形のおかしなものは受け取らない', () => {
  assert.equal(clean(null), null); assert.equal(clean({ v: 2 }), null);
  const c = clean({ v: 1, made: { 林: 'x', 森: 5 }, world: [['木', .5, 1, 0], ['木', NaN, 1, 0], 'x', [1, 2, 3, 4]], place: 7, extra: 1 });
  assert.deepEqual([c.made, c.world, c.place, 'extra' in c], [{ 森: 5 }, [['木', .5, 1, 0]], '東京', false]);
});
