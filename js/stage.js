// 舞台。背景は自分の写真（くり抜いた跡つき）。その手前に、取った字が積もる。
import { combine } from './data.js';
import { keyOf, shape, paint, hole, canvas, leafIds } from './piece.js';
const { Engine, Bodies, Body, Composite, Vertices, Sleeping, Events } = window.Matter;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;

export class Stage {
  constructor(cv, store, sound) {
    this.cv = cv; this.c = cv.getContext('2d'); this.store = store; this.sound = sound; this.on = () => {}; this.images = new Map(); this.blocks = []; this.ptr = null; this.t = 0; this.touched = 0; this.bits = []; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.bg = { id: '', cv: null, old: null, k: 1 };
    this.engine = Engine.create({ enableSleeping: true }); this.engine.gravity.scale = .0017;
    Events.on(this.engine, 'collisionStart', e => { for (const p of e.pairs) { const v = Math.hypot(p.bodyA.velocity.x - p.bodyB.velocity.x, p.bodyA.velocity.y - p.bodyB.velocity.y); if (v > 2) this.sound.thud(v, (p.bodyA.n || p.bodyB.n) ? (p.bodyA.size || p.bodyB.size) : 100); } });
    cv.addEventListener('pointerdown', e => this.down(e)); cv.addEventListener('pointermove', e => this.move(e)); for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => this.up(e));
  }
  resize(floor) { // floor: 紙の上のふち。字はそこに積もる
    const b = this.cv.getBoundingClientRect(); if (!b.width) return; const d = Math.min(2, devicePixelRatio || 1), same = this.W === b.width && this.floor === floor && this.H === b.height; if (same) return; const old = this.W ? { W: this.W, f: this.floor } : null;
    this.W = b.width; this.H = b.height; this.d = d; this.floor = floor; this.cv.width = Math.round(b.width * d); this.cv.height = Math.round(b.height * d); this.U = clamp(Math.min(this.W / 3.1, (floor - 60) / 3.2), 74, 190);
    if (this.walls) Composite.remove(this.engine.world, this.walls); const o = { isStatic: true, friction: .9 }, W = this.W; this.walls = [Bodies.rectangle(W / 2, floor + 150, W * 3, 300, o), Bodies.rectangle(-100, floor - 1500, 200, 4000, o), Bodies.rectangle(W + 100, floor - 1500, 200, 4000, o)]; Composite.add(this.engine.world, this.walls);
    if (old) { const dy = floor - old.f, kx = W / old.W; for (const b of this.blocks) { Body.setPosition(b, { x: clamp(b.position.x * kx, 40, W - 40), y: b.position.y + dy }); Sleeping.set(b, false); } } this.bgFit(); this.kick();
  }
  sizeOf(n) { return this.U * (n.id ? 1 : n.k === '天国' ? 2.2 : 1.32); }
  async image(id) { if (this.images.has(id)) return; const l = this.store.leaves[id]; if (!l) return; const i = new Image(); i.src = l.img; await i.decode().catch(() => {}); this.images.set(id, i); }
  async ready(n) { await Promise.all(leafIds(n).map(i => this.image(i))); }
  /** 字を1つ置く */
  async add(n, x, y, o = {}) {
    if (leafIds(n).some(i => !this.store.leaves[i])) return null; await this.ready(n); const size = o.size || this.sizeOf(n), s = shape(n, this.store.leaves), v = s.p.map(([a, b]) => ({ x: a * size, y: b * size })), off = Vertices.centre(v);
    const b = Bodies.fromVertices(clamp(x, size * s.w / 2, this.W - size * s.w / 2), y, [v], { friction: .6, frictionAir: .011, restitution: .12, density: .0012, sleepThreshold: 40 });
    Object.assign(b, { n, k: keyOf(n, this.store.leaves), size, off, w: s.w * size, h: s.h * size, pop: o.pop ? 0 : 1 }); this.sprite(b); if (o.a) Body.setAngle(b, o.a); if (o.v) Body.setVelocity(b, o.v); if (o.spin) Body.setAngularVelocity(b, o.spin); Composite.add(this.engine.world, b); this.blocks.push(b);
    if (this.blocks.length > 13) { const free = this.blocks.filter(q => q !== b && q.k !== '天国' && q !== this.ptr?.b), old = free.find(q => this.spare?.(q)) || free[0]; if (old) { this.remove(old); this.on('full', old); } } this.kick(); return b;
  }
  sprite(b) { const m = b.size * .06, k = canvas((b.w + m * 2) * this.d, (b.h + m * 2) * this.d), c = k.getContext('2d'); c.scale(this.d, this.d); paint(c, b.n, this.store.leaves, this.images, m, m, b.size); const s = canvas(k.width, k.height), q = s.getContext('2d'); q.drawImage(k, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#6d655a'; q.fillRect(0, 0, s.width, s.height); b.face = k; b.side = s; b.m = m; }
  remove(b) { Composite.remove(this.engine.world, b); this.blocks = this.blocks.filter(x => x !== b); if (this.ptr?.b === b) this.ptr = null; for (const q of this.blocks) Sleeping.set(q, false); this.kick(); }
  dump() { return this.blocks.map(b => ({ n: b.n, x: +(b.position.x / this.W).toFixed(3), y: +((this.floor - b.position.y) / this.U).toFixed(2), a: +b.angle.toFixed(2) })); }
  async load(list) { for (const b of [...this.blocks]) this.remove(b); for (const s of list) await this.add(s.n, s.x * this.W, this.floor - s.y * this.U, { a: s.a }); }
  keys() { return this.blocks.map(b => b.k); }
  find(k, not) { return this.blocks.find(b => b.k === k && b !== not); }
  // ── 背景 ──
  async setPhoto(id) { if (!id || this.bg.id === id) return; const blob = await this.store.photo(id); if (!blob) return; const im = await createImageBitmap(blob).catch(() => null); if (!im) return; this.bg = { id, im, old: this.bg.cv, k: 0 }; this.bgFit(); this.kick(); }
  bgFit() { const { im, id } = this.bg; if (!im || !this.W) return; const k = canvas(this.W * this.d, (this.floor + 40) * this.d), c = k.getContext('2d'), s = Math.max(k.width / im.width, k.height / im.height); this.map = { s: s / this.d, x: (k.width - im.width * s) / 2 / this.d, y: (k.height - im.height * s) / 2 / this.d }; c.setTransform(s, 0, 0, s, this.map.x * this.d, this.map.y * this.d); c.drawImage(im, 0, 0); c.fillStyle = 'rgba(12,11,10,.44)'; c.fillRect(0, 0, im.width, im.height); for (const l of Object.values(this.store.leaves)) if (l.photo === id) hole(c, l); this.bg.cv = k; }
  /** その部品が、背景の写真のどこから来たか */
  spotOf(l) { const m = this.map; return m && l.photo === this.bg.id ? { x: m.x + (l.box[0] + l.box[2] / 2) * m.s, y: m.y + (l.box[1] + l.box[3] / 2) * m.s, size: Math.max(l.box[2], l.box[3]) * m.s } : null; }
  // ── 重ねる ──
  async fuse(a, b, r) {
    if (a.k !== r.a) [a, b] = [b, a]; const x = (a.position.x + b.position.x) / 2, y = Math.min(a.position.y, b.position.y) - 6; this.remove(a); this.remove(b); this.sound.fuse(); navigator.vibrate?.(20);
    for (let i = 0; i < 16; i++) { const t = Math.random() * 7, v = 2 + Math.random() * 5; this.bits.push({ x, y, vx: Math.cos(t) * v, vy: Math.sin(t) * v - 3, r: 3 + Math.random() * 5, l: 1 }); } const n = { k: r.k, a: a.n, b: b.n }, q = await this.add(n, x, y, { pop: true, v: { x: 0, y: -4 } }); this.on('make', { r, b: q, n }); return q;
  }
  split(b) { if (!b.n.a) return; const { x, y } = b.position, { a, b: c } = b.n; this.remove(b); this.sound.cut(); this.add(a, x - this.U * .5, y - 10, { v: { x: -3, y: -5 }, pop: true }); this.add(c, x + this.U * .5, y - 10, { v: { x: 3, y: -5 }, pop: true }); }
  mate(b) { let best = null, d = 1e9; for (const q of this.blocks) if (q !== b && combine(b.k, q.k)) { const v = Math.hypot(q.position.x - b.position.x, q.position.y - b.position.y); if (v < (q.size + b.size) * .4 && v < d) { d = v; best = q; } } return best; }
  hit(p) { let best = null, d = 1e9; const g = this.guide; for (const b of this.blocks) { const v = Math.hypot(b.position.x - p.x, b.position.y - p.y) * (g && (b.k === g.a || b.k === g.b) ? .5 : 1); if ((Vertices.contains(b.vertices, p) || v < 34) && v < d) { d = v; best = b; } } return best; }
  /** つかんでいる間、ほかの字は止めておく。下の字を抜いても、相手が落ちて逃げない */
  hold(b) { for (const q of this.blocks) if (q !== b && !q.held && (q.isSleeping || q.speed < 4)) { Sleeping.set(q, false); Body.setStatic(q, true); q.held = true; } }
  drop(b) { for (const q of this.blocks) if (q.held) { q.held = false; Body.setStatic(q, false); Sleeping.set(q, false); } b.collisionFilter.mask = 0xffffffff; Body.setPosition(b, { x: clamp(b.position.x, b.w / 2, this.W - b.w / 2), y: Math.min(b.position.y, this.floor - b.h / 2 - 2) }); }
  pos(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  down(e) { if (this.ptr || e.button) return; const p = this.pos(e), b = this.hit(p); this.touched = this.t; this.sound.wake(); if (!b) return; try { this.cv.setPointerCapture(e.pointerId); } catch { /* 合成の操作では失敗する */ } this.ptr = { id: e.pointerId, b, x: p.x, y: p.y, x0: p.x, y0: p.y, ox: b.position.x - p.x, oy: b.position.y - p.y, t: performance.now(), path: 0 }; b.collisionFilter.mask = 0; Sleeping.set(b, false); this.hold(b); const l = this.store.leaves[leafIds(b.n)[0]]; this.setPhoto(l.photo); this.kick(); }
  move(e) { const q = this.ptr; if (!q || q.id !== e.pointerId) return; const p = this.pos(e); q.path += Math.hypot(p.x - q.x, p.y - q.y); q.x = p.x; q.y = p.y; }
  up(e) { const q = this.ptr; if (!q || q.id !== e.pointerId) return; this.ptr = null; this.touched = this.t; if (q.path > 14) Body.setPosition(q.b, { x: q.x + q.ox, y: q.y + q.oy }); this.drop(q.b); const m = q.path > 14 && this.mate(q.b); if (m) this.fuse(q.b, m, combine(q.b.k, m.k)); else if (q.path < 10 && performance.now() - q.t < 450) this.on('tap', q.b); else this.on('moved'); this.kick(); }
  // ── 毎コマ ──
  kick() { this.awake = 90; if (!this.run && !document.hidden) { this.run = true; this.last = performance.now(); requestAnimationFrame(this.loop); } }
  stop() { this.run = false; }
  loop = ts => {
    if (!this.run) return; const n = Math.min(3, Math.max(1, Math.round((ts - this.last) / 16.7))); if (ts - this.last < 11) { requestAnimationFrame(this.loop); return; } this.last = ts; for (let i = 0; i < n; i++) this.step(); this.draw();
    const busy = this.ptr || this.guide || this.bits.length || this.bg.k < 1 || this.blocks.some(b => !b.isSleeping || b.pop < 1); this.awake = busy ? 60 : this.awake - 1; if (this.awake > 0) requestAnimationFrame(this.loop); else this.run = false;
  };
  step() {
    this.t += 1 / 60; const q = this.ptr; if (q) { this.hold(q.b); const b = q.b, vx = clamp((q.x + q.ox - b.position.x) * .32, -42, 42), vy = clamp((q.y + q.oy - b.position.y) * .32, -42, 42); Body.setVelocity(b, { x: vx, y: vy }); Body.setAngularVelocity(b, (0 - b.angle) * .12); const m = this.mate(b); if (m && Math.hypot(vx, vy) < 2.5 && q.path > 14) { q.near = (q.near || 0) + 1; if (q.near > 16) { this.ptr = null; this.drop(b); this.touched = this.t; this.fuse(b, m, combine(b.k, m.k)); } } else q.near = 0; }
    for (const b of this.blocks) if (!b.isSleeping && b !== this.ptr?.b) { const a = Math.atan2(Math.sin(b.angle), Math.cos(b.angle)); if (Math.abs(a) > .12) Body.setAngularVelocity(b, clamp(b.angularVelocity * .97 - a * .012, -.2, .2)); }
    Engine.update(this.engine, 1000 / 60); for (const b of this.blocks) { if (b.pop < 1) b.pop = Math.min(1, b.pop + .06); if (b.position.y > this.floor + 60 || !Number.isFinite(b.position.x)) { Body.setPosition(b, { x: this.W / 2, y: this.floor - 160 }); Body.setVelocity(b, { x: 0, y: 0 }); } }
    for (const p of this.bits) { p.x += p.vx; p.y += p.vy; p.vy += .25; p.l -= .025; } this.bits = this.bits.filter(p => p.l > 0); if (this.bg.k < 1) this.bg.k = Math.min(1, this.bg.k + .07);
  }
  draw() {
    const { c, d, W, H } = this; if (!W) return; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); const g = this.bg; if (g.old && g.k < 1) c.drawImage(g.old, 0, 0, W, this.floor + 40); if (g.cv) { c.globalAlpha = g.k; c.drawImage(g.cv, 0, 0, W, this.floor + 40); c.globalAlpha = 1; }
    const held = this.ptr?.b, order = held ? [...this.blocks.filter(b => b !== held), held] : this.blocks;
    for (const b of order) {
      const fit = held && b !== held && combine(b.k, held.k), sh = fit && !this.calm ? Math.sin(this.t * 40 + b.id) * 2 : 0, s = b.pop < 1 ? .5 + .5 * Math.sin(b.pop * Math.PI * .62) / Math.sin(Math.PI * .62) : 1, co = Math.cos(b.angle), si = Math.sin(b.angle), x = b.position.x - (b.off.x * co - b.off.y * si) + sh, y = b.position.y - (b.off.x * si + b.off.y * co), w = (b.w + b.m * 2) * s, h = (b.h + b.m * 2) * s, up = b === held ? 10 : 0;
      c.save(); c.translate(x, y - up); c.rotate(b.angle); if (up) { c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 22 * d; c.shadowOffsetY = 16 * d; } for (let i = 7; i > 0; i -= 2) { c.save(); c.rotate(-b.angle); c.translate(0, i); c.rotate(b.angle); c.drawImage(b.side, -w / 2, -h / 2, w, h); c.restore(); c.shadowColor = 'transparent'; }
      if (fit) { c.shadowColor = '#fff'; c.shadowBlur = 18 * d; } c.drawImage(b.face, -w / 2, -h / 2, w, h); c.restore();
    }
    for (const p of this.bits) { c.globalAlpha = Math.min(1, p.l * 2); c.fillStyle = '#fff'; c.fillRect(p.x, p.y, p.r, p.r); } c.globalAlpha = 1; this.ghost();
  }
  ghost() { // 重ねる指示のとき、指の動きを見せる
    const s = this.guide; if (!s || this.ptr || this.t - this.touched < 1.2) return; const a = this.find(s.a), b = a && this.find(s.b, a); if (!a || !b) return; const c = this.c, k = ((this.t - this.touched) % 2.6) / 2.6, e = clamp((k - .2) / .5, 0, 1), m = e * e * (3 - 2 * e), x = lerp(a.position.x, b.position.x, m), y = lerp(a.position.y, b.position.y, m) - Math.sin(m * Math.PI) * 26, al = Math.min(1, k * 8, (1 - k) * 6);
    c.save(); c.globalAlpha = al; c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round'; c.setLineDash([1, 13]); c.beginPath(); c.moveTo(a.position.x, a.position.y); c.quadraticCurveTo((a.position.x + b.position.x) / 2, Math.min(a.position.y, b.position.y) - 26, b.position.x, b.position.y); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(x, y, 17, 0, 7); c.fillStyle = '#d7000f'; c.fill(); c.lineWidth = 4; c.stroke(); c.restore();
  }
}
