import { Stage } from './stage.js';
import { Store, fresh, merge } from './store.js';
import { sound } from './sound.js';
import { trace } from './trace.js';
import { ORDERS, KINDS, ABOUT, MOODS, orderOf, pick, dress, bare, dice, REACH, choices, worldOf } from './orders.js';
import { countdown, timer as clock, dropper } from './drop.js';
import { nameOfWorld, gap, map } from './route.js';
import { PARTS, RECIPES, recipeOf, combine, leavesOf, needsFind } from './data.js';
import { joinable, missing, suggest } from './next.js';
import { canvas, leafIds, paint, compose } from './piece.js';
import { drawLabel, facts, jp } from './label.js';
import { PLACES, placeOf } from './places.js';
import { sunTimes } from './sky.js';

const $ = id => document.getElementById(id), store = new Store(), stage = new Stage($('stage'), store, sound), inClaude = !!window.claude?.use, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let S = fresh(), dropping = false, counted = '', chosen = '', peek = null, made = null, bye = '', later = '', skips = 0, want = '', printed = '', timer = 0, downloads = null, showing = null, toastT, ready = false;
const save = () => { if (!ready || !S.start) return; S.stage = stage.dump(); store.save(S); };
const el = (t, o = {}, ...kids) => { const n = Object.assign(document.createElement(t), o); n.append(...kids.filter(k => k != null)); return n; };
const btn = (text, on, cls = 'btn') => el('button', { type: 'button', className: cls, textContent: text, onclick: on });
const toast = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, 3200); };

// ── いまの条件 ──
function sun() { const n = new Date(), { rise, set } = sunTimes(n, placeOf(S.home)); if (!rise || !set) return 'day'; if (n < rise || n > +set + 40 * 6e4) return 'night'; return n > set - 75 * 6e4 ? 'dusk' : 'day'; }
const ctx = () => ({ mood: S.mood, min: S.min, where: S.where, sun: sun(), open: S.heavens.length > 0, log: S.log });
/** いまの指示。さいころの所は、出したときの目で埋める */
const cur = () => { const o = dress(orderOf(S.cur), S.roll); return o && S.fail ? { ...o, shot: '失敗したあとに残った物' } : o; };
const need = () => missing(S.goal, stage.keys());
/** 新しい指示を出す前に、前の指示の途中の印を消す */
const blank = () => { counted = chosen = ''; S.fail = S.via = false; };
const SIGNS = ['くつをぬいだら', 'お湯をわかしたら', 'カーテンを開けたら', '黄色い車を見たら', '歯をみがいたら', '冷蔵庫を開けたら', '犬とすれちがったら', 'エレベーターを待ったら'];

// ── 指示を決める ──
function choose() {
  const done = {}; for (const d of S.done) done[d.id] = 1; let o;
  if (want) { const c = ctx(), of = ORDERS.filter(x => x.k === want && !S.log[x.id]?.bad && x.id !== S.past[0]); o = pick(c, { past: S.past, done, want: [want] }); if (o?.k !== want) o = of.find(x => !S.past.includes(x.id)) || of[0]; } else o = pick(ctx(), { past: S.past, done, skips, want: S.past.length % 2 && !skips ? need() : [] });
  S.cur = o?.id || ''; S.roll = dice(); blank(); S.step = o ? '' : 'none'; if (o) S.past = [o.id, ...S.past].slice(0, 40); printed = ''; save();
}
const go = id => { S.cur = id; S.roll = dice(); dropping = false; blank(); S.step = ''; S.past = [id, ...S.past].slice(0, 40); skips = 0; want = ''; peek = made = null; bye = ''; later = joinKey(); printed = ''; closeAll(); save(); show(); };
function next() { dropping = false; S.step = ''; peek = made = null; bye = ''; skips = 0; choose(); show(); }
function another() {
  const o = orderOf(S.cur); if (o && !o.hunt) S.passed = [{ id: o.id, roll: S.roll }, ...S.passed.filter(x => x.id !== o.id)].slice(0, 3);
  sound.tear(); skips++; const s = $('slip'); s.classList.add('tear'); setTimeout(() => { s.classList.remove('tear'); choose(); show(); }, calm ? 20 : 290);
}

