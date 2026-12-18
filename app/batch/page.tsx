"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge, Card, Empty, Shimmer, Spinner, api, btnGhost, btnPrimary, inputCls, labelCls, useBusy, waitMinVisible,
} from "@/components/ui";
import GapSelector from "@/components/GapSelector";
import LocationAutocomplete, { type LocationValue } from "@/components/LocationAutocomplete";
import { formatGap } from "@/lib/gap";
import { parseDescriptions } from "@/lib/descriptions";
import { DEFAULT_COMMENT_TEXT, MAX_COMMENTS_PER_POST, splitCommentTexts } from "@/lib/comment";
import { buildBatchPreview } from "@/lib/batch-preview";

interface PageRow {
  id: string; accountId: string; name: string; enabled: boolean;
  defaults: { locationName: string; placeId: string; whatsapp: string; captionTemplate: string };
}
interface MediaItem { id: string; originalName: string; tag: string }
interface SettingsData {
  defaultGapSeconds: number;
  locations: { id: string; name: string; placeId: string }[];
  templates: { id: string; name: string; body: string }[];
  defaultCommentText?: string;
  defaultCommentTexts?: string[];
}
interface PreviewPost {
  key: string;
  pageId: string;
  pageName: string;
  index: number;
  caption: string;
  imageIds: string[];
  locationName: string;
  placeId: string;
  whatsapp: string;
}

