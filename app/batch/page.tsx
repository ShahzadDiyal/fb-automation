"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Badge, Card, Empty, Shimmer, api, btnGhost, btnPrimary, inputCls, labelCls,
} from "@/components/ui";
import GapSelector from "@/components/GapSelector";
import LocationAutocomplete, { type LocationValue } from "@/components/LocationAutocomplete";
import { formatGap } from "@/lib/gap";
import { parseDescriptions } from "@/lib/descriptions";
import { DEFAULT_COMMENT_TEXT } from "@/lib/comment";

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
  // User ka apna comment text: sab posts par yehi comment hoga.
  // Settings default se prefill, khaali = built-in default message.
  const [commentText, setCommentText] = useState(DEFAULT_COMMENT_TEXT);
  // Main batch location: type a name, pick from live Facebook suggestions.
  const [batchLocation, setBatchLocation] = useState<LocationValue>({ name: "", placeId: "" });
  // "Sab posts par yehi location lagao": one location for the whole batch.
  const [sameLocation, setSameLocation] = useState(false);
  const [gapSeconds, setGapSeconds] = useState(20);
  const [scheduleMode, setScheduleMode] = useState<"now" | "later">("now");
  const [scheduledFor, setScheduledFor] = useState("");
  const [preview, setPreview] = useState<PreviewPost[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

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
        if (s.defaultCommentText?.trim()) setCommentText(s.defaultCommentText);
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
        ? "Koi description nahi mili. Har description se pehle Description:1, Description:2 wali line likhein."
        : `${neededDescriptions} descriptions chahiye hain (${postsPerPage} posts x ${selectedPages.size} Pages). Neeche paste karein.`
      : pastedDescriptions.length < neededDescriptions
        ? `${pastedDescriptions.length} / ${neededDescriptions} descriptions paste hui hain, ${neededDescriptions - pastedDescriptions.length} kam hain. Baqi posts par caption template lagega.`
        : pastedDescriptions.length > neededDescriptions
          ? `${pastedDescriptions.length} / ${neededDescriptions} descriptions paste hui hain, ${pastedDescriptions.length - neededDescriptions} zyada hain. Sirf pehli ${neededDescriptions} use hongi, baqi ignore ho jayengi.`
          : `${pastedDescriptions.length} / ${neededDescriptions} descriptions theek hain. "Descriptions fill karein" dabayein, sab post boxes bhar jayenge.`;

  function toggle(setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) {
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
        "Pehle upar location likh kar suggestion se select karein, phir preview banayein. Sab posts par yehi location lagegi."
      );
      return null;
    }
    const imagePool = media.filter((m) => selectedMedia.has(m.id)).map((m) => m.id);
    if (imagesPerPost > 0 && !imagePool.length) {
      setNotice("Select at least one image, or set images per post to 0 for text-only posts.");
      return null;
    }
    const locations = settings?.locations ?? [];
    const posts: PreviewPost[] = [];

    chosenPages.forEach((page, pageIdx) => {
      for (let i = 0; i < postsPerPage; i++) {
        // Same-location mode: the one selected location on every post.
        // Otherwise rotate saved locations; fall back to the Page default.
        const loc = sameLocation
          ? batchLocation
          : locations.length
            ? locations[(i + pageIdx) % locations.length]
            : { name: page.defaults.locationName, placeId: page.defaults.placeId };
        // Auto-rotate images; offset per Page so Pages do not start identically.
        const imageIds: string[] = [];
        for (let k = 0; k < imagesPerPost; k++) {
          const at = (pageIdx * postsPerPage + i * imagesPerPost + k) % imagePool.length;
          imageIds.push(imagePool[at]);
        }
        const saved = settings?.templates ?? [];
        const body =
          rotateTemplates && saved.length
            ? saved[(pageIdx * postsPerPage + i) % saved.length].body
            : template.trim() || page.defaults.captionTemplate || "";
        // Spintax: {option A|option B|option C} picks deterministically per
        // post, so one template yields many different captions.
        let spinN = 0;
        const caption = body
          .replace(/\{([^{}|]+(?:\|[^{}|]+)+)\}/g, (_m, group: string) => {
            const opts = group.split("|");
            let h = ((pageIdx * postsPerPage + i + 1) * 2654435761) >>> 0;
            h ^= h >>> 13;
            h = (h + (spinN++ + 1) * 40503) >>> 0;
            h ^= h >>> 16;
            return opts[h % opts.length];
          })
          .replaceAll("{location}", loc.name || "")
          .replaceAll("{page}", page.name)
          .replaceAll("{index}", String(i + 1));
        posts.push({
          key: `${page.id}-${i}`,
          pageId: page.id,
          pageName: page.name,
          index: i + 1,
          caption,
          imageIds,
          locationName: loc.name || "",
          placeId: loc.placeId || "",
          whatsapp: page.defaults.whatsapp || "",
        });
      }
    });
    return posts;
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
      `${filled} / ${total} post boxes mein descriptions fill ho gayi hain.` +
      (remaining > 0
        ? ` ${remaining} post(s) par description nahi mili, un par caption template laga hai, preview mein check kar lein.`
        : "") +
      (extra > 0 ? ` ${extra} zyada description(s) ignore ho gayi hain.` : "") +
      ` Har caption preview mein alag se edit bhi kar sakte hain.`
    );
  }

  function generatePreview() {
    setNotice(null);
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
    const chosenPages = pages.filter((p) => selectedPages.has(p.id));
    const combos = new Set(posts.map((x) => x.caption + "|" + x.imageIds.join(",")));
    const dupes = posts.length - combos.size;
    setNotice(
      bulkMsg +
        `Preview ready: ${posts.length} post(s) across ${chosenPages.length} Page(s), ` +
        `${combos.size} unique caption+image combination(s)` +
        (dupes > 0
          ? `. WARNING: ${dupes} duplicate(s) - add more caption variants (saved templates + spintax {a|b|c}) or more images before running, identical posts risk spam restriction. `
          : ". ") +
        `Edit any caption, location or images below, then press Create Queue. Posting tabhi start hogi jab Queue page par Run queue dabayenge.`
    );
  }

  /** .txt/.md file parh kar descriptions textarea bhar dein (browser mein hi). */
  async function onDescriptionsFile(file: File | undefined) {
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setBulkNotice("Sirf .txt ya .md file upload karein, jis mein Description:1, Description:2 format mein descriptions hon.");
      return;
    }
    try {
      const text = await file.text();
      setBulkText(text);
      setBulkFileName(file.name);
      const count = parseDescriptions(text).length;
      setBulkNotice(
        count
          ? `File "${file.name}" se ${count} description(s) mil gayi hain. Counter check karke "Descriptions fill karein" dabayein.`
          : `File "${file.name}" parhi gayi lekin koi description nahi mili. Har description se pehle Description:1, Description:2 wali line likhein.`
      );
    } catch {
      setBulkNotice("File parhi nahi ja saki, dobara try karein ya descriptions copy-paste kar dein.");
    }
  }

  function fillDescriptions() {
    if (!pastedDescriptions.length) {
      setBulkNotice(
        "Pehle descriptions paste karein, har description se pehle Description:1, Description:2 wali line ho."
      );
      return;
    }
    // Preview na bana ho to pehle bana lein, phir fill karein.
    const base = preview.length ? preview : buildPreview();
    if (!base) return;
    const r = applyDescriptions(base, pastedDescriptions);
    setPreview(r.posts);
    const msg = descriptionsNotice(r.filled, r.remaining, r.extra, r.posts.length);
    setBulkNotice(msg);
    setNotice(msg);
  }

  async function run() {
    if (!preview.length) return setNotice("Generate the preview first.");
    if (scheduleMode === "later" && !scheduledFor) {
      return setNotice("Pick a schedule date/time, or switch to Publish now.");
    }
    setRunning(true);
    setNotice(null);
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
          cta,
          autoComment,
          commentText: commentText.trim(),
          scheduledFor:
            scheduleMode === "later" ? new Date(scheduledFor).toISOString() : null,
        }),
      });
      router.push(`/queue?batch=${r.batchId}&created=1`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not start batch");
      setRunning(false);
    }
  }

  if (loading) return <Shimmer rows={4} />;
  if (loadError) return <p className="text-red-700">{loadError}</p>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold lg:hidden">Create Batch</h1>
        <p className="text-sm text-slate-500">
          Select IDs&apos; Pages → posts per Page → images → caption/location/CTA → preview → Create
          Queue. Posting khud start nahi hogi: Queue page par Run queue dabane se hi posts jayengi, gap ke saath.
        </p>
      </div>

      {notice && <div className="rounded-xl border border-slate-300 bg-white p-4 text-sm">{notice}</div>}

      <Card title="1 · Select Pages">
        {pages.length === 0 ? (
          <Empty title="No Pages connected" hint="Connect a Facebook ID first; its Pages will show here." />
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
              onChange={(e) => setPostsPerPage(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} />
          </div>
          <div>
            <label className={labelCls}>Images per post (0–10)</label>
            <input type="number" min={0} max={10} className={inputCls} value={imagesPerPost}
              onChange={(e) => setImagesPerPost(Math.max(0, Math.min(10, Number(e.target.value) || 0)))} />
          </div>
          <div>
            <label className={labelCls}>CTA button</label>
            <select className={inputCls} value={cta} onChange={(e) => setCta(e.target.value as typeof cta)}>
              <option value="none">None</option>
              <option value="message">Get messages (API par button nahi lagta, Page button use karein)</option>
              <option value="whatsapp">WhatsApp (API par button nahi lagta, Page button use karein)</option>
              <option value="call">Call now (API par button nahi lagta, Page button use karein)</option>
            </select>
            <p className="mt-1 text-xs text-slate-500">
              Send message button Facebook API se post par nahi lagta, aur Page ka action button feed post par show nahi hota. Is liye neeche wala message comment use karein.
            </p>
            <label className="mt-2 flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[#1877f2]"
                checked={autoComment}
                onChange={(e) => setAutoComment(e.target.checked)}
              />
              <span>
                <span className="font-medium">Har post par message comment lagao</span>
                <span className="block text-xs text-slate-500">
                  Post publish hote hi pehla comment khud lag jayega. Neeche apna comment
                  likh dein, sab posts par yehi comment hoga.
                </span>
              </span>
            </label>
            <div className="mt-2">
              <label className={labelCls}>
                Comment text (sab posts par yehi comment hoga)
              </label>
              <textarea
                className={`${inputCls} min-h-24`}
                value={commentText}
                disabled={!autoComment}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={DEFAULT_COMMENT_TEXT}
              />
              <p className="mt-1 text-xs text-slate-500">
                Apna comment yahan likh dein, har post par yehi lagega. Khaali chhor dein to
                default message lagega. {"{whatsapp}"} = WhatsApp link (set kiya hua number,
                warna wa.me/447529661726), {"{messenger}"} = Messenger link, {"{page}"} = Page
                ka naam, {"{location}"} = post ki location. Hamesha ke liye save karna ho to
                Settings mein default comment text likh dein.
              </p>
            </div>
          </div>
          <GapSelector
            label="Gap between posts per Page (seconds)"
            value={gapSeconds}
            onChange={setGapSeconds}
            hint="jitna gap chahein select karein, 10 sec, 20 sec, 1 min ya custom"
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <label className={labelCls}>
              Location — naam likhein, worldwide suggestions aayengi (Tag ready = Place ID ke saath)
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
                <span className="block text-xs text-slate-500">
                  Tick kar dein to har post mein alag location dene ki zaroorat nahi, upar select
                  ki hui location sab posts par lagegi. Tick na karein to saved locations rotate
                  hongi aur har post ki location preview mein alag badal sakte hain.
                </span>
              </span>
            </label>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <label className={labelCls}>Caption template — placeholders {"{location}"} {"{page}"} {"{index}"}, variants {"{a|b|c}"}</label>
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
                Rotate all {settings!.templates.length} saved templates across posts
                (recommended for many Pages - every post gets a different caption)
              </label>
            )}
            <textarea className={`${inputCls} min-h-36`} value={template}
              onChange={(e) => setTemplate(e.target.value)}
              placeholder={"🛋️ Sofas available in {location}!\nFree UK delivery · Cash on delivery\n📲 Call / WhatsApp +44 7529 661726"} />
            <p className="mt-1 text-xs text-slate-500">
              {sameLocation
                ? `Sab posts par ek hi location lagegi: ${batchLocation.name || "(upar select karein)"}.`
                : `Locations rotate from your saved list in Settings (${settings?.locations.length ?? 0} saved). No saved locations = each Page's default location is used. Ek hi location sab par chahiye to upar wala checkbox tick karein.`}
            </p>
          </div>

          <div>
            <label className={labelCls}>
              Images for this batch ({selectedMedia.size} selected) — auto-rotated across posts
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
                onClick={() => setSelectedMedia(new Set(visibleMedia.map((m) => m.id)))}>
                Select all shown
              </button>
              <button className={`${btnGhost} !py-1 text-xs`} onClick={() => setSelectedMedia(new Set())}>
                Clear
              </button>
            </div>
            {media.length === 0 ? (
              <Empty title="Media Library is empty" hint="Upload images first, then come back." />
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
            <p className="mt-1 text-xs text-slate-500">
              Need more images? <Link href="/media" className="text-brand hover:underline">Open Media Library</Link>.
              Per-post images can be changed manually in the preview.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <label className={labelCls}>
            Descriptions paste karein (Description:1, Description:2 ...) —{" "}
            {neededDescriptions} descriptions chahiye hain ({postsPerPage} posts x{" "}
            {selectedPages.size} Pages)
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
            <button type="button" className={btnPrimary} onClick={fillDescriptions}>
              Descriptions fill karein
            </button>
            <label className={`${btnGhost} cursor-pointer`}>
              Text file upload karein (.txt)
              <input
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                className="hidden"
                onChange={(e) => {
                  void onDescriptionsFile(e.target.files?.[0]);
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
          <p className="mt-1 text-xs text-slate-500">
            Copy-paste bhi kar sakte hain aur .txt/.md file bhi upload kar sakte hain, dono ka format ek hi hai. Format: har description se pehle alag line mein <b>Description:1</b>, phir us post ka
            pura text, phir <b>Description:2</b> aur doosri post ka text, isi tarah aakhir tak.
            Fill dabane se sab post boxes tartib se bhar jayenge, har caption preview mein alag se
            edit bhi ho sakta hai. Descriptions kam hon to baqi posts par upar wala caption
            template lagega. {"{location}"} {"{page}"} {"{index}"} placeholders pasted
            descriptions mein bhi chalenge.
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-4">
          <div>
            <label className={labelCls}>When</label>
            <select className={inputCls} value={scheduleMode}
              onChange={(e) => setScheduleMode(e.target.value as typeof scheduleMode)}>
              <option value="now">Publish now (queue starts immediately)</option>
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
          <button className={btnPrimary} onClick={generatePreview}>Generate preview</button>
        </div>
      </Card>

      {preview.length > 0 && (
        <Card
          title={`3 · Preview (${preview.length} posts)`}
          action={
            <button className={btnPrimary} disabled={running} onClick={run}>
              {running ? "Queue bana raha hai…" : `Create Queue — ${preview.length} post(s)`}
            </button>
          }
        >
          <div className="space-y-3">
            {preview.map((post, i) => (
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
                        <img key={id} src={`/api/media/file/${id}`}
                          alt={mediaById.get(id)?.originalName ?? ""}
                          className="h-14 w-14 rounded-xl object-cover" />
                      ))}
                    </div>
                    <div>
                      <label className={labelCls}>Images for this post (Ctrl/Cmd-click)</label>
                      <select multiple size={4} className={inputCls} value={post.imageIds}
                        onChange={(e) => {
                          const ids = Array.from(e.target.selectedOptions).map((o) => o.value).slice(0, 10);
                          setPreview((prev) =>
                            prev.map((p, j) => (j === i ? { ...p, imageIds: ids } : p))
                          );
                        }}>
                        {media.map((m) => (
                          <option key={m.id} value={m.id}>
                            [{m.tag}] {m.originalName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>
                        Location — naam likhein, suggestions se select karein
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
                          Sab posts par yehi location hai: {batchLocation.name || "—"} (upar wale
                          checkbox se badlein)
                        </p>
                      ) : (
                        <div className="mt-2">
                          <label className={labelCls}>Place ID (tag, suggestion se khud bhar jata hai)</label>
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
          <div className="mt-4 flex justify-end">
            <button className={btnPrimary} disabled={running} onClick={run}>
              {running ? "Queue bana raha hai…" : `Create Queue — ${preview.length} post(s)`}
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}
