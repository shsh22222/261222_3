// 計算と選び方の確認。期待値は天文ライブラリ ephem で別に求めたもの（日本時間）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { sunTimes, nextMoon, sunLongitude, palette, moonPosition } from '../js/sky.js';
import { placeOf, PLACES } from '../js/places.js';
import { kouOf, allKou, todaysEvent, upcoming } from '../js/koyomi.js';
import { INVITES, KINDS, WHO, pick, guessKind } from '../js/invites.js';
import { insight, letterFor } from '../js/insight.js';
import { merge } from '../js/store.js';

const jst = s => new Date(s + '+09:00');
const near = (d, s, min) => assert.ok(Math.abs(d - jst(s)) <= min * 60000, `${d.toISOString()} と ${s} が離れすぎ`);

test('日の出・日の入りは2分以内で合う', () => {
  for (const [p, day, rise, set] of [['東京', '2026-12-22', '06:47', '16:31'], ['東京', '2026-06-21', '04:25', '19:00'], ['北海道', '2026-12-22', '07:03', '16:02'], ['沖縄', '2026-06-21', '05:37', '19:24']]) {
    const t = sunTimes(jst(day + 'T12:00'), placeOf(p)); near(t.rise, `${day}T${rise}`, 2); near(t.set, `${day}T${set}`, 2);
  }
});
test('満月と新月は5分以内で合う', () => {
  near(nextMoon(jst('2026-12-22T00:00')), '2026-12-24T10:28', 5);
  assert.ok(Math.abs(sunLongitude(new Date('2026-12-22T03:00Z')) - 270.265) < 0.01);
  const e = moonPosition(jst('2026-12-24T10:28'), placeOf('東京')).elongation; assert.ok(Math.abs(e - 180) < 1);
});
test('暦：72の候がそろい、一年で一巡する', () => {
  assert.equal(allKou.length, 72); allKou.forEach(k => Object.values(k).forEach(v => assert.ok(v)));
  const seen = new Set(); let prev = kouOf(jst('2027-02-04T12:00')); assert.equal(prev.name, '東風解凍');
  for (let i = 0; i < 365; i++) { const k = kouOf(new Date(+jst('2027-02-04T12:00') + i * 864e5)); seen.add(k.index); const step = (k.index - prev.index + 72) % 72; assert.ok(step === 0 || step === 1); prev = k; }
  assert.equal(seen.size, 72);
  const w = kouOf(jst('2026-12-22T00:01')); assert.equal(w.name + w.sekki + w.part, '乃東生冬至初候'); assert.notEqual(kouOf(jst('2026-12-21T23:59')).sekki, '冬至');
});
test('その日だけの誘い', () => {
  assert.equal(todaysEvent(jst('2026-12-22T09:00')).title, 'ゆず湯の日'); assert.equal(todaysEvent(jst('2026-12-23T09:00')), null);
  assert.equal(todaysEvent(jst('2026-09-25T20:00')).title, '中秋の名月');
  const u = upcoming(jst('2026-12-22T09:00')); assert.ok(u.every((x, i) => !i || x.date >= u[i - 1].date));
});
test('誘い：どの月のどの時刻でも、へとへとでも必ず見つかる', () => {
  assert.equal(new Set(INVITES.map(v => v.id)).size, INVITES.length);
  INVITES.forEach(v => { assert.ok(KINDS.some(k => k.id === v.kind), v.title); assert.ok(v.body && v.min > 0 && [1, 2, 3].includes(v.who), v.title); });
  for (let m = 1; m <= 12; m++) for (const h of [6, 12, 17, 22]) {
    const d = new Date(2027, m - 1, 10, h);
    for (const f of [{}, { energy: 0 }, { min: 5 }, { who: 1, place: 'i' }, { who: 2 }, { place: 'o', energy: 0 }]) assert.ok(pick(d, { filter: f }).length >= 3, `${m}月${h}時 ${JSON.stringify(f)}`);
    pick(d, { filter: { energy: 0, min: 5, place: 'i' } }).forEach(v => assert.ok(v.energy === 0 && v.min <= 5 && v.place.includes('i')));
  }
  assert.ok(!pick(new Date(2027, 0, 10, 22)).some(v => v.title.includes('花火')));
});
test('ことばから種類を推しはかる', () => {
  for (const [t, k] of [['駅のホームで夕焼けがまっ赤だった', 'nature'], ['ゆず湯に入った', 'rest'], ['席をゆずったら喜ばれた', 'give'], ['焼きたてのパン', 'taste'], ['母と電話で笑い合った', 'people'], ['ライブの最後の曲', 'art']]) assert.equal(guessKind(t), k, t);
  assert.equal(guessKind('ん'), null);
});
test('傾向：同数なら言い切らない／5つまでは黙っている', () => {
  const m = (kind, who, h) => ({ kind, who, at: +new Date(2026, 11, 20, h) }), now = new Date(2026, 11, 22);
  assert.equal(insight([m('rest', ['alone'], 17)], now).headline, null);
  const a = insight([m('rest', ['alone'], 17), m('rest', ['alone'], 17), m('rest', ['alone'], 18), m('taste', ['friend'], 12), m('nature', [], 7)], now);
  assert.equal(a.headline.join(''), 'あなたの天国は、夕方に、ひとりで、「やすむ」ときに多い。'); assert.ok(a.missing.some(k => k.id === 'people'));
  const b = insight([m('rest', [], 17), m('taste', [], 12), m('nature', [], 7), m('art', [], 22), m('give', [], 17), m('small', [], 12)], now);
  assert.equal(b.headline.join(''), 'あなたの天国は、いろいろな時に、まんべんなくある。'); assert.equal(WHO.length, 6);
});
test('便り：去年の今日を最優先し、今日の分は運ばない', () => {
  const at = (y, m, d) => ({ id: `${y}${m}${d}`, level: 2, at: +new Date(y, m - 1, d, 12) }), now = new Date(2026, 11, 22, 9);
  assert.equal(letterFor([at(2026, 12, 22), at(2026, 12, 20), at(2026, 12, 1)], now), null);
  const l = letterFor([at(2025, 12, 22), at(2026, 11, 22), at(2026, 12, 1)], now); assert.equal(l.m.id, '20251222'); assert.equal(l.note, '1年前の今日');
  assert.equal(letterFor([at(2026, 11, 22), at(2026, 10, 1), at(2026, 12, 1)], now).note, 'ひと月前の今日');
});
test('控えの突き合わせ：新しいほうが残り、消した印も伝わる', () => {
  const r = merge([{ id: 'a', updatedAt: 5, v: 1 }, { id: 'b', updatedAt: 1 }, { id: 'c', updatedAt: 9 }], [{ id: 'a', updatedAt: 3 }, { id: 'b', updatedAt: 2, deleted: true }, { id: 'd', updatedAt: 1 }]);
  assert.equal(r.docs.get('a').v, 1); assert.equal(r.docs.get('b').deleted, true); assert.deepEqual(r.toLocal.map(d => d.id), ['b', 'd']); assert.deepEqual(r.toCloud.map(d => d.id).sort(), ['a', 'c']);
});
test('空の色は、どの高さでも正しい色になる', () => {
  for (let alt = -90; alt <= 90; alt += 3) for (const ha of [-60, 60]) { const e = palette({ alt, ha }); for (const k of ['top', 'mid', 'low', 'seaFar', 'seaNear', 'far', 'near', 'mist', 'tint']) assert.match(e[k], /^#[0-9a-f]{6}$/); }
  assert.equal(PLACES.length, 47);
});
