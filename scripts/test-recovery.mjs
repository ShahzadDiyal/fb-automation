// Recovery test: compile lib/recovery.ts alone and exercise it.
// Run: npx tsc lib/recovery.ts --module nodenext --target es2022 --outDir /tmp/recovery-test
//      node scripts/test-recovery.mjs
import { recoverInterruptedJobs } from "/tmp/recovery-test/recovery.js";

let pass = 0, fail = 0;
const check = (name, ok) => { console.log(`${ok ? "PASS" : "FAIL"} ${name}`); ok ? pass++ : fail++; };
const now = Date.parse("2026-12-12T01:00:00Z");
const iso = (ms) => new Date(ms).toISOString();

function store() {
  return {
    batches: [
      { id: "b1", status: "running" },
      { id: "b2", status: "paused" },
      { id: "b3", status: "ready" },
    ],
    jobs: [
      { id: "j1", batchId: "b1", pageId: "p1", status: "done", runAfter: iso(now - 3600e3) },
      { id: "j2", batchId: "b1", pageId: "p1", status: "running", claimedAt: iso(now - 3600e3), claimId: "c1", runAfter: iso(now - 3600e3) },
      { id: "j3", batchId: "b1", pageId: "p2", status: "pending", runAfter: iso(now - 1800e3) },
      { id: "j4", batchId: "b1", pageId: "p2", status: "pending", runAfter: iso(now - 1800e3 + 20e3) },
      { id: "j5", batchId: "b2", pageId: "p3", status: "running", claimedAt: iso(now - 3600e3), runAfter: iso(now - 3600e3) },
      { id: "j6", batchId: "b3", pageId: "p4", status: "pending", runAfter: iso(now - 3600e3) },
    ],
  };
}

let s = store();
let r = recoverInterruptedJobs(s, now, { allRunning: true });
check("running job recovered to pending", s.jobs[1].status === "pending" && r.recovered === 1);
check("done job untouched", s.jobs[0].status === "done");
check("paused batch job untouched", s.jobs[4].status === "running");
check("overdue pending rebased to future", new Date(s.jobs[2].runAfter).getTime() > now);
check("gap spacing preserved after rebase",
  new Date(s.jobs[3].runAfter).getTime() - new Date(s.jobs[2].runAfter).getTime() === 20_000);
check("ready batch not rebased", s.jobs[5].runAfter === iso(now - 3600e3));

s = store();
s.jobs[1].claimedAt = iso(now - 60e3); // 1 min old, not stuck yet
r = recoverInterruptedJobs(s, now, {});
check("fresh running job not recovered", r.recovered === 0 && s.jobs[1].status === "running");

s = store();
r = recoverInterruptedJobs(s, now, { activePageIds: new Set(["p1"]) });
check("actively running page not recovered", r.recovered === 0);

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
