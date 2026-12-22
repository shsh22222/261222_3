// 保存。まず端末（IndexedDB）に置き、Claudeのアーティファクトとして開いたときだけ、本人専用の領域にも控えを置く。
// 1件＝1文書。updatedAt の新しいほうを採るので、どちらが先に届いても同じ結果になる。

const local = {
  db: null, mem: { docs: new Map(), photos: new Map() },
  async open() {
    try {
      this.db = await new Promise((ok, ng) => {
        const q = indexedDB.open('koko-tengoku', 1);
        q.onupgradeneeded = () => { q.result.createObjectStore('docs', { keyPath: 'id' }); q.result.createObjectStore('photos'); };
        q.onsuccess = () => ok(q.result); q.onerror = () => ng(q.error); q.onblocked = () => ng(new Error('blocked'));
      });
    } catch { this.db = null; }
    return !!this.db;
  },
  run(store, mode, fn) {
    return new Promise((ok, ng) => { const tx = this.db.transaction(store, mode), q = fn(tx.objectStore(store)); tx.oncomplete = () => ok(q?.result); tx.onerror = tx.onabort = () => ng(tx.error); });
  },
  all() { return this.db ? this.run('docs', 'readonly', s => s.getAll()) : Promise.resolve([...this.mem.docs.values()]); },
  put(d) { return this.db ? this.run('docs', 'readwrite', s => s.put(d)) : Promise.resolve(void this.mem.docs.set(d.id, d)); },
  photo(id) { return this.db ? this.run('photos', 'readonly', s => s.get(id)) : Promise.resolve(this.mem.photos.get(id)); },
  putPhoto(id, b) { return this.db ? this.run('photos', 'readwrite', s => s.put(b, id)) : Promise.resolve(void this.mem.photos.set(id, b)); },
  delPhoto(id) { return this.db ? this.run('photos', 'readwrite', s => s.delete(id)) : Promise.resolve(void this.mem.photos.delete(id)); },
  clear() { this.mem.docs.clear(); this.mem.photos.clear(); return this.db ? this.run('docs', 'readwrite', s => s.clear()).then(() => this.run('photos', 'readwrite', s => s.clear())) : Promise.resolve(); },
};

/** 二つの控えを合わせる。返り値は、合わせた結果と、それぞれに足りないもの */
export function merge(mine, theirs) {
  const out = new Map(mine.map(d => [d.id, d])), toLocal = [], toCloud = [], seen = new Set();
  for (const d of theirs) {
    seen.add(d.id); const m = out.get(d.id);
    if (!m || (d.updatedAt || 0) > (m.updatedAt || 0)) { out.set(d.id, d); toLocal.push(d); }
    else if ((m.updatedAt || 0) > (d.updatedAt || 0)) toCloud.push(m);
  }
  for (const d of mine) if (!seen.has(d.id)) toCloud.push(d);
  return { docs: out, toLocal, toCloud };
}

