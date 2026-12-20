import { NextRequest, NextResponse } from "next/server";
import { continueAfterLocationPause, ensureWorker, retryFailed, retryJob, runAllReadyBatches, setBatchStatus } from "@/lib/queue";
import { peekStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureWorker();
  const store = peekStore();
  const activeBatchIds = new Set(
    store.batches
      .filter((b) => ["ready", "queued", "running", "paused"].includes(b.status))
      .map((b) => b.id)
  );
  // Halka response: poori captions aur ghair-zaroori fields har 5 second
  // bhejna server par bhaari tha (bari batches par 503 ki aik wajah).
  // Queue page ko caption ki sirf pehli lines chahiye hoti hain.
  const jobs = store.jobs
    .filter(
      (j) => activeBatchIds.has(j.batchId) || j.status === "pending" || j.status === "running"
    )
    .map((j) => ({
      id: j.id,
      batchId: j.batchId,
      accountId: j.accountId,
      pageName: j.pageName,
      caption: (j.caption ?? "").slice(0, 280),
      imageIds: j.imageIds ?? [],
      locationName: j.locationName ?? "",
      runAfter: j.runAfter ?? "",
      status: j.status,
      attempts: j.attempts ?? 0,
      error: j.error ?? null,
      warning: j.warning ?? null,
      fbPostUrl: j.fbPostUrl ?? null,
      verification: j.verification ?? null,
      updatedAt: j.updatedAt ?? "",
      claimedAt: j.claimedAt ?? null,
    }));
  return NextResponse.json({
    batches: store.batches.filter((b) => activeBatchIds.has(b.id)),
    jobs,
    recentBatches: store.batches.slice(0, 10),
    heldAccounts: store.accounts
      .filter((a) => a.status === "needs_reconnect")
      .map((a) => ({ id: a.id, name: a.name })),
  });
}

export async function POST(req: NextRequest) {
  ensureWorker();
  const body = (await req.json().catch(() => ({}))) as {
    action?: "run" | "run-all" | "pause" | "resume" | "cancel" | "retry-failed" | "retry-job" | "continue-location";
    batchId?: string;
    jobId?: string;
  };
  if (body.action === "run-all") {
    const started = await runAllReadyBatches();
    return NextResponse.json({ ok: true, started });
  }
  if (body.action === "continue-location") {
    if (!body.batchId) return NextResponse.json({ error: "batchId chahiye" }, { status: 400 });
    const result = await continueAfterLocationPause(body.batchId);
    return NextResponse.json({ ok: true, reason: result.reason });
  }
  if (body.action === "retry-job") {
    if (!body.jobId) return NextResponse.json({ error: "jobId chahiye" }, { status: 400 });
    const result = await retryJob(body.jobId);
    return NextResponse.json({ ok: true, retried: result.retried ? 1 : 0, reason: result.reason });
  }
  if (body.action === "retry-failed") {
    const count = await retryFailed({ jobId: body.jobId, batchId: body.batchId });
    return NextResponse.json({ ok: true, retried: count });
  }
  if (body.action && body.batchId) {
    const status = await setBatchStatus(body.batchId, body.action);
    if (!status) return NextResponse.json({ error: "Batch not found" }, { status: 404 });
    return NextResponse.json({ ok: true, status });
  }
  return NextResponse.json({ error: "Missing action or batchId" }, { status: 400 });
}
