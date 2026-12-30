/** The browser has no files for us, but a database that can keep photos. */
const open = new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open("fieldflow", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("photos");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
open.catch(() => undefined);

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
  const database = await open;
  return new Promise<T>((resolve, reject) => { const request = work(database.transaction("photos", mode).objectStore("photos")); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
}

const read = (id: string) => run<Blob | undefined>("readonly", (store) => store.get(id));
export async function keepPhoto(id: string, uri: string) { const blob = await (await fetch(uri)).blob(); await run("readwrite", (store) => store.put(blob, id)); }
export async function photoAddress(id: string): Promise<string | null> { const blob = await read(id); return blob ? URL.createObjectURL(blob) : null; }
export async function dropPhoto(id: string) { await run("readwrite", (store) => store.delete(id)); }
export async function sendPhoto(id: string, url: string, token: string): Promise<Response | null> {
  const blob = await read(id);
  return blob ? fetch(url, { method: "PUT", body: blob, headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg" } }) : null;
}