export default function BatchPage() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<{ id: string; name: string; status: string }[]>([]);
  const [pages, setPages] = useState<PageRow[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedPages, setSelectedPages] = useState<Set<string>>(new Set());
  const [postsPerPage, setPostsPerPage] = useState(10);
  const [imagesPerPost, setImagesPerPost] = useState(1);
  const [selectedMedia, setSelectedMedia] = useState<Set<string>>(new Set());
  const [mediaTag, setMediaTag] = useState("all");
  const [template, setTemplate] = useState("");
  const [rotateTemplates, setRotateTemplates] = useState(false);
  // Bulk descriptions: one textarea, paste Description:1, Description:2, ...
  // and they fill every preview post box in order.
  const [bulkText, setBulkText] = useState("");
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);
  const [bulkFileName, setBulkFileName] = useState<string | null>(null);
  const [cta, setCta] = useState<"none" | "message" | "whatsapp" | "call">("message");
  // Auto first comment with m.me/WhatsApp links: the per-post message
  // entry that works via API. Default ON.
  const [autoComment, setAutoComment] = useState(true);
  // User ke comments (1+): sab posts par yehi, tartib se, har comment
  // alag lagta hai. Settings default se prefill, khaali = built-in default.
  // Line breaks jaisay likhe hain waisay hi jate hain, merge kabhi nahi.
  const [commentTexts, setCommentTexts] = useState<string[]>([DEFAULT_COMMENT_TEXT]);
  // Main batch location: type a name, pick from live Facebook suggestions.
  const [batchLocation, setBatchLocation] = useState<LocationValue>({ name: "", placeId: "" });
  // "Sab posts par yehi location lagao": one location for the whole batch.
  const [sameLocation, setSameLocation] = useState(false);
  const [gapSeconds, setGapSeconds] = useState(20);
  const [scheduleMode, setScheduleMode] = useState<"now" | "later">("now");
  const [scheduledFor, setScheduledFor] = useState("");
  const [preview, setPreview] = useState<PreviewPost[]>([]);
  // Preview progressive render: 310 posts aik saath render karne se page
  // jam ho jata tha aur spinner paint hi nahi hota tha. Pehle 20, phir
  // har frame mein aur — page responsive rehta hai, progress dikhta hai.
  const [visibleCount, setVisibleCount] = useState(20);
  const [previewVersion, setPreviewVersion] = useState(0);
  // Image select ki poori media list sirf focus par render hoti hai;
  // warna 310 selects x saari media = lakhon DOM nodes.
  const [focusedPostKey, setFocusedPostKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  // Synchronous guard: React state alone lets a fast double-click fire
  // Create Queue twice before re-render (two batches = 20 posts/Page).
  const creatingRef = useRef(false);
  // One idempotency key per generated preview: if the POST is retried
  // or double-fired, the server returns the same batch instead of
  // creating a duplicate queue.
  const clientRequestIdRef = useRef<string>("");
  const { busy: batchBusy, run: runBusy } = useBusy();

  useEffect(() => {
    Promise.all([
      api<{ accounts: typeof accounts; pages: PageRow[] }>("/api/pages"),
      api<{ media: MediaItem[] }>("/api/media"),
      api<SettingsData>("/api/settings"),
    ])
      .then(([p, m, s]) => {
        setAccounts(p.accounts);
        setPages(p.pages);
        setMedia(m.media);
        setSettings(s);
        setGapSeconds(s.defaultGapSeconds);
        const savedComments = s.defaultCommentTexts?.length
          ? s.defaultCommentTexts
          : splitCommentTexts(s.defaultCommentText);
        if (savedComments.length) setCommentTexts(savedComments);
        setSelectedPages(new Set(p.pages.filter((x) => x.enabled).map((x) => x.id)));
        if (s.templates[0]) setTemplate(s.templates[0].body);
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  const mediaTags = useMemo(
    () => Array.from(new Set(media.map((m) => m.tag))).sort(),
    [media]
  );
  const visibleMedia = media.filter((m) => mediaTag === "all" || m.tag === mediaTag);
  const mediaById = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);

  // Bulk descriptions counter: needed = posts per Page x selected Pages.
  const neededDescriptions = postsPerPage * selectedPages.size;
  const pastedDescriptions = useMemo(() => parseDescriptions(bulkText), [bulkText]);
  const bulkStatus =
    pastedDescriptions.length === 0
      ? bulkText.trim()
        ? "Koi description nahi mili (Description:1 format)."
        : `${neededDescriptions} descriptions chahiye hain.`
      : pastedDescriptions.length < neededDescriptions
        ? `${pastedDescriptions.length} / ${neededDescriptions} — ${neededDescriptions - pastedDescriptions.length} kam hain.`
        : pastedDescriptions.length > neededDescriptions
          ? `${pastedDescriptions.length} / ${neededDescriptions} — ${pastedDescriptions.length - neededDescriptions} zyada hain.`
          : `${pastedDescriptions.length} / ${neededDescriptions} descriptions ✓`;

  // Naya preview aaye to pehle 20 posts, phir thode thode karke sab.
  useEffect(() => {
    setVisibleCount(20);
    if (!preview.length) return;
    const timer = setInterval(() => {
      setVisibleCount((v) => {
        if (v >= preview.length) {
          clearInterval(timer);
          return v;
        }
        return Math.min(v + 20, preview.length);
      });
    }, 60);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewVersion]);

  /**
   * Selection badal jaye to purana preview bekaar hai: usay queue mein
   * bhejna hi woh glitch tha jis se selected Pages skip ho jati thin
   * aur purani Pages par posts chali jati thin. Preview saaf kar dein,
   * user dobara Generate preview karega.
   */
  function invalidatePreview() {
    setPreview((prev) => {
      if (prev.length) {
        setNotice("Selection badal gayi hai — preview dobara Generate karein, phir Create Queue dabayein.");
      }
      return [];
    });
    clientRequestIdRef.current = "";
  }

  function toggle(setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) {
    invalidatePreview();
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** Push one location onto every preview post (same-location mode). */
  function applyLocationToAll(loc: LocationValue) {
    setPreview((prev) =>
      prev.map((p) => ({ ...p, locationName: loc.name, placeId: loc.placeId }))
    );
  }

  function onBatchLocationChange(next: LocationValue) {
    setBatchLocation(next);
    if (sameLocation) applyLocationToAll(next);
  }

  function onSameLocationToggle(checked: boolean) {
    setSameLocation(checked);
    if (checked) {
      // Prefer the main location field; fall back to the first preview
      // post's location so "first post mein jo location di" becomes the
      // one applied everywhere.
      const loc =
        batchLocation.name.trim() || !preview.length
          ? batchLocation
          : { name: preview[0].locationName, placeId: preview[0].placeId };
      if (!batchLocation.name.trim() && preview.length) setBatchLocation(loc);
      applyLocationToAll(loc);
    }
  }

  /** Build preview posts from current selections; null + notice on error. */
  function buildPreview(): PreviewPost[] | null {
    const chosenPages = pages.filter((p) => selectedPages.has(p.id));
    if (!chosenPages.length) {
      setNotice("Select at least one Page.");
      return null;
    }
    if (sameLocation && !batchLocation.name.trim()) {
      setNotice(
        "Pehle location select karein."
      );
      return null;
    }
    // Duplicate copies library me ho sakti hain; pool hash se dedupe
    // hota hai taake har post ki pehli image content-wise unique ho.
    const seenHash = new Set<string>();
    const imagePool = media
      .filter((m) => selectedMedia.has(m.id))
      .filter((m) => {
        const key = (m as { hash?: string }).hash ?? m.id;
        if (seenHash.has(key)) return false;
        seenHash.add(key);
        return true;
      })
      .map((m) => m.id);
    if (imagesPerPost > 0 && !imagePool.length) {
      setNotice("Kam az kam ek image select karein.");
      return null;
    }
    // Pure builder: dedupes Pages by id, exactly postsPerPage per Page,
    // correct image rotation offset. See lib/batch-preview.ts.
    return buildBatchPreview({
      pages,
      selectedPageIds: selectedPages,
      postsPerPage,
      imagesPerPost,
      imagePool,
      locations: settings?.locations ?? [],
      sameLocation,
      batchLocation,
      template,
      rotateTemplates,
      savedTemplates: settings?.templates ?? [],
    });
  }

  /**
   * Fill preview captions from pasted descriptions, in order.
   * Fewer than posts: remaining posts keep their template caption.
   * More than posts: extras are ignored. Placeholders {location} {page}
   * {index} inside a pasted description are filled per post.
   */
  function applyDescriptions(posts: PreviewPost[], descriptions: string[]) {
    const filled = Math.min(posts.length, descriptions.length);
    const next = posts.map((p, i) =>
      i < filled
        ? {
            ...p,
            caption: descriptions[i]
              .replaceAll("{location}", p.locationName || "")
              .replaceAll("{page}", p.pageName)
              .replaceAll("{index}", String(p.index)),
          }
        : p
    );
    return {
      posts: next,
      filled,
      remaining: posts.length - filled,
      extra: descriptions.length - filled,
    };
  }

  function descriptionsNotice(filled: number, remaining: number, extra: number, total: number) {
    return (
      `${filled} / ${total} descriptions fill ho gayi hain.` +
      (remaining > 0
        ? ` ${remaining} post(s) par caption template laga hai.`
        : "") +
      (extra > 0 ? ` ${extra} zyada ignore.` : "") +
      ``
    );
  }

  async function generatePreview() {
    setNotice("Preview ban raha hai…");
    // Spinner paint honay dein, phir heavy kaam shuru karein.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    let posts = buildPreview();
    if (!posts) return;
    let bulkMsg = "";
    if (pastedDescriptions.length) {
      const r = applyDescriptions(posts, pastedDescriptions);
      posts = r.posts;
      bulkMsg = descriptionsNotice(r.filled, r.remaining, r.extra, posts.length) + " ";
      setBulkNotice(bulkMsg.trim());
    }
    setPreview(posts);
    setPreviewVersion((v) => v + 1);
    clientRequestIdRef.current =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const chosenPages = pages.filter((p) => selectedPages.has(p.id));
    const combos = new Set(posts.map((x) => x.caption + "|" + x.imageIds.join(",")));
    const dupes = posts.length - combos.size;
    setNotice(
      bulkMsg +
        `Preview ready: ${posts.length} post(s), ${chosenPages.length} Page(s), ` +
        `${combos.size} unique caption+image combination(s)` +
        (dupes > 0
          ? `. WARNING: ${dupes} duplicate(s). `
          : ". ") +
        `Create Queue dabayein.`
    );
  }

  /** .txt/.md file parh kar descriptions textarea bhar dein (browser mein hi). */
  async function onDescriptionsFile(file: File | undefined) {
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setBulkNotice("Sirf .txt / .md file (Description:1 format).");
      return;
    }
    try {
      const text = await file.text();
      setBulkText(text);
      setBulkFileName(file.name);
      const count = parseDescriptions(text).length;
      setBulkNotice(
        count
          ? `File "${file.name}": ${count} description(s).`
          : `File "${file.name}": koi description nahi mili (Description:1 format).`
      );
    } catch {
      setBulkNotice("File parhi nahi ja saki.");
    }
  }

  function fillDescriptions() {
    if (!pastedDescriptions.length) {
      setBulkNotice(
        "Pehle descriptions paste karein (Description:1 format)."
      );
      return;
    }
    // Preview na bana ho to pehle bana lein, phir fill karein.
    const base = preview.length ? preview : buildPreview();
    if (!base) return;
    const r = applyDescriptions(base, pastedDescriptions);
    setPreview(r.posts);
    setPreviewVersion((v) => v + 1);
    if (!clientRequestIdRef.current) {
      clientRequestIdRef.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
    const msg = descriptionsNotice(r.filled, r.remaining, r.extra, r.posts.length);
    setBulkNotice(msg);
    setNotice(msg);
  }

  async function run() {
    if (creatingRef.current) return;
    // Click hotay hi button disable + spinner: double-click ka koi
    // chance nahi. Validation fail ho to button wapas enable.
    creatingRef.current = true;
    setRunning(true);
    const startedAt = Date.now();
    if (!preview.length || (scheduleMode === "later" && !scheduledFor)) {
      creatingRef.current = false;
      setRunning(false);
      return setNotice(
        !preview.length
          ? "Generate the preview first."
          : "Pick a schedule date/time, or switch to Publish now."
      );
    }
    setNotice(`Queue ban rahi hai… ${preview.length} post(s)`);
    // Spinner + notice paint honay dein, phir request bhejein.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      const r = await api<{ batchId: string; total: number }>("/api/batches", {
        method: "POST",
        body: JSON.stringify({
          posts: preview.map((p) => ({
            pageId: p.pageId,
            caption: p.caption,
            imageIds: p.imageIds,
            // Same-location mode: every queue job carries the one
            // selected location, whatever the preview rows show.
            locationName: sameLocation ? batchLocation.name : p.locationName,
            placeId: sameLocation ? batchLocation.placeId : p.placeId,
            whatsapp: p.whatsapp,
          })),
          gapSeconds,
          clientRequestId: clientRequestIdRef.current || undefined,
          cta,
          autoComment,
          // Jaisa likha hai waisa hi bhejein: andar ki line breaks /
          // blank lines mehfooz, server sirf kinare trim karta hai.
          commentTexts,
          scheduledFor:
            scheduleMode === "later" ? new Date(scheduledFor).toISOString() : null,
        }),
      });
      await waitMinVisible(startedAt);
      router.push(`/queue?batch=${r.batchId}&created=1`);
    } catch (e) {
      await waitMinVisible(startedAt);
      setNotice(e instanceof Error ? e.message : "Could not start batch");
      creatingRef.current = false;
      setRunning(false);
    }
  }

  if (loading) return <Shimmer rows={4} />;
  if (loadError) return <p className="text-red-700">{loadError}</p>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold lg:hidden">Create Batch</h1>
      </div>

      {notice && <div className="rounded-xl border border-slate-300 bg-white p-4 text-sm">{notice}</div>}

      <Card title="1 · Select Pages">
        {pages.length === 0 ? (
          <Empty title="No Pages connected" />
        ) : (
          <div className="space-y-4">
            {accounts.map((account) => {
              const own = pages.filter((p) => p.accountId === account.id);
              if (!own.length) return null;
              return (
                <div key={account.id}>
                  <p className="mb-2 text-sm font-medium">
                    {account.name}{" "}
                    <Badge tone={account.status === "connected" ? "green" : "red"}>
                      {account.status.replace(/_/g, " ")}
                    </Badge>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {own.map((page) => (
                      <label
                        key={page.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                          selectedPages.has(page.id)
                            ? "border-brand bg-brand-soft"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        <input type="checkbox" className="h-4 w-4 accent-[#1877f2]"
                          checked={selectedPages.has(page.id)}
                          onChange={() => toggle(setSelectedPages, page.id)} />
                        {page.name}
                        {!page.enabled && <span className="text-xs text-slate-400">(disabled)</span>}
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="2 · Posts, images, caption, CTA">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className={labelCls}>Posts per Page</label>
            <input type="number" min={1} max={50} className={inputCls} value={postsPerPage}
              onChange={(e) => { invalidatePreview(); setPostsPerPage(Math.max(1, Math.min(50, Number(e.target.value) || 1))); }} />
          </div>
          <div>
            <label className={labelCls}>Images per post (0–10)</label>
            <input type="number" min={0} max={10} className={inputCls} value={imagesPerPost}
              onChange={(e) => { invalidatePreview(); setImagesPerPost(Math.max(0, Math.min(10, Number(e.target.value) || 0))); }} />
          </div>
          <div>
            <label className={labelCls}>CTA button</label>
            <select className={inputCls} value={cta} onChange={(e) => setCta(e.target.value as typeof cta)}>
              <option value="none">None</option>
              <option value="message">Get messages</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="call">Call now</option>
            </select>
            <label className="mt-2 flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[#1877f2]"
                checked={autoComment}
                onChange={(e) => setAutoComment(e.target.checked)}
              />
              <span>
                <span className="font-medium">Har post par message comment lagao</span>
              </span>
            </label>
            <div className="mt-2 space-y-2">
              <label className={labelCls}>
                Comments ({commentTexts.length}) — har comment alag lagega
              </label>
              {commentTexts.map((text, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      Comment {i + 1}
                    </span>
                    {commentTexts.length > 1 && (
                      <button
                        type="button"
                        className="text-xs font-medium text-red-600 hover:underline"
                        disabled={!autoComment}
                        onClick={() =>
                          setCommentTexts((prev) => prev.filter((_, j) => j !== i))
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <textarea
                    className={`${inputCls} min-h-24`}
                    value={text}
                    disabled={!autoComment}
                    onChange={(e) =>
                      setCommentTexts((prev) =>
                        prev.map((t, j) => (j === i ? e.target.value : t))
                      )
                    }
                    placeholder={DEFAULT_COMMENT_TEXT}
                  />
                </div>
              ))}
              <button
                type="button"
                className={`${btnGhost} !py-1 text-xs`}
                disabled={!autoComment || commentTexts.length >= MAX_COMMENTS_PER_POST}
                onClick={() => setCommentTexts((prev) => [...prev, ""])}
              >
                + Comment add karein
              </button>
              <p className="mt-1 text-xs text-slate-500">{"{whatsapp}"} {"{messenger}"} {"{page}"} {"{location}"} · line breaks waisay hi rahenge, merge nahi honge</p>
            </div>
          </div>
          <GapSelector
            label="Gap between posts per Page (seconds)"
            value={gapSeconds}
            onChange={setGapSeconds}
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <label className={labelCls}>
              Location
            </label>
            <LocationAutocomplete value={batchLocation} onChange={onBatchLocationChange} />
            <label className="mt-2 flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[#1877f2]"
                checked={sameLocation}
                onChange={(e) => onSameLocationToggle(e.target.checked)}
              />
              <span>
                <span className="font-medium">Sab posts par yehi location lagao</span>
              </span>
            </label>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <label className={labelCls}>Caption template {"{location}"} {"{page}"} {"{index}"} {"{a|b|c}"}</label>
            {(settings?.templates.length ?? 0) > 0 && (
              <select className={`${inputCls} mb-2`} defaultValue=""
                onChange={(e) => {
                  const t = settings!.templates.find((x) => x.id === e.target.value);
                  if (t) setTemplate(t.body);
                }}>
                <option value="">Load a saved template…</option>
                {settings!.templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            )}
            {(settings?.templates.length ?? 0) > 1 && (
              <label className="mb-2 flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-[#1877f2]"
                  checked={rotateTemplates}
                  onChange={(e) => setRotateTemplates(e.target.checked)} />
                Rotate saved templates ({settings!.templates.length})
              </label>
            )}
            <textarea className={`${inputCls} min-h-36`} value={template}
              onChange={(e) => setTemplate(e.target.value)}
              placeholder={"🛋️ Sofas available in {location}!\nFree UK delivery · Cash on delivery\n📲 Call / WhatsApp +44 7529 661726"} />
          </div>

          <div>
            <label className={labelCls}>
              Images ({selectedMedia.size} selected)
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {["all", ...mediaTags].map((t) => (
                <button key={t} onClick={() => setMediaTag(t)}
                  className={`rounded-xl px-3 py-1 text-sm font-medium ${
                    mediaTag === t ? "bg-brand text-white" : "bg-slate-100 text-slate-600"
                  }`}>
                  {t}
                </button>
              ))}
              <button className={`${btnGhost} !py-1 text-xs`}
                onClick={() => { invalidatePreview(); setSelectedMedia(new Set(visibleMedia.map((m) => m.id))); }}>
                Select all shown
              </button>
              <button className={`${btnGhost} !py-1 text-xs`} onClick={() => { invalidatePreview(); setSelectedMedia(new Set()); }}>
                Clear
              </button>
            </div>
            {media.length === 0 ? (
              <Empty title="Media Library is empty" />
            ) : (
              <div className="grid max-h-72 grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-5">
                {visibleMedia.map((m) => (
                  <button key={m.id} type="button" title={m.originalName}
                    onClick={() => toggle(setSelectedMedia, m.id)}
                    className={`relative overflow-hidden rounded-xl border-2 ${
                      selectedMedia.has(m.id) ? "border-brand" : "border-transparent"
                    }`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/media/file/${m.id}`} alt={m.originalName}
                      className="aspect-square w-full object-cover" loading="lazy" />
                    {selectedMedia.has(m.id) && (
                      <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-xs text-white">✓</span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <p className="mt-1 text-xs text-slate-500"><Link href="/media" className="text-brand hover:underline">Media Library</Link></p>
          </div>
        </div>

        <div className="mt-4">
          <label className={labelCls}>
            Descriptions (Description:1, Description:2 ...) — {neededDescriptions} chahiye
          </label>
          <textarea
            className={`${inputCls} min-h-44`}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={
              "Description:1\n🛋️ Pehli post ki description yahan likhein...\n\nDescription:2\n🛋️ Doosri post ki description yahan likhein...\n\nDescription:3\n..."
            }
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" className={btnPrimary} disabled={batchBusy !== null}
              onClick={() => void runBusy("fill", async () => {
                await new Promise((r) => setTimeout(r, 60));
                fillDescriptions();
              })}>
              {batchBusy === "fill" && <Spinner />}
              {batchBusy === "fill" ? "Fill ho raha hai…" : "Descriptions fill karein"}
            </button>
            <label className={`${btnGhost} ${batchBusy === "txt" ? "pointer-events-none opacity-50" : "cursor-pointer"}`}>
              {batchBusy === "txt" && <Spinner className="h-3.5 w-3.5" />}
              {batchBusy === "txt" ? "File parh raha hai…" : "Text file upload karein (.txt)"}
              <input
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                className="hidden"
                onChange={(e) => {
                  void runBusy("txt", () => onDescriptionsFile(e.target.files?.[0]));
                  e.target.value = "";
                }}
              />
            </label>
            {bulkFileName && (
              <span className="text-sm text-slate-600">
                File: {bulkFileName} · {pastedDescriptions.length} description(s)
              </span>
            )}
            <p
              className={`text-sm ${
                pastedDescriptions.length === neededDescriptions && neededDescriptions > 0
                  ? "font-medium text-emerald-700"
                  : pastedDescriptions.length > 0
                    ? "font-medium text-amber-700"
                    : "text-slate-500"
              }`}
            >
              {bulkStatus}
            </p>
          </div>
          {bulkNotice && <p className="mt-1 text-sm text-slate-600">{bulkNotice}</p>}
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-4">
          <div>
            <label className={labelCls}>When</label>
            <select className={inputCls} value={scheduleMode}
              onChange={(e) => setScheduleMode(e.target.value as typeof scheduleMode)}>
              <option value="now">Publish now</option>
              <option value="later">Schedule start time</option>
            </select>
          </div>
          {scheduleMode === "later" && (
            <div>
              <label className={labelCls}>Start date &amp; time</label>
              <input type="datetime-local" className={inputCls} value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)} />
            </div>
          )}
          <button className={btnPrimary} disabled={batchBusy !== null}
            onClick={() => void runBusy("preview", generatePreview)}>
            {batchBusy === "preview" && <Spinner />}
            {batchBusy === "preview" ? "Preview ban raha hai…" : "Generate preview"}
          </button>
        </div>
      </Card>

      {preview.length > 0 && (
        <Card
          title={`3 · Preview (${preview.length} posts)`}
          action={
            <button className={btnPrimary} disabled={running} onClick={run}>
              {running && <Spinner />}
              {running ? "Queue bana raha hai…" : `Create Queue — ${preview.length} post(s)`}
            </button>
          }
        >
          <div className="space-y-3">
            {preview.slice(0, visibleCount).map((post, i) => (
              <div key={post.key} className="rounded-xl border border-slate-200 p-4">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                  <Badge tone="blue">{post.pageName}</Badge>
                  <span className="text-slate-500">Post {post.index}</span>
                  <span className="text-slate-400">
                    starts after ~{formatGap((post.index - 1) * gapSeconds)} on this Page
                  </span>
                </div>
                <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
                  <textarea
                    className={`${inputCls} min-h-28`}
                    value={post.caption}
                    onChange={(e) =>
                      setPreview((prev) =>
                        prev.map((p, j) => (j === i ? { ...p, caption: e.target.value } : p))
                      )
                    }
                  />
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {post.imageIds.length === 0 && (
                        <span className="text-xs text-slate-400">Text-only post</span>
                      )}
                      {post.imageIds.map((id) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={id} src={`/api/media/file/${id}`} loading="lazy"
                          alt={mediaById.get(id)?.originalName ?? ""}
                          className="h-14 w-14 rounded-xl object-cover" />
                      ))}
                    </div>
                    <div>
                      <label className={labelCls}>Images for this post (Ctrl/Cmd-click)</label>
                      <select multiple size={4} className={inputCls} value={post.imageIds}
                        onFocus={() => setFocusedPostKey(post.key)}
                        onBlur={() => setFocusedPostKey(null)}
                        onChange={(e) => {
                          const ids = Array.from(e.target.selectedOptions).map((o) => o.value).slice(0, 10);
                          setPreview((prev) =>
                            prev.map((p, j) => (j === i ? { ...p, imageIds: ids } : p))
                          );
                        }}>
                        {(focusedPostKey === post.key
                          ? media
                          : media.filter((m) => post.imageIds.includes(m.id))
                        ).map((m) => (
                          <option key={m.id} value={m.id}>
                            [{m.tag}] {m.originalName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>
                        Location
                      </label>
                      <LocationAutocomplete
                        value={{ name: post.locationName, placeId: post.placeId }}
                        disabled={sameLocation}
                        onChange={(next) =>
                          setPreview((prev) =>
                            prev.map((p, j) =>
                              j === i
                                ? { ...p, locationName: next.name, placeId: next.placeId }
                                : p
                            )
                          )
                        }
                      />
                      {sameLocation ? (
                        <p className="mt-1 text-xs text-slate-500">
                          Sab posts: {batchLocation.name || "—"}
                        </p>
                      ) : (
                        <div className="mt-2">
                          <label className={labelCls}>Place ID</label>
                          <input className={inputCls} value={post.placeId} placeholder="optional"
                            onChange={(e) =>
                              setPreview((prev) =>
                                prev.map((p, j) => (j === i ? { ...p, placeId: e.target.value } : p))
                              )
                            } />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {visibleCount < preview.length && (
            <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
              <Spinner /> Preview load ho raha hai… {visibleCount}/{preview.length} posts
              <button className="text-brand hover:underline" onClick={() => setVisibleCount(preview.length)}>
                Sab abhi dikhayein
              </button>
            </p>
          )}
          <div className="mt-4 flex justify-end">
            <button className={btnPrimary} disabled={running} onClick={run}>
              {running && <Spinner />}
              {running ? "Queue bana raha hai…" : `Create Queue — ${preview.length} post(s)`}
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}
