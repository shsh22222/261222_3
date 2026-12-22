// 耳からの天国。録音は使わず、その場で音を作る（だから通信なしで鳴る）。
let ac, out, noise = {};
const playing = new Map();

function boot() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  out = ac.createGain(); out.gain.value = 0.9; const lim = ac.createDynamicsCompressor(); out.connect(lim).connect(ac.destination);
  const make = f => { const n = ac.sampleRate * 6, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) f(b.getChannelData(c), n); return b; };
  noise.white = make((d, n) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; });
  noise.brown = make((d, n) => { let v = 0; for (let i = 0; i < n; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.2; } const g = 2000; for (let i = 0; i < g; i++) d[i] = d[i] * i / g + d[n - g + i] * (1 - i / g); });
}
const src = (kind, bus, rate = 1) => { const s = ac.createBufferSource(); s.buffer = noise[kind]; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 5); bus.nodes.push(s); return s; };
const filt = (type, f, q = 0.7) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
const gain = v => { const n = ac.createGain(); n.gain.value = v; return n; };
const lfo = (bus, hz, depth, param) => { const o = ac.createOscillator(), g = gain(depth); o.frequency.value = hz; o.connect(g).connect(param); o.start(); bus.nodes.push(o); };
const every = (bus, lo, hi, fn) => { const go = () => { if (bus.dead) return; fn(ac.currentTime + 0.03); bus.timer = setTimeout(go, (lo + Math.random() * (hi - lo)) * 1000); }; go(); };
function tone(bus, at, f, dur, vol, type = 'sine', pan = 0) {
  const o = ac.createOscillator(), g = gain(0), p = ac.createStereoPanner(); o.type = type; o.frequency.value = f; p.pan.value = pan;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(p).connect(bus.g); o.start(at); o.stop(at + dur + 0.05);
}

const MAKE = {
  wave(b) { [[0.09, 520, 0.5], [0.063, 900, 0.22]].forEach(([hz, f, v]) => { const l = filt('lowpass', f), g = gain(v); src('white', b, 0.7).connect(l).connect(g).connect(b.g); lfo(b, hz, v * 0.85, g.gain); lfo(b, hz, f * 0.5, l.frequency); }); src('brown', b).connect(gain(0.5)).connect(b.g); },
  rain(b) { src('white', b).connect(filt('highpass', 1400)).connect(filt('lowpass', 7500)).connect(gain(0.11)).connect(b.g); src('brown', b).connect(gain(0.28)).connect(b.g); every(b, 0.05, 0.4, t => tone(b, t, 900 + Math.random() * 1900, 0.05, 0.05 * Math.random(), 'sine', Math.random() * 1.6 - 0.8)); },
  fire(b) { src('brown', b).connect(filt('lowpass', 420)).connect(gain(0.9)).connect(b.g); every(b, 0.05, 0.6, t => { const s = ac.createBufferSource(), f = filt('bandpass', 1200 + Math.random() * 3600, 1.5), g = gain(0); s.buffer = noise.white; g.gain.setValueAtTime(0.1 + Math.random() * 0.75, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.012 + Math.random() * 0.05); s.connect(f).connect(g).connect(b.g); s.start(t, Math.random() * 5, 0.1); }); },
  river(b) { [[700, 0.35, 0.21], [1500, 0.18, 0.33], [2600, 0.08, 0.5]].forEach(([f, v, hz]) => { const p = filt('bandpass', f, 1.1), g = gain(v); src('white', b, 0.9).connect(p).connect(g).connect(b.g); lfo(b, hz, f * 0.22, p.frequency); lfo(b, hz * 1.7, v * 0.35, g.gain); }); every(b, 0.08, 0.5, t => tone(b, t, 380 + Math.random() * 700, 0.09, 0.05 * Math.random(), 'sine', Math.random() - 0.5)); },
  bugs(b) { [[4150, -0.5, 0], [4420, 0.45, 1.3]].forEach(([f, pan, d]) => every(b, 2.6, 4.4, t => { for (let i = 0; i < 22; i++) tone(b, t + d + i * 0.055, f, 0.07, 0.028 * Math.sin((i + 1) / 23 * Math.PI), 'sine', pan); })); every(b, 0.9, 1.7, t => { for (let i = 0; i < 4; i++) tone(b, t + i * 0.09, 3100, 0.06, 0.011, 'triangle', 0.8); }); src('brown', b).connect(gain(0.12)).connect(b.g); },
  chime(b) { const s = [1568, 1760, 2093, 2349, 2637, 3136]; every(b, 1.4, 6, t => { const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const f = s[Math.floor(Math.random() * s.length)], a = t + i * (0.12 + Math.random() * 0.2), p = Math.random() - 0.5; tone(b, a, f, 2.6, 0.06, 'sine', p); tone(b, a, f * 2.76, 1.1, 0.018, 'sine', p); } }); },
};
export const SOUNDS = [['wave', '波'], ['rain', '雨'], ['river', '小川'], ['fire', 'たき火'], ['bugs', '秋の虫'], ['chime', '風鈴']];

export function toggle(id) {
  boot();
  if (playing.has(id)) { stop(id); return false; }
  const b = { g: gain(0), nodes: [], dead: false }; b.g.connect(out); MAKE[id](b);
  b.g.gain.linearRampToValueAtTime(1, ac.currentTime + 1.2); playing.set(id, b); return true;
}
function stop(id, sec = 1) {
  const b = playing.get(id); if (!b) return; playing.delete(id);
  b.g.gain.cancelScheduledValues(ac.currentTime); b.g.gain.setValueAtTime(b.g.gain.value, ac.currentTime); b.g.gain.linearRampToValueAtTime(0, ac.currentTime + sec);
  setTimeout(() => { b.dead = true; clearTimeout(b.timer); b.nodes.forEach(n => { try { n.stop(); } catch { /* 停止済み */ } }); b.g.disconnect(); }, sec * 1000 + 80);
}
export const stopAll = (sec = 1.5) => [...playing.keys()].forEach(id => stop(id, sec));
export const isOn = id => playing.has(id);
/** おりん。始まりと終わり、そして島に何かが生まれたとき */
export function bell(soft) {
  try { boot(); const b = { g: out }, t = ac.currentTime + 0.02, f = soft ? 784 : 392; [[1, 0.16, 5], [2.74, 0.05, 3], [5.2, 0.02, 1.6]].forEach(([k, v, d]) => tone(b, t, f * k, soft ? d * 0.5 : d, v)); } catch { /* 音が出せない環境では黙っている */ }
}
