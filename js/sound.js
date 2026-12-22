// 音。録音は使わず、その場で合成する。
let ac, out, buf, on = true, lastHit = 0;
const AC = window.AudioContext || window.webkitAudioContext;
function wake() { if (!AC || !on) return false; if (!ac) { ac = new AC(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state !== 'running') ac.resume().catch(() => {}); return true; }
function tone(f, t = 0, len = .3, vol = .2, type = 'sine', to = 0) { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + len); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .008); g.gain.exponentialRampToValueAtTime(.0001, s + len); o.connect(g).connect(out); o.start(s); o.stop(s + len + .05); }
function noise(t, len, vol, f, type = 'bandpass', to = 0) { const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime + t; n.buffer = buf; b.type = type; b.frequency.setValueAtTime(f, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + len); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.0001, s + len); n.connect(b).connect(g).connect(out); n.start(s, Math.random() * .5); n.stop(s + len + .05); }
const hz = n => 220 * 2 ** (n / 12);
export const sound = {
  wake, get on() { return on; }, set on(v) { on = v; },
  thud(v, size) { if (!ac || !on || ac.state !== 'running' || ac.currentTime - lastHit < .05) return; lastHit = ac.currentTime; const p = Math.min(.5, v * .04); tone(9000 / size + 40, 0, .2, p, 'sine', 42); noise(0, .06, p * .5, 700, 'lowpass'); },
  pen() { if (wake()) noise(0, .05, .06, 3200); },
  cut() { if (wake()) { noise(0, .16, .28, 5200, 'highpass'); noise(.13, .1, .22, 2600); } },
  fuse() { if (wake()) { noise(0, .1, .35, 1500); [0, 7, 12].forEach((n, i) => tone(hz(n), i * .05, .5, .15, 'triangle')); } },
  tap() { if (wake()) tone(520, 0, .05, .07, 'triangle'); },
  print() { if (ac && on && ac.state === 'running') noise(0, .025, .05, 2100); },
  tear() { if (wake()) noise(0, .2, .16, 2600, 'bandpass', 900); },
  count(n) { if (wake()) { tone(hz(12), 0, .16, .22, 'square'); if (n === 1) tone(hz(12), .5, .1, .12, 'square'); } },
  go() { if (wake()) { tone(hz(24), 0, .7, .22, 'square'); tone(hz(19), 0, .7, .12, 'triangle'); } },
  shred() { if (wake()) { noise(0, 1.2, .22, 900, 'bandpass', 2400); tone(95, 0, 1.1, .12, 'sawtooth', 130); } },
  done() { if (wake()) [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(hz(n), i * .13, 1.6, .12, 'triangle')); },
};
