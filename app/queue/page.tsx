"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Badge, Card, Empty, Shimmer, api, btnDanger, btnGhost, btnPrimary,
  fmtDateTime, statusTone, usePolling,
} from "@/components/ui";
import { formatGap } from "@/lib/gap";
import JobVerification, { type VerificationRow } from "@/components/JobVerification";

interface BatchRow {
  id: string; createdAt: string; status: string; gapSeconds: number;
  cta: string; scheduledFor: string | null; total: number;
}
interface JobRow {
  id: string; batchId: string; pageName: string; caption: string;
  imageIds: string[]; locationName: string; runAfter: string; status: string;
  attempts: number; error: string | null; warning: string | null;
  fbPostUrl: string | null; verification?: VerificationRow | null;
}
interface QueueData { batches: BatchRow[]; jobs: JobRow[]; recentBatches: BatchRow[] }

export default function QueuePage() {
  const { data, error, reload } = usePolling<QueueData>("/api/queue", 5000);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function act(action: string, batchId?: string, jobId?: string) {
    setBusy(`${action}-${batchId ?? jobId}`);
    try {
      const r = await api<{ retried?: number }>("/api/queue", {
        method: "POST",
        body: JSON.stringify({ action, batchId, jobId }),
      });
      if (action === "retry-failed") setNotice(`Re-queued ${r.retried ?? 0} failed post(s).`);
      reload();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(null);
    }
  }

  if (error) return <p className="text-red-700">{error}</p>;
  if (!data) return <Shimmer rows={3} />;

  const counts = (batchId: string) => {
    const jobs = data.jobs.filter((j) => j.batchId === batchId);
    return {
      done: jobs.filter((j) => j.status === "done").length,
      failed: jobs.filter((j) => j.status === "failed").length,
      pending: jobs.filter((j) => j.status === "pending" || j.status === "running").length,
    };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold lg:hidden">Queue</h1>
          <p className="text-sm text-slate-500">
            Live posting queue (refreshes every 5s). Pause, resume or cancel a batch; retry only
            the failed posts.
          </p>
        </div>
        <Link href="/batch" className={btnPrimary}>+ Create Batch</Link>
      </div>

      {notice && <div className="rounded-xl border border-slate-300 bg-white p-4 text-sm">{notice}</div>}

      {data.batches.length === 0 ? (
        <Card>
          <Empty title="Queue is empty" hint="Create a batch and press Run — posts will appear here with their spacing times." />
        </Card>
      ) : (
        data.batches.map((batch) => {
          const c = counts(batch.id);
          const jobs = data.jobs
            .filter((j) => j.batchId === batch.id)
            .sort((a, b) => a.runAfter.localeCompare(b.runAfter));
          return (
            <Card
              key={batch.id}
              title={`Batch · ${batch.total} post(s) · gap ${formatGap(batch.gapSeconds)} · CTA ${batch.cta}`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusTone(batch.status)}>{batch.status}</Badge>
                  <span className="text-xs text-slate-500">
                    {c.done} done · {c.pending} waiting · {c.failed} failed
                  </span>
                  {batch.status !== "paused" ? (
                    <button className={btnGhost} disabled={busy !== null}
                      onClick={() => act("pause", batch.id)}>Pause</button>
                  ) : (
                    <button className={btnGhost} disabled={busy !== null}
                      onClick={() => act("resume", batch.id)}>Resume</button>
                  )}
                  {c.failed > 0 && (
                    <button className={btnGhost} disabled={busy !== null}
                      onClick={() => act("retry-failed", batch.id)}>Retry failed ({c.failed})</button>
                  )}
                  <button className={btnDanger} disabled={busy !== null}
                    onClick={() => confirm("Cancel all waiting posts in this batch?") && act("cancel", batch.id)}>
                    Cancel batch
                  </button>
                </div>
              }
            >
              <p className="mb-3 text-xs text-slate-400">
                Created {fmtDateTime(batch.createdAt)}
                {batch.scheduledFor ? ` · scheduled start ${fmtDateTime(batch.scheduledFor)}` : ""}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-3">Page</th>
                      <th className="py-2 pr-3">Post</th>
                      <th className="py-2 pr-3">Runs at</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.map((job) => (
                      <tr key={job.id} className="border-b border-slate-100 align-top">
                        <td className="py-2.5 pr-3 font-medium">{job.pageName}</td>
                        <td className="max-w-xs py-2.5 pr-3">
                          <p className="line-clamp-2 whitespace-pre-line">{job.caption || "(image post)"}</p>
                          <p className="text-xs text-slate-400">
                            {job.imageIds.length} image(s)
                            {job.locationName ? ` · 📍 ${job.locationName}` : ""}
                            {job.attempts ? ` · attempt ${job.attempts}` : ""}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">{fmtDateTime(job.runAfter)}</td>
                        <td className="py-2.5 pr-3"><Badge tone={statusTone(job.status)}>{job.status}</Badge></td>
                        <td className="py-2.5">
                          {job.fbPostUrl && (
                            <a href={job.fbPostUrl} target="_blank" rel="noreferrer"
                              className="text-brand hover:underline">View post ↗</a>
                          )}
                          <JobVerification verification={job.verification} />
                          {job.warning && <p className="max-w-sm text-xs text-amber-700">{job.warning}</p>}
                          {job.error && <p className="max-w-sm text-xs text-red-700">{job.error}</p>}
                          {job.status === "failed" && (
                            <button className={`${btnGhost} mt-1 !py-1 text-xs`} disabled={busy !== null}
                              onClick={() => act("retry-failed", undefined, job.id)}>Retry</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          );
        })
      )}

      {data.recentBatches.length > 0 && (
        <Card title="Recent batches">
          <ul className="divide-y divide-slate-100 text-sm">
            {data.recentBatches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <Badge tone={statusTone(b.status)}>{b.status}</Badge>
                <span>{b.total} post(s), gap {formatGap(b.gapSeconds)}, CTA {b.cta}</span>
                <span className="text-xs text-slate-400">{fmtDateTime(b.createdAt)}</span>
                <Link href="/history" className="ml-auto text-brand hover:underline">History →</Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
