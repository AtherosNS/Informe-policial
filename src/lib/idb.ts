// Almacén local: prefiere el servidor SQLite de este equipo; IndexedDB/localStorage
// quedan como respaldo para el modo portable o cuando el servidor no está disponible.

const DB_NAME = 'siat_informe_policial';
const STORE = 'kv';
let apiAvailable: Promise<boolean> | null = null;
let remoteActiveId: string | null = null;

async function hasLocalApi() {
  if (typeof location === 'undefined' || !location.protocol.startsWith('http')) return false;
  apiAvailable ??= fetch('/api/health').then(r => r.ok).catch(() => false);
  return apiAvailable;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

const hasIdb = () => typeof indexedDB !== 'undefined';

export async function kvGet<T>(key: string): Promise<T | undefined> {
  if (await hasLocalApi()) {
    try {
      if (key === 'cases' || key === 'active') {
        const r = await fetch('/api/cases'); if (!r.ok) throw new Error();
        const data = await r.json(); remoteActiveId = data.activeCaseId || null;
        if (key === 'cases' && data.cases.length === 0) {
          const legacyCases = await readLegacy<unknown[]>('cases');
          if (legacyCases?.length) { remoteActiveId = (await readLegacy<string>('active')) ?? null; return legacyCases as T; }
        }
        if (key === 'active' && !remoteActiveId) {
          remoteActiveId = (await readLegacy<string>('active')) ?? null;
          return remoteActiveId as T;
        }
        return (key === 'cases' ? data.cases : remoteActiveId) as T;
      }
      const r = await fetch(`/api/storage/${encodeURIComponent(key)}`); if (!r.ok) throw new Error();
      const value = (await r.json()).value;
      if (value !== null && value !== undefined) return value as T;
    } catch { /* fallback local para modo degradado */ }
  }
  try {
    if (!hasIdb()) throw new Error('no idb');
    const db = await openDb();
    return await new Promise<T | undefined>((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(`${DB_NAME}:${key}`);
      return raw ? (JSON.parse(raw) as T) : undefined;
    } catch {
      return undefined;
    }
  }
}

async function readLegacy<T>(key: string): Promise<T | undefined> {
  try {
    if (hasIdb()) { const db = await openDb(); return await new Promise<T | undefined>((resolve,reject) => { const req=db.transaction(STORE,'readonly').objectStore(STORE).get(key); req.onsuccess=()=>resolve(req.result as T|undefined); req.onerror=()=>reject(req.error); }); }
  } catch { /* legacy browser storage may not exist */ }
  try { const raw=localStorage.getItem(`${DB_NAME}:${key}`); return raw ? JSON.parse(raw) as T : undefined; } catch { return undefined; }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  if (await hasLocalApi()) {
    try {
      if (key === 'active') { remoteActiveId = value as string | null; return; }
      if (key === 'cases') {
        const r = await fetch('/api/cases/sync', { method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify({cases:value, activeCaseId:remoteActiveId}) });
        if (!r.ok) throw new Error(); return;
      }
      const r = await fetch(`/api/storage/${encodeURIComponent(key)}`, {method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({value})});
      if (!r.ok) throw new Error(); return;
    } catch { /* fallback local para modo degradado */ }
  }
  try {
    if (!hasIdb()) throw new Error('no idb');
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(`${DB_NAME}:${key}`, JSON.stringify(value));
    } catch {
      /* sin almacenamiento disponible */
    }
  }
}

/** Borra todos los datos locales de la aplicación. */
export async function kvClearAll(): Promise<void> {
  if (await hasLocalApi()) { try { await fetch('/api/cases', { method:'DELETE' }); } catch { /* fallback */ } }
  try {
    if (hasIdb()) {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  } catch {
    /* ignorar */
  }
  try {
    Object.keys(localStorage)
      .filter(k => k.startsWith(DB_NAME) || k.startsWith('siat_'))
      .forEach(k => localStorage.removeItem(k));
  } catch {
    /* ignorar */
  }
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
