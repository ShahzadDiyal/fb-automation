import { NextResponse } from "next/server";
import { ensureWorker } from "@/lib/queue";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Health/keep-alive: server khud isay har 4 minute ping karta hai taake
 * posting worker jagta rahe. Koi private data nahi jata — sirf counts.
 * Bahar se bhi koi cron isay ping kar sakta hai; worker yahin se
 * ensure ho jata hai.
 */
export async function GET() {
  ensureWorker();
  const store = readStore();
  const armed = store.batches.filter((b) =>
    ["queued", "running"].includes(b.status)
  ).length;
  const waiting = store.jobs.filter(
    (j) => j.status === "pending" || j.status === "running"
  ).length;
  return NextResponse.json({ ok: true, worker: true, armedBatches: armed, waitingPosts: waiting });
}
