// Test: multiple batches fair round-robin claim order.
// Run: node scripts/test-multi-batch.mjs
import { orderDueJobs } from "../lib/queue-order.ts";

let failures = 0;
const check = (name, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) failures++;
};

const job = (batchId, n, runAfter) => ({ id: `${batchId}-${n}`, batchId, runAfter });

// Batch A ki saari posts pehle due hain, B baad mein — phir bhi B ki
// pehli post A ki dusri post se pehle claim honi chahiye.
const due = [
  job("A", 1, "2026-12-18T10:00:00Z"),
  job("A", 2, "2026-12-18T10:00:10Z"),
  job("A", 3, "2026-12-18T10:00:20Z"),
  job("A", 4, "2026-12-18T10:00:30Z"),
  job("B", 1, "2026-12-18T10:01:00Z"),
  job("B", 2, "2026-12-18T10:01:10Z"),
  job("C", 1, "2026-12-18T10:02:00Z"),
];
const ordered = orderDueJobs(due).map((j) => j.id);
check("round-robin order", JSON.stringify(ordered) === JSON.stringify(["A-1", "B-1", "C-1", "A-2", "B-2", "A-3", "A-4"]));
check("koi post ghayab nahi", ordered.length === due.length);
check("batch ke andar order barqarar", ordered.filter((id) => id.startsWith("A")).join(",") === "A-1,A-2,A-3,A-4");
check("single batch waisa hi", JSON.stringify(orderDueJobs([job("X", 2, "2026-12-18T10:00:10Z"), job("X", 1, "2026-12-18T10:00:00Z")]).map((j) => j.id)) === JSON.stringify(["X-1", "X-2"]));
check("empty ok", orderDueJobs([]).length === 0);

console.log(failures ? `\n${failures} FAIL` : "\nALL PASS");
process.exit(failures ? 1 : 0);
