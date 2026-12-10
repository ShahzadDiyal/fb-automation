"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  Badge, Card, Empty, LoadingLink, Spinner, api, btnGhost, btnPrimary, fmtDateTime, inputCls, labelCls, waitMinVisible,
} from "@/components/ui";
import type { ImportPreview } from "@/lib/import";

interface PreviewResponse extends ImportPreview {
  ok: boolean;
  fileName: string;
  notes: string[];
  media: { added: string[]; duplicates: string[]; rejected: string[] } | null;
}

const COLUMNS: [string, string][] = [
  ["page_name", "Connected Page ka naam, bilkul waisa jaisa Facebook par hai"],
  ["caption", "Post ka text (har row alag)"],
  ["image_files", "Image naam, maslan sofa-01.jpg (2-3 hon to comma)"],
  ["location", "Area, maslan Camden Town"],
  ["place_id", "Numeric Place ID (khaali = saved)"],
  ["cta", "none / message / whatsapp / call"],
  ["auto_comment", "yes / no"],
  ["comment_text", "Comment text, multiple ke liye darmiyan mein --- wali line {whatsapp} {messenger} {page} {location}"],
  ["phone", "Call / WhatsApp number"],
  ["gap_seconds", "Gap seconds mein, maslan 20"],
  ["page_id", "Page ID (optional)"],
  ["repeat / image_tag", "Optional"],
  ["start_time", "2026-12-07 09:00 (optional)"],
];

