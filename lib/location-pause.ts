import type { Store } from "./types";

/**
 * Pause-on-first-location-error.
 *
 * Kisi location ki pehli post par location error/warning aaye (Place ID
 * invalid -> fallback warning, Place ID na mile -> resolve warning, ya
 * tag verify na ho) to batch khud pause ho jati hai. Woh post pehle hi
 * baghair location publish ho chuki hoti hai; baqi posts ruk jati hain
 * jab tak user "Continue karein" na dabaye. Continue par woh location
 * is batch ke liye acknowledged ho jati hai, dobara usi location par
 * pause nahi hoga. Kuch na karein to batch paused hi rehti hai.
 */

/** Location ki pehchan: naam normalized (warna Place ID). */
export function locationKey(locationName: string, placeId = ""): string {
  const name = locationName.trim().toLowerCase().replace(/\s+/g, " ");
  return name || placeId.trim();
}

/** Ye warning location wali hai? (CTA/comment warning nahi) */
export function isLocationWarning(warning: string): boolean {
  return (
    warning.includes("Location tag nahi laga") ||
    /baghair location tag ke publish/i.test(warning) ||
    /Location tag post par verify nahi hua/i.test(warning)
  );
}

/** Warnings mein se pehli location warning, warna null. */
export function extractLocationWarning(warnings: string[]): string | null {
  return warnings.find(isLocationWarning) ?? null;
}

/** Batch location-error ki wajah se paused hai? Worker claim nahi karega. */
export function isBatchLocationPaused(store: Store, batchId: string): boolean {
  const batch = store.batches.find((b) => b.id === batchId);
  return Boolean(batch && batch.status === "paused" && batch.locationPause);
}

export interface LocationPauseResult {
  paused: boolean;
  reason: string;
}

/**
 * Location warning par batch pause karein, agar:
 * - ye location is batch mein pehle acknowledged nahi hai,
 * - batch pehle se kisi location par paused nahi hai (pehla notice rehta hai),
 * - batch mein abhi pending posts baqi hain (akhri post par pause bekaar hai).
 */
export function applyLocationPauseInStore(
  store: Store,
  opts: { batchId: string; jobId: string; locationName: string; placeId?: string; warning: string }
): LocationPauseResult {
  const batch = store.batches.find((b) => b.id === opts.batchId);
  if (!batch) return { paused: false, reason: "Batch nahi mili." };
  const key = locationKey(opts.locationName, opts.placeId);
  if (!key) return { paused: false, reason: "Location naam khaali hai." };
  if ((batch.acknowledgedLocations ?? []).includes(key))
    return { paused: false, reason: "Ye location is batch mein pehle Continue ho chuki hai." };
  if (batch.locationPause)
    return { paused: false, reason: "Batch pehle hi ek location par paused hai." };
  if (batch.status === "cancelled" || batch.status === "completed" || batch.status === "partial")
    return { paused: false, reason: "Batch khatam ho chuki hai." };
  const hasPending = store.jobs.some(
    (j) => j.batchId === opts.batchId && j.status === "pending"
  );
  if (!hasPending)
    return { paused: false, reason: "Batch mein koi pending post baqi nahi, pause ki zaroorat nahi." };

  batch.status = "paused";
  batch.locationPause = {
    locationName: opts.locationName.trim() || key,
    locationKey: key,
    warning: opts.warning,
    jobId: opts.jobId,
    pausedAt: new Date().toISOString(),
  };
  return {
    paused: true,
    reason: `Location "${batch.locationPause.locationName}" par masla aaya, batch pause ho gayi hai. Continue karein to baqi posts baghair location tag ke bhi publish ho jayengi.`,
  };
}

/**
 * "Continue karein": location acknowledged, pause khatam.
 * Batch ko dobara arm (queued + runAfter rebase) queue.ts karta hai;
 * yahan sirf pause state saaf hoti hai. Status yahan "queued" kar
 * diya jata hai taake arm ke baghair bhi batch ruki na rahe.
 */
export function continueLocationPauseInStore(
  store: Store,
  batchId: string
): LocationPauseResult {
  const batch = store.batches.find((b) => b.id === batchId);
  if (!batch) return { paused: false, reason: "Batch nahi mili." };
  if (!batch.locationPause)
    return { paused: false, reason: "Batch location ki wajah se paused nahi hai." };
  const key = batch.locationPause.locationKey;
  batch.acknowledgedLocations = [
    ...new Set([...(batch.acknowledgedLocations ?? []), key]),
  ];
  const name = batch.locationPause.locationName;
  batch.locationPause = null;
  if (batch.status === "paused") batch.status = "queued";
  return {
    paused: false,
    reason: `Continue ho gaya. Location "${name}" par dobara pause nahi hoga, baqi posts chalengi (location na lage to baghair location publish hongi).`,
  };
}
