import { skyAt, Scene, EVENTS, drawBoat } from './scene.js';
import { drawSprite, dyer, HEIGHT } from './sprites.js';
import { palette, sunTimes, moonName, nextMoon } from './sky.js';
import { PLACES, placeOf } from './places.js';
import { kouOf, todaysEvent, upcoming } from './koyomi.js';
import { KINDS, kindOf, guessKind, WHO, whoName, LOVES, pick, minLabel, placeLabel } from './invites.js';
import { insight, letterFor } from './insight.js';
import { Store, newId } from './store.js';
import { SOUNDS, toggle, stopAll, isOn, bell } from './sound.js';
import { momentScene, makePostcard } from './postcard.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const on = (el, type, fn) => el.addEventListener(type, fn);
const click = (root, sel, fn) => on(root, 'click', e => { const b = e.target.closest(sel); if (b && root.contains(b)) fn(b, e); });
const hm = d => d ? `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : 'なし';
const hmJ = d => d ? (t => `${t.getUTCHours()}:${String(t.getUTCMinutes()).padStart(2, '0')}`)(new Date(+d + 9 * 3600000)) : 'なし'; // 空は日本の空なので、日の出入りは日本時間
const WEEK = '日月火水木金土';
const md = d => `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const inClaude = !!window.claude?.use;

const store = new Store();
const VIEWS = ['shima', 'sasoi', 'hitoiki', 'ashiato'];
let view = '', scene, moments = [], isles = [], place, sky, queue = [], turn = 0, installEvent = null, downloads = null;
let letter = null; // きょうの便り
const filter = { min: 0, energy: null, who: 0, place: '', kind: '' };
const find = { q: '', kind: '' };

// ───────── 設定（1文書） ─────────
const DEFAULTS = { id: 'prefs', type: 'prefs', region: '東京', loves: [], started: 0, saved: [], done: {}, letter: '' };
const prefs = () => ({ ...DEFAULTS, ...(store.get('prefs') || {}) });
const setPrefs = p => store.put({ ...prefs(), ...p });

// ───────── 絵の部品 ─────────
const noon = palette({ alt: 40, ha: 0 }), noonDye = dyer(noon), pics = {};
function pic(kind) { // 島に建つものを、そのまま印に使う
  if (pics[kind]) return pics[kind];
  const c = document.createElement('canvas'); c.width = c.height = 180; const g = c.getContext('2d'), s = Math.min(2.5, 150 / (HEIGHT[kind] + 10));
  if (kind === 'boat') { drawBoat(g, 90, 118, 2.4, 0, noonDye, noon); return pics.boat = c.toDataURL(); }
  g.translate(90, kind === 'give' ? 118 : 162 - (62 - HEIGHT[kind]) * 0.35); g.scale(s, s); drawSprite(g, kind, { env: noon, c: noonDye, seed: { taste: 4, people: 2 }[kind] || 7, t: 1, month: 5 });
  return pics[kind] = c.toDataURL();
}
const img = kind => `<img class="pic" alt="" src="${pic(kind)}">`;
const icon = (n, label) => `<svg${label ? ` role="img" aria-label="${label}"` : ' aria-hidden="true"'}><use href="#i-${n}"/></svg>`;
const chip = (id, name, onNow) => `<button type="button" data-id="${id}" aria-pressed="${!!onNow}">${name}</button>`;