export default function ImportPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"preview" | "run" | null>(null);
  const creatingRef = useRef(false);
  const clientRequestIdRef = useRef("");
  const [showAllPosts, setShowAllPosts] = useState(false);

  async function doPreview() {
    if (!file) return;
    setBusy("preview");
    const startedAt = Date.now();
    setError(null);
    setPreview(null);
    setShowAllPosts(false);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/import", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as PreviewResponse & { error?: string };
      if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
      setPreview(json);
      clientRequestIdRef.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Preview failed");
    } finally {
      await waitMinVisible(startedAt);
      setBusy(null);
    }
  }

  async function doRun() {
    if (!preview || !preview.posts.length || creatingRef.current) return;
    creatingRef.current = true;
    setBusy("run");
    const startedAt = Date.now();
    setError(null);
    try {
      await api("/api/batches", {
        method: "POST",
        body: JSON.stringify({
          posts: preview.posts.map((p) => ({
            pageId: p.pageId,
            caption: p.caption,
            imageIds: p.imageIds,
            locationName: p.locationName,
            placeId: p.placeId,
            whatsapp: p.whatsapp,
            cta: p.cta,
            autoComment: p.autoComment,
            commentText: p.commentText,
            commentTexts: p.commentTexts,
            runAfter: p.runAfter,
          })),
          // Batch-level gap is only the retry spacing fallback; each post
          // already carries its exact time from the sheet.
          gapSeconds: 20,
          clientRequestId: clientRequestIdRef.current || undefined,
          cta: preview.posts[0].cta,
        }),
      });
      router.push("/queue?created=1");
    } catch (e) {
      await waitMinVisible(startedAt);
      setError(e instanceof Error ? e.message : "Run failed");
      creatingRef.current = false;
      setBusy(null);
    }
  }

  const visiblePosts = preview
    ? showAllPosts
      ? preview.posts
      : preview.posts.slice(0, 100)
    : [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold lg:hidden">Import (Excel / CSV / ZIP)</h1>
      </div>

      <Card title="Templates">
        <div className="mt-4 flex flex-wrap gap-2">
          <LoadingLink className={btnPrimary} href="/templates/fb-posting-template.xlsx" download loadingText="Download ho raha hai…">Dummy Excel template (.xlsx)</LoadingLink>
          <LoadingLink className={btnGhost} href="/templates/fb-posting-template.csv" download loadingText="Download ho raha hai…">Dummy CSV template</LoadingLink>
          <LoadingLink className={btnGhost} href="/templates/IMPORT-GUIDE.md" download loadingText="Download ho raha hai…">Roman Urdu guide</LoadingLink>
        </div>
      </Card>

      <Card title="1. File upload karein">
        <label className={labelCls}>Excel (.xlsx), CSV (.csv) ya ZIP (sheet + images)</label>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".xlsx,.csv,.zip"
            className={`${inputCls} max-w-md`}
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setPreview(null);
              setError(null);
            }}
          />
          <button className={btnPrimary} disabled={!file || busy !== null} onClick={doPreview}>
            {busy === "preview" && <Spinner />}
            {busy === "preview" ? "Parh raha hai..." : "2. Preview check karein"}
          </button>
        </div>
        {error && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
        )}
      </Card>

      {preview && (
        <>
          <Card title={`Preview: ${preview.fileName}`}>
            <div className="flex flex-wrap gap-2 text-sm">
              <Badge tone="slate">{preview.totals.rows} rows</Badge>
              <Badge tone="green">{preview.totals.validRows} sahi rows</Badge>
              {preview.totals.excludedRows > 0 && (
                <Badge tone="red">{preview.totals.excludedRows} rows skip</Badge>
              )}
              <Badge tone="blue">{preview.totals.totalPosts} posts banengi</Badge>
              <Badge tone="slate">{preview.perPage.length} Pages</Badge>
              {preview.totals.warnings > 0 && (
                <Badge tone="amber">{preview.totals.warnings} warnings</Badge>
              )}
            </div>
            {preview.notes.map((n) => (
              <p key={n} className="mt-2 text-sm text-slate-600">{n}</p>
            ))}

            {preview.perPage.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-3">Page</th>
                      <th className="py-2 pr-3">Posts</th>
                      <th className="py-2 pr-3">Pehli post</th>
                      <th className="py-2">Aakhri post</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.perPage.map((p) => (
                      <tr key={p.pageId} className="border-b border-slate-100">
                        <td className="py-2 pr-3 font-medium">{p.pageName}</td>
                        <td className="py-2 pr-3">{p.posts}</td>
                        <td className="py-2 pr-3">{fmtDateTime(p.firstRunAfter)}</td>
                        <td className="py-2">{fmtDateTime(p.lastRunAfter)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {preview.issues.length > 0 && (
              <div className="mt-4 space-y-1.5">
                <h3 className="text-sm font-semibold">Maslay (row number ke saath)</h3>
                {preview.issues.map((issue, i) => (
                  <p
                    key={i}
                    className={`rounded-xl px-3 py-2 text-sm ${
                      issue.level === "error"
                        ? "bg-red-50 text-red-800"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    <strong>Row {issue.row}</strong> ({issue.level === "error" ? "skip" : "warning"}): {issue.message}
                  </p>
                ))}
              </div>
            )}

            {preview.posts.length === 0 ? (
              <div className="mt-4">
                <Empty
                  title="Koi post nahi ban saki"
                />
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button className={btnPrimary} disabled={busy !== null} onClick={doRun}>
                  {busy === "run" && <Spinner />}
                  {busy === "run"
                    ? "Queue mein daal raha hai..."
                    : `3. Create Queue: ${preview.totals.totalPosts} posts ki queue banayein`}
                </button>
              </div>
            )}
          </Card>

          {preview.posts.length > 0 && (
            <Card
              title={`Posts preview (${visiblePosts.length} / ${preview.posts.length})`}
              action={
                preview.posts.length > 100 ? (
                  <button className={btnGhost} onClick={() => setShowAllPosts((v) => !v)}>
                    {showAllPosts ? "Sirf pehli 100 dikhayein" : "Saari dikhayein"}
                  </button>
                ) : undefined
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-3">Row</th>
                      <th className="py-2 pr-3">Page</th>
                      <th className="py-2 pr-3">Waqt</th>
                      <th className="py-2 pr-3">Location</th>
                      <th className="py-2 pr-3">Images</th>
                      <th className="py-2 pr-3">CTA</th>
                      <th className="py-2 pr-3">Comment</th>
                      <th className="py-2">Caption</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePosts.map((p, i) => (
                      <tr key={i} className="border-b border-slate-100 align-top">
                        <td className="py-2 pr-3 text-slate-500">{p.sourceRow}</td>
                        <td className="py-2 pr-3 font-medium">{p.pageName}</td>
                        <td className="whitespace-nowrap py-2 pr-3">{fmtDateTime(p.runAfter)}</td>
                        <td className="py-2 pr-3">{p.locationName || "—"}</td>
                        <td className="py-2 pr-3" title={p.imageNames.join(", ")}>
                          {p.imageIds.length}
                        </td>
                        <td className="py-2 pr-3">{p.cta}</td>
                        <td className="py-2 pr-3">{p.autoComment ? `yes (${p.commentTexts?.length || 1})` : "no"}</td>
                        <td className="max-w-md py-2">
                          <span className="line-clamp-2 whitespace-pre-line">{p.caption}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      <Card title="Sheet ke columns">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <tbody>
              {COLUMNS.map(([name, desc]) => (
                <tr key={name} className="border-b border-slate-100">
                  <td className="whitespace-nowrap py-2 pr-4 font-mono text-[13px] font-medium">{name}</td>
                  <td className="py-2 text-slate-600">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
