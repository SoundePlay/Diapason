import type { MixState } from "../../audio/mixer/state";

export type Source = "demo" | "own";

function files<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("diapason", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("files");
    open.onerror = () => reject(open.error!);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("files", mode);
      const request = run(tx.objectStore("files"));
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error!);
      };
    };
  });
}

export const saveFiles = (list: File[]) => {
  void navigator.storage?.persist?.();
  return files("readwrite", (s) => s.put(list, "tracks"));
};
export const loadFiles = () => files<File[] | undefined>("readonly", (s) => s.get("tracks") as IDBRequest<File[] | undefined>);
export const deleteFiles = () => files("readwrite", (s) => s.delete("tracks"));

export function revive<T>(saved: unknown, fresh: T): T {
  if (Array.isArray(fresh)) {
    return (Array.isArray(saved) && saved.length === fresh.length ? (fresh as unknown[]).map((f, i) => revive((saved as unknown[])[i], f)) : fresh) as T;
  }
  if (fresh && typeof fresh === "object") {
    const from = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(fresh).map(([k, v]) => [k, k === "bands" ? (v as unknown[]).map((f, i) => revive((from[k] as unknown[] | undefined)?.[i], f)) : revive(from[k], v)])) as T;
  }
  return (typeof saved === typeof fresh ? saved : fresh) as T;
}

const mixKey = (source: Source) => `diapason.mix.${source}`;
const SOURCE_KEY = "diapason.source";

export function savedMix(source: Source, fresh: MixState): MixState {
  try {
    const saved = JSON.parse(localStorage.getItem(mixKey(source)) ?? "null") as { afl?: boolean } | null;
    return saved ? { ...revive(saved, fresh), afl: !!saved.afl } : fresh;
  } catch {
    return fresh;
  }
}

export const lastSource = (): Source => (localStorage.getItem(SOURCE_KEY) === "own" ? "own" : "demo");

export function saveMix(source: Source, mix: MixState) {
  try {
    localStorage.setItem(mixKey(source), JSON.stringify({ ...mix, listen: null }));
  } catch {
    return;
  }
}

export const saveSource = (source: Source) => localStorage.setItem(SOURCE_KEY, source);
export const forgetMix = (source: Source) => localStorage.removeItem(mixKey(source));