// ───────── 空と島 ─────────
function refreshSky() {
  const now = new Date(); place = placeOf(prefs().region); sky = skyAt(now, place);
  document.documentElement.classList.toggle('night', sky.env.night);
  document.querySelector('meta[name=theme-color]').content = sky.env.top;
  scene.set({ sky });
  const k = kouOf(now), { rise, set } = sunTimes(now, place), next = rise && now < rise ? ['日の出', rise] : set && now < set ? ['日の入り', set] : null;
  $('k-sekki').textContent = `${k.sekki} ${k.part}`; $('k-name').textContent = k.name; $('k-yomi').textContent = k.yomi;
  $('sunline').textContent = next ? `${next[0]}\n${hmJ(next[1])}` : `今夜は\n${moonName(sky.moon.elongation)}`;
}
function refreshIsles(focus) {
  moments = store.moments(); const p = prefs(), map = new Map(), now = new Date();
  if (p.loves.length) isles = [{ key: 'start', label: 'はじまりの島', note: '好きなもの', month: new Date(p.started || now).getMonth() + 1, items: p.loves.map((l, i) => ({ id: 'love-' + i, kind: l.kind, text: l.text })) }]; else isles = [];
  for (const m of moments) { const d = new Date(m.at), key = `${d.getFullYear()}-${d.getMonth() + 1}`; if (!map.has(key)) map.set(key, []); map.get(key).push(m); }
  const cur = `${now.getFullYear()}-${now.getMonth() + 1}`; if (!map.has(cur)) map.set(cur, []);
  [...map].map(([key, items]) => ({ key, items, y: +key.split('-')[0], month: +key.split('-')[1] })).sort((a, b) => a.y - b.y || a.month - b.month)
    .forEach(o => isles.push({ ...o, label: `${o.y !== now.getFullYear() ? o.y + '年' : ''}${o.month}月の島`, note: o.items.length ? `${o.items.length}つ` : 'これから育つ' }));
  scene.set({ isles, total: moments.length });
  if (focus != null) scene.goto(focus < 0 ? isles.length + focus : focus, true); else showIsle(scene.goal);
}
function showIsle(i) {
  const o = isles[i]; if (!o) return;
  $('isle-name').innerHTML = `${esc(o.label)}<small>${esc(o.note)}</small>`; $('prev').disabled = i === 0; $('next').disabled = i === isles.length - 1;
  const names = [...new Set(o.items.map(m => kindOf(m.kind).thing))];
  $('world').setAttribute('aria-label', `海にうかぶ${o.label}。${names.length ? names.join('、') + 'が見える。' : 'まだ松が一本だけ。'}`);
}
/** 紙に隠れない範囲に、島をおさめる */
function fit(jump) {
  const H = innerHeight; let top = 0, bottom = H * 0.6;
  if (view === 'welcome' && H > 480) { top = document.querySelector('#v-welcome .over').getBoundingClientRect().bottom; bottom = $('w-panel').getBoundingClientRect().top - 26; }
  else if (view === 'hitoiki') { bottom = document.body.classList.contains('run') ? H * 0.68 : $('h-panel').getBoundingClientRect().top - 24; top = bottom - 300; }
  else if (H <= 480) { top = 0; bottom = H - 96; }
  else { if (!$('foot').offsetHeight) return; top = $('kou').getBoundingClientRect().bottom; bottom = $('foot').getBoundingClientRect().top - 12; }
  scene.fit(top, bottom, jump);
}

