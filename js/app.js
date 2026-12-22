// 画面。世界（world.js）で起きたことを、要望・台帳・掲示板につなぐ。
import { World } from './world.js';
import { RECIPES, MATERIALS, WISHES, MIRACLES, GOLD, CAT, combine, recipeOf, hintOf } from './data.js';
import { sunPosition, moonPosition, sunTimes, nextMoon, moonName, sekkiOf } from './sky.js';
import { PLACES, placeOf } from './places.js';
import { Save, clean } from './save.js';
import { sound } from './sound.js';
import { drawPhoto, toBlob, readImage, KINDS, STATES } from './photo.js';

const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const inClaude = !!window.claude?.use, save = new Save(), world = new World($('world'), sound), START = [['人', .1, 5, 0], ['木', .3, 6, .2], ['木', .5, 7.5, -.3], ['鳥', .7, 9, .3], ['口', .9, 6.5, .1], ['猫', .16, 9, 0]];
let S = save.data, downloads = null, held = null, plateT, msgT, tipI = 0, times = null, shot = null, shotUp = true, photoState = STATES[0], pick = [], detail = null;
const place = () => placeOf(S.place), title = () => S.ends.god ? '神（代行・猫公認）' : '神（代行）', two = n => String(n).padStart(2, '0'), jst = d => { const j = new Date(+d + 324e5); return { m: j.getUTCMonth() + 1, d: j.getUTCDate(), t: `${two(j.getUTCHours())}:${two(j.getUTCMinutes())}` }; }, // 空の計算は日本の各地なので、表示も日本時間
   has = o => Object.keys(o).length;

// ── 電光掲示板 ──
function say(text, sec = 6) { $('led-msg').textContent = text; clearTimeout(msgT); msgT = setTimeout(tip, sec * 1000); }
const TIPS = ['空の「日」は、つかめます。横で時刻、高さで季節が動きます。', 'できた字を二回つづけてたたくと、割れます。', 'いらない字は、画面の上へ放り投げると、天に返ります。', '持ち上げた字に合う相手は、そわそわします。', '空をさっと払うと、風。雲を左右にこすると、雨。', '材料は、現実にあります。見つけたら「ヨシ！」。', '月は、日と仲がいいです。運んであげてください。', '猫は、なでるものです。'];
function tip() { say(TIPS[tipI++ % TIPS.length], 11); }
function until(d) { const m = Math.max(1, Math.round((d - Date.now()) / 60000)); return m < 60 ? `${m}分` : `${Math.floor(m / 60)}時間${m % 60 ? m % 60 + '分' : ''}`; }
function sky() {
  const moving = world.sky.held || world.sky.back, el = $('led-sky'); let a, b;
  if (moving) { const c = world.clock(), j = jst(c.date); a = `${j.m}月${j.d}日 ${two(c.h)}:${two(c.m)}`; b = `${sekkiOf(world.sky.lam)}・${world.season}`; }
  else { const j = jst(new Date()); a = `${j.m}月${j.d}日 ${j.t}`; const t = sunNext(); b = t ? `${t[0]}まで ${until(t[1])}` : ''; }
  const h = `${a}|${b}`; if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = `<span>${esc(a)}</span><span>${esc(b)}</span>`; } document.documentElement.classList.toggle('night', world.sun.alt < -3);
}
function sunNext() { const now = new Date(), day = now.toDateString() + S.place; if (times?.day !== day) { const n = new Date(+now + 864e5); times = { day, a: sunTimes(now, place()), b: sunTimes(n, place()) }; } return [['日の出', times.a.rise], ['日の入り', times.a.set], ['日の出', times.b.rise]].find(t => t[1] && t[1] > now); }
function plate(eq, text, sec = 4.2) { $('plate-eq').textContent = eq; $('plate-say').textContent = text; const p = $('plate'); p.hidden = true; void p.offsetWidth; p.hidden = false; $('strip').hidden = true; clearTimeout(plateT); plateT = setTimeout(() => { p.hidden = true; strip(); }, sec * 1000); }

