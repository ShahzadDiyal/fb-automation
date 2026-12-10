import { NextRequest, NextResponse } from "next/server";
import { newId } from "@/lib/crypto";
import { ensureWorker } from "@/lib/queue";
import { addLog, readStore, updateStore } from "@/lib/store";
import type { CtaType, Job } from "@/lib/types";
import { clampGapSeconds, formatGap } from "@/lib/gap";
import { joinCommentTexts, resolveCommentTexts } from "@/lib/comment";

export const dynamic = "force-dynamic";

interface IncomingPost {
  pageId: string;
  caption: string;
  imageIds: string[];
  locationName?: string;
  placeId?: string;
  whatsapp?: string;
  /** Optional per-post overrides (bulk import). Fall back to batch values. */
  cta?: CtaType;
  autoComment?: boolean; // per-post override (import auto_comment column)
  commentText?: string; // per-post override ("---" line = alag comment)
  commentTexts?: string[]; // per-post multiple comments (import)
  runAfter?: string; // ISO; exact slot computed by the import preview
}

const CTA_TYPES: CtaType[] = ["none", "message", "whatsapp", "call"];

export async function GET() {
  ensureWorker();
  const store = readStore();
  return NextResponse.json({
    batches: store.batches.slice(0, 50),
    jobs: store.jobs.slice(0, 500),
  });
}

/**
 * Create a batch queue from the previewed posts. Posting does NOT start
 * here: the batch stays "ready" until the user clicks Run queue.
 * Spacing: within each Page, post i runs at start + i*gap.
 * Pages are staggered by 20s each so they do not all fire at once.
 * Bulk import posts carry their own runAfter/cta per post instead.
 */