// ── 紙に出す ──
function slip({ tags = [], a = '', b = '', how = '', note = '', body = [], key = '' }) {
  const s = $('slip'), h = el('h1', {}, el('span', { textContent: a }), b ? el('span', { textContent: b }) : null), wide = $('paper').clientWidth - 33, base = Math.min(36, Math.max(24, innerWidth * .076)); clearInterval(timer); if (s.onclick) s.onclick = null;
  const long = Math.max(...[a, b].map(t => t.length).filter(n => n * base > wide && n * base * .8 <= wide), 0); if (long) h.style.fontSize = `${Math.floor(wide / long * 10) / 10}px`; // あと1〜2字で入る行は、少し縮めて1行にする
  s.replaceChildren(...[tags.length ? el('p', { className: 'tags' }, ...tags) : null, h, how ? el('p', { className: 'how', textContent: how }) : null, note ? el('p', { className: 'note', textContent: note }) : null, ...body].filter(Boolean)); $('paper').scrollTop = 0;
  if (key && printed !== key) { printed = key; $('live').textContent = a + b; if (!calm && S.mood !== '時間がない') type(h, a, b); } fit();
}
/** レシートのように印字する。動作の前で一息止める。紙を押せば、すぐ全部出る */
function type(h, a, b) {
  const [x, y] = h.children, set = (n, t, i) => n.replaceChildren(t.slice(0, i), el('span', { className: 'off', style: 'display:inline', textContent: t.slice(i) })); let i = 0, wait = 0; set(x, a, 0); if (y) set(y, b, 0);
  const end = () => { clearInterval(timer); x.textContent = a; if (y) y.textContent = b; $('slip').onclick = null; }; $('slip').onclick = end;
  timer = setInterval(() => { if (wait) { wait--; return; } i++; if (i <= a.length) { set(x, a, i); if (i === a.length) wait = 20; } else if (y && i <= a.length + b.length) set(y, b, i - a.length); else { end(); return; } if (i % 2) sound.print(); }, 45);
}
const tag = t => el('span', { textContent: t });
const toss = () => btn('迷い・悩みを捨てる', () => { sound.tap(); dropping = true; show(); }, 'link'), links = (...k) => { const l = el('div', { className: 'links' }, ...k); if (l.children.length > 3) l.classList.add('two'); return l; };
function fileBtn(text, cls, camera) { const i = el('input', { type: 'file', accept: 'image/*' }); if (camera) i.setAttribute('capture', 'environment'); i.setAttribute('aria-label', text); i.onchange = () => { const f = i.files[0]; i.value = ''; if (f) take(f); }; return el('label', { className: `btn ${cls}` }, text, i); }
const shots = () => el('div', { className: 'row' }, fileBtn('写真から選ぶ', '', false), fileBtn('撮る', 'red wide', true));

