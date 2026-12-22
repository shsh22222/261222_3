// 写真の上に、指で字を書いてくり抜く画面。本物の字は、四角く囲む。
import { cut, strokePath, canvas } from './piece.js';
const $ = id => document.getElementById(id);
let st = null;

/** photo: 絵の入った canvas。part: data.js の部品。返り値は部品のもと。やめたら null */
export function trace(photo, part, { tip, sound, paper } = {}) {
  const box = $('trace'), cv = $('tr-cv'), c = cv.getContext('2d'); box.hidden = false; const find = part.way === 'find';
  $('tr-do').textContent = find ? `「${part.k}」の字を、指で四角く囲んでください。` : `${paper ? '白い紙' : '写真'}の上に、指で「${part.k}」と書いてください。`; $('tr-tip').textContent = find ? '左上から右下へ、指をすべらせます。' : tip; $('tr-model').hidden = find;
  return new Promise(done => {
    st = { photo, part, find, strokes: [], rect: null, t0: performance.now(), redo: 0, on: true }; const s = st;
    const fit = () => { const r = $('tr-area').getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), k = Math.min(r.width / photo.width, r.height / photo.height); s.k = k; s.d = d; cv.style.width = `${photo.width * k}px`; cv.style.height = `${photo.height * k}px`; cv.width = Math.round(photo.width * k * d); cv.height = Math.round(photo.height * k * d); s.mask = canvas(cv.width, cv.height); };
    const width = () => { const p = s.strokes.flat(), xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2), m = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * s.k; return Math.min(34, Math.max(11, m * .125)) / s.k; };
    const length = () => s.strokes.reduce((a, t) => { for (let i = 2; i < t.length; i += 2) a += Math.hypot(t[i] - t[i - 2], t[i + 1] - t[i - 1]); return a; }, 0) * s.k;
    const draw = now => {
      if (!s.on) return; requestAnimationFrame(draw); const z = s.k * s.d; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(photo, 0, 0, cv.width, cv.height); const some = s.strokes.length || s.rect;
      if (some) { c.fillStyle = paper ? 'rgba(0,0,0,.12)' : 'rgba(10,9,8,.5)'; c.fillRect(0, 0, cv.width, cv.height); }
      if (s.rect) { const [x, y, w, h] = s.rect.map(v => v * z); if (w > 1 && h > 1) c.drawImage(photo, s.rect[0], s.rect[1], s.rect[2], s.rect[3], x, y, w, h); c.strokeStyle = '#fff'; c.lineWidth = 3 * s.d; c.strokeRect(x, y, w, h); }
      if (s.strokes.length) {
        const b = width(), q = s.mask.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, cv.width, cv.height); q.setTransform(z, 0, 0, z, 0, 0); q.lineCap = q.lineJoin = 'round'; strokePath(q, s.strokes); q.lineWidth = b; q.stroke(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-in'; if (paper) { q.fillStyle = '#111'; q.fillRect(0, 0, cv.width, cv.height); } else q.drawImage(photo, 0, 0, cv.width, cv.height);
        c.setTransform(z, 0, 0, z, 0, 0); c.lineCap = c.lineJoin = 'round'; strokePath(c, s.strokes); if (!paper) { c.strokeStyle = '#fff'; c.lineWidth = b + 5 / s.k; c.stroke(); } c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(s.mask, 0, 0);
      } else if (!find && !s.pen) { // お手本。書きはじめるまで、指の動きをくり返す
        const u = Math.min(cv.width, cv.height) * .52, ox = (cv.width - u) / 2, oy = (cv.height - u) / 2, g = part.guide, L = g.map(t => t.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - t[i][0], p[1] - t[i][1]), 0)), sum = L.reduce((a, b) => a + b, 0); let left = (((now - s.t0) / 2600) % 1.35) * sum, tip = null; c.lineCap = c.lineJoin = 'round'; c.beginPath();
        for (let i = 0; i < g.length && left > 0; i++) { c.moveTo(ox + g[i][0][0] * u, oy + g[i][0][1] * u); for (let j = 1; j < g[i].length && left > 0; j++) { const [a, b] = [g[i][j - 1], g[i][j]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), f = Math.min(1, left / d); tip = [ox + (a[0] + (b[0] - a[0]) * f) * u, oy + (a[1] + (b[1] - a[1]) * f) * u]; c.lineTo(...tip); left -= d; } }
        c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 13 * s.d; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 7 * s.d; c.setLineDash([1, 14 * s.d]); c.stroke(); c.setLineDash([]); if (tip) { c.beginPath(); c.arc(...tip, 15 * s.d, 0, 7); c.fillStyle = '#d7000f'; c.fill(); c.lineWidth = 4 * s.d; c.stroke(); }
      }
    };
    const at = e => { const r = cv.getBoundingClientRect(); return [Math.min(photo.width, Math.max(0, (e.clientX - r.left) / s.k)), Math.min(photo.height, Math.max(0, (e.clientY - r.top) / s.k))]; }, r1 = v => Math.round(v * 10) / 10;
    const ready = () => { $('tr-cut').disabled = find ? !(s.rect && s.rect[2] * s.k > 24 && s.rect[3] * s.k > 24) : length() < 60; $('tr-redo').disabled = !s.strokes.length && !s.rect; };
    cv.onpointerdown = e => { if (s.pen != null) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* 合成の操作では失敗する */ } s.pen = e.pointerId; const p = at(e); if (find) { s.from = p; s.rect = [...p, 0, 0]; } else s.strokes.push(p.map(r1)); $('tr-msg').textContent = ''; sound?.pen(); };
    cv.onpointermove = e => { if (s.pen !== e.pointerId) return; for (const v of e.getCoalescedEvents?.() || [e]) { const p = at(v); if (find) s.rect = [Math.min(p[0], s.from[0]), Math.min(p[1], s.from[1]), Math.abs(p[0] - s.from[0]), Math.abs(p[1] - s.from[1])]; else { const t = s.strokes.at(-1); if (Math.hypot(p[0] - t.at(-2), p[1] - t.at(-1)) * s.k > 2.5) t.push(...p.map(r1)); } } };
    cv.onpointerup = cv.onpointercancel = e => { if (s.pen !== e.pointerId) return; s.pen = null; ready(); };
    const clear = () => { s.strokes = []; s.rect = null; s.t0 = performance.now(); ready(); }, end = v => { s.on = false; st = null; removeEventListener('resize', fit); box.hidden = true; done(v); };
    $('tr-redo').onclick = () => { clear(); $('tr-model').classList.toggle('show', ++s.redo > 1); }; $('tr-quit').onclick = () => end(null);
    $('tr-model').classList.remove('show'); $('tr-model').onclick = () => { const u = Math.min(photo.width, photo.height) * .62, x = (photo.width - u) / 2, y = (photo.height - u) / 2; s.strokes = part.guide.map(t => t.flatMap(p => [r1(x + p[0] * u), r1(y + p[1] * u)])); ready(); $('tr-cut').focus(); };
    $('tr-cut').onclick = () => { if ($('tr-cut').disabled) return; end({ ...cut(photo, s.strokes, find ? 1 : width(), find ? s.rect : null), ...(paper ? { ink: '#111111' } : {}) }); };
    $('tr-msg').textContent = ''; fit(); addEventListener('resize', fit); clear(); requestAnimationFrame(draw); cv.focus?.();
  });
}
