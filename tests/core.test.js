// 天体計算・字の表・指示・記録の確認。天体の期待値は、天文ライブラリ ephem で別に求めたもの（日本時間）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { sunTimes, nextMoon, sunLongitude, moonPosition, sekkiOf } from '../js/sky.js';
import { placeOf, PLACES } from '../js/places.js';
import { PARTS, RECIPES, FINAL, combine, recipeOf, leavesOf, needsFind, boxesOf } from '../js/data.js';
import { ORDERS, KINDS, ABOUT, MOODS, orderOf, fits, pick, dress, bare, worldOf, dice, social, choices, REACH } from '../js/orders.js';
import { nextStep, joinable, missing, suggest } from '../js/next.js';
import { hull, outline, compose, shape, leafIds } from '../js/piece.js';
import { facts } from '../js/label.js';
import { merge, clean, fresh } from '../js/store.js';

const jst = s => new Date(s + '+09:00');
const near = (d, s, min) => assert.ok(Math.abs(d - jst(s)) <= min * 60000, `${d.toISOString()} と ${s} が離れすぎ`);
const seq = (a = 7) => () => (a = (a * 16807) % 2147483647) / 2147483647; // 毎回同じ並びの乱数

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

test('字の表：重なりがなく、部品と並べかたがそろっている', () => {
  const all = [...RECIPES, FINAL]; assert.equal(new Set(all.map(r => r.k)).size, all.length); assert.equal(new Set(all.map(r => [r.a, r.b].sort().join(''))).size, all.length);
  for (const r of all) { assert.equal(combine(r.b, r.a), r); assert.ok(r.yomi, r.k); for (const p of leavesOf(r.k)) assert.ok(PARTS.has(p), `${r.k} の ${p}`); for (const [x, y, w, h] of boxesOf(r)) assert.ok(x >= 0 && y >= 0 && w > .1 && h > .1 && x + w <= 1.001 && y + h <= 1.001, r.k); }
  for (const p of PARTS.values()) if (p.way === 'trace') for (const s of p.guide) { assert.ok(s.length > 1, p.k); for (const q of s) assert.ok(q.length === 2 && q.every(v => v >= 0 && v <= 1), p.k); }
});
test('次の一手どおりに進めると、どの字も、天国もできる', () => {
  for (const goal of ['天国', ...RECIPES.map(r => r.k)]) { const have = []; let n = 0; while (!have.includes(goal)) { assert.ok(++n < 20, goal); const s = nextStep(goal, have); if (s.type === 'part') { assert.ok(missing(goal, have).includes(s.k)); have.push(s.k); } else { for (const k of [s.a, s.b]) have.splice(have.indexOf(k), 1); assert.equal(combine(s.a, s.b).k, s.k); have.push(s.k); } } assert.equal(n, leavesOf(goal).length * 2 - 1); }
  assert.equal(joinable('天国', ['二', '立', '人']).k, '天'); assert.equal(joinable('天国', ['玉', '口', '二', '人']).k, '国'); assert.equal(joinable('天国', ['天', '国']).k, '天国'); assert.equal(joinable('天国', ['二', '玉', '木']), null); assert.equal(joinable('天国', ['天', '二', '人']), null);
  assert.equal(needsFind(suggest({ made: {}, open: false, have: [], dusk: false })), false);
});
test('指示の表：欠けや重なりがなく、同じ形で書かれている', () => {
  assert.equal(new Set(ORDERS.map(o => o.id)).size, ORDERS.length); assert.equal(new Set(ORDERS.map(o => o.text)).size, ORDERS.length); assert.ok(ORDERS.length > 310 && KINDS.length === 18); assert.deepEqual([...new Set(ORDERS.map(o => o.kind))].sort(), Object.keys(ABOUT).sort());
  for (const o of ORDERS) { assert.ok(PARTS.has(o.k), o.id); assert.ok([1, 3, 10, 30].includes(o.min), o.id); assert.ok(['家', '外', 'どこでも'].includes(o.where) && ['寝たまま', '座って', '動く'].includes(o.body), o.id); assert.ok(o.mood.length && o.mood.every(m => MOODS.includes(m)), o.id); assert.match(o.text, /(ください|撮ってください)。$/, o.id); assert.ok(['', '夜', '昼'].includes(o.when), o.id); if (!o.hunt) { assert.ok(o.shot, o.id); assert.match(o.how, /終わり|人に。|はったら/, o.id); assert.ok(o.how.length <= 60, `${o.id} ${o.how.length}`); } }
});
test('さいころ：{ } が必ず埋まり、数は決めた幅に収まり、同じ目なら同じ文になる', () => {
  const rnd = seq(11); for (const o of ORDERS.filter(o => /\{/.test(Object.values(o).join('')))) for (let i = 0; i < 200; i++) {
    const r = i ? rnd() : 0, d = dress(o, r); assert.ok(!/[{}]|undefined|NaN/.test(Object.values(d).join('')), d.text); assert.equal(dress(o, r).text, d.text); assert.equal(d.text, d.a + d.b); assert.ok(d.how.length <= 60, d.id);
    const n = (o.a + o.b).match(/\{(\d+)-(\d+)\}/); if (n) { const v = +d.text.match(new RegExp(o.text.split('{')[0].replace(/[「」]/g, '.') + '(\\d+)'))?.[1]; if (v) assert.ok(v >= +n[1] && v <= +n[2], d.text); }
  }
  assert.equal(new Set(Array.from({ length: 60 }, () => dress(orderOf('k10'), rnd()).text)).size > 20, true); const v = dice(); assert.ok(v >= 0 && v < 1);
});
test('かわりに決めて：3つずつあり、短く、いまある指示だけに付いている。夜に送らない指示も実在する', async () => {
  const { readFile } = await import('node:fs/promises'), src = await readFile(new URL('../js/orders.js', import.meta.url), 'utf8'), ids = src.match(/const EX = [^`]*`([^`]*)`/)[1].split('\n').map(l => l.split('|')[0]);
  assert.ok(ids.length >= 40); assert.equal(new Set(ids).size, ids.length); for (const id of ids) { assert.ok(orderOf(id), id); assert.equal(choices(id).length, 3, id); for (const x of choices(id)) assert.ok(x.length > 0 && x.length <= 14, x); } assert.deepEqual(choices('p01'), []); for (const id of REACH) assert.ok(orderOf(id), id);
});
test('現在地：どの指示も「〜した世界」に言いかえられ、合わなかった分は数えない', async () => {
  for (const o of ORDERS) { const w = worldOf(bare(o)); assert.match(w, /(た|だ)世界$/, w); assert.ok(!/ください|[{}]/.test(w), w); }
  const { gap, nameOfWorld } = await import('../js/route.js'); assert.equal(gap([{ id: 'p01', h: 'good' }, { id: 'p02', h: 'bad' }, { id: 'z', w: '迷いを、くじで終わらせた世界' }, { id: 'p03' }]), 3); assert.match(nameOfWorld({ id: 'p01', f: 1 }), /失敗/);
  assert.equal(nameOfWorld({ id: 'z', w: '迷いを、くじで終わらせた世界' }), '迷いを、くじで終わらせた世界'); assert.match(nameOfWorld({ id: '消えた番号' }), /世界$/);
});
test('どの気分でも、天国に要る4つの字が取れる', () => {
  for (const mood of MOODS) for (const k of leavesOf('天国')) assert.ok(ORDERS.some(o => o.k === k && !o.hunt && fits(o, { mood, sun: 'night' })), `${mood} ${k}`);
});
test('指示の出し方：条件を守り、分野を散らし、合わなかった物は出さない', () => {
  const rnd = seq();
  for (const mood of ['', ...MOODS]) for (const where of ['', '家', '外']) for (const min of [0, 1, 3]) for (const sun of ['day', 'night']) {
    const ctx = { mood, where, min, sun, log: { p01: { bad: 1 } } }; let past = [], close = 0, asked = 0;
    for (let i = 0; i < 25; i++) { const o = pick(ctx, { past, rnd }); if (!o) break; assert.ok(fits(o, ctx)); assert.notEqual(o.id, 'p01'); assert.notEqual(o.kind, '町の字'); assert.notEqual(o.id, past[0]); if (min) assert.ok(o.min <= min); if (mood === '時間がない') assert.ok(o.min <= 3); if (o.when === '夜') assert.equal(sun, 'night'); if (i === 0 && ORDERS.some(q => fits(q, ctx) && q.min === 1 && q.body !== '動く')) assert.equal(o.min, 1); if (orderOf(past[0])?.kind === o.kind) close++; if (social(orderOf(past[0])) && social(o)) asked++; past = [o.id, ...past]; }
    if (!mood && !min) assert.ok(close === 0, `${where}${sun} 同じ分野が続いた`); if (!min && !where) assert.equal(asked, 0, `${mood} 人に頼む指示が続いた`);
  }
  const past = ['s07']; assert.equal(pick({ sun: 'day' }, { past, skips: 4 }), null); for (let i = 0; i < 40; i++) { const o = pick({ sun: 'day' }, { past, skips: 3, rnd }); assert.ok(o.min === 1 && o.body !== '動く'); }
  for (let i = 0; i < 40; i++) assert.ok('口玉'.includes(pick({ sun: 'day' }, { past, want: ['口', '玉'], rnd }).k));
});
test('部品の形と、重ねた字の並び', () => {
  const l = (id, k, w, h, photo) => ({ id, k, name: `${k}の物`, at: 1, photo, box: [0, 0, w, h], cw: w, ch: h, bw: 10, strokes: PARTS.get(k).guide.map(s => s.flatMap(p => [15 + p[0] * (w - 30), 15 + p[1] * (h - 30)])) }), leaves = Object.fromEntries([l('1', '口', 100, 90, 'P1'), l('2', '玉', 200, 210, 'P1'), l('3', '二', 160, 60, 'P2'), l('4', '人', 90, 100, '')].map(x => [x.id, x]));
  const n = { k: '天国', a: { k: '天', a: { id: '3' }, b: { id: '4' } }, b: { k: '国', a: { id: '1' }, b: { id: '2' } } }, c = compose(n, leaves); assert.equal(c.items.length, 4); assert.deepEqual(leafIds(n), ['3', '4', '1', '2']);
  for (const i of c.items) assert.ok(i.x >= -.001 && i.y >= -.001 && i.x + i.w <= c.w + .001 && i.y + i.h <= c.h + .001, i.l.k); const [, , box, jewel] = c.items; assert.ok(jewel.x > box.x && jewel.y > box.y && jewel.x + jewel.w < box.x + box.w && jewel.y + jewel.h < box.y + box.h, '玉は口の中');
  const s = shape(n, leaves); assert.ok(s.p.length >= 3 && s.p.length <= 12 && s.p.every(q => Math.abs(q[0]) <= .51 && Math.abs(q[1]) <= .51)); assert.ok(outline(leaves[1]).every(([x, y]) => x >= 0 && x <= 100 && y >= 0 && y <= 90)); assert.equal(hull([[0, 0], [2, 0], [2, 2], [0, 2], [1, 1]]).length, 4);
  const f = Object.fromEntries(facts({ k: '天国', n, no: 2, at: Date.UTC(2026, 11, 22, 15, 30), place: '台所', also: ['口の物', '毛布'] }, leaves)); assert.equal(f['名称'], '天国（第2号）'); assert.equal(f['使った写真'], '2枚'); assert.equal(f['製造日'], '2026年12月23日'); assert.match(f['原材料名'], /^二の物、人の物、口の物、玉の物、（一部に毛布を含む）$/);
});
test('記録：二台ぶんを合わせても減らず、形のおかしなものは受け取らない', () => {
  const a = { ...fresh(), at: 10, start: 5, heavens: [{ at: 1 }], made: { 林: { at: 2 } }, log: { p01: { bad: 1 } }, mood: 'ひま' }, b = { ...fresh(), at: 20, start: 8, heavens: [{ at: 3 }], made: { 国: { at: 4 } }, mood: '元気' }, m = merge(a, b);
  assert.deepEqual(m.heavens.map(x => x.at), [1, 3]); assert.deepEqual(Object.keys(m.made).sort(), ['国', '林']); assert.equal(m.log.p01.bad, 1); assert.equal(m.start, 5); assert.equal(m.mood, '元気'); assert.equal(merge(null, a), a);
  for (const x of [null, 1, 'x', [], {}, { v: 2 }]) assert.equal(clean(x), null); const c = clean({ v: 1, stage: 'x', made: [], mood: 3, start: 9, bad: 1 }); assert.deepEqual([c.stage, c.made, c.mood, c.start, c.bad], [[], {}, '', 9, undefined]); assert.deepEqual(clean(JSON.parse(JSON.stringify(m))), m);
});
test('オフライン用の一覧に、要るファイルが全部ある', async () => {
  const { readFile, readdir } = await import('node:fs/promises'), u = f => new URL(`../${f}`, import.meta.url), sw = await readFile(u('sw.js'), 'utf8'), names = sw.match(/\[('app'.*?)\]/)[1].match(/\w+/g).sort(), js = (await readdir(u('js'))).map(f => f.replace('.js', '')).sort(); assert.deepEqual(names, js); for (const f of sw.match(/'[\w./-]+\.(css|json|js|woff2|png)'/g)) await readFile(u(f.slice(1, -1)));
});
