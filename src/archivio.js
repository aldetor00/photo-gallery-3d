// Le foto aggiunte da chi usa la galleria restano in questo browser (IndexedDB).
// Si salvano i byte e non i Blob: le vecchie versioni di Safari li perdono.
const TABELLA = 'foto';
let apertura;

function db() {
  apertura ??= new Promise((ok, no) => {
    const r = indexedDB.open('galleria', 1);
    r.onupgradeneeded = () => r.result.createObjectStore(TABELLA, { keyPath: 'posto' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  return apertura;
}

async function esegui(modo, azione) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction(TABELLA, modo);
    const r = azione(t.objectStore(TABELLA));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}

export const leggiTutte = () => esegui('readonly', (s) => s.getAll());
export const salva = (foto) => esegui('readwrite', (s) => s.put(foto));
export const elimina = (posto) => esegui('readwrite', (s) => s.delete(posto));
export const chiediPersistenza = () => navigator.storage?.persist?.().catch(() => {});