function show() {
  head(); $('app').dataset.view = ''; document.documentElement.classList.toggle('dim', S.mood === 'ねむる前' && !!S.start); const plain = f => { $('cond').hidden = !f; };
  if (!S.start) { plain(false); return welcome(); }
  stage.guide = null; if (made) { plain(false); return viewMade(); } if (S.step === 'after') { plain(false); return viewAfter(); } if (S.step === 'pass') { plain(false); return viewPass(); } if (S.step === 'veil') { plain(false); return viewVeil(); } if (S.step === 'fail') { plain(false); return viewFail(); } if (dropping) { plain(false); return drop.top(); } if (peek) { plain(false); return viewPeek(); }
  const j = joinNow(); if (j && joinKey(j) !== later) { plain(false); return viewJoin(j); }
  if (bye) { plain(false); return viewBye(); } if (S.step === 'shot') { plain(false); return viewShot(cur()); }
  if (!orderOf(S.cur) && S.step !== 'none') choose(); plain(true); $('c-mood').value = S.mood; $('c-min').value = S.min; $('c-where').value = S.where; if (S.step === 'none') return viewNone(); viewOrder(cur());
}
function welcome() {
  $('app').dataset.view = 'welcome';
  slip({ a: 'この紙の指示を、', b: '現実でやってください。', body: [
    el('ol', {}, el('li', { textContent: '指示が、1つずつ出ます。' }), el('li', { textContent: 'やったら、写真を1枚撮ります。' }), el('li', { textContent: '写真に指で字を書いて、くり抜きます。' }), el('li', { textContent: '字を重ねていくと、「天国」ができます。' }), el('li', { textContent: 'やった分だけ、いつもの世界から離れます。' })),
    el('p', { className: 'how', textContent: '最初に1つだけ。いま、どんな感じですか？' }), el('div', { className: 'moods' }, ...MOODS.map(m => btn(m, () => { sound.wake(); sound.tap(); S.start = Date.now(); S.mood = m; ready = true; choose(); show(); save(); })), btn('くじまかせ', () => { sound.wake(); S.start = Date.now(); ready = true; choose(); show(); save(); }))] });
}
function viewOrder(o) {
  const seen = new Set(S.past.slice(1).map(i => orderOf(i)?.kind)), t = [el('b', { textContent: o.kind }), tag(`${o.min}分`), ...(o.hunt ? [] : [tag(o.where), tag(o.body)]), S.past.length > 3 && !seen.has(o.kind) ? el('em', { textContent: 'はじめての種類' }) : null].filter(Boolean);
  const other = btn('べつの指示', another), min = +(`${o.text}${o.how}`.match(/(\d+)分(?!後|前)/)?.[1] || 0), did = () => { sound.tap(); S.step = 'shot'; save(); show(); }, jump = o.kind === 'ふみだす' && counted !== o.id, late = (h => h >= 22 || h < 7)(new Date().getHours()) && REACH.has(o.id);
  const main = jump ? btn('5つ数えて始める', async () => { sound.wake(); if (await countdown(sound)) { counted = o.id; show(); } }, 'btn red wide') : btn('やりました', did, 'btn red wide'), foot = links(jump ? btn('やりました', did, 'link') : null, min && min <= 30 ? btn(`${min}分はかる`, () => clock(min, sound, o.text), 'link') : null, btn('失敗しました', () => { sound.tap(); S.fail = true; S.step = 'fail'; save(); show(); }, 'link'), toss());
  const list = choices(o.id), decide = list.length ? el('div', { className: 'decide' }) : null, fill = () => decide.replaceChildren(...(chosen ? [el('p', { textContent: `では、「${chosen}」で。` }), btn('ほかの物に', roll, 'link')] : [btn('かわりに決めて', roll, 'btn')])), roll = () => { sound.print(); const l = list.filter(x => x !== chosen); chosen = l[Math.floor(dice() * l.length)]; fill(); decide.firstChild.tabIndex = -1; decide.firstChild.focus(); }; if (decide) fill();
  if (o.hunt) slip({ tags: t, a: o.a, b: o.b, how: `${o.how}例：${o.ex}`, key: o.id, body: [shots(), el('div', { className: 'links' }, btn('べつの指示', another, 'link'), toss())] });
  else slip({ tags: t, a: o.a, b: o.b, how: o.how, note: (late ? '夜おそい時間は、文だけ用意して、朝に送ってください。' : '') + o.note, key: o.id + S.roll, body: [decide, el('div', { className: 'row' }, other, main), foot].filter(Boolean) });
}
function viewShot(o) {
  slip({ tags: [tag(S.fail ? '失敗しました' : 'やりました')], a: `${o.shot}を、`, b: '1枚撮ってください。', how: `次に、その写真から「${o.k}」の字を取ります。写真そのものは、どこにも送信しません。`, note: /手紙|紙|画面|人|町/.test(o.shot + o.kind) ? '人の顔や、名前、番号が写らないようにしてください。' : '', body: [shots(), el('div', { className: 'links' }, btn('写真なしで、紙に書く', onPaper, 'link'), btn('撮らずに終わる', () => { S.step = 'after'; S.last = ''; save(); show(); }, 'link'), btn('もどる', () => { S.fail = false; S.step = ''; save(); show(); }, 'link'))] });
}
const nameOf = o => o.hunt ? (o.kind === '町の字' ? `「${o.k}」の字` : o.how.split('は、')[0]) : o.shot.split(/か、|や、|、|か(?=[^ぁ-ん])/)[0].replace(/や[^のにがをでたっ]+$/, '');
function viewAfter() {
  const o = S.cur ? cur() : orderOf(S.past[0]), l = store.leaves[S.last]; if (!o) { S.step = ''; return show(); }
  const input = l && el('input', { type: 'text', maxLength: 20, value: o.hunt || l.ink ? '' : nameOf(o), placeholder: o.hunt ? `例：${o.ex.split('、')[0]}` : '', autocomplete: 'off' }), field = l && el('label', { className: 'field' }, el('span', { textContent: `「${l.k}」を取った物の名前（ラベルにのります）` }), input);
  const end = how => { if (l) { l.name = input.value.trim() || nameOf(o); store.addLeaf(l); } const g = S.log[o.id] || {}; S.log[o.id] = { ...g, n: (g.n || 0) + 1, at: Date.now(), ...(how === 'good' ? { good: 1 } : {}), ...(how === 'bad' ? { bad: 1 } : {}) }; if (!o.hunt) S.done.push({ id: o.id, at: Date.now(), t: o.text, h: how, l: S.last, ...(S.fail ? { f: 1 } : {}) }); S.passed = S.passed.filter(x => x.id !== o.id); S.fail = false; sound.tap();
    if (how === 'bad') toast('合わなかったのは、指示のほうです。もう出しません。'); else if (o.hunt) toast('はい、ここまで。'); S.step = o.hunt || how === 'bad' ? '' : 'pass'; S.cur = ''; S.last = ''; skips = 0; want = ''; later = ''; if (S.mood === 'ねむる前') bye = 'sleep'; save(); show(); };
  slip(o.hunt ? { a: `「${o.k}」が取れました。`, how: 'これは、何ですか？', body: [field, el('div', { className: 'row' }, btn('決定', () => end(''), 'btn red'))] }
    : { tags: [tag(o.text)], a: 'どうでした？', body: [field, el('div', { className: 'row how3' }, btn('合わなかった', () => end('bad')), btn('ふつう', () => end('')), btn('よかった', () => end('good')))] });
}
/** やった分だけ、いつもの世界から離れる */
function viewPass() {
  const d = S.done.at(-1), n = gap(S.done); if (!d) { S.step = ''; return show(); } const next = () => { S.step = ''; save(); show(); };
  slip({ tags: [el('b', { textContent: S.via ? '選ばなかったほうの世界' : '通過しました' })], a: `「${nameOfWorld(d)}」に`, b: '入りました。', how: `いつもの世界との違いは、いま${n}個です。${n === 1 ? 'もう、いつもの世界とは、ちがう世界です。' : ''}`, key: `pass${d.at}`, body: [el('div', { className: 'row' }, btn('地図を見る', () => open('route')), btn('次へ', next, 'btn red wide')), el('div', { className: 'links' }, btn('次の1枚を伏せて、終わる', () => { bye = ''; dropping = false; skips = 0; peek = made = null; choose(); if (S.cur) { S.step = 'veil'; S.sign = SIGNS[Math.floor(dice() * SIGNS.length)]; } save(); show(); }, 'link'))] });
}
/** 次の指示を、伏せておく。通知はしない */
function viewVeil() { slip({ a: '次の1枚を、', b: '伏せておきました。', how: `つぎに、${S.sign}、めくってください。忘れても、かまいません。`, body: [btn('めくる', () => { sound.tear(); S.step = ''; printed = ''; save(); show(); }, 'veil')] }); }
/** 失敗も、同じだけ世界を動かす */
function viewFail() { slip({ a: '両手を上げて、', b: '「失敗しました！」と言ってください。', how: '失敗も、やった事に入ります。字も、同じように取れます。', body: [el('div', { className: 'row' }, btn('もどる', () => { S.fail = false; S.step = ''; save(); show(); }), btn('言いました', () => { sound.fuse(); S.step = 'shot'; save(); show(); }, 'btn red wide'))] }); }
const drop = dropper({ slip, el, btn, sound, quit: () => { dropping = false; show(); }, finish: w => { dropping = false; S.done.push({ id: 'z', at: Date.now(), w, h: '' }); S.step = 'pass'; save(); show(); } });
function viewNone() {
  const loose = S.min || S.where || S.mood; slip({ a: '今日は、', b: '指示なしです。', key: 'none' + Date.now(), how: 'やらないのも、よい一日です。気が向いたら、また開いてください。', body: [el('div', { className: 'row' }, btn('一覧から選ぶ', () => open('list')), btn('やっぱり出す', () => { if (skips < 4 && loose) { S.min = 0; S.where = ''; } next(); }, 'btn red'))] });
}
function viewBye() { slip({ a: 'おやすみなさい。', how: '今日の指示は、ここまでです。', body: [el('div', { className: 'row' }, btn('もう1つ出す', next))] }); }

