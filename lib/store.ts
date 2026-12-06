import fs from "fs";
import path from "path";
import type { LogEntry, Store } from "./types";
import { DEFAULT_GAP_SECONDS, clampGapSeconds } from "./gap";
import { newId } from "./crypto";

/**
 * MVP persistence: one JSON file at data/store.json (gitignored).
 * All reads/writes go through an in-process promise chain so concurrent
 * API calls and the queue worker never clobber each other.
 * Swap this module for MySQL/Postgres later; nothing else touches disk
 * except media files under uploads/.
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
  };
}

let cache: Store | null = null;
let chain: Promise<unknown> = Promise.resolve();

function load(): Store {
  if (cache) return cache;
  try {
    const raw = fs.readFileSync(STORE_FILE, "utf8");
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
    cache = { ...base, ...parsed, settings, batches };
  } catch {
    cache = defaultStore();
  }
  return cache;
}

function persist(store: Store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(tmp, STORE_FILE);
}

/** Read-only snapshot (deep clone so callers cannot mutate the cache). */
export function readStore(): Store {
  return structuredClone(load());
}

/** Serialized read-modify-write. The mutator edits the store in place. */
export function updateStore<T>(mutator: (store: Store) => T): Promise<T> {
  const run = chain.then(() => {
    const store = load();
    const result = mutator(store);
    persist(store);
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
