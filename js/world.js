// 世界。漢字を物体として動かす。空は実際の太陽と月の計算にしたがう。
import { sunPosition, moonPosition, sunLongitude } from './sky.js';
import { combine, recipeOf, GOLD } from './data.js';
import { GLYPHS } from './glyphs.js';

const { Engine, Bodies, Body, Composite, Vertices, Sleeping, Events } = window.Matter;
const R = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const mod = (a, n) => ((a % n) + n) % n, wrap = a => mod(a + 180, 360) - 180, rnd = (a, b) => a + Math.random() * (b - a);
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(k, 0, 1))).toString(16).padStart(2, '0')).join(''); };
const FONT = '"Dela Gothic One","Hiragino Sans","Noto Sans JP",sans-serif';

// ── 色 ──
const SKY = [ // 太陽の高さ, 天頂, 中ほど, 日のまわり
  [-18, '#0a1030', '#131d4a', '#1d2d68'], [-8, '#1a2563', '#4b3a82', '#8c4f92'], [-1, '#3f62b5', '#d2709c', '#ff8f4a'],
  [5, '#4a9cdb', '#f3b0a2', '#ffd184'], [20, '#38aaea', '#83cef4', '#c9edfb'], [70, '#1c98e6', '#60bff1', '#a4e1fb'],
];
const LEAF = { 春: '#58b947', 夏: '#128a47', 秋: '#d8651b', 冬: '#3f9180' };
const GROUND = { 春: '#8ccf5a', 夏: '#3fa95a', 秋: '#d9a441', 冬: '#dcc894' };
const COLORS = {
  leaf: '木林森草榎沐', '#6fae1f': '田苗畑里谷', '#1769d1': '水シ海波洋浴清泉雨泪沁淡活青', '#0f86a8': '魚鰆鰍鯨鯉鮮', '#f03c1c': '火炎日旦旭早赤', '#8a552b': '土本犬吠伏',
  '#68707e': '石岩砂少', '#5a4aa6': '山仙島', '#e2437f': '鳥鳩鳴春花化', '#c42a24': '門寺社王', '#e4304d': '心口舌', '#0b7f78': '音言文申意話信', '#ffc21a': '玉楽月星明笑￥ヨネ！幸天国', '#ffffff': '白雪羊雲', '#ef7d10': '秋夏工皮', '#3d9be0': '冬風', '#7c3aed': '嵐雷毎今',
};
const COLOR = {}; for (const [c, s] of Object.entries(COLORS)) for (const k of s) COLOR[k] = c; for (const k of GOLD) COLOR[k] = '#ffb800';
const INK = '#232842', BRIGHT = new Set([...'明火炎星閃旭旦早晴楽雷虹灯天国', ...GOLD]);
const SIZE = { 森: 1.3, 島: 1.35, 鯨: 1.8, 山: 1.25, 嵐: 1.2, 海: 1.3, 国: 1.25, 天: 1.3, 炎: 1.15, 虫: .7, 蚊: .55, 子: .75, 小: .6, 砂: .8, 猫: .92, 星: .8, 玉: .8, 鳥: .85, 少: .75, 犬: .85, 雷: 1.15, ヨ: .9, シ: .9, '！': .8, ネ: .7, 舌: .8, 耳: .85, 目: .85, 大: 1.25 };
const LIVE = { 人: 'walk', 女: 'walk', 子: 'walk', 男: 'walk', 侍: 'walk', 仙: 'walk', 俗: 'walk', 体: 'walk', 羊: 'walk', 犬: 'run', 吠: 'run', 鳥: 'fly', 鳩: 'fly', 鳴: 'fly', 虫: 'crawl', 蚊: 'buzz', 魚: 'flop', 鯉: 'flop', 鰆: 'flop', 鰍: 'flop' };
const SEASONS = '春夏秋冬';
export const seasonOf = lam => SEASONS[Math.floor(mod(lam - 315, 360) / 90)];