// ── 要望 ──
const wish = () => { const left = WISHES.filter(w => !S.wishes[w.id]); return left.find(w => w.id === S.nowWish) || left[0]; };
const miracle = () => { const l = MIRACLES.filter(m => !S.miracles[m.id]), d = Math.floor((Date.now() + 324e5) / 864e5), src = l.length ? l : MIRACLES; return src[(d + S.nextMiracle) % src.length]; };
function strip(done) {
  const w = done || wish(), el = $('strip'); el.classList.toggle('done', !!done); el.hidden = !$('plate').hidden; if (!w) { el.hidden = !!S.ends.done; $('strip-from').textContent = '天界 人事部'; $('strip-text').textContent = '要望は、ぜんぶ片づきました。残りは、天国だけです。'; return; }
  $('strip-from').textContent = done ? `${w.from} より、お礼` : `${w.from} より`; $('strip-text').textContent = done ? w.thanks : w.text;
}
function happen(ev) { // 世界で何かが起きた。いまの要望にかなうか
  const w = wish(); if (!w || w.need !== ev || !S.start || held) return; S.wishes[w.id] = Date.now(); save.touch(); held = w;
  setTimeout(() => { clearTimeout(plateT); $('plate').hidden = true; strip(w); sound.bell(); navigator.vibrate?.([20, 60, 20]); }, ev.startsWith('make') ? 3400 : 900); setTimeout(() => { held = null; strip(); badge(); if (w.id === 'neko') say('猫は、眠ると寝言をいいます。もっとなでると、分かります。', 9); }, ev.startsWith('make') ? 8600 : 6200);
}
function checks() { // 空の検品。いま本当に見えるはずのものだけ
  const now = new Date(), d = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`, t = sunTimes(now, place()), m = moonPosition(now, place()), s = sunPosition(now, place()), out = [], dir = p => ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][Math.round(azimuth(p) / 45) % 8], near = (x, a, b) => x && now - x > a * 6e4 && now - x < b * 6e4;
  if (near(t.set, -45, 25)) out.push({ id: 'set' + d, k: '夕焼け', text: `きょうの夕焼けが納品されます。日の入りは${jst(t.set).t}、方角は${dir(s)}です。`, drop: '花' });
  if (near(t.rise, -40, 40)) out.push({ id: 'rise' + d, k: '日の出', text: `きょうのぶんの日が届きます。${jst(t.rise).t}、${dir(s)}の空です。`, drop: '生' });
  if (m.alt > 6 && s.alt < 8 && (m.elongation > 20 && m.elongation < 340)) { const f = nextMoon(now), n = Math.round((f - now) / 864e5); out.push({ id: 'moon' + d, k: '月', text: `${moonName(m.elongation)}が、${dir(m)}の空、高さ${Math.round(m.alt)}度に出ているはずです。${n > 0 && n < 8 ? `満月まで、あと${n}日。` : ''}曇りなら、また今度。`, drop: '月' }); }
  return out.filter(c => !S.checks[c.id]);
}
function azimuth(p) { const f = place().lat * Math.PI / 180, h = p.ha * Math.PI / 180, d = p.dec * Math.PI / 180; return ((Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(f) - Math.tan(d) * Math.cos(f)) * 180 / Math.PI + 180) % 360 + 360) % 360; }
function badge() { document.querySelector('[data-open=wish]').classList.toggle('new', checks().length > 0); }
function drawWishes() {
  const w = wish(), m = miracle(), c = checks();
  $('wishes').innerHTML = c.map((x, i) => `<div class="card sky"><h3>検品のお願い　${esc(x.k)}</h3><p>${esc(x.text)}</p><div class="row"><button type="button" class="btn yel" data-check="${i}">見えた</button></div></div>`).join('')
    + `<div class="card mir"><h3>きょうの奇跡　${esc(m.who)}へ</h3><p class="big">${esc(m.text)}</p><p>現実で行います。人間には、偶然に見えます。ばれたら、ただの親切です。</p><div class="row"><button type="button" class="btn yel" id="w-mir">起こした</button><button type="button" class="btn" id="w-other">別の奇跡にする</button></div></div>`
    + (w ? `<div class="card"><h3>${esc(w.from)} より</h3><p class="big">${esc(w.text)}</p><p>${esc(w.how)}</p><button type="button" class="txt" id="w-skip">これは、あとにする</button></div>` : '<div class="card"><p>世界の中の要望は、ぜんぶ片づきました。</p></div>');
  $('wishes').querySelectorAll('[data-check]').forEach(b => b.onclick = () => { const x = c[b.dataset.check]; point({ what: x.k, lead: '空を見て、指差す。', hint: x.text, ok: () => { S.checks[x.id] = Date.now(); save.touch(); badge(); rainDown(x.drop); say(`${x.k}、異常なし。ご苦労さまです。`, 8); } }); });
  $('w-mir').onclick = () => point({ what: m.text, lead: '奇跡、実施確認。', hint: 'だれも見ていなくても、確認はします。', ok: () => { S.miracles[m.id] = (S.miracles[m.id] || 0) + 1; save.touch(); const l = [...GOLD], g = l.find(k => !S.seen[k]) || l[Math.random() * l.length | 0]; S.seen[g] = (S.seen[g] || 0) + 1; rainDown(g); sound.fx('gold'); say('奇跡、実施。だれにも、ばれていません。', 8); plate(g, '奇跡でしか降ってこない字です。世界が少し、明るくなります。', 6); } });
  $('w-other').onclick = () => { S.nextMiracle = S.nextMiracle + 1; drawWishes(); }; if (w) $('w-skip').onclick = () => { const l = WISHES.filter(x => !S.wishes[x.id]); S.nowWish = l[(l.indexOf(w) + 1) % l.length].id; save.touch(); drawWishes(); strip(); };
}

// ── ヨシ！ ──
const tile = ([k, h]) => `<button type="button" data-k="${k}"><b style="color:${ink(k)}">${k}</b><span>${esc(h)}</span></button>`;
const ink = k => { const c = world.color(k); return c === '#ffffff' ? '#7f8aa3' : c === '#ffc21a' || c === '#ffb800' ? '#b87900' : c; };
function drawMats() {
  const w = wish(), all = MATERIALS.flatMap(g => g[1]), need = w?.need.startsWith('make:') ? [recipeOf(w.need.slice(5))].flatMap(r => [r.a, r.b]).filter(k => !world.find(k)).map(k => all.find(m => m[0] === k)).filter(Boolean) : [];
  $('mats').innerHTML = (need.length ? `<section class="need"><h3>いまの要望に、足りない材料</h3><div class="mats">${need.map(tile).join('')}</div></section>` : '') + MATERIALS.map(([g, l]) => `<section><h3>${g}</h3><div class="mats">${l.map(tile).join('')}</div></section>`).join('');
}
$('mats').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; point({ what: k, lead: '本物を見て、指差す。', hint: hintOf(k), ok: () => { S.seen[k] = (S.seen[k] || 0) + 1; save.touch(); if (k === '猫') { say('本物の猫を確認。こちらの猫が、何か言いたそうです。', 8); setTimeout(() => world.catTalk(), 900); } else { rainDown(k); say(`${k}、ヨシ！　現物どおりです。`); } happen('yoshi'); } }); };
function rainDown(k) { world.wake(); world.drop(k); [...'ヨシ！'].forEach((c, i) => setTimeout(() => world.add(c, world.W * (.3 + i * .2), -20 - i * 14, { ttl: world.t + 16, v: { x: 0, y: 3 }, a: (i - 1) * .2 }), 260 + i * 90)); }

// 押しつづけて確認する画面
let pt = null, ptRaf = 0;
function point(o) { document.querySelectorAll('dialog[open]').forEach(d => d.close()); pt = { ...o, k: 0 }; const w = $('pt-what'); w.textContent = o.what; w.classList.toggle('long', o.what.length > 1); w.style.fontSize = o.what.length > 1 && o.what.length < 5 ? '' : ''; $('pt-lead').textContent = o.lead; $('pt-hint').textContent = o.hint; $('point').className = ''; $('point').hidden = false; ring(0); $('pt-go').focus({ preventScroll: true }); }
const ring = k => $('pt-go').style.setProperty('--k', k * 100);
function press(on) { if (!pt || pt.done) return; cancelAnimationFrame(ptRaf); pt.on = on; sound.wake(); let last = performance.now(), tick = 0; const f = t => { if (!pt || pt.done) return; pt.k = Math.min(1, Math.max(0, pt.k + (t - last) / (pt.on ? 850 : -300))); last = t; ring(pt.k); if (pt.on && pt.k - tick > .16) { tick = pt.k; sound.tick(pt.k); navigator.vibrate?.(6); } if (pt.k >= 1) return stamp(); if (pt.on || pt.k > 0) ptRaf = requestAnimationFrame(f); }; ptRaf = requestAnimationFrame(f); }
function stamp() { if (!pt || pt.done) return; pt.done = true; $('point').classList.add('hit'); sound.yoshi(S.voice); navigator.vibrate?.([40, 40, 90]); const ok = pt.ok; setTimeout(() => { $('point').hidden = true; pt = null; ok(); }, 900); }
$('pt-go').onpointerdown = e => { try { $('pt-go').setPointerCapture(e.pointerId); } catch { /* 合成イベント */ } press(true); }; for (const n of ['pointerup', 'pointercancel', 'blur']) $('pt-go').addEventListener(n, () => pt?.on && press(false));
$('pt-go').onkeydown = e => { if (/^( |Enter)$/.test(e.key)) { e.preventDefault(); if (!e.repeat) press(true); } }; $('pt-go').onkeyup = () => press(false); $('pt-go').onclick = e => { if (e.detail === 0 && !pt?.on) stamp(); }; $('pt-go').oncontextmenu = e => e.preventDefault();
$('pt-x').onclick = () => { pt = null; $('point').hidden = true; }; addEventListener('keydown', e => { if (e.key === 'Escape' && pt && !pt.done) $('pt-x').click(); });

// ── 台帳 ──
function drawBook() {
  const n = RECIPES.filter(r => S.made[r.k]).length, col = k => `style="color:${ink(k)}"`;
  $('goal').innerHTML = `<strong>天国</strong><div><p>${S.ends.done ? '営業中です。' : `「天」と「国」で、完成。${S.made.天 ? '天は、できています。' : ''}${S.made.国 ? '国は、できています。' : ''}`}</p><p>つくった字 ${n} / ${RECIPES.length}</p><div class="bar"><i style="width:${n / RECIPES.length * 100}%"></i></div></div>`;
  $('made').innerHTML = `<div class="tiles">${RECIPES.map(r => `<button type="button" data-k="${r.k}" ${S.made[r.k] ? col(r.k) : 'class="no"'} aria-label="${r.k} ${S.made[r.k] ? '作成済み' : '未作成'}">${r.k}</button>`).join('')}</div>`;
  $('golds').innerHTML = [...GOLD].map(k => `<span ${S.seen[k] ? col(k) : 'class="no"'}>${S.seen[k] ? k : '？'}</span>`).join(''); drawHere(); drawDetail();
}
function drawDetail() {
  const r = detail && recipeOf(detail); if (!r) { $('detail').innerHTML = ''; return; } const ok = S.made[r.k];
  $('detail').innerHTML = ok ? `<strong>${r.a} + ${r.b} = ${r.k}</strong><p>${esc(r.say)}</p><div class="row"><button type="button" class="btn" id="d-again">もう一つ、降ろす</button></div>` : `<strong>${r.b} + ？ = ${r.k}</strong><p>部品のひとつは「${r.b}」。${hintOf(r.b) ? `見つけ方は、${esc(hintOf(r.b))}。` : 'これも、つくる字です。'}もうひとつは、字をよく見ると書いてあります。</p>`;
  if (ok) $('d-again').onclick = () => { $('d-book').close(); world.drop(r.k); say(`「${r.k}」を降ろしました。`); };
}
$('made').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { detail = b.dataset.k; drawDetail(); $('detail').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
function drawHere() { $('here').innerHTML = world.blocks.filter(b => b.ch !== '猫').map(b => `<button type="button" data-id="${b.id}" aria-pressed="${pick.includes(b.id)}" style="color:${ink(b.ch)}">${b.ch}</button>`).join('') || '<p>いまは、なにもありません。</p>'; }
$('here').onclick = e => { const b = e.target.closest('[data-id]'); if (!b) return; const id = +b.dataset.id; pick = pick.includes(id) ? pick.filter(x => x !== id) : [...pick, id]; if (pick.length < 2) return drawHere(); const [p, q] = pick.map(i => world.blocks.find(x => x.id === i)); pick = []; const r = p && q && combine(p.ch, q.ch); if (r) { $('d-book').close(); world.fuse(p, q, r); } else { drawHere(); detail = null; $('detail').innerHTML = `<p>「${p?.ch}」と「${q?.ch}」は、すれちがっただけでした。</p>`; $('detail').scrollIntoView({ block: 'nearest' }); } };

// ── 事務所 ──
function drawOffice() {
  const day = Math.floor((Date.now() - S.start) / 864e5) + 1, sum = o => Object.values(o).reduce((a, b) => a + b, 0), mats = MATERIALS.flatMap(g => g[1].map(m => m[0]));
  $('stats').innerHTML = [['勤続', `${day}日目`], ['指差し確認', `${mats.reduce((a, k) => a + (S.seen[k] || 0), 0)}件`], ['起こした奇跡', `${sum(S.miracles)}件`], ['回した年', `${S.years}年`]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('o-place').value = S.place; $('o-sound').checked = S.sound; $('o-voice').checked = S.voice; $('o-tilt').checked = S.tilt; $('o-tilt-row').hidden = inClaude || !('DeviceOrientationEvent' in window) || !matchMedia('(pointer:coarse)').matches; $('o-ask').hidden = true; $('o-quit').textContent = '辞職する'; $('o-quit').dataset.sure = '';
}
$('o-place').innerHTML = $('od-place').innerHTML = PLACES.map(p => `<option>${p.name}</option>`).join('');
$('o-place').onchange = e => { S.place = e.target.value; times = null; world.setPlace(place()); save.touch(); badge(); sky(); };
$('o-sound').onchange = e => { S.sound = sound.on = e.target.checked; save.touch(); }; $('o-voice').onchange = e => { S.voice = e.target.checked; save.touch(); };
$('o-tilt').onchange = async e => { S.tilt = e.target.checked; if (S.tilt) { try { const q = window.DeviceOrientationEvent?.requestPermission; if (q && await q.call(window.DeviceOrientationEvent) !== 'granted') throw 0; } catch { S.tilt = e.target.checked = false; $('o-ask').hidden = false; $('o-ask').textContent = '傾きを使う許可が、もらえませんでした。'; } } tilt(); save.touch(); };
let tilting = false; const onTilt = e => { if (e.gamma == null) return; world.tilt = S.tilt ? { x: Math.max(-1, Math.min(1, e.gamma / 40)) } : null; }; function tilt() { if (S.tilt && !tilting) { tilting = true; addEventListener('deviceorientation', onTilt); } if (!S.tilt) world.tilt = null; }
$('o-tidy').onclick = () => { $('d-office').close(); world.blocks.filter(b => b.ch !== '猫').forEach((b, i) => setTimeout(() => { world.puff(b.position.x, b.position.y, '#ffffff', 5); world.remove(b); }, i * 50)); setTimeout(() => START.slice(0, 5).forEach(([k, x, y, a]) => world.add(k, x * world.W, -y * 40, { a })), 1700); say('片づけました。台帳は、そのままです。'); };
$('o-quit').onclick = e => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '本当に辞職する'; $('o-ask').hidden = false; $('o-ask').textContent = '台帳も奇跡の記録も消えて、着信からやり直しになります。もう一度押すと、受理されます。'; return; } $('d-office').close(); clearTimeout(plateT); $('plate').hidden = true; save.reset(); S = save.data; held = null; world.stars = 0; world.load([]); intro(); };

// ── 工事写真 ──
function worldShot() { world.draw(); const cv = document.createElement('canvas'), w = world.cv; cv.width = w.width; const top = Math.round((world.inset.top - 60) * world.dpr), bottom = Math.round((world.floor + 36) * world.dpr); cv.height = Math.max(100, bottom - top); cv.getContext('2d').drawImage(w, 0, -top); return cv; }
function drawShot() { const d = new Date(); $('p-kinds').innerHTML = KINDS.map(k => `<button type="button" aria-pressed="${$('p-kind').value === k}">${k}</button>`).join(''); $('p-states').innerHTML = STATES.map(k => `<button type="button" aria-pressed="${photoState === k}">${k}</button>`).join(''); document.fonts.load('700 30px "Zen Maru Gothic"').catch(() => {}).finally(() => drawPhoto($('photo'), { img: shot, kind: $('p-kind').value.trim() || '世界', state: photoState, place: S.place, date: `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`, title: title(), up: shotUp })); }
$('p-kinds').onclick = e => { if (e.target.tagName === 'BUTTON') { $('p-kind').value = e.target.textContent; drawShot(); } }; $('p-states').onclick = e => { if (e.target.tagName === 'BUTTON') { photoState = e.target.textContent; drawShot(); } }; $('p-kind').oninput = drawShot;
$('p-world').onclick = () => { shot = worldShot(); shotUp = true; $('p-kind').value = '世界'; drawShot(); }; $('p-file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { shot = await readImage(f); shotUp = false; if (['世界', '天国'].includes($('p-kind').value)) $('p-kind').value = 'いい景色'; $('p-note').textContent = ''; drawShot(); } catch { $('p-note').textContent = 'この写真は、開けませんでした。JPEGかPNGで試してください。'; } };
const file = async () => new File([await toBlob($('photo'))], 'koji-shashin.jpg', { type: 'image/jpeg' });
$('p-save').onclick = async () => { const f = await file(); if (inClaude) { try { await downloads.save({ filename: f.name, data: f }); $('p-note').textContent = '保存しました。'; } catch { $('p-note').textContent = '保存は、とりやめになりました。'; } return; } const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('p-share').onclick = async () => { navigator.share({ files: [await file()] }).catch(() => {}); };
function openPhoto(kind) { if (shotUp || kind) { shot = worldShot(); shotUp = true; } if (kind) $('p-kind').value = kind; const can = !inClaude && !!navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] }); $('p-share').hidden = !can; $('p-save').hidden = inClaude && !downloads; $('p-note').textContent = $('p-save').hidden ? '画像を長押しすると、保存できます。' : ''; drawShot(); }

// ── 看板の開け閉め ──
const OPEN = { wish: drawWishes, yoshi: drawMats, book: () => { pick = []; detail = null; drawBook(); }, office: drawOffice, photo: () => openPhoto() };
function open(n) { sound.blip(); OPEN[n](); $('d-' + n).showModal(); $('d-' + n).scrollTop = 0; }
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => open(b.dataset.open)); $('strip').onclick = () => { const w = wish(); if (held) return; if (w) { say(w.how, 10); sound.blip(); if (w.id === 'shizai') open('yoshi'); } else open('book'); };
document.querySelectorAll('dialog').forEach(d => { d.querySelector('.x').onclick = () => d.close(); d.addEventListener('click', e => { if (e.target === d) { const b = d.getBoundingClientRect(); if (e.clientY < b.top || e.clientX < b.left || e.clientX > b.right) d.close(); } }); });

// ── 世界からの知らせ ──
world.on = (type, x) => ({
  sky, wind: () => happen('wind'), rain: () => { happen('rain'); say('雨です。だれかが、よろこんでいます。'); }, pet: () => happen('pet'), cat: () => say(`猫「${CAT[Math.random() * CAT.length | 0]}」`, 6), ne: () => say('猫の寝言が、こぼれました。「ネ」です。', 8), 'sun:high': () => happen('sun:high'), 'sun:down': () => happen('sun:down'),
  'sun:grab': () => say('日をつかみました。横で時刻、高さで季節。地面に押しこむと、夜。', 7), present: () => { say('現在に戻りました。'); badge(); }, year: () => { S.years++; save.touch(); say(`一年、回しました。通算${S.years}年です。`); }, season: s => { happen('season:' + s); say(`${s}になりました。「${s}」が、降りてきます。`); }, heaven: k => { happen('heaven'); say(`「${k}」を、天に返しました。`); store(); },
  star: () => { S.stars = world.stars; save.touch(); }, split: ({ k, p }) => { say(`${k}＝${p.join('＋')}　割れました。`); store(); }, hard: k => say(`「${k}」は、これ以上割れません。`), full: () => say('世界がいっぱいです。上へ放り投げて、天に返してください。', 8), sizzle: () => say('火と水は、会わせないでください。'),
  tap: ({ b, r }) => r && say(r.fx === 'breath' ? '吸って……、吐いて……。' : `${r.a}＋${r.b}＝${r.k}　${r.say}`), make: ({ r }) => { const first = !S.made[r.k]; if (first) S.made[r.k] = Date.now(); store(); if (first) { plate(`${r.a} + ${r.b} = ${r.k}`, r.say); const n = has(S.made); say(n === 1 ? 'はじめての施工です。台帳に載りました。' : `台帳に ${n} 字。のこり ${RECIPES.length - n} 字です。`); } else say(`${r.a}＋${r.b}＝${r.k}　${r.say}`); happen('make:' + r.k); if (r.fx === 'breath') setTimeout(() => say('吸って……、吐いて……。', 10), 1200); if (r.k === '神' && !S.ends.god) setTimeout(() => end('god'), 3800); }, done: () => { store(); setTimeout(() => end('done'), 900); },
}[type] || (() => {}))(x);
function store() { S.world = world.dump(); S.stars = world.stars; save.touch(); }

// ── 結末 ──
function end(kind) {
  const first = !S.ends[kind]; if (first) S.ends[kind] = Date.now(); save.touch(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); const d = new Date(), el = $('end'); el.className = kind; $('end-big').textContent = kind === 'done' ? '天国' : '猫';
  const seen = MATERIALS.flatMap(g => g[1].map(m => m[0])).filter(k => S.seen[k]).length;
  $('end-text').innerHTML = (kind === 'done' ? [`<p class="big">竣工しました。</p>`, `<p>場所は、${esc(S.place)}。いま、あなたがいるところです。</p>`, `<p>${seen ? `材料は、現実で見つけたものが${seen}種類。` : ''}運びこんだものは、ひとつもありません。ぜんぶ、はじめからここにありました。</p>`, `<p>工期　138億年前から、${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日まで。<br>天界 人事部</p>`, S.ends.god ? '' : '<p>追伸　神さまは、まだ見つかりません。猫の寝言を、よく聞いてみてください。</p>'] : ['<p class="big">「ばれましたか。」</p>', '<p>「はい、神です。7日目に休んでみたら、地上のほうが天国だったので、戻るのをやめました。」</p>', '<p>「日なたとか、あるでしょう。縁側とか。あれは、つくった本人もびっくりです。」</p>', '<p>「代行、うまいですね。このまま、おねがいします。……にゃ。」</p>']).join('');
  $('end-photo').hidden = kind !== 'done'; el.hidden = false; el.scrollTop = 0; $('end-ok').focus({ preventScroll: true }); if (kind === 'god') sound.fx('god');
}
$('end-ok').onclick = () => { const k = $('end').className; $('end').hidden = true; if (k === 'done') { world.fx.rainbow = 24; world.act('petal', { position: { x: world.W / 2, y: 200 }, ch: '花', em: 60 }); if (!world.find('天')) world.drop('天'); say('天国、営業中。引きつづき、ご利用ください。', 10); } else say('猫は、聞こえないふりをしています。', 8); strip(); store(); };
$('end-photo').onclick = () => { $('end').hidden = true; if (!world.find('天')) { world.drop('天'); } setTimeout(() => { openPhoto('天国'); photoState = '完成'; drawShot(); $('d-photo').showModal(); }, 1300); };

// ── 着信 ──
let callT; const LINES = ['もしもし。\n天界、人事部です。', '神さまが、7日目の休みに入ったまま、戻ってきません。', '名簿の上から順に、電話しています。\n出たのは、あなたが初めてです。', '世界は、まだ工事中です。\n続きを、お願いできますか。'];
function intro() { $('intro').hidden = false; $('call').hidden = false; $('talk').hidden = $('order').hidden = true; $('call-sub').textContent = '着信中'; const d = new Date(); $('od-date').textContent = `${kan(d.getMonth() + 1)}月${kan(d.getDate())}日`; $('od-place').value = S.place; }
const kan = n => (n >= 20 ? '〇一二三'[Math.floor(n / 10)] : '') + (n >= 10 ? '十' : '') + (n % 10 ? '〇一二三四五六七八九'[n % 10] : '');
$('c-no').onclick = () => { sound.blip(); const l = ['……もう一度、かけています', '……出るまで、かけます', '……ほかに、いないんです']; $('call-sub').textContent = l[callT = ((callT ?? -1) + 1) % 3]; $('c-no').parentElement.style.flexDirection = callT % 2 ? '' : 'row-reverse'; };
$('c-yes').onclick = () => { sound.bell(); $('call').hidden = true; $('talk').hidden = false; line(0); };
let lineI = 0, typing; function line(i) { lineI = i; clearInterval(typing); const el = $('talk-text'), s = LINES[i]; let n = 0; el.style.whiteSpace = 'pre-line'; if (world.calm) { el.textContent = s; n = s.length; return; } el.textContent = ''; typing = setInterval(() => { el.textContent = s.slice(0, ++n); if (n % 2) sound.blip(); if (n >= s.length) clearInterval(typing); }, 55); }
$('talk').onclick = () => { const s = LINES[lineI]; if ($('talk-text').textContent.length < s.length) { clearInterval(typing); $('talk-text').textContent = s; } else if (lineI < LINES.length - 1) line(lineI + 1); else { $('talk').hidden = true; $('order').hidden = false; } };
$('od-ok').onclick = () => { sound.stamp(); S.place = $('od-place').value; S.start = Date.now(); times = null; world.setPlace(place()); $('intro').hidden = true; world.load([]); for (const b of [...world.blocks]) world.remove(b); START.forEach(([k, x, y, a], i) => setTimeout(() => world.add(k, x * world.W, -40, { a, v: { x: 0, y: 3 } }), i * 230)); say('着任、ご苦労さまです。まずは、貼り紙をごらんください。', 9); strip(); badge(); setTimeout(store, 4000); };

// ── はじまり ──
function layout() { const t = $('top').getBoundingClientRect(), a = $('app').getBoundingClientRect(), n = $('tabs').getBoundingClientRect(); const strips = $('strip').hidden ? 62 : 0; world.inset = { top: Math.min(230, Math.max(110, t.bottom - a.top + strips)) + 10, bottom: a.bottom - n.bottom + n.height + 46 }; world.resize(); }
async function begin(d) {
  save.open(); const kept = clean(d?.save); if (kept && kept.at >= save.data.at) save.data = kept; S = save.data; sound.on = S.sound; world.stars = S.stars; await Promise.race([document.fonts.load('60px "Dela Gothic One"', '木'), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  strip(); say('', 3); world.setPlace(place()); layout(); world.setPlace(place()); if (S.start) { world.load(S.world || START); badge(); say('おかえりなさい。世界は、そのままです。'); } else { world.load([]); intro(); } sky(); tilt(); world.start(); setInterval(() => { if (!document.hidden) { sky(); badge(); } }, 20000);
  save.onChange = newer => { const was = S.start; S = save.data; sound.on = S.sound; world.stars = S.stars; world.setPlace(place()); if (S.start && (!was || newer)) { $('intro').hidden = true; world.load(S.world || START); } else if (was && !S.start) { world.load([]); intro(); } strip(); sky(); }; save.connect(); if (inClaude) Promise.resolve(window.claude.use('downloads')).then(x => downloads = x).catch(() => {});
  if (!inClaude && 'serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => {});
}
new ResizeObserver(() => world.place && layout()).observe($('app')); setInterval(() => { if (S.start && !document.hidden && world.blocks.length) { S.world = world.dump(); save.data.at = Date.now(); save.write(); } }, 15000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (S.start) { S.world = world.dump(); save.write(); } world.stop(); sound.on && sound.rain(false); } else { world.now(!world.sky.held); world.start(); sky(); } }); document.addEventListener('gesturestart', e => e.preventDefault());
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ save: { ...S, world: S.start ? world.dump() : null } })); hot?.ready ? hot.ready(begin) : begin(hot?.data ?? {});
window.world = world; // 動作確認用
