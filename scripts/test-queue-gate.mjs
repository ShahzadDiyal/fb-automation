// Test: queue banane se posting start NAHI hoti.
// - /api/batches nayi batch ko status "ready" mein banata hai
// - worker tick sirf armed ("queued"/"running") batches ke jobs chalata hai
// - Run queue / run-all batch ko arm karte hain, spacing rebase hoti hai
// Run: node scripts/test-queue-gate.mjs
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

let failures = 0;
const check = (name, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) failures++;
};

const batches = read("app/api/batches/route.ts");
const queue = read("lib/queue.ts");
const queueApi = read("app/api/queue/route.ts");
const types = read("lib/types.ts");

check('BatchStatus mein "ready" hai', types.includes('| "ready"'));
check(
  "nayi batch/import queue status ready mein banti hai",
  batches.includes('status: "ready"') && !batches.includes('status: "queued"')
);
check(
  "worker tick sirf queued/running batches chalata hai (ready ignore)",
  queue.includes('b.status === "queued" || b.status === "running"') &&
    queue.includes("armedBatches.has(j.batchId)")
);
check(
  "recomputeBatchStatus ready batch ko nahi chherta",
  queue.includes('batch.status === "ready"')
);
check(
  "Run action batch ko arm karta hai (ready/paused -> queued)",
  queue.includes('action === "run"') && queue.includes("armBatch(store, batchId)")
);
check(
  "arm karte waqt pending jobs ki spacing rebase hoti hai (burst nahi)",
  queue.includes("const shift = startAt - earliest")
);
check(
  "scheduled start Run click ke baad bhi apply hota hai",
  queue.includes("Math.max(Date.now(), scheduled)")
);
check(
  "run-all ready queues ko arm karta hai",
  queue.includes("runAllReadyBatches") && queueApi.includes('"run-all"')
);
check(
  "queue API ready batches ko active list mein dikhata hai",
  queueApi.includes('["ready", "queued", "running", "paused"]')
);

// Armed-set logic simulation: ready/paused/cancelled jobs kabhi due nahi.
const armed = (status) => status === "queued" || status === "running";
check(
  "simulation: ready/paused/cancelled due nahi, queued/running due hain",
  !armed("ready") && !armed("paused") && !armed("cancelled") &&
    armed("queued") && armed("running")
);

console.log(failures ? `\n${failures} FAIL` : "\nALL PASS");
process.exit(failures ? 1 : 0);
