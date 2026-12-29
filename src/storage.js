// Photos added by whoever uses the gallery stay in this browser (IndexedDB).
// Raw bytes are stored instead of Blobs: old Safari versions lose Blobs.
const STORE = 'photos';
let opening;

function db() {
  opening ??= new Promise((ok, no) => {
    const r = indexedDB.open('photo-gallery-3d', 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'slot' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  return opening;
}

async function withStore(mode, action) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction(STORE, mode);
    const r = action(t.objectStore(STORE));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}

export const readAll = () => withStore('readonly', (s) => s.getAll());
export const save = (photo) => withStore('readwrite', (s) => s.put(photo));
export const remove = (slot) => withStore('readwrite', (s) => s.delete(slot));
export const requestPersistence = () => navigator.storage?.persist?.().catch(() => {});
