import { randomUUID } from "crypto";
import { orderDueJobs } from "./queue-order";
import { decrypt } from "./crypto";
import { failureReasonRomanUrdu, retryOneJobInStore } from "./retry";
import {
  GraphError,
  postFirstComment,
  publishJob,
  resolvePlace,
  verifyPost,
} from "./graph";
import { findDirectoryPlace } from "./locations";
import { renderCommentTexts } from "./comment";
import {
  applyLocationPauseInStore,
  continueLocationPauseInStore,
  extractLocationWarning,
  isBatchLocationPaused,
} from "./location-pause";
import { addLog, peekStore, updateStore } from "./store";
import { recoverInterruptedJobs } from "./recovery";
import type { BatchStatus, Job, Store } from "./types";

/**
 * In-process queue worker.
 * - Ticks every 2s so second-level post gaps (10s/20s) are real;
 *   started from instrumentation.ts and lazily from API routes.
 * - A job runs only when runAfter <= now (schedule + per-page gap spacing
 *   are baked into runAfter at batch creation and after retries).
 * - Creating a batch/import only creates the queue (status "ready").
 *   Nothing posts until the user explicitly clicks "Run queue", which
 *   arms the batch ("queued") and rebases pending runAfter times so the
 *   gap spacing starts from the Run click (or the future schedule).
 * - Max 1 concurrent post per Page, max 3 overall; pages run staggered
 *   because their runAfter values are offset at creation.
 * - Transient errors: exponential backoff, max 3 attempts.
 * - Token/checkpoint errors: job fails, account flagged needs_reconnect,
 *   sirf us account ki pending posts hold hoti hain — batch pause nahi
 *   hota, dusri IDs ki posts chalti rehti hain. Reconnect par held
 *   posts khud resume ho jati hain.
 */

const MAX_CONCURRENT = 3;
const MAX_ATTEMPTS = 3;
const BACKOFF_MS = [30_000, 120_000, 300_000];

let started = false;
let ticking = false;
const runningPages = new Set<string>();
let runningCount = 0;

export function ensureWorker() {
  if (started) return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  started = true;
  const timer = setInterval(() => {
    void tick();
  }, 2000);
  // Timer ref'd rehta hai: worker process ko zinda rakhta hai taake
  // posting server par chalti rahe — user ka net/device band ho ya
  // slow ho, posting par koi asar nahi.
  void timer;
  startKeepAlive();
  // Server restart (bijli/internet/redeploy) ke baad: atki hui running
  // posts wapas pending, guzra hua schedule rebase — posting khud
  // wahin se continue, dobara Run dabane ki zaroorat nahi.
  void (async () => {
    try {
      const result = await updateStore((store) => {
        const r = recoverInterruptedJobs(store, Date.now(), { allRunning: true });
        if (r.recovered || r.rebasedBatches) {
          addLog(
            store,
            "info",
            `Posting resume: ${r.recovered} atki post(s) dobara queue me, ${r.rebasedBatches} batch(es) ka schedule aage shift.`
          );
        }
        return r;
      });
      void result;
    } catch (e) {
      console.error("[queue] startup recovery failed", e);
    }
    void tick();
  })();
}

let keepAliveStarted = false;

/**
 * Server khud ko har 4 minute ping karta hai taake hosting idle process
 * ko sula na de. Posting sirf server par chalti hai: user ka net band
 * ho, device off ho, ya net slow ho — batch apni speed se chalti
 * rehti hai. Ping fail ho to khamoshi se ignore (agle ping par phir
 * try hoga); posting is par depend nahi karti, ye sirf process ko
 * jagaye rakhta hai.
 */
function startKeepAlive() {
  if (keepAliveStarted) return;
  keepAliveStarted = true;
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (!base) return; // local dev: zaroorat nahi
  const ping = () => {
    void fetch(`${base}/api/health`, { cache: "no-store" }).catch(() => undefined);
  };
  setInterval(ping, 4 * 60_000);
}

let lastRecoveryCheck = 0;

