import fs from "fs";
import path from "path";
import type { LogEntry, Store } from "./types";
import { DEFAULT_GAP_SECONDS, clampGapSeconds } from "./gap";
import { newId } from "./crypto";
import { dbEnabled, loadStoreJson, saveStoreJson } from "./db";

/**
 * Persistence: in-memory cache + data/store.json, mirrored to MySQL
 * (poster_store) when DATABASE_URL is set. The hosted filesystem is
 * reset on redeploy, so MySQL is what keeps connected IDs (each with
 * its own saved token), Pages, queue and history alive across deploys.
 * All writes go through an in-process promise chain so concurrent API
 * calls and the queue worker never clobber each other.
 */

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");
export const UPLOADS_DIR = path.join(process.cwd(), "uploads");

function defaultStore(): Store {
  return {
    settings: {
      appId: "",
      appSecretEnc: "",
      graphVersion: "v21.0",
      defaultGapSeconds: DEFAULT_GAP_SECONDS,
      timezone: "Asia/Karachi",
      locations: [],
      templates: [],
      defaultCommentText: "",
    },
    accounts: [],
    pages: [],
    media: [],
    batches: [],
    jobs: [],
    logs: [],
    marketplace: [],
  };
}

let cache: Store | null = null;
let chain: Promise<unknown> = Promise.resolve();

function parseStore(raw: string): Store {
  try {
    const parsed = JSON.parse(raw) as Partial<Store> & {
      settings?: Partial<Store["settings"]> & { defaultGapMinutes?: number };
      batches?: (Store["batches"][number] & { gapMinutes?: number })[];
    };
    const base = defaultStore();
    // Backward compat: gap used to be stored in minutes. Convert old
    // records (minutes x60) so existing accounts/Pages/history keep working.
    const legacySettings: Partial<Store["settings"]> & { defaultGapMinutes?: number } =
      parsed.settings ?? {};
    const settings = { ...base.settings, ...legacySettings };
    if (typeof legacySettings.defaultGapSeconds !== "number") {
      settings.defaultGapSeconds =
        typeof legacySettings.defaultGapMinutes === "number"
          ? clampGapSeconds(legacySettings.defaultGapMinutes * 60)
          : base.settings.defaultGapSeconds;
    }
    delete (settings as { defaultGapMinutes?: number }).defaultGapMinutes;
    const legacyBatches = (parsed.batches ?? []) as (Store["batches"][number] & {
      gapMinutes?: number;
    })[];
    const batches = legacyBatches.map((b) => {
      const batch: Store["batches"][number] & { gapMinutes?: number } = { ...b };
      if (typeof batch.gapSeconds !== "number") {
        batch.gapSeconds =
          typeof b.gapMinutes === "number"
            ? clampGapSeconds(b.gapMinutes * 60)
            : DEFAULT_GAP_SECONDS;
      }
      delete (batch as { gapMinutes?: number }).gapMinutes;
      return batch;
    });
    return { ...base, ...parsed, settings, batches, marketplace: parsed.marketplace ?? [] };
  } catch {
    return defaultStore();
  }
}

function load(): Store {
  if (cache) return cache;
  try {
    cache = parseStore(fs.readFileSync(STORE_FILE, "utf8"));
  } catch {
    cache = defaultStore();
  }
  return cache;
}

let initPromise: Promise<void> | null = null;

/**
 * Startup: when DATABASE_URL is set, MySQL is the source of truth.
 * Existing file data is migrated into MySQL on first run so nothing
 * connected before the database existed is lost.
 */
export function initStore(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      if (!dbEnabled()) { load(); return; }
      const json = await loadStoreJson();
      if (json) {
        cache = parseStore(json);
      } else {
        load();
        await saveStoreJson(JSON.stringify(cache));
      }
      persistFile(cache!);
    })().catch((e) => {
      console.error("[fb-page-poster] MySQL store load failed, using file store:", e);
      load();
    });
  }
  return initPromise;
}

function persistFile(store: Store) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
    fs.renameSync(tmp, STORE_FILE);
  } catch {
    /* disk is only a cache on hosted deploys; MySQL is durable */
  }
}

async function persist(store: Store): Promise<void> {
  persistFile(store);
  if (dbEnabled()) await saveStoreJson(JSON.stringify(store));
}

/** Read-only snapshot (deep clone so callers cannot mutate the cache). */
export function readStore(): Store {
  return structuredClone(load());
}

/**
 * Read-only view of the live cache WITHOUT cloning. Sirf parhne ke liye
 * hai — is par kabhi mutate na karein (mutate karna ho to updateStore).
 * Bara store har 2 second clone karna RAM/CPU par bhaari padta tha aur
 * hosting ki memory limit par process restart ho jata tha (503).
 */
export function peekStore(): Store {
  return load();
}

/** Serialized read-modify-write. The mutator edits the store in place. */
export function updateStore<T>(mutator: (store: Store) => T): Promise<T> {
  const run = chain.then(async () => {
    await initStore();
    const store = load();
    const result = mutator(store);
    await persist(store);
    return result;
  });
  // Keep the chain alive even if one update throws.
  chain = run.catch(() => undefined);
  return run;
}

export function addLog(
  store: Store,
  level: LogEntry["level"],
  message: string,
  extra?: { batchId?: string; jobId?: string }
) {
  store.logs.unshift({
    id: newId("log"),
    ts: new Date().toISOString(),
    level,
    message,
    batchId: extra?.batchId,
    jobId: extra?.jobId,
  });
  if (store.logs.length > 1000) store.logs.length = 1000;
}
