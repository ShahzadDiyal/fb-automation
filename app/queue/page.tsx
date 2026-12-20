"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Badge, Card, Empty, Shimmer, Spinner, api, btnDanger, btnGhost, btnPrimary,
  fmtDateTime, statusTone, usePolling, waitMinVisible, LoadingLink,
} from "@/components/ui";
import { formatGap } from "@/lib/gap";
import { canRetryJob, isStuckJob } from "@/lib/retry";
import JobVerification, { type VerificationRow } from "@/components/JobVerification";

interface BatchRow {
  id: string; createdAt: string; status: string; gapSeconds: number;
  cta: string; scheduledFor: string | null; total: number;
  locationPause?: {
    locationName: string; warning: string; jobId: string; pausedAt: string;
  } | null;
}
interface JobRow {
  id: string; batchId: string; accountId: string; pageName: string; caption: string;
  imageIds: string[]; locationName: string; runAfter: string; status: string;
  attempts: number; error: string | null; warning: string | null;
  fbPostUrl: string | null; verification?: VerificationRow | null;
  updatedAt: string; claimedAt?: string | null;
}
interface QueueData {
  heldAccounts?: { id: string; name: string }[]; batches: BatchRow[]; jobs: JobRow[]; recentBatches: BatchRow[] }

export default function QueuePage() {
  const { data, error, reload } = usePolling<QueueData>("/api/queue", 5000);
  // Fold/unfold: sirf posts ki list chhupti hai, batch ka kaam aur
  // counts live chalte rehte hain. Pasand reload par bhi yaad rehti hai.
  // Pehla render server jaisa (khaali) rakhein — localStorage render ke
  // dauran parhne se hydration mismatch par poora page crash ho jata tha
  // ("client-side exception"). Pasand mount ke baad load hoti hai.
  const [folded, setFolded] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      setFolded(new Set(JSON.parse(localStorage.getItem("poster-folded-batches") ?? "[]") as string[]));
    } catch { /* ignore */ }
  }, []);
  function toggleFold(batchId: string) {
    setFolded((prev) => {
      const next = new Set(prev);
      if (next.has(batchId)) next.delete(batchId);
      else next.add(batchId);
      try {
        localStorage.setItem("poster-folded-batches", JSON.stringify([...next]));
      } catch { /* ignore */ }
      return next;
    });
  }
  function foldAll(value: boolean) {
    const next = value ? new Set((data?.batches ?? []).map((b) => b.id)) : new Set<string>();
    setFolded(next);
    try {
      localStorage.setItem("poster-folded-batches", JSON.stringify([...next]));
    } catch { /* ignore */ }
  }
  // Bari batches (300+ posts) ki saari rows har 5 second re-render karna
  // browser par bhaari padta hai aur page crash ho sakta hai. Pehle 100
  // rows dikhti hain; counts hamesha poori batch ke hote hain.
  const [showAllJobs, setShowAllJobs] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("created") === "1") {
      setNotice(
        "Queue ban gayi hai. Posting abhi start nahi hui: jab tayyar hon to neeche Run queue dabayein, tabhi posts jayengi."
      );
    }
  }, []);

  async function act(action: string, batchId?: string, jobId?: string) {
    if (busy !== null) return;
    setBusy(`${action}-${batchId ?? jobId}`);
    const startedAt = Date.now();
    try {
      const r = await api<{ retried?: number; started?: number; reason?: string }>("/api/queue", {
        method: "POST",
        body: JSON.stringify({ action, batchId, jobId }),
      });
      if (action === "retry-failed") setNotice(`Re-queued ${r.retried ?? 0} failed post(s).`);
      if (action === "retry-job") setNotice(r.reason ?? "Post retry queue mein lag gayi hai.");
      if (action === "run") setNotice("Queue start ho gayi hai, posts gap ke saath jayengi.");
      if (action === "continue-location") setNotice(r.reason ?? "Continue ho gaya, baqi posts chalengi.");
      if (action === "run-all") setNotice("Saari ready queues start ho gayi hain.");
      reload();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Action failed");
    } finally {
      await waitMinVisible(startedAt);
      setBusy(null);
    }
  }

  if (error && !data) return <p className="text-red-700">{error}</p>;
  if (!data) return <Shimmer rows={3} />;

  // Koi aik record adhoora ho to poora page crash na ho: har field
  // defensive rakha hai (purane batches ke records bhi safe).
  const allBatches = data.batches ?? [];
  const allJobs = data.jobs ?? [];
  const recent = data.recentBatches ?? [];
  const held = data.heldAccounts ?? [];

  const counts = (batchId: string) => {
    const jobs = allJobs.filter((j) => j.batchId === batchId);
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
        </div>
        <div className="flex flex-wrap gap-2">
          {allBatches.some((b) => b.status === "ready") && (
            <button className={btnPrimary} disabled={busy !== null}
              onClick={() => act("run-all")}>
              {busy === "run-all-undefined" && <Spinner />}
              {busy === "run-all-undefined" ? "Start ho raha hai…" : `▶ Run all queues (${allBatches.filter((b) => b.status === "ready").length} ready)`}
            </button>
          )}
          {allBatches.length > 1 && (
            <>
              <button className={btnGhost} onClick={() => foldAll(true)}>Sab fold karein</button>
              <button className={btnGhost} onClick={() => foldAll(false)}>Sab unfold karein</button>
            </>
          )}
          <LoadingLink href="/batch" className={btnPrimary} loadingText="Create Batch khul raha hai…">+ Create Batch</LoadingLink>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          Server se rabta lamha bhar ke liye toota hai — purani maloomat dikh rahi hain, khud dobara try ho raha hai. Posting server par chalti rahegi.
        </div>
      )}
      {notice && <div className="rounded-xl border border-slate-300 bg-white p-4 text-sm">{notice}</div>}

      {allBatches.length === 0 ? (
        <Card>
          <Empty title="Queue is empty" />
        </Card>
      ) : (
        allBatches.map((batch) => {
          const c = counts(batch.id);
          const jobs = allJobs
            .filter((j) => j.batchId === batch.id)
            .sort((a, b) => (a.runAfter ?? "").localeCompare(b.runAfter ?? ""));
          return (
            <Card
              key={batch.id}
              title={`Batch · ${batch.total} post(s) · gap ${formatGap(batch.gapSeconds)} · CTA ${batch.cta}`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <button className={btnGhost} onClick={() => toggleFold(batch.id)}
                    aria-expanded={!folded.has(batch.id)}>
                    {folded.has(batch.id) ? "▸ Posts dikhayein" : "▾ Posts chhupayein"}
                  </button>
                  <Badge tone={statusTone(batch.status)}>
                    {batch.status}
                  </Badge>
                  <span className="text-xs text-slate-500">
                    {c.done} done · {c.pending} waiting · {c.failed} failed
                  </span>
                  {batch.status === "ready" && (
                    <button className={btnPrimary} disabled={busy !== null}
                      onClick={() => act("run", batch.id)}>
                      {busy === `run-${batch.id}` && <Spinner />}
                      {busy === `run-${batch.id}` ? "Start ho raha hai…" : "▶ Run queue"}
                    </button>
                  )}
                  {(batch.status === "queued" || batch.status === "running") && (
                    <button className={btnGhost} disabled={busy !== null}
                      onClick={() => act("pause", batch.id)}>
                      {busy === `pause-${batch.id}` && <Spinner className="h-3.5 w-3.5" />}
                      {busy === `pause-${batch.id}` ? "Pausing…" : "Pause"}
                    </button>
                  )}
                  {batch.status === "paused" && !batch.locationPause && (
                    <button className={btnPrimary} disabled={busy !== null}
                      onClick={() => act("resume", batch.id)}>
                      {busy === `resume-${batch.id}` && <Spinner />}
                      {busy === `resume-${batch.id}` ? "Start ho raha hai…" : "▶ Run queue (resume)"}
                    </button>
                  )}
                  {c.failed > 0 && (
                    <button className={btnGhost} disabled={busy !== null}
                      onClick={() => act("retry-failed", batch.id)}>
                      {busy === `retry-failed-${batch.id}` && <Spinner className="h-3.5 w-3.5" />}
                      {busy === `retry-failed-${batch.id}` ? "Retrying…" : `Retry failed (${c.failed})`}
                    </button>
                  )}
                  <button className={btnDanger} disabled={busy !== null}
                    onClick={() => confirm("Cancel all waiting posts in this batch?") && act("cancel", batch.id)}>
                    {busy === `cancel-${batch.id}` && <Spinner className="h-3.5 w-3.5" />}
                    {busy === `cancel-${batch.id}` ? "Cancelling…" : "Cancel batch"}
                  </button>
                </div>
              }
            >
              {folded.has(batch.id) ? (
                <p className="text-sm text-slate-500">
                  {c.done} done · {c.pending} waiting · {c.failed} failed — batch chal rahi hai, posts dekhne ke liye unfold karein.
                </p>
              ) : (
              <>
              <p className="mb-3 text-xs text-slate-400">
                Created {fmtDateTime(batch.createdAt)}
                {batch.scheduledFor ? ` · scheduled start ${fmtDateTime(batch.scheduledFor)}` : ""}
                
              </p>
              {held.length > 0 && (
                <div className="mb-4 rounded-xl border-2 border-red-300 bg-red-50 p-4">
                  <p className="font-semibold text-red-900">
                    ⚠ {held.map((a) => a.name).join(", ")} — is ID ki posts ruki hui hain
                  </p>
                  <p className="mt-1 text-sm text-red-800">
                    Facebook checkpoint/token ka masla hai. Dusri IDs ki posts chalti rahengi.
                    Facebook Accounts mein ye ID Reconnect karein, phir iski posts khud chal parengi.
                  </p>
                </div>
              )}
              {batch.status === "paused" && batch.locationPause && (
                <div className="mb-4 rounded-xl border-2 border-amber-400 bg-amber-50 p-4">
                  <p className="font-semibold text-amber-900">
                    ⏸ Batch pause ho gayi hai — location &quot;{batch.locationPause.locationName}&quot; par masla aaya
                  </p>
                  <p className="mt-1 text-sm text-amber-800">{batch.locationPause.warning}</p>
                  <p className="mt-1 text-sm text-amber-800">
                    Woh post baghair location publish ho chuki hai. Baqi posts ruki hui hain.
                    Continue karein to sab posts chalengi, location na lage to baghair location publish hongi.
                    Kuch na karein to batch paused hi rahegi.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className={btnPrimary} disabled={busy !== null}
                      onClick={() => act("continue-location", batch.id)}>
                      {busy === `continue-location-${batch.id}` && <Spinner />}
                      {busy === `continue-location-${batch.id}` ? "Continue ho raha hai…" : "▶ Continue karein"}
                    </button>
                    <button className={btnGhost} disabled={busy !== null}
                      onClick={() => { setBusy(`pause-keep-${batch.id}`); const startedAt = Date.now(); void waitMinVisible(startedAt).then(() => { setNotice("Theek hai, batch paused rahegi. Jab chahein Continue karein dabayein, baqi posts chal jayengi."); setBusy(null); }); }}>
                      {busy === `pause-keep-${batch.id}` && <Spinner className="h-3.5 w-3.5" />}
                      {busy === `pause-keep-${batch.id}` ? "Pause ho raha hai…" : "Pause rehne dein"}
                    </button>
                  </div>
                </div>
              )}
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
                    {(showAllJobs.has(batch.id) ? jobs : jobs.slice(0, 100)).map((job) => (
                      <tr key={job.id} className="border-b border-slate-100 align-top">
                        <td className="py-2.5 pr-3 font-medium">{job.pageName}</td>
                        <td className="max-w-xs py-2.5 pr-3">
                          <p className="line-clamp-2 whitespace-pre-line">{job.caption || "(image post)"}</p>
                          <p className="text-xs text-slate-400">
                            {(job.imageIds ?? []).length} image(s)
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
                          {held.some((a) => a.id === job.accountId) ? (
                            <p className="max-w-sm text-xs text-red-700">Ye post ID ke checkpoint ki wajah se ruki hai. Facebook Accounts mein ID Reconnect karein, phir ye khud chalegi.</p>
                          ) : isStuckJob(job) && (
                            <p className="max-w-sm text-xs text-amber-700">Ye post ruki hui hai (5 minute se zyada). Sirf isay retry karein, baqi posts disturb nahi hongi.</p>
                          )}
                          {canRetryJob(job) && !held.some((a) => a.id === job.accountId) && (
                            <button className={`${btnGhost} mt-1 !py-1 text-xs`} disabled={busy !== null}
                              onClick={() => act("retry-job", undefined, job.id)}>
                              {busy === `retry-job-${job.id}` && <Spinner className="h-3 w-3" />}
                              {busy === `retry-job-${job.id}` ? "Retrying…" : "Retry sirf ye post"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {jobs.length > 100 && (
                <button className={`${btnGhost} mt-2`} onClick={() => setShowAllJobs((prev) => {
                  const next = new Set(prev);
                  if (next.has(batch.id)) next.delete(batch.id); else next.add(batch.id);
                  return next;
                })}>
                  {showAllJobs.has(batch.id) ? "Kam posts dikhayein" : `Sab ${jobs.length} posts dikhayein`}
                </button>
              )}
              </>
              )}
            </Card>
          );
        })
      )}

      {recent.length > 0 && (
        <Card title="Recent batches">
          <ul className="divide-y divide-slate-100 text-sm">
            {recent.map((b) => (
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
