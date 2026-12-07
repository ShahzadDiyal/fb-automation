import fs from "fs";
import path from "path";
import { decrypt } from "./crypto";
import { readStore, UPLOADS_DIR } from "./store";
import type { CtaType, Job, MediaItem } from "./types";
import {
  DEFAULT_WHATSAPP_DIGITS,
  normalizeCommentText,
  renderCommentText,
} from "./comment";

export { DEFAULT_WHATSAPP_DIGITS };

/**
 * Meta Graph API client. Server-only: tokens and the App Secret
 * never leave this process.
 *
 * Known API limits (also in README):
 * - Pages only. Personal profiles, Groups and Marketplace listings
 *   have no official publishing API.
 * - Location tag needs a Facebook Place ID (`place` param), not free text.
 * - A per-post CTA button (Get messages / WhatsApp / Call) needs the
 *   pages_messaging permission on the token and must go on the /feed edge
 *   (the /photos edge rejects call_to_action with error #10). With a CTA
 *   selected, images are uploaded unpublished and attached to a feed post.
 *   If Graph still rejects the button, retry once without it and surface a
 *   clear warning on the job.
 * - Per-post message entry that DOES work: an auto first comment with
 *   https://m.me/{pageId} (+ WhatsApp link) via POST /{post}/comments,
 *   which needs pages_manage_engagement on the token.
 */

export interface MetaConfig {
  appId: string;
  appSecret: string;
  graphVersion: string;
}

export function metaConfig(): MetaConfig {
  const { settings } = readStore();
  const appId = settings.appId || process.env.META_APP_ID || "";
  let appSecret = process.env.META_APP_SECRET || "";
  if (settings.appSecretEnc) {
    try {
      appSecret = decrypt(settings.appSecretEnc);
    } catch {
      /* keep env fallback */
    }
  }
  return { appId, appSecret, graphVersion: settings.graphVersion || "v21.0" };
}

export class GraphError extends Error {
  code: number | null;
  subcode: number | null;
  httpStatus: number;
  constructor(message: string, code: number | null, subcode: number | null, httpStatus: number) {
    super(message);
    this.code = code;
    this.subcode = subcode;
    this.httpStatus = httpStatus;
  }
  /** Worth retrying later (rate limit, temporary Meta failure). */
  get transient(): boolean {
    if (this.httpStatus === 429 || this.httpStatus >= 500) return true;
    return [1, 2, 4, 17, 32, 341, 613].includes(this.code ?? -1);
  }
  /** Token dead / checkpoint / permission revoked: reconnect required. */
  get authFatal(): boolean {
    return [190, 102, 368, 463, 467].includes(this.code ?? -1);
  }
}

async function graphFetch(
  url: string,
  init?: RequestInit
): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (e) {
    throw new GraphError(
      `Network error talking to Facebook: ${e instanceof Error ? e.message : String(e)}`,
      null,
      null,
      0
    );
  }
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok || json.error) {
    const err = (json.error ?? {}) as Record<string, unknown>;
    const code = typeof err.code === "number" ? err.code : null;
    const subcode =
      typeof err.error_subcode === "number" ? err.error_subcode : null;
    const rawMessage =
      typeof err.message === "string"
        ? err.message
        : `Facebook API error (HTTP ${res.status})`;
    // Keep Facebook's error code in the message so History shows e.g.
    // "(#10) Application does not have permission for this action".
    const message =
      (code !== null ? `(#${code}) ` : "") +
      rawMessage +
      (subcode !== null ? ` (subcode ${subcode})` : "");
    throw new GraphError(message, code, subcode, res.status);
  }
  return json;
}

function graphUrl(pathname: string, params: Record<string, string>): string {
  const { graphVersion } = metaConfig();
  const qs = new URLSearchParams(params).toString();
  return `https://graph.facebook.com/${graphVersion}/${pathname}${qs ? `?${qs}` : ""}`;
}

