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
  ["page_name", "Connected Page ka naam, bilkul waisa jaisa Facebook par hai (ya page_id likhein)"],
  ["page_id", "Page ki numeric ID (page_name ki jagah, jab do Pages ka naam ek jaisa ho)"],
  ["repeat", "Is row se kitni posts banani hain (maslan 10). Khaali = 1"],
  ["caption", "Post ka text. {location}, {page}, {index} khud bhar jayenge. {a|b|c} mein se har post par ek option chuna jayega"],
  ["image_files", "Exact image naam, comma se alag (sofa1.jpg, sofa2.jpg). ZIP mein yehi naam ki images rakhein"],
  ["image_tag", "Ya Media Library ka tag/folder (sofas, wardrobes), images khud rotate hongi"],
  ["images_per_post", "Har post mein kitni images (0-10). Khaali = 1"],
  ["locations", "Areas comma se alag (Camden Town, Brixton, Stratford), har post par agla area"],
  ["place_id", "Location tag ki numeric Facebook Place ID (comma list rotate hogi). Khaali = Settings wali saved Place ID. ID Settings mein Search Place ID se milegi"],
  ["cta", "none, message, whatsapp ya call. Khaali chhoda to har post par Get Messages khud lag jayega"],
  ["phone", "WhatsApp / call number (cta whatsapp ya call ho to)"],
  ["gap_seconds", "Ek Page ki posts ke darmiyan gap seconds mein (10, 20, 60 jitna chahein). Purani sheet ka gap_minutes bhi chalega"],
  ["start_time", "Pehli post ka waqt (2026-12-07 09:00). Khaali = abhi start"],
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
            runAfter: p.runAfter,
          })),
          // Batch-level gap is only the retry spacing fallback; each post
          // already carries its exact time from the sheet.
          gapSeconds: 20,
          cta: preview.posts[0].cta,
        }),
      });
      router.push("/queue");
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
          hoga, Run dabane se pehle kuch post nahi hoga.
        </p>
      </div>

      <Card title="Software sheet ko kaise samajhta hai">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
          <li><strong>Ek row = ek plan.</strong> Row mein Page ka naam, caption, images aur settings likhein.</li>
          <li><strong>repeat</strong> batata hai us row se kitni posts banani hain. Maslan 50 Pages ki 50 rows, har row repeat 10 = 500 posts, ek hi upload mein. Ya har post ki apni row likhein (page_id ke saath, apna caption aur location), dono tareeqay chalte hain.</li>
          <li><strong>500 posts ke liye 500 images lazmi nahi.</strong> Library mein maslan 100 sofa images hon to software rotate kar dega, ek Page par same image dobara nahi aayegi jab tak pool khatam na ho. Pool chhota ho to preview warning dega, posts phir bhi chalengi.</li>
          <li>Har post par <strong>locations</strong> aur <strong>images</strong> rotate hoti hain, aur caption mein <code>{"{location}"}</code> khud bhar jata hai, taake har post alag lage.</li>
          <li><strong>ZIP</strong> upload karein to sheet ke saath images bhi aa jati hain. ZIP mein <code>sofas/</code> naam ka folder banayein to us ki images ka tag khud <code>sofas</code> ban jayega, phir sheet mein sirf <code>image_tag = sofas</code> likhna hai.</li>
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
                    : `3. Run: ${preview.totals.totalPosts} posts queue mein daalein`}
                </button>
                <span className="text-sm text-slate-500">
                  Run ke baad Queue page khulega, wahan se Pause / Cancel / Retry ho sakega.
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
