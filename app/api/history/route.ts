import { NextResponse } from "next/server";
import { ensureWorker } from "@/lib/queue";
import { readStore } from "@/lib/store";
import { isStuckJob } from "@/lib/retry";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureWorker();
  const store = readStore();
  return NextResponse.json({
    jobs: store.jobs
      .filter((j) => ["done", "failed", "cancelled"].includes(j.status) || isStuckJob(j))
      .slice(0, 300),
    logs: store.logs.slice(0, 200),
  });
}