/** Har minute: 5 min se atki running post (jo is process me active nahi) recover. */
async function periodicRecovery(now: number) {
  if (now - lastRecoveryCheck < 60_000) return;
  lastRecoveryCheck = now;
  const store = peekStore();
  const hasStuck = store.jobs.some(
    (j) => j.status === "running" && !runningPages.has(j.pageId)
  );
  if (!hasStuck) return;
  await updateStore((s) => {
    const r = recoverInterruptedJobs(s, now, { activePageIds: runningPages });
    if (r.recovered) {
      addLog(s, "info", `Posting resume: ${r.recovered} atki post(s) dobara queue me.`);
    }
  });
}

export function recomputeBatchStatus(store: Store, batchId: string) {
  const batch = store.batches.find((b) => b.id === batchId);
  if (
    !batch ||
    batch.status === "ready" ||
    batch.status === "paused" ||
    batch.status === "cancelled"
  )
    return;
  const jobs = store.jobs.filter((j) => j.batchId === batchId);
  const pending = jobs.some((j) => j.status === "pending" || j.status === "running");
  if (pending) {
    batch.status = jobs.some((j) => j.status === "running" || j.attempts > 0)
      ? "running"
      : "queued";
    return;
  }
  const done = jobs.filter((j) => j.status === "done").length;
  const failed = jobs.filter((j) => j.status === "failed").length;
  batch.status =
    failed === 0 ? "completed" : done === 0 ? "partial" : "partial";
  if (jobs.every((j) => j.status === "cancelled")) batch.status = "cancelled";
}

async function tick() {
  if (ticking) return;
  ticking = true;
  try {
    const now = Date.now();
    await periodicRecovery(now);
    const store = peekStore();
    // Only armed batches post: "queued"/"running". A freshly created
    // queue ("ready") is ignored until the user clicks Run queue.
    const armedBatches = new Set(
      store.batches
        .filter((b) => b.status === "queued" || b.status === "running")
        .map((b) => b.id)
    );
    const heldAccounts = new Set(
      store.accounts.filter((a) => a.status === "needs_reconnect").map((a) => a.id)
    );
    const due = store.jobs
      .filter(
        (j) =>
          j.status === "pending" &&
          // Checkpoint/token wali ID ki posts hold; baqi IDs chalti hain.
          // Manual "Retry sirf ye post" (retryArmed) phir bhi try karega.
          (!heldAccounts.has(j.accountId) || j.retryArmed) &&
          // Location-error pause: Continue dabane tak koi nayi post claim nahi.
          !isBatchLocationPaused(store, j.batchId) &&
          (armedBatches.has(j.batchId) || j.retryArmed) &&
          new Date(j.runAfter).getTime() <= now &&
          !runningPages.has(j.pageId)
      )
      .sort((a, b) => (a.runAfter ?? "").localeCompare(b.runAfter ?? ""));
    // Multiple batches: round-robin claim taake har batch aage barhe,
    // koi batch dusri ko block na kare.
    const orderedDue = orderDueJobs(due);

    for (const job of orderedDue) {
      if (runningCount >= MAX_CONCURRENT) break;
      if (runningPages.has(job.pageId)) continue;
      runningPages.add(job.pageId);
      runningCount += 1;
      void runJob(job.id).finally(() => {
        runningPages.delete(job.pageId);
        runningCount -= 1;
        void tick();
      });
    }
  } catch (e) {
    console.error("[queue] tick failed", e);
  } finally {
    ticking = false;
  }
}