export class World {
  constructor(canvas, sound) {
    this.cv = canvas; this.c = canvas.getContext('2d', { alpha: false }); this.sound = sound; this.on = () => {};
    this.engine = Engine.create({ enableSleeping: true }); this.engine.gravity.scale = .0015;
    this.blocks = []; this.parts = []; this.ptr = new Map(); this.sprites = new Map(); this.t = 0; this.stars = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.fx = { dark: 0, light: 0, water: 0, spin: 0, rainbow: 0, freeze: 0, rain: 0, snow: 0, breath: 0, flash: 0, quake: 0, clear: 0, rise: 0, storm: 0, bath: 0 };
    this.sky = { ha: 0, lam: 0, held: false, back: 0 }; this.cloud = { x: 100, y: 200, vx: .12, rub: 0, dir: 0 }; this.moonAt = null; this.inset = { top: 150, bottom: 110 }; this.speed = 0; this.touched = 0; // 最後に触った時刻。しばらく触らないと、指の動きの見本が出る
    this.bg = Array.from({ length: 80 }, () => [Math.random(), Math.random() ** 1.4 * .8, Math.random() < .2 ? 2 : 1.2, Math.random() * 9]);
    Events.on(this.engine, 'collisionStart', e => { for (const p of e.pairs) { const v = Math.hypot(p.bodyA.velocity.x - p.bodyB.velocity.x, p.bodyA.velocity.y - p.bodyB.velocity.y); if (v > 2.2) { const b = p.bodyA.ch ? p.bodyA : p.bodyB; if (b.ch) this.sound.hit(b.ch, v); } } });
    canvas.addEventListener('pointerdown', e => this.down(e)); canvas.addEventListener('pointermove', e => this.move(e));
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => this.up(e));
    this.loop = this.loop.bind(this);
  }
  setPlace(p) { this.place = p; this.now(true); }
  resize() {
    const b = this.cv.getBoundingClientRect(), old = this.W ? { W: this.W, f: this.floor } : null; if (!b.width) return;
    this.W = b.width; this.H = b.height; this.dpr = Math.min(this.cap || 2, devicePixelRatio || 1); this.cv.width = Math.round(b.width * this.dpr); this.cv.height = Math.round(b.height * this.dpr);
    this.floor = this.H - this.inset.bottom; this.U = clamp(Math.min(this.W / 5.9, (this.floor - this.inset.top) / 6), 46, 92); this.sprites.clear(); this.layers = {};
    if (this.walls) Composite.remove(this.engine.world, this.walls);
    const o = { isStatic: true, friction: .8, collisionFilter: { category: 2 } }; this.walls = [Bodies.rectangle(this.W / 2, this.floor + 200, this.W * 3, 400, o), Bodies.rectangle(-95, this.floor - 2000, 200, 6000, o), Bodies.rectangle(this.W + 95, this.floor - 2000, 200, 6000, o)]; Composite.add(this.engine.world, this.walls);
    this.cloud.x = clamp(this.cloud.x, 50, this.W - 50); this.cloud.y = lerp(this.inset.top, this.floor, .28);
    if (old && (old.W !== this.W || old.f !== this.floor)) { const l = this.dump(); this.load(l, true); }
  }
  // ── 字の出し入れ ──
  sizeOf(ch) { return this.U * (SIZE[ch] || (recipeOf(ch) ? 1.12 : 1)); }
  add(ch, x, y, o = {}) {
    const em = this.sizeOf(ch), g = GLYPHS[ch]; if (!g) return null;
    if (this.blocks.length >= 32) { const old = this.blocks.find(b => !b.held && b.ch !== '猫'); if (old) { this.puff(old.position.x, old.position.y, '#ffffff', 8); this.remove(old); this.on('full'); } }
    const v = []; for (let i = 0; i < g.h.length; i += 2) v.push({ x: g.h[i] * em, y: g.h[i + 1] * em });
    const off = Vertices.centre(v), b = Bodies.fromVertices(clamp(x, em / 2, this.W - em / 2), y, [v], { friction: .55, frictionAir: .012, restitution: .22, density: .001, sleepThreshold: 50 });
    Object.assign(b, { ch, em, off, born: this.t, pop: o.pop ? 0 : 1, wait: rnd(60, 200), dir: Math.random() < .5 ? -1 : 1, ttl: o.ttl || 0, from: o.from });
    Body.setAngle(b, o.a || 0); if (o.v) Body.setVelocity(b, o.v); Composite.add(this.engine.world, b); this.blocks.push(b); return b;
  }
  remove(b) { Composite.remove(this.engine.world, b); this.blocks = this.blocks.filter(x => x !== b); for (const [, p] of this.ptr) if (p.b === b) p.b = null; this.wake(); }
  wake() { for (const b of this.blocks) if (b.isSleeping) Sleeping.set(b, false); }
  find(ch) { return this.blocks.find(b => b.ch === ch); }
  dump() { const W = this.W, f = this.floor, U = this.U; return this.blocks.filter(b => !b.ttl).map(b => [b.ch, +(b.position.x / W).toFixed(3), +((f - b.position.y) / U).toFixed(2), +b.angle.toFixed(2)]); }
  load(list, keep) { for (const b of [...this.blocks]) if (!keep || !b.ttl) this.remove(b); for (const [ch, x, y, a] of list) this.add(ch, x * this.W, this.floor - y * this.U, { a }); if (!this.find('猫')) this.add('猫', this.W * .8, this.floor - this.U); }
  drop(ch, o) { return this.add(ch, rnd(.2, .8) * this.W, -this.U, { v: { x: rnd(-1, 1), y: 2 }, a: rnd(-.4, .4), ...o }); }
  // ── くっつける・割る ──
  fuse(a, b, r) { // a, b は字の物体。空の日と月のときは {sky:true, position}
    const x = (a.position.x + b.position.x) / 2, y = Math.min(a.position.y, b.position.y); for (const k of [a, b]) if (!k.sky) this.remove(k);
    if (r.k === '天国') { this.ring(x, y, '#ffffff', 3); this.sound.fx('done'); this.on('done', { x, y }); return null; }
    const n = this.add(r.k, x, y - 6, { pop: true, from: [r.a, r.b], v: { x: 0, y: -5 } }); this.ring(x, y, '#ffffff', 1.6); this.puff(x, y, this.color(r.k), 14); this.sound.fuse(); navigator.vibrate?.(18);
    this.on('make', { r, body: n }); setTimeout(() => this.act(r.fx, n || { position: { x, y }, ch: r.k, em: this.U }, true), 260); return n;
  }
  split(b) {
    const r = recipeOf(b.ch), p = b.from || (r && [r.a, r.b]); if (!p) { this.word(b, 'カチッ'); this.sound.hit('石', 6); this.on('hard', b.ch); return; }
    const { x, y } = b.position; this.remove(b); this.sound.split(); this.puff(x, y, this.color(b.ch), 12); navigator.vibrate?.([10, 30, 10]);
    p.forEach((c, i) => { const d = i ? 1 : -1; this.add(c, x + d * this.U * .5, y - 8, { pop: true, v: { x: d * 5, y: -7 } }); }); this.on('split', { k: b.ch, p });
  }
  // ── 空 ──
  now(jump) {
    const d = new Date(), s = sunPosition(d, this.place), m = moonPosition(d, this.place); this.real = { ha: s.ha, alt: s.alt, lam: sunLongitude(d), moon: m };
    if (jump || (!this.sky.held && !this.sky.back)) { this.sky.ha = s.ha; this.sky.lam = this.real.lam; this.sky.fall = this.real.lam > 90 && this.real.lam < 270; } this.nowAt = this.t;
  }
  get dec() { return Math.asin(Math.sin(23.44 * R) * Math.sin(this.sky.lam * R)) / R; }
  h0(dec) { return Math.acos(clamp(-Math.tan(this.place.lat * R) * Math.tan(dec * R), -1, 1)) / R; }
  alt(ha, dec) { const f = this.place.lat; return Math.asin(Math.sin(f * R) * Math.sin(dec * R) + Math.cos(f * R) * Math.cos(dec * R) * Math.cos(ha * R)) / R; }
  at(ha, dec) { // 時角と赤緯から、画面のどこか。沈んだら地面の中を右から左へ
    const h0 = this.h0(dec), alt = this.alt(ha, dec), W = this.W; ha = wrap(ha);
    if (alt >= 0) return { alt, x: W / 2 + ha / h0 * W * .41, y: this.floor - 8 - alt / 80 * (this.floor - this.inset.top - 42) };
    const u = mod(ha - h0, 360) / (360 - 2 * h0); return { alt, x: W * .91 - u * W * .82, y: this.floor + 20 + Math.min(12, -alt * .4), under: true };
  }
  get sun() { const p = this.at(this.sky.ha, this.dec); return this.sunAt ? { ...p, ...this.sunAt, under: false } : p; }
  get moon() { if (this.moonHold && !this.moonAt) return this.moonHold; const m = this.real.moon, p = this.at(m.ha + (this.sky.ha - this.real.ha), m.dec); return this.moonAt ? { ...p, ...this.moonAt, under: false } : p; }
  get realSeason() { return seasonOf(this.real.lam); }
  get season() { return seasonOf(this.sky.lam); }
  get level() { return clamp(Math.round((2 - this.sun.alt) / 3.2), 0, 3); } // 0 昼 … 3 夜
  /** 日を動かしているときの、日付と時刻 */
  clock() {
    const L = this.sky.lam, day = mod(L - this.real.lam + 180, 360) - 180, d = new Date(Date.now() + day / .98565 * 864e5), n = (d - new Date(d.getFullYear(), 0, 0)) / 864e5, B = TAU * (n - 81) / 364;
    const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), m = mod(720 + this.sky.ha * 4 - (this.place.lon - 135) * 4 - eot, 1440); return { date: d, h: Math.floor(m / 60), m: Math.floor(m % 60) };
  }
  dragSun(p) {
    const s = this.sky, W = this.W, was = this.season, up = p.y < this.floor + 4;
    // 日を手に持っているあいだ、出ている月は待っている（日を月まで運べるように）
    if (!up) this.moonHold = null; else if (!this.moonHold && !this.moonAt) { const m = this.moon; if (!m.under) this.moonHold = m; }
    if (up) {
      const r = clamp((p.x - W / 2) / (W * .41), -1, 1), a = (this.floor - 8 - p.y) / (this.floor - this.inset.top - 42) * 80, lo = this.alt(r * this.h0(-23.44), -23.44), hi = this.alt(r * this.h0(23.44), 23.44);
      if (hi - lo > 14) { // 高さは季節。上げきると夏至、下げきると冬至で折り返す
        const want = lerp(-23.44, 23.44, clamp((a - lo) / (hi - lo), 0, 1)), dec = lerp(this.dec, want, .16), q = Math.asin(clamp(Math.sin(dec * R) / Math.sin(23.44 * R), -1, 1)) / R;
        if (!s.fall && dec > 23.1 && want > 22) s.fall = true; else if (s.fall && dec < -23.1 && want < -22) { s.fall = false; this.on('year'); }
        s.lam = mod(s.fall ? 180 - q : q, 360);
      }
      s.ha = r * this.h0(this.dec) * .999;
    } else { const h0 = this.h0(this.dec), u = clamp((W * .91 - p.x) / (W * .82), .02, .98); s.ha = wrap(h0 + u * (360 - 2 * h0)); }
    this.sunAt = up ? { x: clamp(p.x, 20, W - 20), y: clamp(p.y, this.inset.top + 10, this.floor - 12) } : null; // 手に持っているあいだは、指の先にある
    const now = this.sun; if (now.alt > 36) this.on('sun:high'); if (now.alt < -7) this.on('sun:down'); if (this.season !== was) this.newSeason = this.season;
    this.on('sky');
  }
  // ── 指 ──
  pos(e) { const b = this.cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  hit(p) { let best = null, d = 1e9; for (const b of this.blocks) { const k = Math.hypot(b.position.x - p.x, b.position.y - p.y); if (k < Math.max(30, b.em * .58) && k < d) { d = k; best = b; } } return best; }
  down(e) {
    if (e.button) return; const p = this.pos(e); try { this.cv.setPointerCapture(e.pointerId); } catch { /* 合成イベントでは失敗する */ }
    const q = { ...p, x0: p.x, y0: p.y, t0: this.t, vx: 0, vy: 0, path: 0 }, sun = this.sun, moon = this.moon, near = (a, r) => Math.hypot(a.x - p.x, a.y - p.y) < r; this.sound.wake(); this.wake();
    if (p.y > this.floor && sun.under && near(sun, 60)) q.sun = true;
    else if ((q.b = this.hit(p))) { if (q.b.ch === '猫') { q.cat = q.b; q.b = null; } else { this.lift(q.b, true); q.ox = q.b.position.x - p.x; q.oy = q.b.position.y - p.y; if (q.b.ttl) q.b.ttl = this.t + 14; } }
    else if (near(sun, 54)) q.sun = true; else if (!moon.under && near(moon, 44)) q.moon = true;
    else if (Math.abs(p.x - this.cloud.x) < this.U * .85 && Math.abs(p.y - this.cloud.y) < this.U * .6) q.cloud = true; else q.wind = true;
    if (q.sun) { this.sky.held = true; this.sky.back = 0; this.sound.fx('sun'); this.on('sun:grab'); }
    this.ptr.set(e.pointerId, q); this.touched = this.t;
  }
  move(e) {
    const q = this.ptr.get(e.pointerId); if (!q) return; const p = this.pos(e), dx = p.x - q.x, dy = p.y - q.y; q.vx = lerp(q.vx, dx, .5); q.vy = lerp(q.vy, dy, .5); q.path += Math.hypot(dx, dy); q.x = p.x; q.y = p.y;
    if (q.cloud) { const k = this.cloud; k.x = clamp(p.x, 30, this.W - 30); k.y = clamp(p.y, this.inset.top - 10, this.floor - 90); if (dx && Math.sign(dx) !== k.dir) { k.dir = Math.sign(dx); k.rub += 60; } const r0 = k.rub; k.rub += Math.abs(dx); if (r0 < 210 && k.rub >= 210 && this.fx.rain <= 0) this.put({ k: 'text', x: clamp(k.x, 50, this.W - 50), y: k.y + 44, vy: .4, s: 'ポツ…', size: 17, d: .012 }); if (k.rub > 440 && this.fx.rain <= 0) { k.rub = 0; this.rain(5); } }
    if (q.cat && Math.hypot(q.cat.position.x - p.x, q.cat.position.y - p.y) < q.cat.em) this.pet(Math.hypot(dx, dy));
    if (q.wind && q.path > 70 && Math.abs(q.vx) > 7) { this.wind(q.vx, p.y); }
  }
  up(e) {
    const q = this.ptr.get(e.pointerId); if (!q) return; this.ptr.delete(e.pointerId); this.touched = this.t; const tap = q.path < 9 && this.t - q.t0 < .4;
    if (q.sun) { this.sky.held = false; this.sky.back = this.t + 3; }
    if (q.moon) this.moonBack = true;
    if (q.cat && tap) this.on('cat');
    if (q.b) { this.lift(q.b, false); if (tap) this.tap(q.b); else Body.setVelocity(q.b, { x: clamp(q.vx * .9, -26, 26), y: clamp(q.vy * .9, -34, 26) }); }
    if (tap && q.cloud) this.rain(1.5);
  }
  /** 持っているあいだは、ほかの字にじゃまされない */
  lift(b, on) { b.held = on; b.collisionFilter.mask = on ? 2 : 0xffffffff; }
  tap(b) {
    if (b.tapAt && this.t - b.tapAt < .38) { clearTimeout(b.tapT); b.tapAt = 0; this.split(b); return; }
    b.tapAt = this.t; Body.setVelocity(b, { x: rnd(-1, 1), y: -5 }); Body.setAngularVelocity(b, -b.angle * .12); this.sound.hit(b.ch, 5);
    b.tapT = setTimeout(() => { if (!this.blocks.includes(b)) return; const r = recipeOf(b.ch); this.on('tap', { b, r }); if (r && r.fx !== 'escape') this.act(r.fx, b); else if (LIVE[b.ch] === 'walk') this.word(b, '……'); else if (b.ch === '犬') this.act('bark', b); else if (b.ch === '鳥') this.act('peep', b); }, 390);
  }
  wind(v, y) { if (this.t - (this.blew || -9) < .35) return; this.blew = this.t; const f = clamp(v, -30, 30); for (const b of this.blocks) if (!b.held) Body.setVelocity(b, { x: b.velocity.x + f * .28 * rnd(.6, 1.2) / Math.sqrt(b.em / this.U), y: b.velocity.y - rnd(1, 4) }); for (let i = 0; i < 9; i++) this.parts.push({ k: 'gust', x: f > 0 ? rnd(-80, 40) : this.W + rnd(-40, 80), y: rnd(this.inset.top, this.floor), vx: f * rnd(.7, 1.1), vy: 0, life: 1 }); this.cloud.vx = f * .06; this.sound.fx('wind'); this.on('wind'); }
  pet(d) { const c = this.find('猫'); if (!c) return; this.petted = (this.petted || 0) + d; this.petAt = this.t; if (this.petted > 160 && !this.purring) { this.purring = true; this.sound.purr(true); this.word(c, 'ゴロゴロ'); this.on('pet'); } if (this.petted > 1100) { this.petted = 0; this.catTalk(); } }
  catTalk() { const c = this.find('猫'); if (!c || this.find('ネ')) return; c.nap = this.t + 7; this.word(c, '……ネ'); this.add('ネ', c.position.x, c.position.y - c.em * .8, { pop: true, v: { x: rnd(-3, 3), y: -7 } }); this.sound.fx('meow'); this.on('ne'); }
  rain(sec) { this.fx.rain = Math.max(this.fx.rain, sec); this.sound.rain(true); if (sec > 3) { this.on('rain'); if (!this.find('雨')) setTimeout(() => this.add('雨', this.cloud.x, this.cloud.y + 30, { pop: true }), 1600); } }
  // ── 粒 ──
  put(p) { if (this.parts.length < 260) this.parts.push({ life: 1, vx: 0, vy: 0, d: .02, ...p }); }
  puff(x, y, col, n) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(2, 7); this.put({ k: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, g: .18, col, r: rnd(2, 6), d: .03 }); } }
  ring(x, y, col, s) { this.put({ k: 'ring', x, y, col, s, d: .035 }); }
  word(b, s, size = 17) { this.put({ k: 'text', x: clamp(b.position.x, 50, this.W - 50), y: b.position.y - b.em * .62, vy: -.55, s, size, d: .012 }); }
  color(ch) { const c = COLOR[ch]; if (c === 'leaf') return LEAF[this.season]; if (c) return c; const r = recipeOf(ch); return r ? this.color(r.a) : INK; }
  /** 字ごとの現象 */
  act(fx, b, first) {
    const { x, y } = b.position, F = this.fx, S = this.sound, all = f => this.blocks.forEach(k => { if (k !== b && !k.held) f(k); }), vel = (k, vx, vy) => { Sleeping.set(k, false); Body.setVelocity(k, { x: vx, y: vy }); };
    const petals = (cols, n = 34) => { for (let i = 0; i < n; i++) this.put({ k: 'petal', x: rnd(0, this.W), y: rnd(-120, this.floor * .4), vx: rnd(-1, 1), vy: rnd(1.2, 2.6), col: cols[i % cols.length], r: rnd(4, 8), d: .004, w: rnd(0, 9) }); };
    this.wake(); S.fx(fx);
    ({
      leaf: () => petals([this.color('木'), mix(this.color('木'), '#ffffff', .3)], 22), petal: () => petals(b.ch === '花' || b.ch === '椿' ? ['#ff8fb5', '#ffc2d8', '#ffffff'] : ['#f0592b', '#ffb02e', '#d8651b']),
      rest: () => { this.word(b, 'ふう'); for (let i = 0; i < 3; i++) setTimeout(() => this.word(b, 'z', 15 + i * 5), 700 + i * 600); }, light: () => { F.light = 1; this.ring(x, y, '#fff3b0', 4); }, dark: () => { F.dark = 4.5; }, freeze: () => { F.freeze = 3.6; },
      clear: () => { F.clear = 30; this.cloud.vx = 9; F.light = .5; }, star: () => { for (let i = 0; i < 26; i++) this.put({ k: 'dot', x: x + rnd(-8, 8), y: y - i * 14, col: '#fff3b0', r: 5 - i * .15, d: .02 }); if (first) { this.stars++; if (this.blocks.includes(b)) this.remove(b); this.on('star'); } },
      hop: () => all(k => vel(k, rnd(-1, 1), -rnd(3, 7))), chime: () => { for (let i = 0; i < 6; i++) this.put({ k: 'text', x: x + rnd(-40, 40), y: y - 20, vx: rnd(-1.6, 1.6), vy: -rnd(1, 2.4), s: '♪', size: rnd(16, 28), d: .014 }); },
      bird: () => { this.word(b, b.ch === '鳩' ? 'クークー' : 'ピヨ'); vel(b, rnd(-5, 5), -10); }, peep: () => { this.word(b, '……（口がない）'); vel(b, rnd(-3, 3), -8); }, bark: () => { this.word(b, 'ワン'); vel(b, b.dir * 6, -6); }, gold: () => { this.ring(x, y, '#ffd84d', 3); for (let i = 0; i < 22; i++) this.put({ k: 'dot', x: x + rnd(-30, 30), y: y + rnd(-20, 20), vx: rnd(-1.5, 1.5), vy: -rnd(1, 4), col: i % 2 ? '#ffd84d' : '#ffffff', r: rnd(2, 5), d: .013 }); },
      shiver: () => { b.shake = this.t + 1.6; }, escape: () => { b.shake = this.t + 2.2; setTimeout(() => { if (this.blocks.includes(b)) { this.word(b, 'えいっ'); this.split(b); } }, 2300); }, spin: () => { if (F.spin <= 0) { F.spin = 1; this.lid = Bodies.rectangle(this.W / 2, this.inset.top - 130, this.W * 3, 200, { isStatic: true }); Composite.add(this.engine.world, this.lid); } },
      heaven: () => { F.rise = 3; F.light = 1; this.ring(x, y, '#ffffff', 6); }, sea: () => { F.water = 9; F.bath = 0; }, wave: () => { F.water = 5; F.bath = 0; all(k => vel(k, 8, -3)); }, bath: () => { F.water = 9; F.bath = 1; }, quake: () => { F.quake = .5; all(k => vel(k, rnd(-1, 1), -4)); },
      sand: () => { for (let i = 0; i < 40; i++) this.put({ k: 'dot', x: x + rnd(-10, 10), y, vx: rnd(-3, 3), vy: -rnd(1, 6), g: .3, col: i % 3 ? '#d9b777' : '#b98f4e', r: rnd(1.5, 3.5), d: .012 }); }, steam: () => { for (let i = 0; i < 14; i++) this.put({ k: 'steam', x: x + rnd(-24, 24), y: y - rnd(0, 20), vy: -rnd(.5, 1.4), r: rnd(8, 18), d: .009 }); },
      storm: () => { F.storm = 3.2; F.rain = 3.2; }, snowy: () => { F.snow = 7; }, snow: () => { F.snow = 24; }, fish: () => vel(b, b.dir * 5, -11), spout: () => { for (let i = 0; i < 50; i++) this.put({ k: 'dot', x: x + rnd(-5, 5), y: y - b.em * .4, vx: rnd(-2.6, 2.6), vy: -rnd(7, 13), g: .3, col: i % 2 ? '#7cc4ff' : '#ffffff', r: rnd(2, 5), d: .011 }); }, fire: () => { b.burn = this.t + 6; F.light = .4; },
      sprout: () => { for (let i = 0; i < 12; i++) this.put({ k: 'sprout', x: rnd(20, this.W - 20), y: this.floor, h: rnd(12, 30), d: .005 }); }, thunder: () => { this.bolt = { t: this.t + .5, x: rnd(.25, .75) * this.W, to: b }; if (!this.calm) F.flash = 1; F.quake = .4; all(k => vel(k, rnd(-2, 2), -rnd(3, 8))); }, rainbow: () => { F.rainbow = 24; }, buzz: () => { this.word(b, 'プーン'); },
      spring: () => { for (let i = 0; i < 44; i++) this.put({ k: 'dot', x, y: y - 10, vx: rnd(-3, 3), vy: -rnd(4, 9), g: .26, col: i % 2 ? '#5fb4ff' : '#d3efff', r: rnd(2, 5), d: .012 }); }, drop: () => { for (let i = 0; i < 5; i++) setTimeout(() => this.put({ k: 'dot', x: x + rnd(-14, 14), y: y + 8, g: .2, col: '#5fb4ff', r: 5, d: .012 }), i * 200); },
      slash: () => { this.cut = { t: this.t + .4, y }; const t = this.blocks.find(k => k !== b && k.ch !== '猫' && !k.held && k.ch !== '侍' && recipeOf(k.ch)); if (t) setTimeout(() => this.blocks.includes(t) && this.split(t), 260); this.word(b, '御免'); }, flat: () => { this.lie = this.t + 4; this.word(b, 'ふせ'); }, breath: () => { F.breath = 11; }, poke: () => all(k => Math.abs(k.position.x - x) < this.U * 1.6 && vel(k, rnd(-2, 2), -11)), god: () => { F.light = 1; this.ring(x, y, '#ffd84d', 5); },
    }[fx] || (() => {}))();
  }
  // ── 毎コマ ──
  step() {
    const F = this.fx, dt = 1 / 60, W = this.W; this.t += dt; const night = this.sun.alt < -6, sun = this.sun;
    for (const k of ['dark', 'water', 'rainbow', 'freeze', 'rain', 'snow', 'breath', 'clear', 'rise', 'storm']) if (F[k] > 0 && (F[k] -= dt) <= 0) { F[k] = 0; if (k === 'rain') this.sound.rain(false); }
    F.light = Math.max(0, F.light - dt * .7); F.flash = Math.max(0, F.flash - dt * 4); F.quake = Math.max(0, F.quake - dt);
    if (this.purring && this.t - this.petAt > .9) { this.purring = false; this.petted *= .6; this.sound.purr(false); }
    // 空がもとにもどる
    const s = this.sky; if (this.t - this.nowAt > 20) this.now();
    if (s.back && this.t > s.back) { const a = wrap(this.real.ha - s.ha), l = wrap(this.real.lam - s.lam); s.ha = wrap(s.ha + a * .06); s.lam = mod(s.lam + l * .06, 360); if (Math.abs(a) + Math.abs(l) < .6) { s.back = 0; this.moonHold = null; this.now(true); this.on('present'); } this.on('sky'); }
    if (this.newSeason) { const n = this.newSeason; this.newSeason = ''; this.on('season', n); if (!this.find(n)) { this.add(n, clamp(sun.x, 40, W - 40), sun.y + 40, { pop: true, v: { x: rnd(-2, 2), y: 0 } }); this.sound.fx('gold'); } }
    if (this.sunAt && !s.held) { const m = this.at(s.ha, this.dec); if (m.under) this.sunAt = null; else { this.sunAt.x = lerp(this.sunAt.x, m.x, .08); this.sunAt.y = lerp(this.sunAt.y, m.y, .08); if (Math.hypot(this.sunAt.x - m.x, this.sunAt.y - m.y) < 2) this.sunAt = null; } }
    if (this.moonBack && this.moonAt) { const m = this.at(this.real.moon.ha + s.ha - this.real.ha, this.real.moon.dec); this.moonAt.x = lerp(this.moonAt.x, m.x, .08); this.moonAt.y = lerp(this.moonAt.y, m.y, .08); if (Math.hypot(this.moonAt.x - m.x, this.moonAt.y - m.y) < 2) this.moonAt = null, this.moonBack = false; }
    const k = this.cloud; if (![...this.ptr.values()].some(q => q.cloud)) { k.x += k.vx; k.vx += (.12 - k.vx) * .01; k.rub = Math.max(0, k.rub - .5); const m = this.U; if (k.x > W + m && F.clear <= 0) k.x = -m; k.x = Math.min(k.x, W + m * 2); if (k.x < -m * 1.5) k.x = W + m; if (this.step1?.kind === 'rub') { F.clear = 0; k.x += (W / 2 - k.x) * .06; k.vx *= .9; } } // 雲を使う番なら、画面の中で待つ
    // 指で持っているもの
    for (const q of this.ptr.values()) {
      if (q.sun) { this.dragSun(q); this.touch({ sky: true, ch: '日', position: this.sun, em: 80 }, q); }
      if (q.moon) { this.moonAt = { x: q.x, y: Math.min(q.y, this.floor - 20) }; this.moonBack = false; this.touch({ sky: true, ch: '月', position: this.moonAt, em: 66 }, q); }
      if (q.b) { const b = q.b; q.ox *= .94; q.oy *= .94; const dx = q.x + q.ox - b.position.x, dy = q.y + q.oy - b.position.y, m = Math.min(1, 38 / Math.hypot(dx, dy)); Body.setVelocity(b, { x: dx * .38 * m, y: dy * .38 * m }); Body.setAngularVelocity(b, b.angularVelocity * .7 - Math.atan2(Math.sin(b.angle), Math.cos(b.angle)) * .08); this.touch(b, q); }
    }
    if (F.freeze > 0) return;
    // 重力まわり
    const g = this.engine.gravity; g.x = this.tilt?.x || 0; g.y = 1;
    if (F.spin > 0) { F.spin -= dt / 3.4; const a = (1 - F.spin) * TAU; g.x = Math.sin(a); g.y = Math.cos(a); if (F.spin <= 0) { Composite.remove(this.engine.world, this.lid); this.wake(); } }
    if (F.rise > 0) g.y = -.16; if (F.storm > 0) g.x += Math.sin(this.t * 3) * 1.4;
    if (F.spin > 0 || F.rise > 0 || F.water > 0 || F.storm > 0 || this.tilt) this.wake();
    const sea = this.sea = F.water > 0 ? this.floor - Math.min(1, F.water, (F.bath ? 9 : 9) - F.water + .2) * (this.floor - this.inset.top) * .36 : 0;
    for (const b of [...this.blocks]) {
      b.pop = Math.min(1, b.pop + .055); const { x, y } = b.position;
      if (sea && y > sea) { Body.setVelocity(b, { x: b.velocity.x * .97 + Math.sin(this.t * 1.4 + x * .02) * .05, y: b.velocity.y * .93 - Math.min(1, (y - sea) / 40) * .62 }); Body.setAngularVelocity(b, b.angularVelocity * .96 - Math.sin(b.angle) * .003); }
      if (y < -this.U * 3 && !b.held && b.velocity.y < 0 && F.rise <= 0 && F.spin <= 0 && b.ch !== '猫') { this.remove(b); this.sound.fx('heaven'); this.on('heaven', b.ch); continue; }
      if (y > this.floor + 60 || !Number.isFinite(x) || x < -40 || x > W + 40) { Body.setPosition(b, { x: clamp(x || W / 2, 40, W - 40), y: this.floor - this.U * 2 }); Body.setVelocity(b, { x: 0, y: 0 }); }
      if (b.ttl && !b.held && this.t > b.ttl) { this.puff(x, y, this.color(b.ch), 5); this.remove(b); continue; }
      if (b.burn > this.t || b.ch === '火' || b.ch === '炎') if (Math.random() < (b.burn > this.t ? .7 : .12)) this.put({ k: 'flame', x: x + rnd(-.3, .3) * b.em, y: y - b.em * .2, vy: -rnd(1, 3), r: rnd(4, 10), d: .03 });
      if (!b.held) this.live(b, night);
    }
    Engine.update(this.engine, 1000 / 60); let v = 0; for (const b of this.blocks) if (!b.isSleeping) v += b.speed; this.speed = v;
    // 天気
    if (F.rain > 0) for (let i = 0; i < 4; i++) this.put(F.storm > 0 ? { k: 'rain', x: rnd(-60, W), y: rnd(0, 200), vx: 7, vy: 17, d: .02 } : { k: 'rain', x: k.x + rnd(-.8, .8) * this.U, y: k.y + 16, vx: 0, vy: rnd(12, 16), d: .02 });
    if (F.snow > 0 && Math.random() < .5) this.put({ k: 'snow', x: rnd(0, W), y: this.inset.top - 60, vx: rnd(-.5, .5), vy: rnd(1, 2), r: rnd(2, 4.5), d: .0028, w: rnd(0, 9) }); this.white = clamp((this.white || 0) + (F.snow > 0 ? .0014 : -.0009), 0, 1);
    for (const p of this.parts) { p.x += p.vx; p.y += p.vy; p.vy += p.g || 0; p.life -= p.d || .02; if (p.k === 'rain' && p.y > this.floor) p.life = 0; if (p.k === 'snow' || p.k === 'petal') { p.x += Math.sin(this.t * 1.6 + p.w) * .7; if (p.y > this.floor) p.vy = p.vx = 0; } } this.parts = this.parts.filter(p => p.life > 0);
  }
  live(b, night) { // 生きている字の動き
    if (b.ch === '猫') { this.catStep(b, night); return; } const how = LIVE[b.ch]; if (!how) return; if (how === 'buzz') { Sleeping.set(b, false); Body.setVelocity(b, { x: b.velocity.x * .92 + rnd(-1, 1), y: b.velocity.y * .9 - .62 + rnd(-.8, .8) - (b.position.y > this.floor - this.U * 2 ? .3 : 0) }); return; }
    if (this.lie > this.t) return; if (night) { if (Math.random() < .0016) this.word(b, 'z', 15); return; } if (--b.wait > 0) return; b.wait = rnd(...({ walk: [90, 260], run: [40, 130], fly: [80, 220], crawl: [30, 90], flop: [120, 300] }[how]));
    if (Math.abs(b.velocity.y) > .6) return; if (Math.random() < .25 || b.position.x < b.em || b.position.x > this.W - b.em) b.dir = b.position.x < this.W / 2 ? 1 : -1; Sleeping.set(b, false);
    const [vx, vy] = { walk: [1.6, 3.4], run: [3.4, 3.8], fly: [2.4, 7.5], crawl: [1.4, 1.6], flop: [.8, 4.5] }[how]; Body.setVelocity(b, { x: b.dir * vx, y: -vy }); const a = Math.atan2(Math.sin(b.angle), Math.cos(b.angle)); Body.setAngularVelocity(b, -a * (Math.abs(a) > .5 ? .07 : .04));
  }
  catStep(b, night) {
    if (b.nap > this.t || (night && !(b.busy > this.t))) { if (Math.random() < .004) this.word(b, 'z', 15); if (Math.random() < .002) b.busy = this.t + 6; return; } if (--b.wait > 0 || Math.abs(b.velocity.y) > .6) return; b.wait = rnd(110, 330); Sleeping.set(b, false);
    const o = this.blocks.filter(k => k !== b && !k.held), t = o[Math.floor(Math.random() * o.length)], dx = t ? t.position.x - b.position.x : rnd(-90, 90), a = Math.atan2(Math.sin(b.angle), Math.cos(b.angle));
    Body.setVelocity(b, { x: clamp(dx * .045, -6, 6), y: Math.abs(a) > .7 ? -6 : -rnd(5, 9.5) }); Body.setAngularVelocity(b, -a * .06);
  }
  touch(a, q) { // 持っている字が、合う相手にふれたか
    let best = null, d = 1e9; for (const b of this.blocks) { if (b === a || b.ch === '猫') continue; const r = combine(a.ch, b.ch); if (!r) continue; b.itch = this.t + .1; const k = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y); if (k < (a.em + b.em) / 2 * 1.06 && k < d) { d = k; best = [b, r]; } }
    for (const [ch, p, em] of [['日', this.sun, 72], ['月', this.moon, 60]]) if (a.ch !== ch && !p.under) { const r = combine(a.ch, ch); if (r) { this['itch' + ch] = this.t + .1; const k = Math.hypot(a.position.x - p.x, a.position.y - p.y); if (k < (a.em + em) / 2 && k < d) { d = k; best = [{ sky: true, ch, position: { x: p.x, y: p.y } }, r]; } } }
    if (!best) { const o = (a.ch === '水' && '火') || (a.ch === '火' && '水'), w = o && this.blocks.find(b => b.ch === o && Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y) < a.em); if (w) { const f = a.ch === '火' ? a : w; this.word(f, 'ジュッ', 22); this.act('steam', f); this.remove(f); this.on('sizzle'); } q.with = null; return; }
    if (q.with !== best[0].ch) { q.with = best[0].ch; q.since = q.near = this.t; } else if ((a.sky || a.speed < 5 ? this.t - q.since : (q.since = this.t, 0)) > .13 || this.t - q.near > .5) { // 通りすぎるだけなら、くっつかない
      q.with = null; if (a.sky && best[0].sky) { if (this.t - (this.metAt || -9) < 4) return; this.metAt = this.t; } if (!a.sky) q.b = null; const n = this.fuse(a, best[0], best[1]); if (n && !a.sky) q.b = null; }
  }
  // ── 絵 ──
  start() { if (!this.run) { this.run = true; this.last = performance.now(); requestAnimationFrame(this.loop); } }
  stop() { this.run = false; }
  loop(ts) {
    if (!this.run) return; requestAnimationFrame(this.loop); const gap = ts - this.last, still = this.speed < .3 && !this.parts.length && !this.ptr.size && !this.sky.back && Object.values(this.fx).every(v => v <= 0);
    if (gap < (still ? (this.demo ? 30 : 48) : 12)) return; this.last = ts; let n = Math.min(4, Math.max(1, Math.round(gap / 16.67))); while (n--) this.step(); const t0 = performance.now(); this.draw(); this.cost = lerp(this.cost || 8, performance.now() - t0, .05); this.late = lerp(this.late || 16, still ? 16 : Math.min(80, gap), .03);
    if ((this.cost > 20 || this.late > 38) && this.dpr > 1 && ts - (this.cutAt || 0) > 4000) { this.cutAt = ts; this.cap = Math.max(1, this.dpr * .75); this.cost = 8; this.late = 16; this.resize(); } // 重い端末では、描く細かさを落とす
  }
  skyColors(alt) { let i = 0; while (i < SKY.length - 2 && SKY[i + 1][0] < alt) i++; const a = SKY[i], b = SKY[i + 1], k = clamp((alt - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3].map(n => mix(a[n], b[n], k)); }
  shade(c, lv = this.level) { return lv ? mix(c, '#141c4e', lv * .17) : c; }
  sprite(ch, em, col, side) { // 部品の色を残したまま刷る
    const key = ch + em + col + side; let s = this.sprites.get(key); if (s) return s; if (this.sprites.size > 420) this.sprites.clear();
    const g = GLYPHS[ch] || { w: 1, t: 1 }, px = Math.ceil(em * 1.16 * this.dpr), cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'); c.scale(this.dpr, this.dpr); c.translate(px / 2 / this.dpr, px / 2 / this.dpr); c.font = `${em}px ${FONT}`;
    const m = c.measureText(ch), ox = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, oy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, w = g.w * em, t = g.t * em, [ca, cb] = col.split('|');
    if (ch === '猫') { c.strokeStyle = '#fff3cf'; c.lineWidth = em * .11; c.lineJoin = 'round'; c.strokeText(ch, ox, oy); }
    c.fillStyle = side || ca; if (!side && cb && g.s && g.s[0] !== 'in') { const [ax, f] = g.s, k = ax === 'x' ? c.createLinearGradient(-w / 2, 0, w / 2, 0) : c.createLinearGradient(0, -t / 2, 0, t / 2); k.addColorStop(f, ca); k.addColorStop(f, cb); c.fillStyle = k; } c.fillText(ch, ox, oy);
    if (!side && cb && g.s?.[0] === 'in') { const [, i, top] = g.s; c.save(); c.beginPath(); c.rect(-w / 2 + w * i, -t / 2 + t * top, w * (1 - 2 * i), t * (i === top ? 1 - 2 * i : 1 - top)); c.clip(); c.fillStyle = cb; c.fillText(ch, ox, oy); c.restore(); }
    this.sprites.set(key, cv); return cv;
  }
  paint(b, sun) {
    const c = this.c, lit = BRIGHT.has(b.ch), lv = lit ? 0 : this.level, r = recipeOf(b.ch), g = GLYPHS[b.ch]; let ca = this.color(b.ch), cb = '';
    if (r && g.s && !'天国'.includes(b.ch)) { const p = b.from || [r.a, r.b]; ca = this.color(p[0]); cb = this.color(p[1]); if (['休', '相', '想'].includes(b.ch) && ca === cb) cb = LEAF[this.season]; if (/^(東|泉|雪|雷|砂)$/.test(b.ch) && ca === '#ffffff') ca = '#9fd4ff'; }
    if (b.ch === '猫') ca = '#1b1b22'; const cold = b.ch === '猫' ? 0 : .085, f = k => lv ? mix(k, '#141c4e', lv * cold) : k, face = f(ca) + (cb && cb !== ca ? '|' + f(cb) : ''), side = b.ch === '猫' ? '#fff3cf' : mix(f(ca), '#0b0f2e', .5);
    let em = b.em, sc = b.pop < 1 ? .4 + .6 * (1 + Math.sin(b.pop * Math.PI * 1.5) * .28 * (1 - b.pop)) * Math.min(1, b.pop * 2.2) : 1, dx = 0, dy = 0; if (this.fx.breath > 0) sc *= 1 + .09 * Math.sin((11 - this.fx.breath) / 11 * TAU * 1 - Math.PI / 2) + .02; if (b.itch > this.t || b.shake > this.t) { dx = Math.sin(this.t * 55 + b.id) * 2.4; sc *= 1.06; } if (b.ttl) { const l = b.ttl - this.t; if (l < 2) c.globalAlpha = clamp(l / 2, 0, 1); }
    const { x, y } = b.position, S = em * 1.16 * sc, top = this.sprite(b.ch, em, face, ''), low = this.sprite(b.ch, em, '', side), co = Math.cos(b.angle), si = Math.sin(b.angle), ox = -(b.off.x * co - b.off.y * si) * sc, oy = -(b.off.x * si + b.off.y * co) * sc;
    if (lit && (this.level > 0 || GOLD.includes(b.ch)) || b.itch > this.t) { c.save(); c.globalAlpha *= b.itch > this.t ? .55 : .2; c.fillStyle = '#ffe58a'; c.beginPath(); c.arc(x + ox, y + oy, em * (b.itch > this.t ? .74 : 1.05 + Math.sin(this.t * 2 + b.id) * .05), 0, TAU); c.fill(); c.restore(); }
    const lx = clamp((x - sun.x) / this.W * 9, -5, 5); for (let i = 6; i > 0; i -= 2) { c.setTransform(this.dpr * co, this.dpr * si, -this.dpr * si, this.dpr * co, (x + ox + dx + lx * i / 6) * this.dpr, (y + oy + dy + i) * this.dpr); c.drawImage(low, -S / 2, -S / 2, S, S); }
    c.setTransform(this.dpr * co, this.dpr * si, -this.dpr * si, this.dpr * co, (x + ox + dx) * this.dpr, (y + oy + dy) * this.dpr); c.drawImage(top, -S / 2, -S / 2, S, S); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.globalAlpha = 1;
  }
  glyph(ch, x, y, em, col, sx = 1, sy = 1) { const c = this.c; c.save(); c.translate(x, y); c.scale(sx, sy); c.font = `${em}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(ch, 0, em * .04); c.restore(); }
  disc(x, y, r, col) { const c = this.c; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  drawSun(s) { const g = this['itch日'] > this.t ? 5 : 0, dx = g ? Math.sin(this.t * 55) * 2 : 0; this.disc(s.x + dx, s.y, 37 + g, '#fff0b8'); this.disc(s.x + dx, s.y, 31 + g, s.alt < 6 ? '#ff5a2a' : '#ffb400'); this.glyph('日', s.x + dx, s.y, 37, s.alt < 6 ? '#fff4d0' : '#d92b0f'); }
  drawMoon(m) {
    const c = this.c, e = m.el * R, r = 29, g = this['itch月'] > this.t ? 5 : 0; c.save(); c.translate(m.x, m.y); this.disc(0, 0, r + 4 + g, 'rgba(255,248,214,.25)'); this.disc(0, 0, r, '#3a4680'); const wax = Math.sin(e) >= 0, k = Math.cos(e); // 満ち欠け
    c.fillStyle = '#fff4c4'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, !wax); c.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, wax ? k > 0 : k < 0); c.fill(); this.glyph('月', 0, 0, 31, '#c98a00'); c.restore();
  }
  layer(name, key, h, paint) { // 前と同じなら使いまわす
    const o = this.layers[name]; if (o?.key === key) return o.cv; const cv = o?.cv || document.createElement('canvas'), keep = this.c; cv.width = this.cv.width; cv.height = Math.ceil(h * this.dpr); this.c = cv.getContext('2d'); this.c.scale(this.dpr, this.dpr); paint(this.c); this.c = keep; this.layers[name] = { key, cv }; return cv;
  }
  skyLayer(top, mid, low, lamp, k) {
    const { W, H, floor: f } = this; return this.layer('sky', [top, mid, low, Math.round(lamp.x), Math.round(lamp.y), W, H, this.dpr].join(), H, c => {
      c.fillStyle = top; c.fillRect(0, 0, W, H); const D = Math.hypot(W, H) * .92; for (let i = 1; i < 7; i++) { const u = i / 6 * k; this.disc(Math.round(lamp.x), Math.min(Math.round(lamp.y), f), D * (1 - i / 7) ** 1.25, u < .5 ? mix(top, mid, u * 2) : mix(mid, low, u * 2 - 1)); }
    });
  }
  landLayer(low, g, y0) { // 遠くの山なみも、足もとの土も、字でできている
    const { W, H, floor: f } = this; return this.layer('land', [low, g, this.season, this.level, W, H, f, this.hill, this.dpr].join(), H - y0, c => {
      c.translate(0, -y0); const w = Math.max(W, 520), a = mix(low, this.shade('#6b7fc0'), .42), b = mix(low, this.shade(LEAF[this.season]), .6), h = this.hill;
      for (const [x, k, col] of [[.2, .85, a], [.62, 1.1, a], [.98, .8, a], [.02, .56, b], [.42, .5, b], [.8, .62, b]]) this.glyph('山', W / 2 + (x - .5) * w, f - h * k * .36, h * k, col, 1.45, 1);
      c.fillStyle = g; c.fillRect(0, f, W, H - f); c.font = `64px ${FONT}`; c.fillStyle = mix(g, '#1c2040', .1); c.textBaseline = 'top'; for (let x = -10; x < W; x += 62) { c.fillText('土', x, f + 7); c.fillText('土', x - 31, f + 74); } c.fillStyle = mix(g, '#ffffff', .4); c.fillRect(0, f, W, 4);
    });
  }
  get hill() { return clamp((this.floor - this.inset.top) * .42, 120, 330); }
  draw() {
    const c = this.c, W = this.W, H = this.H, f = this.floor, F = this.fx, sun = this.sun, moon = { ...this.moon, el: this.real.moon.elongation }; let [top, mid, low] = this.skyColors(sun.alt); if (F.dark > 0) { const k = Math.min(1, F.dark, 5 - F.dark) * .8; top = mix(top, '#05060f', k); mid = mix(mid, '#0b0d1c', k); low = mix(low, '#11132a', k); } if (F.light > 0) { top = mix(top, '#fff6d8', F.light * .5); mid = mix(mid, '#fff6d8', F.light * .62); low = mix(low, '#fffbe0', F.light * .7); } if (F.rain > 0 && F.storm > 0) { top = mix(top, '#39415c', .6); mid = mix(mid, '#5a6480', .6); low = mix(low, '#7b86a3', .6); }
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); if (F.quake > 0 && !this.calm) c.translate(rnd(-1, 1) * F.quake * 10, rnd(-1, 1) * F.quake * 10);
    const lamp = sun.alt > -9 || moon.under ? sun : moon; c.drawImage(this.skyLayer(top, mid, low, lamp, lamp === moon ? .6 : 1), 0, 0, W, H);
    if (sun.alt < -2) { c.fillStyle = '#ffffff'; for (const [x, y, r, p] of this.bg) { c.globalAlpha = clamp((-sun.alt - 2) / 10, 0, 1) * (.55 + .4 * Math.sin(this.t * 1.3 + p)); c.fillRect(x * W, y * f, r, r); } c.globalAlpha = 1; } for (let i = 0; i < Math.min(40, this.stars); i++) { const [x, y] = this.bg[i * 7 % 80]; c.globalAlpha = sun.alt < -2 ? 1 : .55; this.glyph('星', 20 + x * (W - 40), this.inset.top + y * f * .5, 15, '#fff3a6'); } c.globalAlpha = 1;
    if (F.rainbow > 0) { c.globalAlpha = Math.min(1, F.rainbow / 3, (24 - F.rainbow) / 2) * .9; c.lineWidth = 11; ['#f2402b', '#ff9a1f', '#ffd93b', '#36b35c', '#2388e0', '#7a4fd0'].forEach((k, i) => { c.strokeStyle = k; c.beginPath(); c.arc(W / 2, f + 40, Math.min(W * .56, f * .62) - i * 11, Math.PI, 0); c.stroke(); }); c.globalAlpha = 1; }
    if (!moon.under) this.drawMoon(moon); if (!sun.under) this.drawSun(sun);
    const g = mix(this.shade(GROUND[this.season]), this.shade('#ffffff'), Math.round((this.white || 0) * 12) / 12 * .9), y0 = Math.floor(f - this.hill * 1.02); c.drawImage(this.landLayer(low, g, y0), 0, y0, W, H - y0);
    const k = this.cloud, wet = F.rain > 0, cc = this.shade(wet ? '#8b97b3' : '#ffffff'), cs = mix(cc, '#40507c', .35); { const S = this.U * 1.1 * 1.16, w = S * 1.35, h = S * .95; c.drawImage(this.sprite('雲', this.U * 1.1, '', cs), k.x + 2 - w / 2, k.y + 6 - h / 2, w, h); c.drawImage(this.sprite('雲', this.U * 1.1, cc, ''), k.x - w / 2, k.y - h / 2, w, h); }
    if (sun.under) { c.save(); c.beginPath(); c.rect(0, f, W, 48); c.clip(); this.disc(sun.x, sun.y, 50 + Math.sin(this.t * 2) * 3, mix(g, '#ffd34d', .5)); this.drawSun(sun); c.restore(); }
    if (this.bolt?.t > this.t) { c.strokeStyle = '#fff36b'; c.lineWidth = 9; c.lineJoin = 'miter'; c.beginPath(); let x = this.bolt.x, n = 6; c.moveTo(x, 0); for (let i = 1; i <= n; i++) { x = lerp(this.bolt.x, this.bolt.to.position.x, i / n) + (i % 2 ? 26 : -26) * (i < n); c.lineTo(x, this.bolt.to.position.y * i / n); } c.stroke(); }
    for (const b of this.blocks) if (!b.held) this.paint(b, lamp); for (const b of this.blocks) if (b.held) this.paint(b, lamp);
    if (this.sea) { const s = this.sea; for (const [o, col, al] of [[0, F.bath ? '#7fd6d0' : '#1f7fe0', .42], [12, F.bath ? '#4fbdb8' : '#125fc4', .4]]) { c.globalAlpha = al; c.fillStyle = col; c.beginPath(); c.moveTo(-20, H); for (let x = -20; x <= W + 20; x += 14) c.lineTo(x, s + o + Math.sin(x * .03 + this.t * 2.2 + o) * 7); c.lineTo(W + 20, H); c.fill(); } c.globalAlpha = 1; if (F.bath && Math.random() < .25) this.put({ k: 'steam', x: rnd(0, W), y: s, vy: -rnd(.5, 1.3), r: rnd(8, 18), d: .01 }); }
    for (const p of this.parts) this.part(p); if (this.cut?.t > this.t) { c.fillStyle = '#ffffff'; const q = (this.cut.t - this.t) / .4; c.beginPath(); c.moveTo(-20, this.cut.y - 40); c.lineTo(W + 20, this.cut.y - 90); c.lineTo(W + 20, this.cut.y - 90 + 14 * q); c.fill(); }
    this.drawDemo(); if (F.freeze > 0) { c.fillStyle = 'rgba(80,110,190,.28)'; c.fillRect(0, 0, W, H); } if (F.flash > 0) { c.fillStyle = `rgba(255,255,255,${F.flash * .7})`; c.fillRect(0, 0, W, H); }
  }
  /** やることを、指の動きで見せる。step は guide.js が返す一手 */
  drawDemo() {
    const s = this.step1, sun = this.sun, f = this.floor, top = this.inset.top; this.demo = false; if (!s || this.ptr.size || this.t - this.touched < 1.4 || this.fx.spin > 0 || this.sky.back) return;
    const spot = (c, not) => { const b = this.blocks.find(b => b.ch === c && b !== not); return b ? { x: b.position.x, y: b.position.y, b } : c === '日' ? sun : c === '月' && !this.moon.under ? this.moon : null; }, D = s.kind === 'rub' || s.kind === 'pet' ? 2.4 : 2.8, k = ((this.t - this.touched) % D) / D, go = clamp((k - .18) / .5, 0, 1), e = go * go * (3 - 2 * go); let a, b, g = '';
    if (s.kind === 'join') { a = spot(s.a); b = a && spot(s.b, a.b); g = s.a; } else if (s.kind === 'split') a = b = spot(s.a); else if (s.kind === 'lift') { a = sun; b = { x: this.W / 2, y: top + 46 }; g = '日'; } else if (s.kind === 'down') { a = sun; b = { x: sun.x > this.W / 2 ? sun.x + 20 : sun.x - 20, y: f + 26 }; g = '日'; }
    else if (s.kind === 'down2') { a = { x: this.W / 2, y: top + 46 }; b = { x: this.W / 2, y: f - 60 }; g = '日'; } else if (s.kind === 'swipe') { a = { x: this.W * .2, y: (top + f) / 2 }; b = { x: this.W * .8, y: a.y }; } else if (s.kind === 'throw') { const t = this.blocks.find(b => b.ch !== '猫' && !b.ttl); a = t && spot(t.ch); b = a && { x: a.x, y: top - 60 }; g = t?.ch; }
    else if (s.kind === 'rub') a = b = this.cloud; else if (s.kind === 'pet') a = b = spot('猫'); if (!a || !b) return; this.demo = true;
    const c = this.c, wag = s.kind === 'rub' ? 46 : s.kind === 'pet' ? 20 : 0, x = lerp(a.x, b.x, e) + (wag && Math.sin(k * TAU * 3) * wag), y = lerp(a.y, b.y, e), tap = s.kind === 'split' && ((k > .3 && k < .38) || (k > .46 && k < .54)), al = Math.min(1, k * 9, (1 - k) * 6);
    c.save(); if (a !== b) { c.globalAlpha = al * .9; c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.lineCap = 'round'; c.setLineDash([1, 13]); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]); c.lineWidth = 4; c.beginPath(); c.arc(b.x, b.y, this.U * .62, 0, TAU); c.stroke(); }
    if (g && go > 0) { c.globalAlpha = al * .5; if (g === '日') this.disc(x, y, 31, '#ffb400'); this.glyph(g, x, y, g === '日' ? 37 : this.sizeOf(g) * .9, '#ffffff'); }
    if (tap || (k > .08 && k < .18)) { c.globalAlpha = al; c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.beginPath(); c.arc(x, y + 10, 40, 0, TAU); c.stroke(); }
    const r = tap ? 19 : 23; c.globalAlpha = al; this.disc(x + 12, y + 20, r + 4, '#1b2040'); this.disc(x + 12, y + 20, r, '#ffffff'); this.glyph('指', x + 12, y + 20, r * 1.25, '#1b2040'); c.restore();
  }
  part(p) {
    const c = this.c; c.globalAlpha = clamp(p.life * 2.4, 0, 1); c.fillStyle = p.col || '#ffffff';
    if (p.k === 'dot') this.disc(p.x, p.y, p.r, p.col); else if (p.k === 'snow') this.disc(p.x, p.y, p.r, '#ffffff');
    else if (p.k === 'ring') { c.strokeStyle = p.col; c.lineWidth = 12 * p.life; c.beginPath(); c.arc(p.x, p.y, (1 - p.life) * 90 * p.s + 8, 0, TAU); c.stroke(); }
    else if (p.k === 'text') { c.font = `${p.size}px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = '#1b2040'; c.fillStyle = '#ffffff'; c.strokeText(p.s, p.x, p.y); c.fillText(p.s, p.x, p.y); }
    else if (p.k === 'rain') { c.strokeStyle = '#bfe2ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx, p.y - 15); c.stroke(); } else if (p.k === 'gust') { c.globalAlpha *= .6; c.fillRect(p.x, p.y, 70, 3); }
    else if (p.k === 'petal') { c.save(); c.translate(p.x, p.y); c.rotate(p.w + this.t * 1.5); c.beginPath(); c.ellipse(0, 0, p.r, p.r * .5, 0, 0, TAU); c.fill(); c.restore(); } else if (p.k === 'flame') this.disc(p.x, p.y, p.r * p.life, p.life > .6 ? '#ffd23b' : '#ff6a1f'); else if (p.k === 'steam') { c.globalAlpha *= .4; this.disc(p.x, p.y, p.r * (1.6 - p.life), '#ffffff'); }
    else if (p.k === 'sprout') { const h = p.h * Math.min(1, (1 - p.life) * 8); c.strokeStyle = this.color('木'); c.lineWidth = 4; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x, p.y - h); c.stroke(); c.fillStyle = this.color('木'); c.beginPath(); c.ellipse(p.x + 6, p.y - h, 7, 4, -.5, 0, TAU); c.ellipse(p.x - 6, p.y - h, 7, 4, .5, 0, TAU); c.fill(); } c.globalAlpha = 1;
  }
}