// ── 重ねる ──
/** いま重ねられる2つ。めざす字に必要な字は、ほかの字に使わせない */
function joinNow() {
  const have = stage.keys(), n = joinable(S.goal, have); if (n) return n; const wantAll = [...leavesOf(S.goal)], spare = [...have].filter(k => { if (have.length > 9) return true; const i = wantAll.indexOf(k); if (i >= 0) { wantAll.splice(i, 1); return false; } return !(S.goal === '天国' && '天国'.includes(k)); });
  for (const [i, a] of spare.entries()) for (const b of spare.slice(i + 1)) { const r = combine(a, b); if (r && !S.made[r.k] && r.k !== '天国') return { type: 'join', a: r.a, b: r.b, k: r.k }; } return null;
}
const joinKey = (j = joinNow()) => (j ? j.k + stage.blocks.length : '');
function viewJoin(j) {
  stage.guide = j; stage.touched = stage.t; stage.kick(); const auto = () => { const a = stage.find(j.a), b = a && stage.find(j.b, a); if (a && b) stage.fuse(a, b, recipeOf(j.k)); };
  slip({ a: `「${j.a}」を、`, b: `「${j.b}」に重ねてください。`, how: '上の写真の前にある字を、指で動かします。', key: 'join' + joinKey(j), body: [el('div', { className: 'links' }, btn('指を使わずに重ねる', auto, 'link'), btn('先に、次の指示を出す', () => { later = joinKey(j); show(); }, 'link'))] });
}
const readOf = r => `${r.yomi}。${r.say}`;
function onMake({ r, n }) {
  peek = null; later = ''; const at = Date.now();
  if (r.k === '天国') { const mine = new Set(leafIds(n)), also = stage.blocks.filter(b => b.n !== n).flatMap(b => leafIds(b.n)).filter(i => !mine.has(i)).map(i => store.leaves[i]?.name).filter(Boolean); S.heavens.push({ k: '天国', n, at, no: S.heavens.length + 1, place: S.maker, also }); sound.done(); }
  else { if (!S.made[r.k]) S.since++; S.made[r.k] ||= { k: r.k, n, at, place: S.maker }; }
  if (r.k === S.goal) S.goal = r.k !== '天国' && S.since >= 3 ? '天国' : ''; if (r.k === '天国') { S.since = 0; } made = r; if (!S.goal) S.goal = suggest({ made: S.made, open: S.heavens.length > 0, have: r.k === '天国' ? stage.keys().filter(k => k !== '天国') : stage.keys(), dusk: sun() === 'dusk' }); save(); show();
}
function viewMade() {
  const r = made, f = r.k === '天国', x = f ? S.heavens.at(-1) : S.made[r.k];
  slip(f ? { tags: [tag(`第${x.no}号`)], a: '天国ができました。', how: `使った物は、${[...new Set(leafIds(x.n).map(i => store.leaves[i].name))].join('、')}。どれも、もとからこの世にありました。`, key: 'made' + x.at, body: [el('div', { className: 'row' }, btn('次の指示', clearHeaven), btn('ラベルを見る', () => label(x), 'btn red'))] }
    : { a: `「${r.k}」ができました。`, how: readOf(r), key: 'made' + r.k + stage.blocks.length, body: [el('div', { className: 'row' }, btn('ラベルを見る', () => label({ ...x, n: stage.find(r.k)?.n || x.n })), btn('次へ', () => { made = null; show(); }, 'btn red wide'))] });
}
function clearHeaven() { const b = stage.find('天国'); if (b) stage.remove(b); toast(S.heavens.length === 1 ? '天国は、棚に入れました。町の字も使えるようになりました。' : '天国は、棚に入れました。'); made = null; save(); show(); }