async function runJob(jobId: string) {
  // Claim the job.
  const claimed = await updateStore((store) => {
    const job = store.jobs.find((j) => j.id === jobId);
    if (!job || job.status !== "pending") return null;
    if (isBatchLocationPaused(store, job.batchId)) return null;
    job.status = "running";
    job.attempts += 1;
    job.claimedAt = new Date().toISOString();
    job.claimId = randomUUID();
    job.retryArmed = false;
    job.updatedAt = job.claimedAt;
    recomputeBatchStatus(store, job.batchId);
    return structuredClone(job);
  });
  if (!claimed) return;

  const store = peekStore();
  const page = store.pages.find((p) => p.id === claimed.pageId);
  const mediaItems = claimed.imageIds
    .map((id) => store.media.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  try {
    if (!page) throw new Error("Page no longer exists (account disconnected?).");
    if (mediaItems.length !== claimed.imageIds.length) {
      throw new Error("One or more selected images were deleted from the Media Library.");
    }
    const pageToken = decrypt(page.pageTokenEnc);

    // Auto location: user only names the place ("Bradford", "Camden Town").
    // If no Place ID was saved, find it on Facebook now, tag it, and cache
    // name -> Place ID in Settings so the next posts reuse it instantly.
    let resolveWarning: string | null = null;
    if (claimed.locationName.trim() && !claimed.placeId.trim()) {
      const cached = store.settings.locations.find(
        (l) =>
          l.placeId.trim() &&
          l.name.trim().toLowerCase() === claimed.locationName.trim().toLowerCase()
      );
      const directory = cached ? null : findDirectoryPlace(claimed.locationName);
      if (cached) {
        claimed.placeId = cached.placeId.trim();
      } else if (directory) {
        // Built-in worldwide directory first: verified Place ID, no
        // Facebook search needed (Graph place search is unsupported).
        claimed.placeId = directory.placeId;
      } else {
        try {
          const account = store.accounts.find((a) => a.id === claimed.accountId);
          const resolved = account
            ? await resolvePlace(decrypt(account.userTokenEnc), claimed.locationName)
            : null;
          if (resolved) {
            claimed.placeId = resolved.id;
            await updateStore((s) => {
              const existing = s.settings.locations.find(
                (l) => l.name.trim().toLowerCase() === claimed.locationName.trim().toLowerCase()
              );
              if (existing) {
                existing.placeId = resolved.id;
              } else {
                s.settings.locations.push({
                  id: `loc-${Date.now().toString(36)}`,
                  name: claimed.locationName.trim(),
                  placeId: resolved.id,
                });
              }
              const job = s.jobs.find((j) => j.id === jobId);
              if (job && job.claimId === claimed.claimId) job.placeId = resolved.id;
            });
          } else {
            resolveWarning =
              `Location "${claimed.locationName}" ki Place ID nahi mili, is liye post ` +
              "baghair location tag ke publish ho gayi. Settings mein is naam ke saath " +
              "Place ID haath se likh kar save kar dein, agli posts par tag lag jayega.";
          }
        } catch (e) {
          const unsupported =
            e instanceof GraphError && e.subcode === 2069030;
          resolveWarning = unsupported
            ? `Location "${claimed.locationName}" ki Place ID list mein nahi hai aur ` +
              "Facebook ki place search ab band hai (Reconnect se theek nahi hogi), " +
              "is liye post baghair location tag ke publish ho gayi. Settings mein " +
              "is naam ke saath Place ID haath se likh kar save kar dein."
            : `Location "${claimed.locationName}" auto-search nahi ho saki ` +
              `(${e instanceof Error ? e.message : String(e)}), post baghair location tag ke publish ho gayi.`;
        }
      }
    }

    const result = await publishJob(claimed, pageToken, mediaItems);

    // Auto first comment: per-post message entry that works via API
    // (m.me + WhatsApp links), since the MESSAGE_PAGE button is rejected
    // and the Page action button does not show on feed posts.
    // Default ON; failure is a warning only, the post stays done.
    const commentRequested = claimed.autoComment !== false;
    // 1+ comments tartib se: har comment alag post hota hai, ek fail
    // ho jaye to baqi phir bhi try hote hain, post done hi rehti hai.
    const commentTexts = commentRequested
      ? renderCommentTexts(claimed.commentTexts ?? claimed.commentText, {
          pageId: claimed.pageId,
          whatsapp: claimed.whatsapp,
          pageName: claimed.pageName,
          locationName: claimed.locationName,
        })
      : [];
    const commentIds: (string | null)[] = [];
    const commentErrors: (string | null)[] = [];
    for (const text of commentTexts) {
      try {
        commentIds.push(await postFirstComment(result.postId, pageToken, text));
        commentErrors.push(null);
      } catch (e) {
        commentIds.push(null);
        commentErrors.push(e instanceof Error ? e.message : String(e));
      }
    }
    const commentsPosted = commentIds.filter(Boolean).length;
    const commentId = commentIds.find(Boolean) ?? null;
    const commentError = commentErrors.find(Boolean) ?? null;

    // Read the post back: prove location tag + button attached. A readback
    // failure never fails the post; it is stored and shown as a warning.
    const verification: NonNullable<Job["verification"]> = {
      locationAttached: null,
      ctaAttached: null,
      checkedAt: new Date().toISOString(),
      error: null,
      commentRequested,
      commentId,
      commentError,
      commentIds,
      commentErrors,
      commentsPosted,
      commentsTotal: commentTexts.length,
    };
    try {
      const checked = await verifyPost(result.postId, pageToken);
      verification.locationAttached = checked.locationAttached;
      verification.ctaAttached = checked.ctaAttached;
    } catch (e) {
      verification.error = e instanceof Error ? e.message : String(e);
    }
    const warnings = [resolveWarning, result.warning].filter(Boolean) as string[];
    if (commentRequested && commentError) {
      const failedAt = commentErrors
        .map((err, i) => (err ? i + 1 : 0))
        .filter(Boolean)
        .join(", ");
      warnings.push(
        `Post publish ho gayi, lekin comment ${failedAt} nahi laga ` +
          `(${commentsPosted}/${commentTexts.length} comments lag gaye; ${commentError}). ` +
          "Meta app mein pages_manage_engagement Add karke " +
          "ID Reconnect karein, phir agli posts par comments lag jayenge."
      );
    }
    if (verification.error) {
      warnings.push(
        `Post publish ho gayi, lekin Facebook se location/button verify nahi ho saka: ${verification.error}`
      );
    } else {
      if (
        claimed.placeId.trim() &&
        !verification.locationAttached &&
        !result.warning?.includes("Location tag nahi laga")
      ) {
        warnings.push(
          "Location tag post par verify nahi hua. Settings mein is location ki sahi Place ID haath se likh kar save karein, phir 1 post test karein."
        );
      }
      if (claimed.cta !== "none" && !verification.ctaAttached && !result.warning) {
        warnings.push(
          "Send message button Facebook API se post par nahi lagta. Har Page par ek dafa Send message action button on kar dein, phir har post mein select nahi karna pare ga."
        );
      }
    }
    const finalWarning = warnings.length ? warnings.join(" ") : null;
    const verifyLine = verification.error
      ? "verify failed"
      : `Location: ${verification.locationAttached ?? "none"} · Button: ${verification.ctaAttached ?? "none"}` +
        (commentRequested
          ? ` · Comments: ${commentsPosted}/${commentTexts.length} lag gaye`
          : " · Comment: off");

    await updateStore((s) => {
      const job = s.jobs.find((j) => j.id === jobId);
      // Stuck retry ne claim release kar diya ho to purana worker
      // nayi attempt ko overwrite nahi karega.
      if (!job || job.claimId !== claimed.claimId) return;
      job.status = "done";
      job.claimedAt = null;
      job.claimId = null;
      job.fbPostId = result.postId;
      job.fbPostUrl = `https://www.facebook.com/${result.postId}`;
      job.error = null;
      job.warning = finalWarning;
      job.verification = verification;
      job.finishedAt = new Date().toISOString();
      job.updatedAt = job.finishedAt;
      addLog(
        s,
        finalWarning ? "warn" : "info",
        `Posted to ${job.pageName}: ${job.fbPostUrl} (${verifyLine})${finalWarning ? ` — ${finalWarning}` : ""}`,
        { batchId: job.batchId, jobId: job.id }
      );
      // Pehli location warning par batch pause: post baghair location
      // publish ho chuki hai, baqi posts user ke Continue tak rukengi.
      const locationWarning = extractLocationWarning(warnings);
      if (locationWarning && claimed.locationName.trim()) {
        const pause = applyLocationPauseInStore(s, {
          batchId: job.batchId,
          jobId: job.id,
          locationName: claimed.locationName,
          placeId: claimed.placeId,
          warning: locationWarning,
        });
        if (pause.paused) {
          addLog(s, "warn", pause.reason, { batchId: job.batchId, jobId: job.id });
        }
      }
      recomputeBatchStatus(s, job.batchId);
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    const graphErr = e instanceof GraphError ? e : null;
    const transient = graphErr ? graphErr.transient || graphErr.httpStatus === 0 : false;
    const authFatal = graphErr?.authFatal ?? false;

    const reason = failureReasonRomanUrdu({
      message,
      code: graphErr?.code ?? null,
      httpStatus: graphErr?.httpStatus,
      authFatal,
      transient,
    });
    await updateStore((s) => {
      const job = s.jobs.find((j) => j.id === jobId);
      if (!job || job.claimId !== claimed.claimId) return;
      job.updatedAt = new Date().toISOString();
      job.claimedAt = null;
      job.claimId = null;
      job.error = reason;

      if (authFatal) {
        job.status = "failed";
        job.finishedAt = job.updatedAt;
        const account = s.accounts.find((a) => a.id === job.accountId);
        if (account) {
          account.status = "needs_reconnect";
          account.lastError = message;
        }
        // Sirf is ID ki baqi posts rukti hain (tick needs_reconnect
        // account ki posts claim nahi karta) — batch pause NAHI hota,
        // dusri IDs ki posts chalti rehti hain. Reconnect karte hi is
        // ID ki pending posts khud dobara chal parengi.
        addLog(
          s,
          "error",
          `Facebook token/checkpoint problem on ${job.pageName}: ${message}. ` +
            `Is ID ki baqi posts ruk gayi hain, dusri IDs chalti rahengi. ` +
            `Facebook Accounts mein ID Reconnect karein, phir ye posts khud chal parengi.`,
          { batchId: job.batchId, jobId: job.id }
        );
      } else if (transient && job.attempts < MAX_ATTEMPTS) {
        job.status = "pending";
        job.retryArmed = true; // arzi error par sirf yehi post dobara chalegi
        const delay = BACKOFF_MS[Math.min(job.attempts - 1, BACKOFF_MS.length - 1)];
        job.runAfter = new Date(Date.now() + delay).toISOString();
        addLog(
          s,
          "warn",
          `Temporary error posting to ${job.pageName} (attempt ${job.attempts}/${MAX_ATTEMPTS}): ${message}. Retrying at ${job.runAfter}.`,
          { batchId: job.batchId, jobId: job.id }
        );
      } else {
        job.status = "failed";
        job.finishedAt = job.updatedAt;
        addLog(s, "error", `Failed posting to ${job.pageName}: ${message}`, {
          batchId: job.batchId,
          jobId: job.id,
        });
      }
      recomputeBatchStatus(s, job.batchId);
    });
  }
}

/**
 * Sirf ek ruki hui / failed post retry karein. Baqi posts aur batch
 * status bilkul disturb nahi hote; ya post ho jayegi ya clear wajah
 * ke saath fail show hogi.
 */
export async function retryJob(jobId: string) {
  return updateStore((store) => {
    const result = retryOneJobInStore(store, jobId);
    if (result.retried) {
      const job = store.jobs.find((j) => j.id === jobId);
      addLog(store, "info", `Sirf ek post retry queue mein lagi: ${job?.pageName ?? jobId}. Baqi posts disturb nahi huin.`, {
        batchId: job?.batchId,
        jobId,
      });
    }
    return result;
  });
}

/** Re-queue failed jobs (one job, or all failed in a batch), spaced by the batch gap. */
export async function retryFailed(filter: { jobId?: string; batchId?: string }) {
  return updateStore((store) => {
    const targets = store.jobs.filter(
      (j) =>
        j.status === "failed" &&
        (!filter.jobId || j.id === filter.jobId) &&
        (!filter.batchId || j.batchId === filter.batchId)
    );
    const perPageCount = new Map<string, number>();
    for (const job of targets) {
      const batch = store.batches.find((b) => b.id === job.batchId);
      const gapMs = (batch?.gapSeconds ?? 20) * 1_000;
      const idx = perPageCount.get(job.pageId) ?? 0;
      perPageCount.set(job.pageId, idx + 1);
      job.status = "pending";
      job.attempts = 0;
      job.error = null;
      job.finishedAt = null;
      job.runAfter = new Date(Date.now() + idx * gapMs).toISOString();
      job.updatedAt = new Date().toISOString();
      if (batch && (batch.status === "partial" || batch.status === "completed")) {
        batch.status = "queued";
      }
    }
    if (targets.length) {
      addLog(store, "info", `Re-queued ${targets.length} failed post(s) for retry.`);
    }
    return targets.length;
  });
}

/**
 * Arm a batch for posting (user clicked Run queue / Resume). Pending
 * jobs are rebased so spacing starts from now, or from the batch's
 * future schedule if one was set: Run click arms it, schedule applies.
 */
function armBatch(store: Store, batchId: string) {
  const batch = store.batches.find((b) => b.id === batchId);
  if (!batch) return;
  const pending = store.jobs.filter(
    (j) => j.batchId === batchId && j.status === "pending"
  );
  if (pending.length) {
    const earliest = Math.min(
      ...pending.map((j) => new Date(j.runAfter).getTime())
    );
    const scheduled = batch.scheduledFor
      ? new Date(batch.scheduledFor).getTime()
      : 0;
    const startAt = Math.max(Date.now(), scheduled);
    const shift = startAt - earliest;
    if (shift > 0) {
      for (const job of pending) {
        job.runAfter = new Date(
          new Date(job.runAfter).getTime() + shift
        ).toISOString();
        job.updatedAt = new Date().toISOString();
      }
    }
  }
  batch.status = "queued";
  recomputeBatchStatus(store, batchId);
}

export async function setBatchStatus(
  batchId: string,
  action: "run" | "pause" | "resume" | "cancel"
): Promise<BatchStatus | null> {
  return updateStore((store) => {
    const batch = store.batches.find((b) => b.id === batchId);
    if (!batch) return null;
    if (action === "pause") batch.status = "paused";
    if (action === "run" || action === "resume") {
      // Location pause par Resume dabana bhi Continue hi hai.
      if (batch.locationPause) continueLocationPauseInStore(store, batchId);
      armBatch(store, batchId);
    }
    if (action === "cancel") {
      batch.status = "cancelled";
      for (const job of store.jobs) {
        if (job.batchId === batchId && job.status === "pending") {
          job.status = "cancelled";
          job.updatedAt = new Date().toISOString();
        }
      }
    }
    addLog(
      store,
      "info",
      action === "run"
        ? `Queue ${batchId} Run queue click se start ho gayi.`
        : `Batch ${batchId} ${action}d.`,
      { batchId }
    );
    return batch.status;
  });
}

/**
 * Location-error pause par "Continue karein": location acknowledged,
 * batch dobara arm ho kar baqi posts chalti hain. Us location par
 * is batch mein dobara pause nahi hoga.
 */
export async function continueAfterLocationPause(batchId: string) {
  return updateStore((store) => {
    const result = continueLocationPauseInStore(store, batchId);
    if (result.reason.includes("Continue ho gaya")) {
      armBatch(store, batchId);
      addLog(store, "info", result.reason, { batchId });
    }
    return result;
  });
}

/** Arm every ready queue at once (user clicked Run all queues). */
export async function runAllReadyBatches(): Promise<number> {
  return updateStore((store) => {
    const ready = store.batches.filter((b) => b.status === "ready");
    for (const batch of ready) armBatch(store, batch.id);
    if (ready.length) {
      addLog(store, "info", `${ready.length} ready queue(s) Run all se start ho gayin.`);
    }
    return ready.length;
  });
}

export type { Job };