/* ---------------- OAuth helpers ---------------- */

export async function exchangeCodeForToken(
  code: string,
  redirectUri: string
): Promise<string> {
  const { appId, appSecret } = metaConfig();
  const json = await graphFetch(
    graphUrl("oauth/access_token", {
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: redirectUri,
      code,
    })
  );
  if (typeof json.access_token !== "string") {
    throw new Error("Facebook did not return an access token for the login code.");
  }
  return json.access_token;
}

/** Short-lived user token -> long-lived (~60 days). */
export async function exchangeLongLivedToken(
  shortToken: string
): Promise<{ token: string; expiresAt: string | null }> {
  const { appId, appSecret } = metaConfig();
  const json = await graphFetch(
    graphUrl("oauth/access_token", {
      grant_type: "fb_exchange_token",
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: shortToken,
    })
  );
  if (typeof json.access_token !== "string") {
    throw new Error("Facebook did not return a long-lived token.");
  }
  const expiresIn = typeof json.expires_in === "number" ? json.expires_in : null;
  return {
    token: json.access_token,
    expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000).toISOString() : null,
  };
}

export interface GraphPage {
  id: string;
  name: string;
  accessToken: string;
  category: string | null;
  pictureUrl: string | null;
}

export async function fetchMe(
  userToken: string
): Promise<{ id: string; name: string }> {
  const json = await graphFetch(
    graphUrl("me", { fields: "id,name", access_token: userToken })
  );
  return { id: String(json.id), name: String(json.name ?? "Facebook account") };
}

function toGraphPage(raw: Record<string, unknown>): GraphPage {
  const picture = raw.picture as { data?: { url?: string } } | undefined;
  return {
    id: String(raw.id),
    name: String(raw.name ?? raw.id),
    accessToken: String(raw.access_token ?? ""),
    category: typeof raw.category === "string" ? raw.category : null,
    pictureUrl: picture?.data?.url ?? null,
  };
}

async function fetchPagedPages(firstUrl: string): Promise<GraphPage[]> {
  const pages: GraphPage[] = [];
  let url: string | null = firstUrl;
  while (url) {
    const json = await graphFetch(url);
    const data = Array.isArray(json.data) ? json.data : [];
    for (const raw of data as Record<string, unknown>[]) {
      pages.push(toGraphPage(raw));
    }
    const paging = json.paging as { next?: string } | undefined;
    url = paging?.next ?? null;
  }
  return pages;
}

/**
 * All Pages the user manages, following pagination.
 * me/accounts misses Pages held in a business portfolio where the user only
 * has task access, so also merge each business's owned/client Pages
 * (needs business_management; skipped silently if not granted).
 */
export async function fetchUserPages(userToken: string): Promise<GraphPage[]> {
  const byId = new Map<string, GraphPage>();
  const direct = await fetchPagedPages(
    graphUrl("me/accounts", {
      fields: "id,name,access_token,category,picture{url}",
      limit: "100",
      access_token: userToken,
    })
  );
  for (const page of direct) byId.set(page.id, page);

  try {
    const bizJson = await graphFetch(
      graphUrl("me/businesses", {
        fields: "id,name",
        limit: "100",
        access_token: userToken,
      })
    );
    const businesses = Array.isArray(bizJson.data) ? bizJson.data : [];
    for (const biz of businesses as Record<string, unknown>[]) {
      for (const edge of ["owned_pages", "client_pages"]) {
        try {
          const pages = await fetchPagedPages(
            graphUrl(`${String(biz.id)}/${edge}`, {
              fields: "id,name,access_token,category,picture{url}",
              limit: "100",
              access_token: userToken,
            })
          );
          for (const page of pages) {
            // Posting needs a Page token; skip Pages we cannot post to.
            if (page.accessToken && !byId.has(page.id)) byId.set(page.id, page);
          }
        } catch {
          // No access to this business edge; keep the Pages we already have.
        }
      }
    }
  } catch {
    // business_management not granted; direct Pages still work.
  }
  return [...byId.values()];
}