// ───────── 画面の切り替え ─────────
function show(name) {
  if (view === name) return;
  if (view === 'hitoiki' && breath.on) breath.stop(false);
  view = name; ['welcome', ...VIEWS].forEach(v => $('v-' + v).hidden = v !== name); $('tabs').hidden = name === 'welcome';
  document.querySelectorAll('#tabs a').forEach(a => a.hash === '#' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scene.set({ active: name !== 'sasoi' && name !== 'ashiato' });
  if (name === 'shima') renderNow(); if (name === 'sasoi') renderSasoi(); if (name === 'ashiato') renderAshiato(); if (name === 'hitoiki') renderHitoiki();
  if (VIEWS.includes(name)) fit(); $('v-' + name).scrollTop = 0;
}
const route = () => { if (view !== 'welcome') show(VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'shima'); };

// ───────── 誘い ─────────
const recentKinds = () => moments.slice(-12).map(m => m.kind);
const doneToday = () => (prefs().done.day === dayKey(new Date()) ? prefs().done.ids || [] : []);
function buildQueue() {
  const now = new Date(), { set } = sunTimes(now, place), list = [], done = doneToday();
  const left = set ? Math.round((set - now) / 60000) : 999;
  if (left <= 75 && left > -12) list.push({ id: 'sunset', kind: 'nature', min: 15, place: 'io', live: true, title: left > 0 ? `日の入りまで、あと${left}分` : 'いま、夕焼けの時間', body: '西の空が見える場所へ。窓でも、屋上でも、橋の上でも。' });
  const ev = todaysEvent(now); if (ev) list.push(ev);
  queue = [...list, ...pick(now, { loves: prefs().loves.map(l => l.kind), recent: recentKinds() })].filter(v => !done.includes(v.id)); turn = 0;
}
const metaOf = v => v.live ? 'いまだけ' : v.today ? '今日だけ' : `${minLabel(v.min)}　${placeLabel(v.place)}${v.who === 2 ? '　だれかと' : ''}`;
const isSaved = v => prefs().saved.some(s => s.title === v.title);
const actions = v => `<div class="act"><button class="main" type="button" data-do="${esc(v.id)}">やってみた</button>`;
const keepBtn = v => `<button class="sub keep" type="button" data-keep="${esc(v.id)}" aria-pressed="${isSaved(v)}" aria-label="とっておく">${icon('keep')}</button>`;
function renderNow() {
  if (letter && !letter.later) {
    $('now').innerHTML = `${img('boat')}<div><h2>便りの舟が着いています</h2><p>いつかのあなたが残した「ここ天国」を、一つ運んできました。</p></div><div class="act"><button class="main" type="button" data-letter="get">受けとる</button><button class="sub" type="button" data-letter="later">あとで</button></div>`; return fit();
  }
  if (!queue.length) buildQueue(); const v = queue[turn % queue.length]; if (!v) return;
  $('now').innerHTML = `${img(v.kind)}<div><h2>${esc(v.title)}</h2><p>${esc(v.body)}</p></div>${actions(v)}<button class="sub" type="button" data-next>ほかの誘い</button>${keepBtn(v)}</div>`;
  fit();
}
let shown = [];
function renderSasoi(keep) {
  const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, n]) => `<button type="button" data-f="${key}" data-v="${v ?? ''}" aria-pressed="${filter[key] === v}">${n}</button>`).join('')}</div>`;
  $('filters').innerHTML = [['時間', seg('min', [[0, 'すべて'], [5, '5分'], [30, '30分'], [120, '2時間']])], ['元気', seg('energy', [[null, 'すべて'], [0, 'へとへと'], [1, 'ふつう']])],
    ['だれと', seg('who', [[0, 'すべて'], [1, 'ひとり'], [2, 'だれかと']])], ['場所', seg('place', [['', 'すべて'], ['i', '家で'], ['o', '外へ']])]].map(([n, s]) => `<div class="row"><span>${n}</span>${s}</div>`).join('')
    + `<div class="chips scrollx" role="group" aria-label="種類">${chip('', 'すべて', !filter.kind)}${KINDS.map(k => chip(k.id, k.name, filter.kind === k.id)).join('')}</div>`;
  if (!keep) { const now = new Date(), ev = todaysEvent(now), done = doneToday(); shown = pick(now, { filter, loves: prefs().loves.map(l => l.kind), recent: recentKinds() }).filter(v => (!filter.kind || v.kind === filter.kind) && !done.includes(v.id)).slice(0, 5); if (ev && !done.includes(ev.id) && (!filter.kind || ev.kind === filter.kind) && filter.energy !== 0) shown.unshift(ev); }
  $('invites').innerHTML = shown.map(v => `<article class="item">${img(v.kind)}<div><h3>${esc(v.title)}</h3><p>${esc(v.body)}</p><p class="meta">${metaOf(v)}</p></div>${actions(v)}${keepBtn(v)}</div></article>`).join('')
    || '<p class="note">この条件に合う誘いは、いまの時刻にはありません。条件を一つゆるめてみてください。</p>';
  $('care').hidden = filter.energy !== 0; $('shuffle').hidden = shown.length < 5;
  const saved = prefs().saved;
  $('saved').innerHTML = saved.map((s, i) => `<article class="item">${img(s.kind)}<div><h3>${esc(s.title)}</h3>${s.body ? `<p>${esc(s.body)}</p>` : ''}</div><div class="act"><button class="main" type="button" data-saved="${i}">やってみた</button><button class="sub" type="button" data-drop="${i}">はずす</button></div></article>`).join('');
}
const byId = id => queue.find(v => v.id === id) || shown.find(v => v.id === id);
async function keepInvite(v) {
  const s = prefs().saved, has = isSaved(v);
  await setPrefs({ saved: has ? s.filter(x => x.title !== v.title) : [{ title: v.title, body: v.body, kind: v.kind }, ...s] });
  toast(has ? 'とっておきから、はずしました' : 'とっておきに置きました');
}

// ───────── 残す ─────────
let draft = null;
const blank = () => ({ id: null, text: '', kind: 'small', auto: true, who: [], level: 2, at: null, photo: null, blob: null, from: null });
const localISO = d => new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
function openCap(init = {}) {
  draft = { ...blank(), ...init };
  $('c-title').textContent = draft.id ? 'なおす' : 'ここ天国！'; $('c-save').textContent = draft.id ? 'なおす' : '島に残す';
  $('c-from').hidden = !draft.from; $('c-from').textContent = draft.from ? `「${draft.from.title}」をやってみた` : '';
  $('c-text').placeholder = draft.from ? 'どうだった？ ひとことで' : '何があった？ ひとことで'; $('c-text').value = draft.text;
  $('c-at').value = localISO(new Date(draft.at || Date.now())); $('c-at').max = localISO(new Date()); $('c-photo').value = '';
  renderCap(); showPhoto(); if (!$('d-cap').open) $('d-cap').showModal();
}
function renderCap() {
  $('c-kinds').innerHTML = KINDS.map(k => `<button type="button" data-id="${k.id}" aria-pressed="${draft.kind === k.id}"><img alt="" src="${pic(k.id)}">${k.short || k.name}</button>`).join('');
  $('c-who').innerHTML = WHO.map(([id, n]) => chip(id, n, draft.who.includes(id))).join('');
  $('c-level').innerHTML = [[1, 'ほんのり'], [2, 'しみじみ'], [3, '極楽']].map(([v, n]) => chip(v, n, draft.level === v)).join('');
}
async function showPhoto() {
  const src = draft.blob ? URL.createObjectURL(draft.blob) : draft.photo ? await store.photoURL(draft) : null;
  $('c-prev').hidden = !src; $('c-photo-l').hidden = !!src; if (src) $('c-prev').querySelector('img').src = src;
}
async function shrink(file, max = 1400) {
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), s = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return new Promise((ok, ng) => c.toBlob(x => x ? ok(x) : ng(new Error('photo')), 'image/jpeg', 0.84));
}
async function saveCap() {
  const d = draft; if (!d) return; draft = null;
  const text = $('c-text').value.trim() || d.from?.title || kindOf(d.kind).name, isNew = !d.id, at = d.at ?? Date.now();
  const old = d.id ? store.get(d.id) : {};
  const m = { ...old, id: d.id || newId('m'), type: 'moment', text, kind: d.kind, who: d.who, level: d.level, at, photo: d.photo };
  if (d.blob) { m.photo = await store.addPhoto(d.blob); delete m.asset; } if (!m.photo) { delete m.asset; m.photo = null; }
  await store.put(m); $('d-cap').close();
  if (d.from) { await setPrefs({ done: { day: dayKey(new Date()), ids: [...doneToday(), d.from.id] }, saved: prefs().saved.filter(s => s.title !== d.from.title) }); queue = queue.filter(v => v.id !== d.from.id); }
  const before = moments.length; refreshIsles();
  if (!isNew) { rerender(); toast('なおしました'); return; }
  const at2 = new Date(m.at), i = isles.findIndex(o => o.key === `${at2.getFullYear()}-${at2.getMonth() + 1}`);
  location.hash = 'shima'; show('shima'); renderNow(); scene.goto(i); scene.grow(m.id); bell(true);
  const ev = EVENTS.find(e => before < e.at && moments.length >= e.at);
  toast(ev ? `${moments.length}個目。${ev.name}ようになりました` : `「${kindOf(m.kind).thing}」が${m.kind === 'give' ? '浮かびました' : m.kind === 'nature' ? '育ちました' : m.kind === 'small' ? '咲きました' : 'できました'}`, 'もとに戻す', async () => { await store.remove(m.id); refreshIsles(); rerender(); });
}

// ───────── 思い出 ─────────
async function openMem(id, note) {
  const m = store.get(id); if (!m) return; const at = new Date(m.at), k = kouOf(at), src = await store.photoURL(m);
  $('mem').innerHTML = `${src ? `<img class="big" alt="そえた写真" src="${esc(src)}">` : `<canvas class="big" role="img" aria-label="${esc(hm(at))}の空の絵"></canvas>`}<header><button class="round" type="button" data-close aria-label="閉じる">${icon('x')}</button></header>
    ${note ? `<p class="note">${esc(note)}</p>` : ''}<h2>${esc(m.text)}</h2><p class="meta">${at.getFullYear()}年${md(at)} ${hm(at)}　${k.sekki}・${k.name}</p><p class="meta">${kindOf(m.kind).name}${m.who?.length ? '　' + m.who.map(whoName).join('・') : ''}　${['', 'ほんのり', 'しみじみ', '極楽'][m.level || 2]}</p>
    ${src ? '' : '<p class="hint">絵は、この瞬間の太陽と月の位置で描いています。</p>'}
    <div class="two"><button class="main" type="button" data-act="card">絵はがきにする</button><button class="sub" type="button" data-act="edit">なおす</button><button class="sub danger" type="button" data-act="del">消す</button></div>`;
  $('mem').dataset.id = id; $('d-mem').showModal(); $('d-mem').scrollTop = 0;
  const c = $('mem').querySelector('canvas'); if (c) momentScene(c, m, place, c.clientWidth, c.clientHeight);
}
let cardBlob = null;
async function openCard(m) {
  cardBlob = await makePostcard(m, place, m.photo ? await store.photoBlob(m) : null); const file = new File([cardBlob], 'koko-tengoku.png', { type: 'image/png' });
  $('pc-img').src = URL.createObjectURL(cardBlob); $('pc-img').alt = `絵はがき。「${m.text}」`;
  const share = !inClaude && navigator.canShare?.({ files: [file] }), save = inClaude ? !!downloads : true;
  $('pc-share').hidden = !share; $('pc-save').hidden = !save; $('pc-note').textContent = save || share ? 'この瞬間を、だれかにおすそわけ。' : '画像を長押しすると、保存や共有ができます。';
  $('pc-share').onclick = () => navigator.share({ files: [file] }).catch(() => {}); $('pc-save').onclick = () => saveFile('koko-tengoku.png', cardBlob);
  $('d-card').showModal();
}
async function saveFile(name, blob) {
  if (inClaude) { try { await downloads.save({ filename: name, data: blob }); } catch { toast('保存はとりやめになりました'); } return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ───────── 足あと ─────────
const bars = (rows, max = Math.max(...rows.map(r => r.n))) => `<div class="bars">${rows.map(r => `<div class="bar"><span>${r.name}</span><i style="width:${Math.max(6, r.n / max * 100)}%"></i><span>${r.n}</span></div>`).join('')}</div>`;
function renderAshiato() {
  const r = insight(moments), next = EVENTS.find(e => moments.length < e.at);
  $('insight').innerHTML = !moments.length ? '<h2>まだ足あとはありません</h2><p>「ここ、天国だ」と思ったら、まんなかの「天」を押してください。ひとことだけで残せます。</p>'
    : `<h2>${(r.headline || [`あと${r.left}つ残すと、`, 'あなたの天国の', '傾向が見えてきます。']).map(s => `<i>${esc(s)}</i>`).join('')}</h2>${bars(r.kinds)}<div class="pair"><div><h3>いつ</h3>${bars(r.parts)}</div>${r.who.length ? `<div><h3>だれと</h3>${bars(r.who)}</div>` : ''}</div>
      ${r.missing.length ? `<p class="note">このひと月、「${r.missing[0].name}」の天国がまだありません。<br><a href="#sasoi" data-kind="${r.missing[0].id}">「${r.missing[0].name}」の誘いを見る</a></p>` : ''}${next ? `<p class="note">いま${moments.length}つ。あと${next.at - moments.length}つで、${next.name}。</p>` : ''}`;
  $('finder').hidden = moments.length < 6;
  $('q-kinds').innerHTML = chip('', 'すべて', !find.kind) + KINDS.filter(k => moments.some(m => m.kind === k.id)).map(k => chip(k.id, k.name, find.kind === k.id)).join('');
  renderLog();
}
function renderLog() {
  const q = find.q.trim().toLowerCase(), list = moments.filter(m => (!find.kind || m.kind === find.kind) && (!q || m.text.toLowerCase().includes(q))).reverse(); let head = '';
  $('log').innerHTML = list.map(m => { const d = new Date(m.at), h = `${d.getFullYear()}年${d.getMonth() + 1}月`, t = h === head ? '' : `<h2>${head = h}</h2>`; return `${t}<button class="mom" type="button" data-id="${esc(m.id)}">${img(m.kind)}<span><b>${esc(m.text)}</b>${md(d)} ${hm(d)}${m.who?.length ? '　' + m.who.map(whoName).join('・') : ''}</span></button>`; }).join('')
    || (moments.length ? '<p class="note">見つかりませんでした。別のことばでさがしてみてください。</p>' : '');
  list.filter(m => m.photo).slice(0, 60).forEach(async m => { const u = await store.photoURL(m), el = u && $('log').querySelector(`[data-id="${CSS.escape(m.id)}"] img`); if (el) { el.src = u; el.classList.add('photo'); } });
}

// ───────── ひと息 ─────────
const breath = {
  on: false, min: 3, timer: 0, end: 0,
  async start() {
    this.on = true; document.body.classList.add('run'); $('h-left').hidden = false; $('h-go').textContent = 'おわる'; this.end = Date.now() + this.min * 60000; bell(); fit();
    try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* 画面が消えるだけ */ }
    this.phase = -1; this.t0 = Date.now(); this.tick(); this.timer = setInterval(() => this.tick(), 200);
  },
  tick() {
    const left = Math.max(0, this.end - Date.now()), s = Math.ceil(left / 1000); $('h-left').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const p = (Date.now() - this.t0) % 10000 < 4000 ? 0 : 1;
    if (p !== this.phase) { this.phase = p; $('ring').className = p ? 'out' : 'in'; $('ring-text').textContent = p ? '吐いて' : '吸って'; }
    if (!left) this.stop(true);
  },
  stop(done) {
    clearInterval(this.timer); this.on = false; this.lock?.release?.().catch(() => {}); document.body.classList.remove('run'); $('ring').className = ''; $('h-left').hidden = true; $('h-go').textContent = 'はじめる'; $('ring-text').innerHTML = '4秒吸って<br>6秒吐く';
    stopAll(done ? 5 : 1.2); if (done) { bell(); $('h-say').textContent = 'おしまいです。'; toast('おかえりなさい', '島に残す', () => openCap({ kind: 'rest', auto: false, who: ['alone'], text: `${this.min}分、ひと息ついた` })); }
    if (view === 'hitoiki') { renderHitoiki(); fit(); }
  },
};
function renderHitoiki() {
  $('sounds').innerHTML = SOUNDS.map(([id, n]) => chip(id, n, isOn(id))).join('');
  $('mins').innerHTML = [1, 3, 10, 30].map(m => chip(m, m + '分', breath.min === m)).join('');
}

// ───────── 暦・設定・知らせ ─────────
function openKou() {
  const now = new Date(), k = kouOf(now), s = sunTimes(now, place), full = nextMoon(now, 0.5);
  $('koyomi').innerHTML = `<header><span>${k.sekki} ${k.part}　${md(k.from).replace(/（.*/, '')}〜${md(k.to).replace(/（.*/, '')}</span><button class="round" type="button" data-close aria-label="閉じる">${icon('x')}</button></header>
    <p class="name">${k.name}</p><p>${k.yomi}</p><p style="margin-top:12px">${k.mean}。</p>
    <dl><dt>この時季に</dt><dd>${k.joy}</dd><dt>旬</dt><dd>${k.taste}</dd><dt>太陽</dt><dd>日の出 ${hmJ(s.rise)}　日の入り ${hmJ(s.set)}</dd><dt>月</dt><dd>${moonName(sky.moon.elongation)}、次の満月は${md(full)}</dd></dl>
    <button class="main" type="button" data-joy>やってみた</button><h3>これから</h3><dl>${upcoming(now).map(u => `<dt>${md(u.date)}</dt><dd>${u.label}</dd>`).join('')}</dl>
    <p class="hint">七十二候は、一年を約五日ずつに分けた昔ながらの暦です。</p>`;
  $('koyomi').dataset.say = k.joy; $('d-kou').showModal(); $('d-kou').scrollTop = 0;
}
function openSet() {
  $('place').value = prefs().region; resetWipe();
  $('kept').textContent = { account: 'この端末と、あなたのClaudeアカウントの専用領域に保存しています。ほかの端末で開いても続きから使えます。', device: 'この端末の中だけに保存しています。どこにも送りません。機種変更の前に、控えを書き出してください。', memory: 'この画面では保存ができない設定のようです。閉じると消えるので、残したいものは控えを書き出してください。' }[store.kept];
  const app = inClaude || matchMedia('(display-mode: standalone)').matches || navigator.standalone; $('install').hidden = app; $('install-go').hidden = !installEvent;
  $('install-how').textContent = installEvent ? 'ホーム画面から、アプリとしてすぐ開けます。電波のない場所でも動きます。' : /iPhone|iPad/.test(navigator.userAgent) ? 'Safariの共有ボタンから「ホーム画面に追加」を選んでください。電波のない場所でも動きます。' : 'ブラウザのメニューから「ホーム画面に追加」を選んでください。電波のない場所でも動きます。';
  $('b-save').hidden = inClaude && !downloads; $('d-set').showModal(); $('d-set').scrollTop = 0;
}
let wipeArmed = false; const resetWipe = () => { wipeArmed = false; $('wipe').textContent = '全部消す'; };
let toastTimer;
function toast(text, label, fn) {
  const t = $('toast'), b = t.querySelector('button'); t.querySelector('span').textContent = text; b.hidden = !label; b.textContent = label || ''; b.onclick = () => { t.hidden = true; fn(); };
  t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, label ? 7000 : 3200);
}
function rerender() { if (view === 'shima') renderNow(); if (view === 'sasoi') renderSasoi(true); if (view === 'ashiato') renderAshiato(); }

function checkLetter() { letter = prefs().letter === dayKey(new Date()) ? null : letterFor(moments); scene.set({ boat: !!letter }); if (view === 'shima') renderNow(); }
async function takeLetter() { const l = letter; if (!l) return; letter = null; scene.set({ boat: false }); await setPrefs({ letter: dayKey(new Date()) }); openMem(l.m.id, `便りが届きました。${l.note}`); renderNow(); }

// ───────── はじめて ─────────
function welcome() {
  const chosen = new Map(); show('welcome');
  $('loves').innerHTML = LOVES.map(([n]) => chip(n, n)).join('');
  const update = id => { isles = [{ key: 'start', label: 'はじまりの島', note: '', month: new Date().getMonth() + 1, items: [...chosen].map(([text, kind]) => ({ id: 'love-' + text, kind, text })) }]; scene.set({ isles }); scene.goto(0, true); if (id) { scene.grow(id); scene.pop.wait = 0; } $('w-go').textContent = chosen.size ? 'この島で暮らしはじめる' : 'まっさらな島から始める'; };
  $('w-place').value = prefs().region; update(); fit(true);
  click($('loves'), 'button', b => { const [n, kind] = LOVES.find(l => l[0] === b.dataset.id); if (chosen.has(n)) chosen.delete(n); else chosen.set(n, kind); b.setAttribute('aria-pressed', chosen.has(n)); update(chosen.has(n) && 'love-' + n); });
  on($('w-place'), 'change', () => setPrefs({ region: $('w-place').value }).then(refreshSky));
  $('w-go').onclick = async () => {
    await setPrefs({ region: $('w-place').value, loves: [...chosen].map(([text, kind]) => ({ text, kind })), started: Date.now() });
    view = 'entering'; refreshSky(); refreshIsles(0); buildQueue(); show(VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'shima'); toast(chosen.size ? 'ようこそ。ここが、はじまりの島です' : 'ようこそ。ここから島を育てましょう');
  };
}

// ───────── 組み立て ─────────
function bind() {
  on(window, 'hashchange', route); on(window, 'resize', () => { if (view) fit(true); });
  document.querySelectorAll('dialog').forEach(d => { on(d, 'click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }); });
  $('prev').onclick = () => scene.goto(scene.goal - 1); $('next').onclick = () => scene.goto(scene.goal + 1);
  on(window, 'keydown', e => { if (view === 'shima' && !document.querySelector('dialog[open]')) { if (e.key === 'ArrowLeft') scene.goto(scene.goal - 1); if (e.key === 'ArrowRight') scene.goto(scene.goal + 1); } });
  $('kou').onclick = openKou; $('gear').onclick = openSet; $('stamp').onclick = () => openCap(readDraft());
  const act = (root, again) => { click(root, '[data-do]', b => { const v = byId(b.dataset.do); if (v) openCap({ from: v, kind: v.kind, auto: false, who: v.who === 2 ? [] : [] }); }); click(root, '[data-keep]', async b => { const v = byId(b.dataset.keep); if (v) { await keepInvite(v); again(); } }); };
  act($('now'), renderNow); act($('invites'), () => renderSasoi(true)); click($('now'), '[data-next]', () => { turn++; renderNow(); }); click($('now'), '[data-letter]', b => { if (b.dataset.letter === 'get') return takeLetter(); letter.later = true; renderNow(); });
  click($('filters'), '[data-f]', b => { const k = b.dataset.f, v = b.dataset.v; filter[k] = k === 'place' ? v : v === '' ? null : +v; const f = `[data-f="${k}"][data-v="${v}"]`; renderSasoi(); $('filters').querySelector(f)?.focus({ preventScroll: true }); });
  click($('filters'), '[data-id]', b => { filter.kind = b.dataset.id; const x = b.parentNode.scrollLeft; renderSasoi(); $('filters').querySelector('.scrollx').scrollLeft = x; });
  $('shuffle').onclick = () => { renderSasoi(); $('invites').scrollIntoView({ block: 'start' }); };
  on($('wish'), 'submit', async e => { e.preventDefault(); const t = $('wish-text').value.trim(); if (!t) return; await setPrefs({ saved: [{ title: t, body: '', kind: guessKind(t) || 'play' }, ...prefs().saved.filter(s => s.title !== t)] }); $('wish-text').value = ''; renderSasoi(true); });
  click($('saved'), 'button', async b => { const s = prefs().saved, i = +(b.dataset.saved ?? b.dataset.drop), v = s[i]; if (!v) return; if (b.dataset.saved) return openCap({ from: { id: 'saved', ...v }, kind: v.kind, auto: false }); await setPrefs({ saved: s.filter((_, j) => j !== i) }); renderSasoi(true); toast('はずしました', 'もとに戻す', async () => { await setPrefs({ saved: s }); renderSasoi(true); }); });

  on($('c-text'), 'input', () => { draft.text = $('c-text').value; if (draft.auto) { const g = guessKind(draft.text); if (g && g !== draft.kind) { draft.kind = g; renderCap(); } } if (!draft.id && !draft.from) try { localStorage.setItem('draft', draft.text); } catch { /* 下書きは残らない */ } });
  const focusBack = (box, id) => box.querySelector(`[data-id="${id}"]`)?.focus();
  click($('c-kinds'), 'button', b => { draft.kind = b.dataset.id; draft.auto = false; renderCap(); focusBack($('c-kinds'), draft.kind); });
  click($('c-who'), 'button', b => { const id = b.dataset.id; draft.who = draft.who.includes(id) ? draft.who.filter(x => x !== id) : id === 'alone' ? ['alone'] : [...draft.who.filter(x => x !== 'alone'), id]; renderCap(); focusBack($('c-who'), id); });
  click($('c-level'), 'button', b => { draft.level = +b.dataset.id; renderCap(); focusBack($('c-level'), draft.level); });
  on($('c-at'), 'change', () => { const d = new Date($('c-at').value); draft.at = isNaN(d) ? null : Math.min(+d, Date.now()); });
  on($('c-photo'), 'change', async e => { const f = e.target.files[0]; if (!f) return; try { draft.blob = await shrink(f); showPhoto(); } catch { toast('この写真は読みこめませんでした。JPEGかPNGで試してください'); } });
  $('c-prev').querySelector('button').onclick = () => { draft.blob = draft.photo = null; $('c-photo').value = ''; showPhoto(); };
  on($('cap'), 'submit', e => { e.preventDefault(); if (!draft?.id && !draft?.from) try { localStorage.removeItem('draft'); } catch { /* なし */ } saveCap(); });

  click($('mem'), '[data-act]', async b => {
    const m = store.get($('mem').dataset.id); if (!m) return; const a = b.dataset.act;
    if (a === 'card') { b.disabled = true; try { await openCard(m); } finally { b.disabled = false; } return; }
    $('d-mem').close(); if (a === 'edit') return openCap({ ...m, auto: false });
    await store.remove(m.id); refreshIsles(); rerender(); toast('消しました', 'もとに戻す', async () => { await store.restore(m.id); refreshIsles(); rerender(); });
  });
  click($('koyomi'), '[data-joy]', () => { $('d-kou').close(); const t = $('koyomi').dataset.say; openCap({ from: { id: 'joy', title: t }, kind: guessKind(t) || 'small', auto: false }); });
  click($('log'), '.mom', b => openMem(b.dataset.id)); on($('q'), 'input', () => { find.q = $('q').value; renderLog(); });
  click($('q-kinds'), 'button', b => { find.kind = b.dataset.id; const x = $('q-kinds').scrollLeft; renderAshiato(); $('q-kinds').scrollLeft = x; });
  click($('insight'), '[data-kind]', a => { Object.assign(filter, { min: 0, energy: null, who: 0, place: '', kind: a.dataset.kind }); });

  click($('sounds'), 'button', b => b.setAttribute('aria-pressed', toggle(b.dataset.id))); click($('mins'), 'button', b => { breath.min = +b.dataset.id; renderHitoiki(); });
  $('h-go').onclick = () => breath.on ? breath.stop(false) : breath.start();

  for (const id of ['place', 'w-place']) $(id).innerHTML = PLACES.map(p => `<option>${p.name}</option>`).join('');
  on($('place'), 'change', async () => { await setPrefs({ region: $('place').value }); refreshSky(); buildQueue(); rerender(); });
  $('b-save').onclick = async () => saveFile(`koko-tengoku-${dayKey(new Date())}.json`, new Blob([await store.dump()], { type: 'application/json' }));
  on($('b-load'), 'change', async e => { const f = e.target.files[0]; if (!f) return; try { const n = await store.load(await f.text()); refreshSky(); refreshIsles(-1); rerender(); $('d-set').close(); toast(`${n}件の思い出を戻しました`); } catch { toast('読みこめませんでした。このアプリで書き出した控えを選んでください'); } e.target.value = ''; });
  $('wipe').onclick = async () => { if (!wipeArmed) { wipeArmed = true; $('wipe').textContent = `本当に消す（${moments.length}件）`; return; } await store.wipe(); location.hash = ''; location.reload(); };
  $('install-go').onclick = async () => { installEvent?.prompt(); installEvent = null; $('d-set').close(); };
  on(window, 'beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
}
const readDraft = () => { try { return { text: localStorage.getItem('draft') || '' }; } catch { return {}; } };

function grain() { // 和紙と木目の、ごく薄いざらつき
  const c = document.createElement('canvas'); c.width = c.height = 220; const g = c.getContext('2d'), d = g.createImageData(220, 220);
  for (let i = 0; i < d.data.length; i += 4) { const y = (i / 4 / 220) | 0, v = Math.random() * 0.75 + 0.25 * Math.sin(y * 0.9 + Math.sin(i * 0.0007) * 2); d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0.45 ? 255 : 10; d.data[i + 3] = Math.random() * 15; }
  g.putImageData(d, 0, 0); $('grain').style.backgroundImage = `url(${c.toDataURL()})`; $('grain').style.backgroundSize = '220px';
}

async function start(kept) {
  scene = new Scene($('world'), { onMove: showIsle, onPick: id => { if (view !== 'shima') return; if (id === 'boat') return takeLetter(); if (id.startsWith('love-')) { const l = isles[0].items.find(x => x.id === id); return toast(`あなたの好きなもの「${l.text}」`, '今日あった', () => openCap({ kind: l.kind, auto: false, text: l.text })); } openMem(id); } });
  grain(); await store.open(); bind(); scene.resize(); refreshSky();
  let day = dayKey(new Date());
  const enter = () => { refreshIsles(moments.length || store.moments().length ? -1 : 0); buildQueue(); route(); if (!view) show('shima'); checkLetter(); fit(true); };
  const known = () => prefs().started || store.moments().length;
  store.onChange = () => { if (!$('d-cap').open) { if (view === 'welcome' && known()) { view = 'entering'; refreshSky(); enter(); } else if (view !== 'welcome') { refreshSky(); refreshIsles(); rerender(); } } };
  if (known()) enter(); else welcome();
  store.connect(); if (inClaude) Promise.resolve(window.claude.use('downloads')).then(d => downloads = d).catch(() => {});
  if (kept?.text && known()) openCap(kept);
  document.fonts?.ready.then(() => { if (view) fit(); });
  const tick = () => { if (document.hidden) return; refreshSky(); const d = dayKey(new Date()); if (d !== day) { day = d; if (view !== 'welcome') { refreshIsles(); buildQueue(); checkLetter(); rerender(); } } else if (view === 'shima' && queue[turn % queue.length]?.live) { const at = turn; buildQueue(); turn = at; renderNow(); } };
  setInterval(tick, 30000); on(document, 'visibilitychange', tick);
  if (!inClaude && 'serviceWorker' in navigator && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ text: draft && !draft.id && !draft.from ? draft.text : '' }));
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
