// 記録。この端末と、アーティファクトとして開いたときは本人だけの保管場所の両方に置く。
const KEY = 'kamisama-daiko-v1';
export const fresh = () => ({ v: 1, reset: 0, start: 0, place: '東京', sound: true, voice: true, tilt: false, made: {}, seen: {}, miracles: {}, wishes: {}, checks: {}, ends: {}, nowWish: '', guide: '', split: 0, nextMiracle: 0, stars: 0, years: 0, world: null, at: 0 });

const early = (a, b) => { const o = { ...a }; for (const k in b) o[k] = k in o ? Math.min(o[k], b[k]) : b[k]; return o; };
const most = (a, b) => { const o = { ...a }; for (const k in b) o[k] = Math.max(o[k] || 0, b[k]); return o; };
/** 二つの端末の記録を合わせる。つくった字は減らない。やり直したときは、新しいほうだけ */
export function merge(a, b) {
  if (!b || b.v !== 1) return a; if (!a) return { ...fresh(), ...b }; if (a.reset !== b.reset) return { ...fresh(), ...(a.reset > b.reset ? a : b) };
  const n = b.at > a.at ? b : a, starts = [a.start, b.start].filter(Boolean); return { ...fresh(), ...n, start: starts.length ? Math.min(...starts) : 0, made: early(a.made, b.made), wishes: early(a.wishes, b.wishes), checks: early(a.checks, b.checks), ends: early(a.ends, b.ends), miracles: most(a.miracles, b.miracles), seen: most(a.seen, b.seen), stars: Math.max(a.stars, b.stars), years: Math.max(a.years, b.years) };
}
const plain = o => o && typeof o === 'object' && !Array.isArray(o);
/** 外から来た記録を、知っている形だけにする */
export function clean(o) {
  if (!plain(o) || o.v !== 1) return null; const f = fresh(), out = {};
  for (const k in f) { const v = o[k]; if (k === 'world') out[k] = Array.isArray(v) ? v.filter(x => Array.isArray(x) && typeof x[0] === 'string' && x.slice(1).every(Number.isFinite) && x.length === 4).slice(0, 32) : null; else if (plain(f[k])) out[k] = plain(v) ? Object.fromEntries(Object.entries(v).filter(([, n]) => Number.isFinite(n))) : {}; else out[k] = typeof v === typeof f[k] ? v : f[k]; }
  if (!Number.isFinite(out.start)) out.start = 0; return out;
}
export class Save {
  constructor() { this.data = fresh(); this.onChange = () => {}; this.cloud = null; this.kept = false; }
  open() { try { const d = clean(JSON.parse(localStorage.getItem(KEY) || 'null')); if (d) this.data = d; this.kept = true; } catch { /* 使えない環境では、開いているあいだだけ */ } return this.data; }
  touch() { this.data.at = Date.now(); clearTimeout(this.t); this.t = setTimeout(() => this.write(), 400); }
  write() { clearTimeout(this.t); try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { this.kept = false; } this.push(); }
  push() { if (!this.data.start && !this.data.reset) return; if (!this.cloud || this.busy) { this.again = !!this.cloud; return; } this.busy = true; const d = JSON.stringify(this.data); this.cloud({ json: d, at: this.data.at }).catch(() => {}).finally(() => { setTimeout(() => { this.busy = false; if (this.again) { this.again = false; this.push(); } }, 2500); }); }
  async connect() {
    const use = window.claude?.use; if (!use) return;
    try {
      const [db, user] = await Promise.all(['db', 'user'].map(n => Promise.resolve(use.call(window.claude, n)).catch(() => null))); const id = await user?.id(); if (!db || !id) return; const doc = db.doc(`data/users/${id}/save`);
      doc.onSnapshot(s => {
        let theirs = null; if (s.exists) try { theirs = clean(JSON.parse(s.data().json)); } catch { /* 読めなければ使わない */ }
        const before = JSON.stringify(this.data), first = !this.cloud, newer = first && theirs?.at > this.data.at; this.data = merge(this.data, theirs); if (JSON.stringify(this.data) !== before) { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 次の機会に */ } this.onChange(newer); }
        if (first && !s.metadata?.fromCache) { this.cloud = d => doc.set(d); this.kept = true; this.push(); }
      }, () => {});
    } catch { /* つながらなければ、この端末だけで動く */ }
  }
  reset() { const { place, sound, voice, tilt } = this.data; this.data = { ...fresh(), place, sound, voice, tilt, reset: Date.now() }; this.data.at = Date.now(); this.write(); }
}
