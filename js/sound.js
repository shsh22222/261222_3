// 音。録音は使わず、その場で合成する。
let ac, out, noiseBuf, rainNode, purrNode, on = true;
const AC = window.AudioContext || window.webkitAudioContext;
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21], hz = n => 220 * 2 ** (n / 12);
const wood = new Set('木林森本休困楓椿榎柊門寺社竹'), stone = new Set('石岩山玉国￥大'), wet = new Set('水雨海波泉浴シ泪沁洋清活淡沐鯨魚');

function wake() {
  if (!AC) return false;
  if (!ac) { ac = new AC(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ac.state !== 'running') ac.resume().catch(() => {});
  return on;
}
function tone(f, t = 0, len = .3, vol = .2, type = 'sine', to = 0) {
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + len);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .008); g.gain.exponentialRampToValueAtTime(.0001, s + len); o.connect(g).connect(out); o.start(s); o.stop(s + len + .05);
}
function noise(t = 0, len = .2, vol = .2, f = 1200, type = 'bandpass', q = 1, to = 0) {
  const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime + t; n.buffer = noiseBuf; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + len);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + Math.min(.03, len / 4)); g.gain.exponentialRampToValueAtTime(.0001, s + len); n.connect(b).connect(g).connect(out); n.start(s, Math.random()); n.stop(s + len + .05);
}
const chord = (ns, gap = .06, len = .7, vol = .13, type = 'triangle') => ns.forEach((n, i) => tone(hz(n), i * gap, len, vol, type));
const chirp = (base, n) => { for (let i = 0; i < n; i++) tone(base + Math.random() * 500, i * .13, .1, .12, 'sine', base * 1.5 + Math.random() * 900); };

const FX = {
  leaf: () => { noise(0, .9, .1, 4200, 'highpass'); chord([12, 16, 19]); }, petal: () => chord([19, 16, 21, 24], .09, .9, .08, 'sine'), rest: () => tone(330, 0, 1.2, .12, 'sine', 180), light: () => chord([12, 16, 19, 24, 28], .05, 1.3, .1), dark: () => { tone(110, 0, 2.6, .25, 'sawtooth', 55); },
  freeze: () => { for (let i = 0; i < 7; i++) tone(i % 2 ? 1100 : 1500, i * .5, .05, .14, 'square'); }, clear: () => chord([7, 12, 19, 24], .07, 1), star: () => { for (let i = 0; i < 9; i++) tone(hz(24 + i * 3), i * .05, .35, .07); }, hop: () => tone(260, 0, .18, .2, 'sine', 620),
  chime: () => { for (let i = 0; i < 5; i++) tone(hz(24 + PENTA[Math.random() * 8 | 0]), i * .16, 1.6, .08); }, bird: () => chirp(2100, 5), peep: () => noise(0, .15, .06, 3000), bark: () => { for (const t of [0, .22]) { tone(420, t, .13, .3, 'sawtooth', 190); noise(t, .1, .15, 900); } }, gold: () => chord([12, 16, 19, 24, 28, 31], .07, 1.2, .1),
  shiver: () => { for (let i = 0; i < 8; i++) tone(180, i * .09, .06, .14, 'square'); }, escape: () => { for (let i = 0; i < 6; i++) noise(i * .33, .09, .3, 500); }, spin: () => { tone(160, 0, 3, .16, 'triangle', 640); noise(0, 3, .12, 400, 'bandpass', 2, 1600); }, heaven: () => chord([0, 7, 12, 16, 19, 24, 28, 31, 36], .11, 2.8, .1), done: () => [0, .5, 1, 1.5].forEach((t, i) => [0, 4, 7, 12].forEach((n, j) => tone(hz(n + [0, 5, 7, 12][i]), t + j * .03, 2.4, .1, 'triangle'))),
  sea: () => { noise(0, 3.4, .32, 300, 'lowpass', 1, 1100); noise(3, 4, .22, 1000, 'lowpass', 1, 260); }, wave: () => noise(0, 2.4, .35, 1400, 'lowpass', 1, 240), bath: () => { noise(0, 2.6, .24, 700, 'lowpass', 1, 1500); tone(hz(12), 1.4, .9, .1); tone(hz(16), 1.7, 1, .1); }, quake: () => { tone(70, 0, .6, .5, 'sine', 32); noise(0, .4, .3, 140, 'lowpass'); }, sand: () => noise(0, 1.1, .12, 5200, 'highpass'), steam: () => noise(0, 1.3, .14, 2600, 'highpass'),
  storm: () => { noise(0, 3.4, .4, 350, 'bandpass', 1.4, 1500); noise(.6, 2.8, .25, 900, 'bandpass', 2, 300); }, snowy: () => chord([24, 28, 31], .14, 1.4, .06, 'sine'), snow: () => chord([24, 31, 28, 36, 33], .2, 1.8, .06, 'sine'), fish: () => { tone(240, 0, .14, .25, 'sine', 780); noise(.18, .3, .2, 900, 'lowpass'); }, spout: () => { tone(90, 0, 1.6, .25, 'sine', 210); noise(.1, 1.3, .25, 1800, 'highpass'); }, fire: () => { noise(0, 1.6, .28, 380, 'lowpass', 1, 1300); for (let i = 0; i < 9; i++) noise(Math.random() * 1.6, .03, .3, 2600); }, sprout: () => { for (let i = 0; i < 7; i++) tone(hz(12 + PENTA[i]), i * .06, .12, .12, 'sine', hz(16 + PENTA[i])); },
  thunder: () => { noise(0, .25, .6, 3200, 'highpass'); noise(.08, 2.4, .6, 220, 'lowpass', 1, 60); tone(60, .08, 1.8, .4, 'sine', 30); }, rainbow: () => chord([12, 14, 16, 19, 21, 24, 26], .13, 1.6, .09, 'sine'), buzz: () => { tone(620, 0, 1.1, .07, 'sawtooth', 720); tone(628, 0, 1.1, .07, 'sawtooth', 690); }, spring: () => { for (let i = 0; i < 12; i++) tone(500 + Math.random() * 900, i * .07, .09, .12, 'sine', 1300 + Math.random() * 700); }, drop: () => { for (let i = 0; i < 4; i++) tone(700, i * .22, .1, .16, 'sine', 1500); }, slash: () => { noise(0, .16, .5, 6000, 'highpass'); tone(2400, .04, .5, .1, 'triangle', 2200); }, flat: () => tone(300, 0, .5, .2, 'sine', 90),
  breath: () => { noise(0, 4, .1, 300, 'lowpass', 1, 900); noise(5.2, 5.4, .1, 900, 'lowpass', 1, 220); }, poke: () => tone(900, 0, .08, .25, 'square', 1700), god: () => chord([-12, 0, 7, 12, 19, 24, 28], .16, 3.2, .1, 'sine'), wind: () => noise(0, .7, .22, 500, 'bandpass', 1.5, 1500), sun: () => chord([0, 12], .05, .8, .1, 'sine'), meow: () => { tone(520, 0, .2, .16, 'triangle', 900); tone(900, .2, .4, .16, 'triangle', 430); },
};

