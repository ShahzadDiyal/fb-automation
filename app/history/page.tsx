"use client";

import { useState } from "react";
import {
  Badge, Card, Empty, Shimmer, Spinner, api, btnGhost, fmtDateTime, statusTone, useBusy, usePolling,
} from "@/components/ui";
import JobVerification, { type VerificationRow } from "@/components/JobVerification";
import { canRetryJob, isStuckJob } from "@/lib/retry";

interface JobRow {
  id: string; batchId: string; pageName: string; caption: string;
  imageIds: string[]; locationName: string; cta: string; status: string;
  attempts: number; fbPostId: string | null; fbPostUrl: string | null;
  error: string | null; warning: string | null; finishedAt: string | null;
  runAfter: string; updatedAt: string; claimedAt?: string | null;
  verification?: VerificationRow | null;
}
interface HistoryData {
  jobs: JobRow[];
  logs: { id: string; ts: string; level: string; message: string }[];
}

export default function HistoryPage() {
  const { data, error, reload } = usePolling<HistoryData>("/api/history", 10000);
  const [filter, setFilter] = useState("all");
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, run } = useBusy();

  async function retry(jobId: string) {
    await run(`retry-${jobId}`, async () => {
      try {
        const r = await api<{ retried: number; reason?: string }>("/api/queue", {
          method: "POST",
          body: JSON.stringify({ action: "retry-job", jobId }),
        });
        setNotice(r.reason ?? `Re-queued ${r.retried} post(s). Watch it in the Queue.`);
        reload();
      } catch (e) {
        setNotice(e instanceof Error ? e.message : "Retry failed");
      }
    });
  }

  if (error) return <p className="text-red-700">{error}</p>;
  if (!data) return <Shimmer rows={3} />;

  const jobs = data.jobs.filter((j) => filter === "all" || j.status === filter);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold lg:hidden">History / Logs</h1>
      </div>

      {notice && <div className="rounded-xl border border-slate-300 bg-white p-4 text-sm">{notice}</div>}

      <Card
        title={`Posts (${jobs.length})`}
        action={
          <div className="flex gap-1.5">
            {["all", "done", "failed", "cancelled"].map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className={`rounded-xl px-3 py-1 text-sm font-medium capitalize ${
                  filter === f ? "bg-brand text-white" : "bg-slate-100 text-slate-600"
                }`}>
                {f}
              </button>
            ))}
          </div>
        }
      >
        {jobs.length === 0 ? (
          <Empty title="No posts in history yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Page</th>
                  <th className="py-2 pr-3">Post</th>
                  <th className="py-2 pr-3">Finished</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Result</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id} className="border-b border-slate-100 align-top">
                    <td className="py-2.5 pr-3 font-medium">{job.pageName}</td>
                    <td className="max-w-xs py-2.5 pr-3">
                      <p className="line-clamp-2 whitespace-pre-line">{job.caption || "(image post)"}</p>
                      <p className="text-xs text-slate-400">
                        {job.imageIds.length} image(s) · CTA {job.cta}
                        {job.locationName ? ` · 📍 ${job.locationName}` : ""}
                        {job.attempts > 1 ? ` · ${job.attempts} attempts` : ""}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{fmtDateTime(job.finishedAt)}</td>
                    <td className="py-2.5 pr-3"><Badge tone={statusTone(job.status)}>{job.status}</Badge></td>
                    <td className="py-2.5">
                      {job.fbPostUrl ? (
                        <a href={job.fbPostUrl} target="_blank" rel="noreferrer"
                          className="text-brand hover:underline">
                          View on Facebook ↗
                        </a>
                      ) : null}
                      {job.fbPostId && <p className="text-xs text-slate-400">Post ID {job.fbPostId}</p>}
                      <JobVerification verification={job.verification} />
                      {job.warning && <p className="max-w-sm text-xs text-amber-700">{job.warning}</p>}
                      {job.error && <p className="max-w-sm text-xs text-red-700">{job.error}</p>}
                      {isStuckJob(job) && (
                        <p className="max-w-sm text-xs text-amber-700">Ye post ruki hui hai (5 minute se zyada). Sirf isay retry karein, baqi posts disturb nahi hongi.</p>
                      )}
                      {canRetryJob(job) && (
                        <button className={`${btnGhost} mt-1 !py-1 text-xs`} disabled={busy !== null}
                          onClick={() => retry(job.id)}>
                          {busy === `retry-${job.id}` && <Spinner className="h-3 w-3" />}
                          {busy === `retry-${job.id}` ? "Retrying…" : "Retry sirf ye post"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="System logs">
        {data.logs.length === 0 ? (
          <Empty title="No logs yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.logs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2.5 text-sm">
                <Badge tone={log.level === "error" ? "red" : log.level === "warn" ? "amber" : "blue"}>
                  {log.level}
                </Badge>
                <span className="min-w-0 flex-1 break-words">{log.message}</span>
                <span className="text-xs text-slate-400">{fmtDateTime(log.ts)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