// ── 上の字を押したとき ──
function viewPeek() {
  const b = peek; if (!stage.blocks.includes(b)) { peek = null; return show(); } const r = recipeOf(b.k), l = leafIds(b.n).map(i => store.leaves[i]), one = !b.n.a && l[0], miss = one?.photo ? [...new Set(need())].filter(k => k !== b.k && PARTS.get(k)?.way === 'trace')[0] : '', shut = () => { peek = null; show(); };
  slip({ a: `「${b.k}」`, how: r ? `${readOf(r)}使った物は、${[...new Set(l.map(v => v.name))].join('、')}。` : `${l[0].name || 'もとの物'}から取りました。${jp(l[0].at)}。`, body: [el('div', { className: 'row' }, btn('もどる', shut), r ? btn('ラベルを見る', () => label({ k: b.k, n: b.n, at: S.made[b.k]?.at || Date.now(), place: S.maker }), 'btn red') : miss ? btn(`同じ写真から「${miss}」も取る`, () => again(l[0], miss), 'btn red wide') : null), el('div', { className: 'links' }, r ? btn('2つに分ける', () => { peek = null; stage.split(b); later = 'x'; setTimeout(() => { later = joinKey(); save(); show(); }, 120); }, 'link') : null, btn('この字を片づける', () => { stage.remove(b); peek = null; save(); show(); }, 'link'))] });
}
async function again(l, k) { const im = await store.photo(l.photo).then(b => b && load(b)).catch(() => null); if (!im) { toast('もとの写真が、この端末にありません。'); return; } peek = null; S.cur = `m${k}`; S.past = [S.cur, ...S.past]; await write(im, PARTS.get(k), l.photo); }

