"use client";

/**
 * Background image-upload manager.
 *
 * Pehle upload loop Media page ke component ke andar tha: route badalte
 * hi (khaas kar full page load par) ya page reload karne par upload
 * marr jata tha. Ab upload is module-level manager mein chalta hai:
 *
 * - Files pehle IndexedDB queue mein save hoti hain, phir chunks mein
 *   upload hoti hain (wahi 4 MB / 8 files wale rules, wahi retry).
 * - Route change par upload chalta rehta hai; progress har page par
 *   top bar mein dikhta hai (UploadIndicator).
 * - Page reload / browser band honay par bhi queue IndexedDB mein
 *   mehfooz rehti hai; software dobara khulte hi bachi hui files khud
 *   upload honay lagti hain. Jo chunk reload ke waqt darmiyan mein tha,
 *   woh dobara bheja jata hai (duplicate images allowed hain).
 */

export interface UploadState {
  active: boolean;
  total: number;
  done: number;
  failed: string[];
  message: string | null;
  /** Reload ke baad resume hua upload */
  resumed: boolean;
}

interface QueueEntry {
  id: string;
  name: string;
  type: string;
  size: number;
  tag: string;
  blob: Blob;
  addedAt: number;
}

const DB_NAME = "poster-uploads";
const STORE = "queue";
const MAX_CHUNK_BYTES = 4 * 1024 * 1024;
const MAX_CHUNK_FILES = 8;

let state: UploadState = {
  active: false,
  total: 0,
  done: 0,
  failed: [],
  message: null,
  resumed: false,
};
const listeners = new Set<() => void>();
let processing = false;
let initialised = false;

function emit() {
  for (const fn of listeners) fn();
}

function setState(patch: Partial<UploadState>) {
  state = { ...state, ...patch };
  emit();
}

export function getUploadState(): UploadState {
  return state;
}

export function subscribeUpload(fn: () => void): () => void {
  listeners.add(fn);
  void init();
  return () => listeners.delete(fn);
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbAll(): Promise<QueueEntry[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    req.onsuccess = () =>
      resolve((req.result as QueueEntry[]).sort((a, b) => a.addedAt - b.addedAt));
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(entry: QueueEntry): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function safeFile(entry: QueueEntry, i: number): File {
  const ext = (entry.name.match(/\.[a-zA-Z0-9]+$/)?.[0] ?? ".jpg").toLowerCase();
  const safe =
    entry.name
      .replace(/\.[a-zA-Z0-9]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || `image-${Date.now()}-${i}`;
  return new File([entry.blob], `${safe}${ext}`, { type: entry.type });
}

async function uploadChunk(chunk: QueueEntry[]) {
  const form = new FormData();
  form.append("tag", chunk[0].tag.trim() || "general");
  chunk.forEach((entry, i) => form.append("files", safeFile(entry, i)));
  const res = await fetch("/api/media", { method: "POST", body: form });
  const text = await res.text();
  let json: { added?: string[]; rejected?: string[]; error?: string } = {};
  try {
    json = JSON.parse(text) as typeof json;
  } catch {
    throw new Error(`Server ne upload roka (${res.status}).`);
  }
  if (!res.ok) throw new Error(json.error ?? `Upload failed (${res.status})`);
  return json;
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function processQueue() {
  if (processing) return;
  processing = true;
  try {
    for (;;) {
      const entries = await idbAll();
      if (!entries.length) break;
      setState({
        active: true,
        total: state.done + entries.length,
        message: `Upload ho raha hai… ${state.done}/${state.done + entries.length}`,
      });
      // Aik tag ke consecutive entries ko size rules se chunk karein.
      const chunk: QueueEntry[] = [];
      let bytes = 0;
      for (const entry of entries) {
        if (
          chunk.length &&
          (entry.tag !== chunk[0].tag ||
            bytes + entry.size > MAX_CHUNK_BYTES ||
            chunk.length >= MAX_CHUNK_FILES)
        ) {
          break;
        }
        chunk.push(entry);
        bytes += entry.size;
      }
      try {
        const json = await uploadChunk(chunk);
        for (const entry of chunk) await idbDelete(entry.id);
        const rejected = json.rejected ?? [];
        setState({
          done: state.done + chunk.length,
          failed: rejected.length ? [...state.failed, ...rejected] : state.failed,
        });
      } catch {
        // Chunk fail: har file alag, aik retry waqfe ke saath.
        for (const entry of chunk) {
          let ok = false;
          for (let attempt = 0; attempt < 2 && !ok; attempt++) {
            if (attempt) await pause(1500);
            try {
              await uploadChunk([entry]);
              ok = true;
            } catch {
              /* dusri try waqfe ke baad */
            }
          }
          await idbDelete(entry.id);
          setState({
            done: state.done + 1,
            failed: ok ? state.failed : [...state.failed, entry.name],
          });
        }
      }
      const remaining = await idbAll();
      setState({
        total: state.done + remaining.length,
        message: remaining.length
          ? `Upload ho raha hai… ${state.done}/${state.done + remaining.length}`
          : null,
      });
      if (remaining.length) await pause(250);
    }
  } finally {
    processing = false;
    const failedNote = state.failed.length
      ? ` Fail: ${state.failed.join(", ")} — ye dobara upload karein.`
      : "";
    setState({
      active: false,
      message:
        state.total > 0
          ? `Upload mukammal: ${state.done - state.failed.length}/${state.total} image(s) add ho gayin.${failedNote}`
          : state.message,
    });
  }
}

/** Software khulte hi bachi hui queue khud resume ho jaye. */
async function init() {
  if (initialised || typeof window === "undefined") return;
  initialised = true;
  try {
    const entries = await idbAll();
    if (entries.length) {
      setState({ resumed: true, total: entries.length, done: 0, failed: [] });
      void processQueue();
    }
  } catch {
    /* IndexedDB na mile to upload sirf is session mein chalega */
  }
}

export async function enqueueUploads(files: FileList | File[], tag: string) {
  const list = Array.from(files);
  if (!list.length) return;
  const cleanTag = tag.trim() || "general";
  // Nayi batch: counters reset (purani mukammal batch ke numbers na ghusen).
  if (!state.active) setState({ done: 0, failed: [], total: 0, message: null, resumed: false });
  for (const file of list) {
    await idbPut({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}-${file.name}`,
      name: file.name,
      type: file.type,
      size: file.size,
      tag: cleanTag,
      blob: file,
      addedAt: Date.now(),
    });
  }
  setState({ total: state.done + (await idbAll()).length });
  void processQueue();
}
