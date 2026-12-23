// 記録。写真は端末の中だけ。claude.ai で開いたときは、くり抜いた字の控えを本人だけの保管場所にも置く。
export const fresh = () => ({ v: 1, at: 0, start: 0, stage: [], made: {}, heavens: [], done: [], log: {}, past: [], cur: '', roll: 0, passed: [], sign: '', via: false, fail: false, last: '', step: '', goal: '天国', since: 0, mood: '', min: 0, where: '', home: '東京', maker: 'この世', sound: true, photo: '' });
const plain = o => !!o && typeof o === 'object' && !Array.isArray(o);
export function clean(o) { if (!plain(o) || o.v !== 1) return null; const f = fresh(); for (const k in f) { const v = o[k]; if (Array.isArray(f[k]) ? Array.isArray(v) : plain(f[k]) ? plain(v) : typeof v === typeof f[k]) f[k] = v; } return f; }
/** 2台の記録を合わせる。新しいほうを土台に、できた字と天国は両方残す */
export function merge(a, b) {
  if (!a) return b; if (!b) return a; const n = b.at > a.at ? b : a, o = n === a ? b : a, uniq = (l, k) => [...new Map(l.map(x => [k(x), x])).values()].sort((x, y) => x.at - y.at);
  return { ...n, start: Math.min(a.start || Infinity, b.start || Infinity) === Infinity ? 0 : Math.min(a.start || Infinity, b.start || Infinity), made: { ...o.made, ...n.made }, heavens: uniq([...o.heavens, ...n.heavens], x => x.at), done: uniq([...o.done, ...n.done], x => x.at).slice(-400), log: { ...o.log, ...n.log } };
}
const NAME = 'tengoku-hiroi', req = r => new Promise((a, b) => { r.onsuccess = () => a(r.result); r.onerror = () => b(r.error); });
export class Store {
  constructor() { this.leaves = {}; this.photos = new Map(); this.kept = false; this.cloud = null; this.sent = new Set(); }
  async open() {
    try { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { for (const s of ['kv', 'leaves', 'photos']) r.result.createObjectStore(s); }; this.db = await req(r); const [s, l] = await Promise.all([req(this.tx('kv').get('state')), req(this.tx('leaves').getAll())]); for (const x of l) this.leaves[x.id] = x; this.kept = true; return clean(s) || fresh(); } catch { this.db = null; return fresh(); }
  }
  tx(s, m = 'readonly') { return this.db.transaction(s, m).objectStore(s); }
  put(s, k, v) { if (!this.db) return Promise.resolve(); return req(this.tx(s, 'readwrite').put(v, k)).catch(() => { this.kept = false; }); }
  save(state) { state.at = Date.now(); this.last = state; clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 40); }
  flush() { clearTimeout(this.t); if (!this.last) return; this.put('kv', 'state', JSON.parse(JSON.stringify(this.last))); this.push(); }
  addLeaf(l) { this.leaves[l.id] = l; this.put('leaves', l.id, l); this.sendLeaf(l); }
  addPhoto(id, blob) { this.photos.set(id, blob); return this.put('photos', id, blob); }
  async photo(id) { if (!id) return null; if (this.photos.has(id)) return this.photos.get(id); try { const b = await req(this.tx('photos').get(id)); if (b) this.photos.set(id, b); return b || null; } catch { return null; } }
  sendLeaf(l) { if (this.cloud) this.cloud.leaves.doc(l.id).set({ json: JSON.stringify(l) }).then(() => this.sent.add(l.id), () => {}); }
  push() { if (!this.cloud || !this.last?.start) return; if (this.busy) { this.again = true; return; } this.busy = true; this.cloud.doc.set({ json: JSON.stringify(this.last), at: this.last.at }).catch(() => {}).finally(() => setTimeout(() => { this.busy = false; if (this.again) { this.again = false; this.push(); } }, 2500)); }
  /** claude.ai の保管場所につなぐ。別の端末の記録があれば onState に渡す */
  async connect(state, onState) {
    const use = window.claude?.use; if (!use) return;
    try {
      const [db, user] = await Promise.all(['db', 'user'].map(n => Promise.resolve(use.call(window.claude, n)).catch(() => null))), id = await user?.id(); if (!db || !id) return;
      const doc = db.doc(`data/users/${id}/hiroi`), leaves = db.collection(`data/users/${id}/lists/hiroi`), [s, l] = await Promise.all([doc.get(), leaves.get()]); if (s.metadata?.fromCache) return;
      for (const d of l.docs) try { const x = JSON.parse(d.data().json); if (x.id && x.img) { this.sent.add(x.id); if (!this.leaves[x.id]) { this.leaves[x.id] = x; this.put('leaves', x.id, x); } } } catch { /* 読めない控えは使わない */ }
      this.cloud = { doc, leaves }; let theirs = null; if (s.exists) try { theirs = clean(JSON.parse(s.data().json)); } catch { /* 同上 */ } if (theirs) onState(merge(state(), theirs)); for (const x of Object.values(this.leaves)) if (!this.sent.has(x.id)) this.sendLeaf(x); this.last = state(); this.push();
    } catch { /* つながらなければ、この端末だけで動く */ }
  }
  async wipe() { this.leaves = {}; this.photos.clear(); if (this.db) for (const s of ['leaves', 'photos']) await req(this.tx(s, 'readwrite').clear()).catch(() => {}); if (this.cloud) { const l = await this.cloud.leaves.get().catch(() => null); for (const d of l?.docs || []) this.cloud.leaves.doc(d.id).delete().catch(() => {}); this.sent.clear(); } }
}