export const newId = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export class Store {
  constructor() { this.docs = new Map(); this.cloud = null; this.assets = null; this.kept = 'memory'; this.urls = new Map(); this.onChange = () => {}; this.queue = Promise.resolve(); }
  async open() {
    if (await local.open()) this.kept = 'device';
    for (const d of await local.all().catch(() => [])) this.docs.set(d.id, d);
    if (this.kept === 'device' && !globalThis.claude) navigator.storage?.persist?.().catch(() => {});
  }
  /** アーティファクトとして開かれていれば、控えの領域につなぐ */
  async connect() {
    const use = globalThis.claude?.use; if (!use) return;
    try {
      const [db, user, assets] = await Promise.all(['db', 'user', 'assets'].map(n => Promise.resolve(use.call(globalThis.claude, n)).catch(() => null)));
      if (!db || !user) return;
      const uid = await user.id(); if (!uid) return;
      const col = db.collection('data/users/' + uid); this.assets = assets;
      col.onSnapshot(snap => {
        const theirs = snap.docs.map(d => ({ ...d.data(), id: d.id })), m = merge([...this.docs.values()], theirs);
        m.toLocal.forEach(d => { this.docs.set(d.id, d); local.put(d).catch(() => {}); });
        if (!snap.metadata?.fromCache) { // 控えの最新が見えてから、足りないものを送る
          if (!this.cloud) { this.cloud = d => db.doc(`data/users/${uid}/${d.id}`).set(d); this.kept = 'account'; m.toCloud.forEach(d => this.push(d)); this.onChange(); }
        }
        if (m.toLocal.length) this.onChange();
      }, () => {});
    } catch { /* つながらなければ端末だけで動く */ }
  }
  push(d) { // 一つずつ送る。写真は先に預けて、番号を文書に残す
    if (!this.cloud) return;
    this.queue = this.queue.then(async () => {
      let now = this.docs.get(d.id) || d;
      if (now.photo && !now.asset && !now.deleted && this.assets) {
        const b = await local.photo(now.photo).catch(() => null);
        if (b) { const a = await this.assets.upload(b).catch(() => null); if (a) { now = { ...this.docs.get(d.id), asset: a.id }; this.docs.set(d.id, now); await local.put(now).catch(() => {}); } }
      }
      await this.cloud(JSON.parse(JSON.stringify(now)));
    }).catch(() => {});
  }
  get(id) { const d = this.docs.get(id); return d && !d.deleted ? d : null; }
  async put(doc) { const d = { ...doc, updatedAt: Math.max(Date.now(), (this.docs.get(doc.id)?.updatedAt || 0) + 1) }; this.docs.set(d.id, d); await local.put(d).catch(() => { this.kept = this.kept === 'device' ? 'memory' : this.kept; }); this.push(d); return d; }
  /** 消した印だけ残す（別の端末から戻ってこないように） */
  remove(id) { const d = this.docs.get(id); return d ? this.put({ ...d, deleted: true }) : null; }
  restore(id) { const d = this.docs.get(id); return d ? this.put({ ...d, deleted: false }) : null; }
  moments() { return [...this.docs.values()].filter(d => d.type === 'moment' && !d.deleted).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)); }
  async addPhoto(blob) { const id = newId('p'); await local.putPhoto(id, blob); return id; }
  async photoBlob(m) {
    const b = m.photo && await local.photo(m.photo).catch(() => null); if (b) return b;
    if (m.asset) try { const r = await fetch('/_blob/' + encodeURIComponent(m.asset)); if (r.ok) return await r.blob(); } catch { /* 下で null */ }
    return null;
  }
  async photoURL(m) {
    if (!m.photo) return null;
    if (this.urls.has(m.photo)) return this.urls.get(m.photo);
    const b = await local.photo(m.photo).catch(() => null), u = b ? URL.createObjectURL(b) : m.asset ? '/_blob/' + encodeURIComponent(m.asset) : null;
    if (u) this.urls.set(m.photo, u); return u;
  }
  async dump() {
    const docs = [...this.docs.values()], photos = {};
    for (const d of docs) if (d.photo && !d.deleted) { const b = await this.photoBlob(d); if (b) photos[d.photo] = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); }
    return JSON.stringify({ app: 'koko-tengoku', version: 1, savedAt: new Date().toISOString(), docs, photos });
  }
  async load(text) {
    const d = JSON.parse(text); if (d?.app !== 'koko-tengoku' || !Array.isArray(d.docs)) throw new Error('このアプリの控えではありません');
    for (const [id, url] of Object.entries(d.photos || {})) { const [h, b] = String(url).split(','); if (!/^data:image\/(jpeg|png|webp)/.test(h)) continue; await local.putPhoto(id, new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: h.slice(5).split(';')[0] })); }
    const ok = d.docs.filter(x => x && typeof x.id === 'string' && /^[\w-]{1,60}$/.test(x.id) && (x.type === 'moment' || x.type === 'prefs'));
    const m = merge([...this.docs.values()], ok); for (const x of m.toLocal) { this.docs.set(x.id, x); await local.put(x); this.push(x); }
    return m.toLocal.filter(x => x.type === 'moment' && !x.deleted).length;
  }
  async wipe() { for (const d of [...this.docs.values()]) if (this.cloud) await this.put({ id: d.id, type: d.type, deleted: true }); await this.queue; await local.clear(); if (!this.cloud) this.docs.clear(); }
}