/* ---------------- Place search (location tag IDs) ---------------- */

export interface PlaceResult {
  id: string;
  name: string;
  location: string | null; // "City, Country" summary when Facebook gives it
  category: string | null;
}

function toPlaceResult(raw: Record<string, unknown>): PlaceResult {
  const loc = (raw.location ?? {}) as Record<string, unknown>;
  const parts = [loc.city, loc.country].filter(
    (v): v is string => typeof v === "string" && v.length > 0
  );
  return {
    id: String(raw.id),
    name: String(raw.name ?? raw.id),
    location: parts.length ? parts.join(", ") : null,
    category: typeof raw.category === "string" ? raw.category : null,
  };
}

/**
 * Find Facebook Place/Page IDs for a location name via Graph search.
 * NOTE: Facebook no longer supports /search?type=place — it returns
 * "(#200) Permissions error (subcode 2069030)" and Reconnect does not
 * fix it. Callers must treat this as best-effort only: the built-in
 * directory (lib/locations.ts), saved locations and map suggestions
 * are the primary sources. On 2069030 we stop immediately instead of
 * retrying the other attempts.
 */
export async function searchPlaces(
  userToken: string,
  query: string
): Promise<PlaceResult[]> {
  const attempts: Record<string, string>[] = [
    {
      type: "place",
      q: query,
      fields: "id,name,location,category",
      center: "51.5074,-0.1278", // London
      distance: "50000",
      limit: "10",
      access_token: userToken,
    },
    {
      // UK-wide: cities like Bradford/Birmingham are outside the London radius.
      type: "place",
      q: query,
      fields: "id,name,location,category",
      limit: "10",
      access_token: userToken,
    },
    {
      type: "page",
      q: query,
      fields: "id,name,location,category",
      limit: "10",
      access_token: userToken,
    },
  ];
  let lastError: Error | null = null;
  for (const params of attempts) {
    try {
      const json = await graphFetch(graphUrl("search", params));
      const data = Array.isArray(json.data) ? json.data : [];
      const results = (data as Record<string, unknown>[])
        .filter((raw) => raw.id)
        .map(toPlaceResult);
      if (results.length) return results;
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
      if (e instanceof GraphError && e.subcode === 2069030) break;
    }
  }
  if (lastError) throw lastError;
  return [];
}

/* ---------------- Publishing ---------------- */

function ctaPayload(cta: CtaType, whatsapp: string): string | null {
  const digits = whatsapp.replace(/[^\d]/g, "");
  switch (cta) {
    case "message":
      return JSON.stringify({
        type: "MESSAGE_PAGE",
        value: { app_destination: "MESSENGER" },
      });
    case "whatsapp":
      return JSON.stringify({
        type: "WHATSAPP_MESSAGE",
        value: digits ? { link: `https://wa.me/${digits}` } : {},
      });
    case "call":
      return JSON.stringify({
        type: "CALL_NOW",
        value: digits ? { link: `tel:+${digits}` } : {},
      });
    default:
      return null;
  }
}