export const sound = {
  wake, get on() { return on; }, set on(v) { on = v; if (!v) { this.rain(false); this.purr(false); } },
  hit(ch, v) { if (!ac || !on || ac.state !== 'running') return; const p = Math.min(.3, v * .022), n = PENTA[ch.codePointAt(0) % 10]; if (wood.has(ch)) tone(hz(n + 7), 0, .13, p * 1.3, 'triangle'); else if (stone.has(ch)) { tone(hz(n - 17), 0, .22, p * 1.6); noise(0, .05, p, 900); } else if (wet.has(ch)) tone(hz(n + 5), 0, .12, p, 'sine', hz(n + 17)); else { tone(hz(n), 0, .18, p, 'triangle'); noise(0, .025, p * .5, 2200); } },
  fuse() { if (wake()) { noise(0, .12, .4, 1600); chord([0, 7, 12, 19], .03, .6, .15); } },
  split() { if (wake()) { noise(0, .08, .5, 3000); tone(700, 0, .2, .2, 'square', 200); } },
  fx(n) { if (wake()) FX[n]?.(); },
  tick(k) { if (wake()) tone(420 + k * 500, 0, .05, .12, 'square'); },
  blip() { if (wake()) tone(300 + Math.random() * 90, 0, .045, .07, 'square'); },
  bell() { if (wake()) for (let i = 0; i < 14; i++) tone(i % 2 ? 1320 : 1056, i * .06, .06, .13, 'square'); },
  stamp() { if (wake()) { tone(95, 0, .25, .6, 'sine', 45); noise(0, .1, .5, 1800); chord([12, 19, 24], .02, .5, .16, 'square'); } },
  /** 「ヨシ！」。日本語の声があれば声で */
  yoshi(voice) { this.stamp(); if (!on || !voice) return; try { const v = speechSynthesis.getVoices().find(x => /^ja/i.test(x.lang)); if (!v) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance('ヨシ！'); u.voice = v; u.lang = 'ja-JP'; u.rate = 1.15; u.pitch = .8; speechSynthesis.speak(u); } catch { /* 声がなくても進む */ } },
  rain(v) { if (v && !rainNode && wake()) { const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noiseBuf; n.loop = true; b.type = 'highpass'; b.frequency.value = 2400; g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(.09, ac.currentTime + .5); n.connect(b).connect(g).connect(out); n.start(); rainNode = { n, g }; } else if (!v && rainNode) { rainNode.g.gain.linearRampToValueAtTime(0, ac.currentTime + 1); rainNode.n.stop(ac.currentTime + 1.1); rainNode = null; } },
  purr(v) { if (v && !purrNode && wake()) { const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 52; l.frequency.value = 23; lg.gain.value = .06; g.gain.value = .07; l.connect(lg).connect(g.gain); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; o.connect(f).connect(g).connect(out); o.start(); l.start(); purrNode = [o, l]; } else if (!v && purrNode) { purrNode.forEach(o => o.stop()); purrNode = null; } },
};
try { speechSynthesis.getVoices(); } catch { /* 無い環境もある */ }
