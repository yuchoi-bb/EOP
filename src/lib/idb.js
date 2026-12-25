// IndexedDB 최소 래퍼. stores: kv(로컬 데이터), tts(음성 캐시), rec(녹음)
let dbp;
function open() {
  dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open('opic-coach', 1);
    r.onupgradeneeded = () => ['kv', 'tts', 'rec'].forEach((s) => r.result.createObjectStore(s));
    r.onsuccess = () => res(r.result);
    r.onerror = () => { dbp = null; rej(r.error); };
  });
  return dbp;
}
async function run(store, mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => res(req?.result);
    tx.onerror = tx.onabort = () => rej(tx.error);
  });
}
export const idb = {
  get: (s, k) => run(s, 'readonly', (o) => o.get(k)),
  set: (s, k, v) => run(s, 'readwrite', (o) => o.put(v, k)),
  del: (s, k) => run(s, 'readwrite', (o) => o.delete(k)),
  clear: (s) => run(s, 'readwrite', (o) => o.clear()),
  count: (s) => run(s, 'readonly', (o) => o.count()),
};
