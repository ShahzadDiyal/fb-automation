/**
 * Multi-batch fair ordering.
 *
 * Kai batches aik saath chal sakti hain. Sirf runAfter se sort karne par
 * pehli batch ki saari due posts dusri batch se pehle claim ho jati
 * theen aur dusri batch intezaar karti rehti thi. Ab due posts batches
 * ke darmiyan round-robin order mein claim hoti hain: har batch se aik,
 * phir dusri se aik — har batch apni raftaar se aage barhti hai, koi
 * batch dusri ko block nahi karti. Batch ke andar order runAfter hi
 * rehta hai.
 */
export function orderDueJobs<T extends { batchId: string; runAfter: string }>(
  due: T[]
): T[] {
  const byBatch = new Map<string, T[]>();
  for (const job of [...due].sort((a, b) => (a.runAfter ?? "").localeCompare(b.runAfter ?? ""))) {
    const list = byBatch.get(job.batchId) ?? [];
    list.push(job);
    byBatch.set(job.batchId, list);
  }
  const queues = [...byBatch.values()];
  const ordered: T[] = [];
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const q of queues) {
      const next = q.shift();
      if (next) {
        ordered.push(next);
        progressed = true;
      }
    }
  }
  return ordered;
}
