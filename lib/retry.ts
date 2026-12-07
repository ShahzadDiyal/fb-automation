import type { Store } from "./types";

/**
 * Per-post retry isolation.
 *
 * Agar ek post posting ke doran ruk jaye (stuck) ya fail ho jaye, to
 * sirf wohi post retry hoti hai. Baqi posts, batch ki status aur
 * doosri queues bilkul disturb nahi hotin:
 * - retryArmed flag sirf usi job par lagta hai, worker sirf usay
 *   chalata hai chahe batch paused/ready hi kyun na ho.
 * - Stuck running job ka purana claim (claimId) release ho jata hai,
 *   taake purana worker baad mein result likh kar nayi attempt ko
 *   overwrite na kar sake.
 */

/** Running/waiting job itni dair se ruki ho to "stuck" mani jati hai. */
export const STUCK_AFTER_MS = 5 * 60_000;

type StuckFields = {
  status: string;
  runAfter: string;
  updatedAt: string;
  claimedAt?: string | null;
};

/**
 * Stuck = running claim 5 minute se purana, ya pending job apne
 * runAfter time se 5 minute zyada guzarne ke baad bhi waiting hai.
 */
export function isStuckJob(job: StuckFields, now = Date.now()): boolean {
  if (job.status === "running") {
    const claimedAt = new Date(job.claimedAt ?? job.updatedAt).getTime();
    return Number.isFinite(claimedAt) && now - claimedAt > STUCK_AFTER_MS;
  }
  if (job.status === "pending") {
    const dueAt = new Date(job.runAfter).getTime();
    return Number.isFinite(dueAt) && now - dueAt > STUCK_AFTER_MS;
  }
  return false;
}

/** Retry button kab dikhe: failed post, ya stuck post. */
export function canRetryJob(job: StuckFields, now = Date.now()): boolean {
  return job.status === "failed" || isStuckJob(job, now);
}

export interface RetryOneResult {
  retried: boolean;
  /** Roman Urdu wajah jab retry na ho sake / ho jaye. */
  reason: string;
}

/**
 * Sirf ek job ko retry ke liye re-queue karein. Store mein sirf usi
 * job ke fields badalte hain; batch status aur baqi jobs untouched.
 */
export function retryOneJobInStore(
  store: Store,
  jobId: string,
  now = Date.now()
): RetryOneResult {
  const job = store.jobs.find((j) => j.id === jobId);
  if (!job) return { retried: false, reason: "Ye post nahi mili." };
  if (job.status === "done")
    return { retried: false, reason: "Ye post pehle hi publish ho chuki hai, retry ki zaroorat nahi." };
  if (job.status === "cancelled")
    return { retried: false, reason: "Ye post cancel ho chuki hai, retry nahi ho sakti." };
  if (job.status === "running" && !isStuckJob(job, now))
    return {
      retried: false,
      reason: "Ye post abhi publish ho rahi hai, thora intezar karein. 5 minute se zyada ruk jaye to retry ka button aa jayega.",
    };
  if (job.status === "pending" && !isStuckJob(job, now))
    return {
      retried: false,
      reason: "Ye post apne time par khud chalegi, abhi ruki hui nahi hai.",
    };

  const wasStuck = job.status !== "failed";
  job.status = "pending";
  job.attempts = 0;
  job.error = null;
  job.finishedAt = null;
  job.claimedAt = null;
  job.claimId = null; // purana worker ab result overwrite nahi kar sakta
  job.retryArmed = true; // sirf ye post chalegi, batch restart nahi hogi
  job.runAfter = new Date(now).toISOString();
  job.updatedAt = new Date(now).toISOString();
  return {
    retried: true,
    reason: wasStuck
      ? "Ruki hui post retry ke liye queue mein lag gayi hai, sirf yehi post chalegi."
      : "Post retry ke liye queue mein lag gayi hai, sirf yehi post chalegi.",
  };
}

/**
 * Failure ki wajah clear Roman Urdu mein + asal Facebook error saath,
 * taake History/Queue mein parh kar samajh aa jaye masla kya tha.
 */
export function failureReasonRomanUrdu(opts: {
  message: string;
  code?: number | null;
  httpStatus?: number;
  authFatal?: boolean;
  transient?: boolean;
}): string {
  const { message, code, httpStatus, authFatal, transient } = opts;
  let wajah: string;
  if (authFatal) {
    wajah =
      "Facebook ID ka token khatam ho gaya hai ya checkpoint lag gaya hai. " +
      "Facebook Accounts mein ID Reconnect karein, phir is post ko Retry karein.";
  } else if (code === 10 || code === 200) {
    wajah =
      "Facebook ne permission ki wajah se post roki hai. Meta app mein " +
      "permissions check karke ID Reconnect karein, phir Retry karein.";
  } else if (httpStatus === 429 || [4, 17, 32, 613].includes(code ?? -1)) {
    wajah =
      "Facebook ne rate limit laga di hai (bohat zyada posts jaldi jaldi gayin). " +
      "Kuch dair ruk kar is post ko Retry karein, gap barha lena behtar hoga.";
  } else if (httpStatus === 0) {
    wajah =
      "Internet/network ka masla hua, Facebook tak post nahi pohanchi. " +
      "Connection check karke is post ko Retry karein.";
  } else if (transient) {
    wajah =
      "Facebook ki taraf se arzi masla hua hai. Thori dair baad is post ko Retry karein.";
  } else if (/no longer exists|disconnected/i.test(message)) {
    wajah =
      "Ye Page ab software mein mojood nahi hai (ID disconnect ho gayi hogi). " +
      "ID dobara connect karke Page sync karein, phir Retry karein.";
  } else if (/images were deleted/i.test(message)) {
    wajah =
      "Is post ki koi image Media Library se delete ho gayi hai. " +
      "Image dobara upload karke nayi post banayein.";
  } else {
    wajah = "Post publish nahi ho saki. Neeche Facebook ka asal error diya hai.";
  }
  return `Post fail ho gayi: ${wajah} Facebook error: ${message}`;
}
