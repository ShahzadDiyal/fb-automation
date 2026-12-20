import type { Store } from "./types";

/**
 * Posting interruption recovery.
 *
 * Bijli/internet/server ruk jaye to queue database me save rehti hai.
 * Server wapas aane par:
 *  1. Jo posts "running" me atki reh gayi theen (publish complete nahi
 *     hua tha), woh wapas "pending" ho jati hain aur khud dobara try
 *     hoti hain — user ko dobara Run nahi dabana parta.
 *  2. Jo pending posts ka time guzar chuka hai, unka schedule aage
 *     shift ho jata hai taake saari posts aik saath burst na karein —
 *     gap spacing waisi ki waisi rehti hai.
 * Done posts dobara nahi lagti; sirf adhuri posts continue hoti hain.
 */

export const STUCK_RUNNING_MS = 5 * 60_000;
const RESUME_STAGGER_MS = 20_000;
const OVERDUE_REBASE_MS = 60_000;

export interface RecoveryResult {
  recovered: number;
  rebasedBatches: number;
}

export function recoverInterruptedJobs(
  store: Store,
  now: number,
  opts: { allRunning?: boolean; activePageIds?: Set<string> } = {}
): RecoveryResult {
  const armed = new Set(
    store.batches
      .filter((b) => b.status === "queued" || b.status === "running")
      .map((b) => b.id)
  );

  let recovered = 0;
  const stuck = store.jobs
    .filter((j) => {
      if (j.status !== "running") return false;
      if (!armed.has(j.batchId) && !j.retryArmed) return false;
      if (opts.activePageIds?.has(j.pageId)) return false;
      if (opts.allRunning) return true;
      const claimed = j.claimedAt ? new Date(j.claimedAt).getTime() : 0;
      return !claimed || now - claimed > STUCK_RUNNING_MS;
    })
    .sort((a, b) => (a.claimedAt ?? "").localeCompare(b.claimedAt ?? ""));

  stuck.forEach((job, i) => {
    job.status = "pending";
    job.claimedAt = null;
    job.claimId = null;
    job.retryArmed = true;
    job.runAfter = new Date(now + i * RESUME_STAGGER_MS).toISOString();
    recovered += 1;
  });

  let rebasedBatches = 0;
  for (const batch of store.batches) {
    if (batch.status !== "queued" && batch.status !== "running") continue;
    const pending = store.jobs
      .filter((j) => j.batchId === batch.id && j.status === "pending" && !j.retryArmed)
      .sort((a, b) => (a.runAfter ?? "").localeCompare(b.runAfter ?? ""));
    if (!pending.length) continue;
    const earliest = new Date(pending[0].runAfter).getTime();
    if (now - earliest <= OVERDUE_REBASE_MS) continue;
    const shift = now + 5_000 - earliest;
    for (const job of pending) {
      job.runAfter = new Date(new Date(job.runAfter).getTime() + shift).toISOString();
    }
    rebasedBatches += 1;
  }

  return { recovered, rebasedBatches };
}
