// Test: ruki hui post sirf wohi retry ho, baqi disturb na hon.
// Run: node scripts/test-retry-isolation.mjs
import { canRetryJob, failureReasonRomanUrdu, isStuckJob, retryOneJobInStore } from "../lib/retry.ts";

let failures = 0;
const check = (name, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) failures++;
};

const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();
const job = (id, over = {}) => ({
  id, batchId: "b1", accountId: "a1", pageId: "p1", pageName: "Page",
  caption: id, imageIds: [], locationName: "", placeId: "", cta: "none",
  whatsapp: "", runAfter: iso(now), status: "pending", attempts: 1,
  fbPostId: null, fbPostUrl: null, error: null, warning: null,
  createdAt: iso(now), updatedAt: iso(now), finishedAt: null, ...over,
});

// Scenario: batch paused, ek post running mein 10 min se ruki hai,
// baqi pending/done hain. Retry sirf ruki hui ko chhoye.
const store = {
  batches: [{ id: "b1", status: "paused" }],
  jobs: [
    job("stuck", { status: "running", claimedAt: iso(now - 10 * 60_000), claimId: "old-claim", updatedAt: iso(now - 10 * 60_000) }),
    job("waiting", { status: "pending", runAfter: iso(now + 60_000) }),
    job("done1", { status: "done", fbPostId: "123" }),
    job("failed1", { status: "failed", error: "purana error" }),
  ],
};
const before = structuredClone(store.jobs.filter((j) => j.id !== "stuck"));

check("running 10 min = stuck", isStuckJob(store.jobs[0], now));
check("running 1 min = stuck nahi", !isStuckJob(job("x", { status: "running", claimedAt: iso(now - 60_000) }), now));
check("pending due se 10 min late = stuck", isStuckJob(job("x", { runAfter: iso(now - 10 * 60_000) }), now));
check("pending future = stuck nahi", !isStuckJob(store.jobs[1], now));
check("failed par retry button", canRetryJob(store.jobs[3], now));
check("done par retry nahi", !canRetryJob(store.jobs[2], now));

const r = retryOneJobInStore(store, "stuck", now);
const stuck = store.jobs[0];
check("stuck retry ho gayi", r.retried === true);
check("sirf wohi pending + retryArmed", stuck.status === "pending" && stuck.retryArmed === true);
check("purana claim release ho gaya", stuck.claimId === null && stuck.claimedAt === null);
check("runAfter abhi ka hai", stuck.runAfter === iso(now));
check("baqi jobs bilkul untouched", JSON.stringify(store.jobs.filter((j) => j.id !== "stuck")) === JSON.stringify(before));
check("batch status disturb nahi hui (paused hi rahi)", store.batches[0].status === "paused");

// Running fresh post retry nahi hogi
const fresh = { batches: [], jobs: [job("fresh", { status: "running", claimedAt: iso(now - 60_000), claimId: "c1" })] };
const r2 = retryOneJobInStore(fresh, "fresh", now);
check("fresh running retry refuse + wajah", !r2.retried && /abhi publish ho rahi/.test(r2.reason));
check("fresh running untouched", fresh.jobs[0].status === "running" && fresh.jobs[0].claimId === "c1");

// Failed post retry
const r3 = retryOneJobInStore(store, "failed1", now);
check("failed retry + error saaf", r3.retried && store.jobs[3].status === "pending" && store.jobs[3].error === null);

// Failure wajah Roman Urdu + asal Facebook error
const reason = failureReasonRomanUrdu({ message: "(#190) Invalid OAuth access token", code: 190, authFatal: true });
check("wajah Roman Urdu mein", /token khatam|checkpoint/.test(reason) && /Reconnect/.test(reason));
check("asal Facebook error saath hai", reason.includes("(#190) Invalid OAuth access token"));
const rate = failureReasonRomanUrdu({ message: "(#613) Calls to this api have exceeded the rate limit", code: 613, httpStatus: 429 });
check("rate limit wajah clear", /rate limit/.test(rate));

console.log(failures ? `\n${failures} FAIL` : "\nALL PASS");
process.exit(failures ? 1 : 0);