// ── 写真 → 字 ──
async function load(blob) { let im = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => null); if (!im) { const u = URL.createObjectURL(blob); im = new Image(); im.src = u; await im.decode(); setTimeout(() => URL.revokeObjectURL(u), 1000); } const w = im.width || im.naturalWidth, h = im.height || im.naturalHeight, s = Math.min(1, 1000 / Math.max(w, h)), k = canvas(w * s, h * s); k.getContext('2d').drawImage(im, 0, 0, k.width, k.height); return k; }
async function take(file) { sound.wake(); let im; try { im = await load(file); } catch { toast('この写真は開けませんでした。べつの写真を選んでください。'); return; } const o = cur(); if (o) await write(im, PARTS.get(o.k), ''); }
function onPaper() { const o = orderOf(S.cur), k = canvas(900, 900), c = k.getContext('2d'); c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, 900, 900); c.strokeStyle = '#dfe6ee'; c.lineWidth = 2; for (let i = 90; i < 900; i += 90) { c.beginPath(); c.moveTo(0, i); c.lineTo(900, i); c.stroke(); } write(k, PARTS.get(o.k), null); }
/** photoId: '' なら新しい写真として残す。null なら写真ではなく紙 */
async function write(im, part, photoId) {
  const o = cur(), cut = await trace(im, part, { sound, paper: photoId === null, tip: o?.hunt ? part.tip : `大きく書いてください。線の形に、くり抜かれます。` }); if (!cut) return show(); sound.cut(); const id = `L${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; let photo = photoId || '';
  if (photoId === '') { photo = `P${id.slice(1)}`; const b = await new Promise(f => im.toBlob(f, 'image/jpeg', .82)); await store.addPhoto(photo, b); }
  store.addLeaf({ id, k: part.k, name: nameOf(o), at: Date.now(), photo, order: o.id, ...cut }); S.last = id; S.step = 'after'; if (photo) { S.photo = photo; if (stage.bg.id === photo) stage.bgFit(); else await stage.setPhoto(photo); } show(); const s = photo && stage.spotOf(store.leaves[id]); await stage.add({ id }, s ? s.x : stage.W / 2, s ? Math.min(s.y, stage.floor - 90) : 80, { pop: true }); save();
}

// ── 上の帯 ──
function head() {
  const on = !!S.start; $('top').hidden = !on; $('carton').hidden = !!stage.bg.cv; if (!on) return; const r = recipeOf(S.goal), have = [...stage.keys()], got = []; const walk = (k, top) => { if (!top) { const i = have.indexOf(k); if (i >= 0) { have.splice(i, 1); got.push([k, 1]); return; } } const q = recipeOf(k); if (q) { const p = k === '天国' ? [q.b, q.a] : [q.a, q.b]; walk(p[0]); walk(p[1]); } else got.push([k, 0]); }; walk(r.k, true);
  $('g-name').replaceChildren(el('small', { textContent: 'めざす字' }), r.k); $('g-name').onclick = () => open('shelf'); $('g-name').setAttribute('aria-label', `めざす字は「${r.k}」。変えるときは、ここを押します。`);
  $('g-need').replaceChildren(...got.map(([k, ok]) => { const b = btn(k, () => { if (ok) { toast(`「${k}」は、もう取れています。`); return; } want = k; S.step = ''; later = joinKey(); peek = made = null; bye = ''; skips = 0; choose(); show(); toast(`「${k}」が取れる指示にしました。`); }, ok ? 'got' : ''); b.setAttribute('aria-label', ok ? `${k}は取れています` : `${k}はまだです。押すと、${k}が取れる指示が出ます`); return b; }));
}

// ── 一覧・棚・ラベル・設定 ──
const closeAll = () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); };
let kind = 'すべて';
function list() {
  const c = ctx(), good = ORDERS.filter(o => S.log[o.id]?.good), bad = ORDERS.filter(o => S.log[o.id]?.bad), on = o => !S.log[o.id]?.bad && (o.kind !== '町の字' || c.open);
  $('l-kinds').replaceChildren(...['すべて', ...KINDS.filter(k => k !== '町の字' || c.open)].map(k => { const b = btn(k, () => { kind = k; list(); }, ''); b.setAttribute('aria-pressed', k === kind); return b; }));
  const item = o => { const b = btn('', () => go(o.id), 'item'); b.append(el('b', { textContent: bare(o) }), el('span', { textContent: o.hunt ? `例：${o.ex}` : `${o.min}分・${o.where}・${o.body}${S.log[o.id]?.n ? `・${S.log[o.id].n}回やりました` : ''}` }), el('i', { textContent: o.k })); return b; }, group = (t, l) => (l.length ? [el('h3', { textContent: t }), ABOUT[t] ? el('p', { className: 'small', textContent: ABOUT[t] }) : null, ...l.map(item)].filter(Boolean) : []);
  $('l-items').replaceChildren(...(kind === 'すべて' ? group('あなたに効いたこと', good) : []), ...KINDS.filter(k => kind === 'すべて' || k === kind).flatMap(k => group(k, ORDERS.filter(o => o.kind === k && on(o)))), ...(kind === 'すべて' && bad.length ? [el('h3', { textContent: 'もう出さない指示' }), ...bad.map(o => { const b = btn('', () => { delete S.log[o.id].bad; save(); list(); }, 'item'); b.append(el('b', { textContent: bare(o) }), el('span', { textContent: '押すと、また出るようになります' })); return b; })] : []));
}
function tile(x, w) { const m = compose(x.n, store.leaves), k = canvas(w ? 640 : 220, w ? 340 : 220), s = Math.min((k.width - 30) / m.w, (k.height - 30) / m.h), b = btn('', () => label(x), `tile${w ? ' w' : ''}`); stage.ready(x.n).then(() => paint(k.getContext('2d'), x.n, store.leaves, stage.images, (k.width - m.w * s) / 2, (k.height - m.h * s) / 2, s)); b.append(k, el('span', { textContent: x.no ? `天国 第${x.no}号　${jp(x.at)}` : x.k })); b.setAttribute('aria-label', `${x.k}${x.no ? `第${x.no}号` : ''}のラベルを見る`); return b; }
function shelf() {
  const ok = x => leafIds(x.n).every(i => store.leaves[i]), H = S.heavens.filter(ok).reverse(), M = Object.values(S.made).filter(ok).sort((a, b) => b.at - a.at), open = S.heavens.length > 0, have = stage.keys(), left = RECIPES.filter(r => !S.made[r.k] && (open || !needsFind(r.k))).map((r, i) => [missing(r.k, have).length + i * .01, r]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const row = r => { const b = btn('', () => { S.goal = r.k; later = ''; closeAll(); save(); show(); toast(`めざす字を「${r.k}」にしました。`); }, 'goal'), f = missing(r.k, have); b.append(el('b', { textContent: r.k }), el('span', { textContent: `${r.a}と${r.b}${f.length ? `（あと ${f.join('・')}）` : '（いま作れます）'}${r.k === S.goal ? '　←いまめざす字' : ''}` })); return b; };
  $('sh').replaceChildren(...[H.length || M.length ? el('div', { className: 'tiles' }, ...H.map(x => tile(x, true)), ...M.map(x => tile(x))) : el('p', { textContent: 'できた字が、ここに並びます。まだありません。' }), el('h3', { textContent: 'めざす字を変える' }), el('p', { className: 'small', textContent: open ? '押すと、その字に要る部品が上に出ます。' : '天国が1つできると、「門」「雨」「鳥」など、町に印刷された字も使えるようになります。' }), el('div', {}, row({ k: '天国', a: '国', b: '天' }), ...left.map(row))]);
}
function route() {
  const rows = S.done.map(d => ({ ...d, name: nameOfWorld(d) })).reverse(), two = v => String(v).padStart(2, '0'), day = t => { const j = new Date(t); return `${j.getMonth() + 1}/${j.getDate()} ${two(j.getHours())}:${two(j.getMinutes())}`; }, line = (a, b) => el('tr', {}, el('th', { textContent: a, scope: 'row' }), el('td', { textContent: b }));
  const left = S.passed.filter(x => orderOf(x.id) && !S.log[x.id]?.bad);
  $('rt').replaceChildren(map(S.done, left.length), el('table', { className: 'slipbox' }, el('tbody', {}, line('お荷物', 'あなた'), line('出荷元', `いつもの世界（${jp(S.start)}）`), line('お届け先', 'いちばんいい世界'), line('違い', `${gap(S.done)}個`), line('返品', 'できません。やった事は残ります。'))),
    ...(left.length ? [el('h3', { textContent: '選ばなかったほう' }), el('p', { className: 'small', textContent: 'いまからでも、行けます。' }), ...left.map(x => { const o = dress(orderOf(x.id), x.roll), b = btn('', () => { go(x.id); S.roll = x.roll; S.via = true; save(); show(); }, 'other'); b.append(el('span', { textContent: worldOf(o.text) }), el('b', { textContent: 'こちらへ行く' })); return b; })] : []),
    el('h3', { textContent: '通ってきた世界' }), rows.length ? el('ol', { className: 'log' }, ...rows.slice(0, 200).map(d => { const im = d.l && store.leaves[d.l], li = el('li', {}, el('time', { textContent: day(d.at) }), el('span', { textContent: d.h === 'bad' ? `${d.name}（引き返しました）` : d.name }), im ? el('img', { src: im.img, alt: `「${im.k}」を取った写真` }) : null); if (d.h === 'bad') li.className = 'bad'; return li; })) : el('p', { textContent: 'まだ、いつもの世界にいます。指示を1つやると、ここに出ます。' }));
}
let labelX = null;
async function label(x) { labelX = x; if (!$('d-label').open) $('d-label').showModal(); $('lb-maker').value = x.place || S.maker; $('lb-note').textContent = ''; const can = !inClaude && !!navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] }); $('lb-share').hidden = !can; $('lb-save').hidden = inClaude && !downloads; if ($('lb-save').hidden) $('lb-note').textContent = '画像を長押しすると、保存できます。'; $('label').setAttribute('aria-label', facts(x, store.leaves).map(r => r.join('：')).join('、')); await drawLabel($('label'), x, stage); }
$('lb-maker').onchange = () => { const v = $('lb-maker').value.trim() || 'この世'; S.maker = v; labelX.place = v; const h = S.heavens.find(q => q.at === labelX.at) || (S.made[labelX.k]?.at === labelX.at ? S.made[labelX.k] : null); if (h) h.place = v; save(); label(labelX); };
const imageFile = async () => new File([await new Promise((f, g) => $('label').toBlob(b => (b ? f(b) : g(new Error('画像にできません'))), 'image/jpeg', .92))], `label-${Date.now()}.jpg`, { type: 'image/jpeg' });
$('lb-save').onclick = async () => { const f = await imageFile(); if (inClaude) { try { await downloads.save({ filename: f.name, data: f }); $('lb-note').textContent = '保存しました。'; } catch { $('lb-note').textContent = '保存は、とりやめになりました。'; } return; } const a = el('a', { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('lb-share').onclick = async () => { navigator.share({ files: [await imageFile()] }).catch(() => {}); };
function settings() { $('o-sound').checked = S.sound; $('o-home').value = S.home; $('o-ask').hidden = true; $('o-reset').textContent = '最初からやり直す'; $('o-reset').dataset.sure = ''; $('o-where').textContent = `写真は送信しません。この端末の中だけに置きます。${store.cloud ? 'くり抜いた字の控えと記録だけ、あなた専用の保管場所にも置くので、ほかの端末でも続きができます。写真は、ほかの端末には移りません。' : 'くり抜いた字と記録も、この端末の中だけです。'}${store.kept ? '' : 'いまの開き方では、端末に残せません。閉じると消えます。'}`; }
function open(n) { sound.tap(); if (n === 'list') list(); if (n === 'shelf') shelf(); if (n === 'route') route(); if (n === 'set') settings(); const d = $(`d-${n}`); if (!d.open) d.showModal(); d.scrollTop = 0; }

// ── 動かす ──
function fit() { const p = $('paper').getBoundingClientRect(), c = $('stage').getBoundingClientRect(); stage.resize(p.left > c.left + 40 ? c.height - 6 : Math.max(120, p.top - c.top)); }
stage.on = (t, v) => { if (t === 'make') onMake(v); if (t === 'tap' && !['after', 'pass', 'veil', 'fail'].includes(S.step) && !made && !dropping) { peek = v; show(); } if (t === 'moved') save(); if (t === 'full') { toast('いっぱいなので、古い字を1つ片づけました。'); save(); } };
stage.spare = b => { const w = [...leavesOf(S.goal)]; return !w.includes(b.k) && !(S.goal === '天国' && '天国'.includes(b.k)); };
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => open(b.dataset.open);
for (const d of document.querySelectorAll('dialog')) { d.querySelector('.x').onclick = () => d.close(); d.addEventListener('click', e => { if (e.target === d) d.close(); }); }
$('c-mood').append(el('option', { value: '', textContent: 'くじまかせ' }), ...MOODS.map(m => el('option', { textContent: m }))); $('o-home').append(...PLACES.map(p => el('option', { textContent: p.name })));
const cond = () => { S.mood = $('c-mood').value; S.min = +$('c-min').value; S.where = $('c-where').value; skips = 0; S.step = ''; const o = orderOf(S.cur); want = ''; sound.tear(); dropping = false; if (o) S.past = S.past.slice(1); choose(); show(); }; for (const i of ['c-mood', 'c-min', 'c-where']) $(i).onchange = cond; $('cond').onsubmit = e => e.preventDefault();
$('o-sound').onchange = e => { S.sound = sound.on = e.target.checked; sound.tap(); save(); }; $('o-home').onchange = e => { S.home = e.target.value; save(); };
$('o-reset').onclick = async e => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '本当に、全部消す'; $('o-ask').hidden = false; return; } ready = false; await stage.load([]); await store.wipe(); S = fresh(); stage.images.clear(); stage.bg = { id: '', cv: null, old: null, k: 1 }; peek = made = null; dropping = false; counted = ''; bye = later = want = ''; skips = 0; store.save(S); closeAll(); show(); stage.kick(); };
new ResizeObserver(fit).observe($('paper')); addEventListener('resize', fit);
addEventListener('pagehide', () => { save(); store.flush(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); store.flush(); stage.stop(); } else stage.kick(); });

async function start(s) { S = s; if (!PLACES.some(p => p.name === S.home)) S.home = '東京'; if (S.goal !== '天国' && !recipeOf(S.goal)) S.goal = '天国'; sound.on = S.sound; ready = false; fit(); if (S.photo) await stage.setPhoto(S.photo); await stage.load(S.stage); if (S.step === 'after' && S.last && !store.leaves[S.last]) S.step = ''; ready = !!S.start; peek = made = null; show(); }
(async () => {
  await start(await store.open()); document.documentElement.dataset.ready = 1;
  store.connect(() => { if (ready) S.stage = stage.dump(); return S; }, m => { if (JSON.stringify(m.stage) !== JSON.stringify(S.stage) || m.at !== S.at || !S.start) start(m); }); if (inClaude) Promise.resolve(window.claude.use('downloads')).then(x => { downloads = x; }).catch(() => {});
  if (!inClaude && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
if (location.hostname === 'localhost') window.T = { drop, stage, store, get S() { return S; }, show, go };
