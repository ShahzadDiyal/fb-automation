"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Badge, Card, Empty, api, btnGhost, btnPrimary, fmtDateTime, inputCls, labelCls,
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
  ["caption", "Us ek post ka pura text. Har row ka caption dusri rows se alag rakhein, same repeat na karein"],
  ["image_files", "Us post ki image ka exact naam (sofa-01.jpg). Har row ki image alag rakhein. 2-3 images hon to comma se naam likhein"],
  ["location", "Us post ka ek area (Camden Town). Har row mein alag area likhein"],
  ["place_id", "Location tag ki numeric Facebook Place ID. Khaali = Settings wali saved Place ID. ID Settings mein Search Place ID se milegi"],
  ["cta", "none rakhein. Get Messages/WhatsApp/Call button Facebook API se post par nahi lagta, aur Page ka action button feed post par show nahi hota. Message ke liye auto_comment use karein."],
  ["auto_comment", "yes (ya khaali) = post publish hote hi pehla comment khud lagega: 🛋️ Pasand aaya? Abhi order karein, Free UK Delivery + Cash on Delivery! 📲 WhatsApp wa.me link (phone diya ho to wohi number, warna default 447529661726) aur Messenger link ke saath. no = comment nahi lagega"],
  ["comment_text", "Apna comment text. Pehli row mein likh dein to sab posts par yehi comment hoga; kisi row mein alag likha ho to us post par wohi lagega. Khaali = Settings/default comment. {whatsapp} {messenger} {page} {location} placeholders chalte hain"],
  ["phone", "Call / WhatsApp number"],
  ["gap_seconds", "Ek Page ki posts ke darmiyan gap seconds mein (20 matlab 20 second, 60 matlab 1 minute)"],
  ["page_id (optional)", "Page ki numeric ID, sirf jab do Pages ka naam ek jaisa ho"],
  ["repeat / image_tag (optional)", "Shortcut mode: ek row se kai posts, tag se images rotate. Proper tareeqa ek row = ek post hai"],
  ["start_time (optional)", "Pehli post ka waqt (2026-12-07 09:00). Khaali = abhi start"],
];

export default function ImportPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"preview" | "run" | null>(null);
  const [showAllPosts, setShowAllPosts] = useState(false);

  async function doPreview() {
    if (!file) return;
    setBusy("preview");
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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Preview failed");
    } finally {
      setBusy(null);
    }
  }

  async function doRun() {
    if (!preview || !preview.posts.length) return;
    setBusy("run");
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
            runAfter: p.runAfter,
          })),
          // Batch-level gap is only the retry spacing fallback; each post
          // already carries its exact time from the sheet.
          gapSeconds: 20,
          cta: preview.posts[0].cta,
        }),
      });
      router.push("/queue?created=1");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Run failed");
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
        <p className="text-sm text-slate-500">
          Ek sheet upload karein, software har row ko posts mein badal dega. Jitni IDs aur
          Pages connected hain, sab par chalega, koi limit nahi. Preview mein pehle sab check
          hoga. Pehle sirf queue banegi, posting tabhi start hogi jab Queue page par Run queue dabayenge.
        </p>
      </div>

      <Card title="Software sheet ko kaise samajhta hai">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
          <li><strong>Ek row = ek post.</strong> Har row mein us post ka Page, apna caption, apni image aur apna location likhein. <strong>Har post ka caption aur image alag rakhein, same repeat na karein.</strong></li>
          <li>Dummy template mein <strong>40 ready rows</strong> hain: 4 Pages x 10 posts, har caption, har image (sofa-01.jpg ... wardrobe-20.jpg) aur har location alag. Aap bas apni images ko yehi naam de dein.</li>
          <li><strong>ZIP</strong> banayein: ek folder mein sheet aur saari images exact unhi naamon ke saath rakhein jo sheet ke <code>image_files</code> mein likhe hain, phir zip karke upload karein.</li>
          <li>Zyada Pages ke liye rows copy karke barha dein, lekin har nayi row ka <strong>caption, image aur location badal dein</strong>. Maslan 50 Pages x 10 posts = 500 rows, har row alag content ke saath, ek hi upload mein.</li>
          <li>Preview <strong>duplicate check</strong> bhi karta hai: same caption repeat ho, ya ek Page par same image dobara aaye, to warning aa jayegi taake queue banane se pehle sheet theek kar lein. Warning par posts rukti nahi hain.</li>
          <li>Preview mein ghalat rows (Page connected nahi, image nahi mili) alag se dikhengi aur skip ho jayengi. Sahi rows phir bhi chal sakti hain.</li>
        </ol>
        <div className="mt-4 flex flex-wrap gap-2">
          <a className={btnPrimary} href="/templates/fb-posting-template.xlsx" download>
            Dummy Excel template (.xlsx)
          </a>
          <a className={btnGhost} href="/templates/fb-posting-template.csv" download>
            Dummy CSV template
          </a>
          <a className={btnGhost} href="/templates/IMPORT-GUIDE.md" download>
            Roman Urdu guide
          </a>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          PDF ya Word file nahi chalegi, un se rows reliably nahi parhi ja sakti. Excel ya CSV
          hi sahi format hai, images ke saath ho to ZIP.
        </p>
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
                  hint="Upar wale maslay theek karke sheet dobara upload karein. Aam wajah: Page connected nahi, ya image_tag ki images Media Library mein nahi hain."
                />
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button className={btnPrimary} disabled={busy !== null} onClick={doRun}>
                  {busy === "run"
                    ? "Queue mein daal raha hai..."
                    : `3. Create Queue: ${preview.totals.totalPosts} posts ki queue banayein`}
                </button>
                <span className="text-sm text-slate-500">
                  Queue banne ke baad Queue page khulega. Posting ke liye wahan Run queue dabayein; Pause / Cancel / Retry bhi wahin se hoga.
                </span>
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
                        <td className="py-2 pr-3">{p.autoComment ? "yes" : "no"}</td>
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
        <p className="mt-3 text-xs text-slate-500">
          Pehli row mein ye naam likhein. Extra columns hon to koi masla nahi, software unhein
          ignore kar dega. page_name ya page_id mein se ek lazmi hai.
        </p>
      </Card>
    </div>
  );
}