export async function POST(req: NextRequest) {
  ensureWorker();
  const body = (await req.json().catch(() => ({}))) as {
    posts?: IncomingPost[];
    gapSeconds?: number;
    gapMinutes?: number; // legacy clients
    cta?: CtaType;
    autoComment?: boolean; // default ON
    commentText?: string; // back-compat single text ("---" = alag comment)
    commentTexts?: string[]; // user ke comments (1+), sab posts par yehi
    scheduledFor?: string | null;
    clientRequestId?: string; // idempotency: double-click/retry = same batch
  };
  const posts = Array.isArray(body.posts) ? body.posts : [];
  if (!posts.length) {
    return NextResponse.json({ error: "No posts in this batch" }, { status: 400 });
  }
  const gapSeconds =
    body.gapSeconds !== undefined
      ? clampGapSeconds(body.gapSeconds)
      : body.gapMinutes !== undefined
        ? clampGapSeconds(Number(body.gapMinutes) * 60)
        : 20;
  const cta: CtaType = CTA_TYPES.includes(body.cta ?? "none")
    ? (body.cta as CtaType)
    : "none";
  const startAt = body.scheduledFor
    ? new Date(body.scheduledFor).getTime()
    : Date.now();
  if (Number.isNaN(startAt)) {
    return NextResponse.json({ error: "Invalid schedule date/time" }, { status: 400 });
  }

  const clientRequestId =
    typeof body.clientRequestId === "string" && body.clientRequestId.trim()
      ? body.clientRequestId.trim().slice(0, 128)
      : undefined;
  const store = readStore();
  // Idempotency fast path: this exact Create Queue click already made a
  // batch (double-click, retry after a network hiccup). Return it
  // instead of queueing every post a second time (20 posts/Page bug).
  if (clientRequestId) {
    const existing = store.batches.find((b) => b.clientRequestId === clientRequestId);
    if (existing) {
      return NextResponse.json({
        ok: true,
        batchId: existing.id,
        total: existing.total,
        status: existing.status,
        duplicate: true,
      });
    }
  }
  const pageById = new Map(store.pages.map((p) => [p.id, p]));
  const mediaIds = new Set(store.media.map((m) => m.id));
  for (const post of posts) {
    if (!pageById.has(post.pageId)) {
      return NextResponse.json(
        { error: `Page ${post.pageId} is not connected anymore. Re-sync Pages and try again.` },
        { status: 400 }
      );
    }
    if (!post.caption?.trim() && !post.imageIds?.length) {
      return NextResponse.json(
        { error: "Every post needs a caption or at least one image." },
        { status: 400 }
      );
    }
    if ((post.imageIds?.length ?? 0) > 10) {
      return NextResponse.json(
        { error: "Maximum 10 images per post." },
        { status: 400 }
      );
    }
    for (const id of post.imageIds ?? []) {
      if (!mediaIds.has(id)) {
        return NextResponse.json(
          { error: "One selected image no longer exists in the Media Library." },
          { status: 400 }
        );
      }
    }
    if (post.cta !== undefined && !CTA_TYPES.includes(post.cta)) {
      return NextResponse.json({ error: `Invalid CTA "${post.cta}".` }, { status: 400 });
    }
    if (post.runAfter !== undefined && Number.isNaN(new Date(post.runAfter).getTime())) {
      return NextResponse.json({ error: "Invalid post time in this batch." }, { status: 400 });
    }
  }

  const batchId = newId("batch");
  const nowIso = new Date().toISOString();
  const perPageIndex = new Map<string, number>();
  const pageOrder = new Map<string, number>();

  const jobs: Job[] = posts.map((post) => {
    const page = pageById.get(post.pageId)!;
    if (!pageOrder.has(post.pageId)) pageOrder.set(post.pageId, pageOrder.size);
    const idx = perPageIndex.get(post.pageId) ?? 0;
    perPageIndex.set(post.pageId, idx + 1);
    // Import preview supplies an exact slot per post (its own start_time +
    // gap per row); Create Batch posts get start + index*gap per Page.
    const runAfter = post.runAfter
      ? new Date(post.runAfter).toISOString()
      : new Date(
          startAt + idx * gapSeconds * 1_000 + (pageOrder.get(post.pageId) ?? 0) * 20_000
        ).toISOString();
    return {
      id: newId("job"),
      batchId,
      accountId: page.accountId,
      pageId: page.id,
      pageName: page.name,
      caption: post.caption ?? "",
      imageIds: post.imageIds ?? [],
      locationName: post.locationName ?? page.defaults.locationName ?? "",
      placeId: post.placeId ?? page.defaults.placeId ?? "",
      cta: post.cta ?? cta,
      whatsapp: post.whatsapp ?? page.defaults.whatsapp ?? "",
      autoComment: post.autoComment ?? body.autoComment ?? true,
      // Per-post (import) > batch (Create Batch fields) > Settings default.
      // Khaali reh jaye to publish par built-in default message lagega.
      // Line breaks mehfooz: sirf \r\n -> \n, andar ki lines nahi chhedni,
      // comments merge kabhi nahi hote. "---" wali line = agla comment.
      ...(() => {
        const commentTexts = resolveCommentTexts(
          post.commentTexts,
          post.commentText,
          body.commentTexts,
          body.commentText,
          store.settings.defaultCommentTexts,
          store.settings.defaultCommentText
        );
        return { commentTexts, commentText: joinCommentTexts(commentTexts) };
      })(),
      runAfter,
      status: "pending",
      attempts: 0,
      fbPostId: null,
      fbPostUrl: null,
      error: null,
      warning: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      finishedAt: null,
    };
  });

  const created = await updateStore((s) => {
    if (clientRequestId) {
      const existing = s.batches.find((b) => b.clientRequestId === clientRequestId);
      if (existing) return existing;
    }
    s.batches.unshift({
      id: batchId,
      createdAt: nowIso,
      // Queue only: posting starts when the user clicks Run queue.
      status: "ready",
      gapSeconds,
      cta,
      autoComment: body.autoComment ?? true,
      commentTexts: resolveCommentTexts(body.commentTexts, body.commentText),
      commentText: joinCommentTexts(
        resolveCommentTexts(body.commentTexts, body.commentText)
      ),
      scheduledFor: body.scheduledFor ?? null,
      total: jobs.length,
      clientRequestId,
    });
    s.jobs.unshift(...jobs);
    const fromImport = posts.some((p) => p.runAfter);
    addLog(
      s,
      "info",
      `Queue ban gayi: ${jobs.length} post(s) across ${pageOrder.size} Page(s)` +
        (fromImport
          ? ", schedule per import sheet row."
          : `, gap ${formatGap(gapSeconds)}/Page` +
            (body.scheduledFor ? `, scheduled start ${body.scheduledFor}` : "") +
            ".") +
        " Posting ke liye Queue page par Run queue dabayein.",
      { batchId }
    );
    return s.batches.find((b) => b.id === batchId) ?? null;
  });

  if (created && created.id !== batchId) {
    // A racing duplicate POST won; this one created nothing.
    return NextResponse.json({
      ok: true,
      batchId: created.id,
      total: created.total,
      status: created.status,
      duplicate: true,
    });
  }
  return NextResponse.json({ ok: true, batchId, total: jobs.length, status: "ready" });
}