function imageFormData(media: MediaItem): FormData {
  const filePath = path.join(UPLOADS_DIR, media.filename);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Image file missing on server: ${media.originalName}`);
  }
  const bytes = fs.readFileSync(filePath);
  const form = new FormData();
  form.append(
    "source",
    new Blob([new Uint8Array(bytes)], { type: media.mime }),
    media.originalName
  );
  return form;
}

export interface PublishResult {
  postId: string;
  warning: string | null;
}

export interface PublishOptions {
  /** Unix seconds; Graph requires 10 min to ~30 days ahead. Queue normally holds jobs itself. */
  scheduledPublishTime?: number;
}

/**
 * Publish one job to its Page.
 * 0 images       -> POST /{page}/feed
 * 1 image, no CTA -> POST /{page}/photos (caption = message)
 * CTA or 2-10 imgs -> upload each unpublished, then /feed with
 *                     attached_media (+ call_to_action when selected)
 */
export async function publishJob(
  job: Job,
  pageToken: string,
  mediaItems: MediaItem[],
  opts: PublishOptions = {}
): Promise<PublishResult> {
  const { graphVersion } = metaConfig();
  const base = `https://graph.facebook.com/${graphVersion}`;
  const place = job.placeId.trim();
  const cta = ctaPayload(job.cta, job.whatsapp);
  let warning: string | null = null;

  const withCtaFallback = async (
    attempt: (includeCta: boolean) => Promise<string>
  ): Promise<string> => {
    if (!cta) return attempt(false);
    try {
      return await attempt(true);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // The CTA button is the usual culprit when Graph rejects an otherwise
      // postable job: error #10/#200 (permission), "does not have
      // permission", or anything naming call_to_action. Retry once without
      // the button so the post still goes out; if that also fails, the real
      // error surfaces. Other errors (token, rate limit, ...) fail as-is.
      const code = e instanceof GraphError ? e.code : null;
      const ctaRejected =
        code === 10 ||
        code === 200 ||
        /call_to_action|does not have permission|permission for this action/i.test(msg);
      if (ctaRejected) {
        warning =
          "Send message button Facebook API se post par nahi lagta, is liye post button ke baghair publish ho gayi. " +
          "Har Page par ek dafa Send message action button on kar dein, phir har post mein select nahi karna pare ga. " +
          `Facebook error: ${msg}`;
        return attempt(false);
      }
      throw e;
    }
  };

  let postId: string;

  if (mediaItems.length === 0) {
    postId = await withCtaFallback(async (includeCta) => {
      const form = new FormData();
      form.append("message", job.caption);
      form.append("access_token", pageToken);
      if (place) form.append("place", place);
      if (includeCta && cta) form.append("call_to_action", cta);
      if (opts.scheduledPublishTime) {
        form.append("published", "false");
        form.append("scheduled_publish_time", String(opts.scheduledPublishTime));
      }
      const json = await graphFetch(`${base}/${job.pageId}/feed`, {
        method: "POST",
        body: form,
      });
      return String(json.id);
    });
  } else if (mediaItems.length === 1 && !cta) {
    postId = await withCtaFallback(async (includeCta) => {
      const form = imageFormData(mediaItems[0]);
      form.append("caption", job.caption);
      form.append("access_token", pageToken);
      if (place) form.append("place", place);
      if (includeCta && cta) form.append("call_to_action", cta);
      if (opts.scheduledPublishTime) {
        form.append("published", "false");
        form.append("scheduled_publish_time", String(opts.scheduledPublishTime));
      }
      const json = await graphFetch(`${base}/${job.pageId}/photos`, {
        method: "POST",
        body: form,
      });
      return String(json.post_id ?? json.id);
    });
  } else {
    // Upload unpublished first so a CTA retry does not re-upload images.
    const photoIds: string[] = [];
    for (const media of mediaItems) {
      const form = imageFormData(media);
      form.append("published", "false");
      if (opts.scheduledPublishTime) form.append("temporary", "true");
      form.append("access_token", pageToken);
      const json = await graphFetch(`${base}/${job.pageId}/photos`, {
        method: "POST",
        body: form,
      });
      photoIds.push(String(json.id));
    }
    postId = await withCtaFallback(async (includeCta) => {
      const form = new FormData();
      form.append("message", job.caption);
      form.append("access_token", pageToken);
      photoIds.forEach((id, i) =>
        form.append(`attached_media[${i}]`, JSON.stringify({ media_fbid: id }))
      );
      if (place) form.append("place", place);
      if (includeCta && cta) form.append("call_to_action", cta);
      if (opts.scheduledPublishTime) {
        form.append("published", "false");
        form.append("scheduled_publish_time", String(opts.scheduledPublishTime));
      }
      const json = await graphFetch(`${base}/${job.pageId}/feed`, {
        method: "POST",
        body: form,
      });
      return String(json.id);
    });
  }

  return { postId, warning };
}

