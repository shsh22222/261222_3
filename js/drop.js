// 迷い・悩み・ためらいを、ここで終わらせる道具。書いた文は、どこにも残さない。
import { dice } from './orders.js';
const $ = id => document.getElementById(id), wait = ms => new Promise(f => setTimeout(f, ms));

/** 画面いっぱいに 5 4 3 2 1。数えおわったら true、止めたら false */
export function countdown(sound, last = 'いま、動いてください。') {
  return new Promise(done => {
    let n = 5, t; const box = $('count'), num = $('ct-n'), end = v => { clearTimeout(t); box.hidden = true; done(v); }; box.hidden = false; box.classList.remove('go'); $('ct-stop').onclick = () => end(false);
    const tick = () => { if (n) { num.textContent = n; num.classList.remove('hit'); void num.offsetWidth; num.classList.add('hit'); sound.count(n); navigator.vibrate?.(35); n--; t = setTimeout(tick, 1000); } else { box.classList.add('go'); num.textContent = last; sound.go(); navigator.vibrate?.(200); t = setTimeout(() => end(true), 1500); } }; tick(); $('ct-stop').focus();
  });
}
/** 時間をはかる。止めても、時間がきても終わる */
export function timer(min, sound, title = '') {
  return new Promise(done => {
    const box = $('clock'), end = Date.now() + min * 6e4; let t, over = false; $('ck-t').textContent = title; $('ck-stop').textContent = 'ここで止める'; box.hidden = false; const shut = () => { clearInterval(t); box.hidden = true; done(over); }; $('ck-stop').onclick = shut;
    const tick = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); $('ck-n').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (!s && !over) { over = true; clearInterval(t); sound.done(); navigator.vibrate?.([200, 100, 200]); $('ck-t').textContent = '時間です。途中でも、手を止めてください。'; $('ck-stop').textContent = '終わる'; } }; tick(); t = setInterval(tick, 250);
  });
}
/** slip: 紙に出す関数。finish(文): 終わったとき。quit: やめたとき */
export function dropper({ slip, el, btn, sound, help, finish, quit }) {
  const big = (t, sub, on) => { const b = btn('', on, 'btn pick'); b.append(el('b', { textContent: t }), el('span', { textContent: sub })); return b; }, row = (...k) => el('div', { className: 'row' }, ...k), links = (...k) => el('div', { className: 'links' }, ...k), back = f => btn('もどる', f, 'link'), cut = t => (t.length > 26 ? `${t.slice(0, 25)}…` : t);
  const field = (label, max, rows) => { const i = el(rows ? 'textarea' : 'input', { maxLength: max, autocomplete: 'off', ...(rows ? { rows } : { type: 'text' }) }); return [i, el('label', { className: 'field' }, label ? el('span', { textContent: label }) : null, i)]; }, need = (b, ...f) => { const c = () => { b.disabled = f.some(i => !i.value.trim()); }; f.forEach(i => { i.oninput = c; }); c(); return b; };
  const keep = '書いた文は、保存も送信もしません。', care = '体の不調、暴力、お金の困りごとは、捨てずに、人に渡してください。';
  function top() { slip({ a: 'なにを、', b: '捨てますか？', body: [el('div', { className: 'picks' }, big('迷い', 'どっちにするか、決められない', doubt), big('悩み', '同じ事を、ずっと考えてしまう', worry), big('ためらい', 'やるだけなのに、始められない', stall)), links(back(quit), help())] }); }
  // 迷い：くじで決める。がっかりしたら、本音はもう片方
  function doubt() {
    const [a, fa] = field('片方', 20), [b, fb] = field('もう片方', 20), go = need(btn('くじで決める', () => draw(a.value.trim(), b.value.trim()), 'btn red wide'), a, b);
    slip({ a: '迷っている2つを、', b: '書いてください。', how: keep, note: '大きなお金、体のこと、仕事や人との別れは、くじで決めません。人に相談してください。', body: [fa, fb, row(go), links(back(top))] }); a.focus();
  }
  async function draw(a, b) {
    const boxes = [a, b].map(t => el('p', { className: 'lot', textContent: t })), n = dice() < .5 ? 0 : 1; slip({ a: 'くじを、', b: '引いています。', body: [el('div', { className: 'lots' }, ...boxes)] });
    for (let i = 0, d = 70; i < 14 + n; i++, d *= 1.13) { boxes.forEach((x, j) => x.classList.toggle('on', j === i % 2)); sound.print(); await wait(d); } boxes.forEach((x, j) => x.classList.toggle('on', j === n)); sound.fuse(); await wait(700); if (!boxes[0].isConnected) return;
    const [hit, miss] = n ? [b, a] : [a, b]; slip({ a: `「${cut(hit)}」に`, b: '決まりました。', how: 'いま、少しがっかりしましたか？ それなら、本当に選びたいのは、もう片方です。', body: [row(btn('がっかりした', () => fixed(miss)), btn('これでいい', () => fixed(hit), 'btn red wide'))] });
  }
  function fixed(t) { slip({ a: `「${cut(t)}」に`, b: 'してください。', how: '迷いは、ここで終わりです。もう、くらべなくて大丈夫です。', body: [row(btn('終わる', () => finish('迷いを、くじで終わらせた世界'), 'btn red'))] }); }
  // 悩み：自分で動かせるなら2分だけ。動かせないなら、シュレッダー
  function worry() {
    const [w, f] = field('', 80, 3), go = need(btn('次へ', () => ask(w.value.trim()), 'btn red'), w); w.setAttribute('aria-label', '悩み'); slip({ a: 'いま、頭にある悩みを、', b: '1つ書いてください。', how: keep, body: [f, row(go), links(back(top), help())] }); w.focus();
  }
  const memo = t => el('p', { className: 'memo', textContent: t });
  function ask(t) { slip({ a: 'それは、今日、', b: '自分の手で動かせますか？', body: [memo(t), row(btn('動かせない', () => bin(t)), btn('少し動かせる', () => two(t))), el('p', { className: 'note', textContent: care }), links(back(worry), help())] }); }
  function two(t) { slip({ a: 'それなら、2分だけ、', b: 'いまやってください。', how: '2分たったら、途中でも手を止めます。残りの時間は、考えなくて大丈夫です。', body: [memo(t), row(btn('2分はかる', async () => { await timer(2, sound, t); slip({ a: '今日の分は、', b: '終わりました。', how: '続きは、明日の自分に渡します。', body: [memo(t), row(btn('シュレッダーにかける', e => shred(e.currentTarget, '悩みを、2分だけ動かした世界'), 'btn red'))] }); }, 'btn red')), links(back(() => ask(t)))] }); }
  function bin(t) { slip({ a: 'それなら、今日のあなたの', b: '仕事ではありません。', how: '紙ごと、細かく切ります。', body: [memo(t), row(btn('シュレッダーにかける', e => shred(e.currentTarget, '悩みを、シュレッダーにかけた世界'), 'btn red')), links(back(() => ask(t)))] }); }
  async function shred(b, world) {
    const m = $('slip').querySelector('.memo'), r = m.getBoundingClientRect(), N = 18, box = el('div', { className: 'shred' }); b.disabled = true; box.style.height = `${r.height}px`; box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < N; i++) { const s = el('i'); const k = m.cloneNode(true); s.style.cssText = `left:${i / N * 100}%;width:${100 / N}%;--d:${Math.random() * .5}s;--x:${(Math.random() - .5) * 60}px;--r:${(Math.random() - .5) * 70}deg`; k.style.cssText = `width:${r.width}px;height:${r.height}px;margin-left:${-i / N * r.width}px`; s.append(k); box.append(s); }
    m.replaceWith(box); sound.shred(); await wait(1500); slip({ a: 'なくなりました。', how: '大事なことなら、また思い出します。思い出したら、また捨ててください。', body: [row(btn('終わる', () => finish(world), 'btn red'))] });
  }
  // ためらい：5つ数えて、始める
  function stall() {
    const [w, f] = field('', 30), go = need(btn('5つ数える', async () => { const t = w.value.trim(); if (await countdown(sound)) started(t); }, 'btn red'), w); w.setAttribute('aria-label', '始められないこと'); slip({ a: '始められないことを、', b: '1つ書いてください。', how: `例：皿を洗う、返事を書く、くつをはく。${keep}`, body: [f, row(go), links(back(top), help())] }); w.focus();
  }
  function started(t) { slip({ a: `「${cut(t)}」を、`, b: '始めてください。', how: '考えるのは、始めてからで大丈夫です。2分だけでも、始めたことになります。', body: [row(btn('2分はかる', async () => { await timer(2, sound, t); finish('ためらいを、5つ数えて越えた世界'); }), btn('始めました', () => finish('ためらいを、5つ数えて越えた世界'), 'btn red wide'))] }); }
  return { top, doubt, worry, stall };
}