/* ---------------- Auto first comment (message entry) ---------------- */

/**
 * Comment text: user ka apna likha hua text (sab posts par yehi),
 * khaali ho to default attractive message + WhatsApp link
 * (batch/import/Page default ka number, warna default +44 7529 661726)
 * + Messenger link. Placeholders: {whatsapp} {messenger} {page} {location}.
 */
export function messageCommentText(
  pageId: string,
  whatsapp: string,
  template?: string,
  pageName?: string,
  locationName?: string
): string {
  return renderCommentText(template, { pageId, whatsapp, pageName, locationName });
}

/**
 * Post the auto first comment on a published post. Needs
 * pages_manage_engagement. Callers treat failure as a warning only:
 * the post itself stays done.
 */
export async function postFirstComment(
  postId: string,
  pageToken: string,
  message: string
): Promise<string> {
  // Multipart FormData NAHI: wo har \n ko \r\n bana deta hai aur
  // Facebook ka comment endpoint un line breaks ko gira kar poora
  // comment ek hi line mein merge kar deta hai. URL-encoded body mein
  // line break %0A ban kar jata hai aur Facebook har line alag rakhta hai.
  const body = new URLSearchParams();
  body.append("message", normalizeCommentText(message));
  body.append("access_token", pageToken);
  const json = await graphFetch(
    `https://graph.facebook.com/${metaConfig().graphVersion}/${encodeURIComponent(postId)}/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    }
  );
  return String(json.id ?? "");
}

/* ---------------- Post-publish verification ---------------- */

export interface PostVerificationResult {
  locationAttached: string | null;
  ctaAttached: string | null;
}

/**
 * Read the published post back from Facebook so History can prove the
 * location tag ("Page is at <Place>") and the Send message button really
 * attached. Best-effort: callers must not fail the post if this throws.
 */
export async function verifyPost(
  postId: string,
  pageToken: string
): Promise<PostVerificationResult> {
  const json = await graphFetch(
    graphUrl(encodeURIComponent(postId), {
      fields: "place{id,name},call_to_action{type}",
      access_token: pageToken,
    })
  );
  const place = json.place as { name?: unknown } | undefined;
  const cta = json.call_to_action as { type?: unknown } | undefined;
  return {
    locationAttached: typeof place?.name === "string" ? place.name : null,
    ctaAttached: typeof cta?.type === "string" ? cta.type : null,
  };
}

/**
 * Auto-resolve a plain location name ("Bradford", "Camden Town") to the
 * Facebook Place ID to tag, so the user never hunts IDs manually.
 * Best match = name similarity first, UK location as tie-breaker.
 * Returns null when Facebook finds nothing usable.
 */
export async function resolvePlace(
  userToken: string,
  locationName: string
): Promise<{ id: string; name: string } | null> {
  const wanted = locationName.trim().toLowerCase();
  if (!wanted) return null;
  const results = await searchPlaces(userToken, locationName.trim());
  let best: PlaceResult | null = null;
  let bestScore = -1;
  for (const r of results) {
    const name = r.name.trim().toLowerCase();
    let score = 0;
    if (name === wanted) score += 100;
    else if (name.startsWith(wanted) || wanted.startsWith(name)) score += 60;
    else if (name.includes(wanted) || wanted.includes(name)) score += 40;
    else {
      const words = wanted.split(/[^a-z0-9]+/).filter(Boolean);
      score += words.filter((w) => name.includes(w)).length * 10;
    }
    const loc = (r.location ?? "").toLowerCase();
    if (loc.includes("united kingdom") || loc.includes("england")) score += 15;
    if (loc.includes("london")) score += 5;
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best && bestScore >= 40 ? { id: best.id, name: best.name } : null;
}
