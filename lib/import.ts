import ExcelJS from "exceljs";
import JSZip from "jszip";
import path from "path";
import { LOCATION_DIRECTORY, normalizeLocationName } from "./locations";
import { imageMimeForName } from "./media";
import { joinCommentTexts, normalizeCommentText, splitCommentTexts } from "./comment";
import type { CtaType, FbAccount, FbPage, MediaItem, SavedLocation } from "./types";

/**
 * Bulk content import: one spreadsheet row = one post plan.
 *
 * A row names a connected Page, a caption template, where its images come
 * from (exact filenames, or a Media Library tag/folder), rotating locations,
 * a CTA, spacing and an optional start time. `repeat` expands the row into
 * that many posts, rotating images/locations and applying the same
 * {location} {page} {index} placeholders and {a|b|c} spintax as Create Batch.
 *
 * This module only parses, validates and expands. It never posts anything:
 * the preview it returns is handed to the existing /api/batches endpoint,
 * so imported posts use the exact same queue, pause/cancel/retry path as
 * manually created batches.
 */

export interface ImportIssue {
  row: number; // spreadsheet row number (header = 1)
  level: "error" | "warning";
  message: string;
}

export interface ExpandedPost {
  pageId: string;
  pageName: string;
  caption: string;
  imageIds: string[];
  imageNames: string[];
  locationName: string;
  placeId: string;
  cta: CtaType;
  whatsapp: string;
  autoComment: boolean;
  commentText: string; // back-compat joined text ("---" = alag comment)
  commentTexts: string[]; // 1+ comments; khaali = Settings/default
  runAfter: string; // ISO
  sourceRow: number;
}

export interface ImportPreview {
  totals: {
    rows: number;
    validRows: number;
    excludedRows: number;
    totalPosts: number;
    errors: number;
    warnings: number;
  };
  perPage: {
    pageId: string;
    pageName: string;
    posts: number;
    firstRunAfter: string;
    lastRunAfter: string;
  }[];
  issues: ImportIssue[];
  posts: ExpandedPost[];
}

/** Sanity guard against a typo like repeat=100000 freezing the app.
 *  This is not a product limit: 50 Pages x 10 posts/day = 500, so one
 *  import can still carry about 20 days of posts for that setup. */
export const MAX_IMPORT_POSTS = 10000;

export const IMPORT_COLUMNS = [
  "page_name",
  "page_id",
  "repeat",
  "caption",
  "image_files",
  "image_tag",
  "images_per_post",
  "locations",
  "place_id",
  "cta",
  "auto_comment",
  "comment_text",
  "phone",
  "gap_seconds",
  "start_time",
] as const;

export interface RawRow {
  __row: number; // spreadsheet row number (header = 1)
  fields: Record<string, string>;
}

const HEADER_ALIASES: Record<string, string> = {
  pagename: "page_name", page: "page_name", fbpage: "page_name", pagetitle: "page_name",
  pageid: "page_id", fbpageid: "page_id",
  repeat: "repeat", posts: "repeat", postcount: "repeat", count: "repeat",
  quantity: "repeat", qty: "repeat", times: "repeat",
  caption: "caption", message: "caption", text: "caption", posttext: "caption",
  description: "caption", content: "caption",
  imagefiles: "image_files", imagefile: "image_files", images: "image_files",
  image: "image_files", filenames: "image_files", filename: "image_files",
  photos: "image_files", photo: "image_files",
  imagetag: "image_tag", tag: "image_tag", folder: "image_tag", mediatag: "image_tag",
  imagesperpost: "images_per_post", imagecount: "images_per_post",
  photosperpost: "images_per_post",
  locations: "locations", location: "locations", areas: "locations",
  area: "locations", cities: "locations", city: "locations",
  placeid: "place_id", placeids: "place_id", locationid: "place_id",
  locationids: "place_id", fbplaceid: "place_id",
  cta: "cta", button: "cta", action: "cta", calltoaction: "cta",
  autocomment: "auto_comment", comment: "auto_comment",
  firstcomment: "auto_comment", messagecomment: "auto_comment",
  commenttext: "comment_text", commentmessage: "comment_text",
  firstcommenttext: "comment_text",
  phone: "phone", whatsapp: "phone", whatsappnumber: "phone", number: "phone",
  contact: "phone", mobile: "phone",
  gapseconds: "gap_seconds", gap: "gap_seconds", intervalseconds: "gap_seconds",
  spacingseconds: "gap_seconds", gapsec: "gap_seconds",
  gapminutes: "gap_minutes", intervalminutes: "gap_minutes",
  spacingminutes: "gap_minutes",
  starttime: "start_time", start: "start_time", startdate: "start_time",
  schedule: "start_time", scheduledfor: "start_time", datetime: "start_time",
  date: "start_time", time: "start_time",
};

function normalizeHeader(h: string): string {
  const key = h.toLowerCase().replace(/[^a-z0-9]/g, "");
  return HEADER_ALIASES[key] ?? key;
}

function rowsFromGrid(grid: string[][]): RawRow[] {
  if (!grid.length) return [];
  const headers = grid[0].map(normalizeHeader);
  const rows: RawRow[] = [];
  for (let r = 1; r < grid.length; r++) {
    const cells = grid[r];
    if (cells.every((c) => !c.trim())) continue; // blank row
    const row: RawRow = { __row: r + 1, fields: {} };
    headers.forEach((h, i) => {
      if (h && row.fields[h] === undefined) row.fields[h] = (cells[i] ?? "").trim();
    });
    rows.push(row);
  }
  return rows;
}

/** Small RFC-4180 style CSV parser (quotes, commas, CRLF, multiline cells). */
export function parseCsv(text: string): RawRow[] {
  const src = text.replace(/^\uFEFF/, "");
  const grid: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell); cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      grid.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); grid.push(row); }
  return rowsFromGrid(grid);
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    // Excel stores wall-clock time; keep it as typed, parse as local later.
    const p = (n: number) => String(n).padStart(2, "0");
    return `${value.getUTCFullYear()}-${p(value.getUTCMonth() + 1)}-${p(value.getUTCDate())} ` +
      `${p(value.getUTCHours())}:${p(value.getUTCMinutes())}:${p(value.getUTCSeconds())}`;
  }
  if (typeof value === "object") {
    const v = value as unknown as Record<string, unknown>;
    if (Array.isArray(v.richText))
      return (v.richText as { text?: string }[]).map((t) => t.text ?? "").join("");
    if (typeof v.text === "string") return v.text; // hyperlink cell
    if (v.result !== undefined) return cellToString(v.result as ExcelJS.CellValue);
    if (typeof v.error === "string") return "";
    return "";
  }
  return String(value);
}

export async function parseXlsx(bytes: Buffer): Promise<RawRow[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);
  const sheets = wb.worksheets.filter((s) => s.state !== "veryHidden");
  if (!sheets.length) return [];
  // Prefer a sheet literally called "Posts", else the first sheet whose
  // header row mentions page/caption, else the first sheet.
  const gridOf = (ws: ExcelJS.Worksheet): string[][] => {
    const grid: string[][] = [];
    ws.eachRow({ includeEmpty: true }, (row) => {
      const cells: string[] = [];
      const values = row.values as ExcelJS.CellValue[];
      for (let c = 1; c < values.length; c++) cells.push(cellToString(values[c]));
      grid.push(cells);
    });
    return grid;
  };
  const named = sheets.find((s) => s.name.trim().toLowerCase() === "posts");
  if (named) return rowsFromGrid(gridOf(named));
  for (const ws of sheets) {
    const grid = gridOf(ws);
    const headers = (grid[0] ?? []).map(normalizeHeader);
    if (headers.includes("page_name") || headers.includes("page_id") || headers.includes("caption"))
      return rowsFromGrid(grid);
  }
  return rowsFromGrid(gridOf(sheets[0]));
}

export interface ZipContents {
  sheetName: string;
  sheetBytes: Buffer;
  sheetExt: ".xlsx" | ".csv";
  images: { name: string; mime: string; bytes: Buffer; tag: string }[];
  notes: string[];
}

/** ZIP = one sheet (.xlsx/.csv) + image files. An image's folder inside the
 *  zip becomes its Media Library tag (sofas/img1.jpg -> tag "sofas");
 *  loose images get tag "import". */
export async function readImportZip(bytes: Buffer): Promise<ZipContents> {
  const zip = await JSZip.loadAsync(bytes);
  const entries = Object.values(zip.files).filter(
    (f) =>
      !f.dir &&
      !f.name.startsWith("__MACOSX/") &&
      !path.basename(f.name).startsWith(".") &&
      path.basename(f.name).toLowerCase() !== "thumbs.db"
  );
  const sheets = entries
    .filter((f) => /\.(xlsx|csv)$/i.test(f.name))
    .sort((a, b) => a.name.split("/").length - b.name.split("/").length || a.name.localeCompare(b.name));
  if (!sheets.length) {
    throw new Error(
      "ZIP ke andar koi .xlsx ya .csv sheet nahi mili. Sheet aur images ek folder mein rakh kar zip banayein."
    );
  }
  const notes: string[] = [];
  if (sheets.length > 1)
    notes.push(`ZIP mein ${sheets.length} sheets mili, "${sheets[0].name}" use ki gayi hai.`);
  const images: ZipContents["images"] = [];
  for (const entry of entries) {
    if (entry === sheets[0]) continue;
    const mime = imageMimeForName(entry.name);
    if (!mime) continue;
    const parts = entry.name.split("/").filter(Boolean);
    const tag = parts.length > 1 ? parts[parts.length - 2] : "import";
    images.push({
      name: path.basename(entry.name),
      mime,
      bytes: await entry.async("nodebuffer"),
      tag,
    });
  }
  return {
    sheetName: sheets[0].name,
    sheetBytes: await sheets[0].async("nodebuffer"),
    sheetExt: path.extname(sheets[0].name).toLowerCase() as ".xlsx" | ".csv",
    images,
    notes,
  };
}

function splitList(value: string | undefined): string[] {
  if (!value) return [];
  return value.split(/[,;|]/).map((s) => s.trim()).filter(Boolean);
}

function parseCta(raw: string): CtaType | null {
  const v = raw.trim().toLowerCase().replace(/[^a-z]/g, "");
  // Blank/missing cta defaults to Get Messages on every post (user's rule).
  // Only an explicit "none" turns the button off.
  if (!v) return "message";
  if (v === "none" || v === "no" || v === "nobutton") return "none";
  if (["message", "messages", "getmessages", "sendmessage", "messenger", "inbox"].includes(v))
    return "message";
  if (["whatsapp", "wa", "getwhatsapp", "whatsappmessage"].includes(v)) return "whatsapp";
  if (["call", "callnow", "phone", "getcalls"].includes(v)) return "call";
  return null;
}

/** Accept ISO, "YYYY-MM-DD HH:mm", "DD/MM/YYYY HH:mm" (UK/PK style), date only. */
export function parseStartTime(raw: string): number | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^\d{4}-\d{2}-\d{2}T/.test(v)) {
    const t = new Date(v).getTime();
    return Number.isNaN(t) ? NaN : t;
  }
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ ](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) {
    return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)).getTime();
  }
  m = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ ](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?)?$/i);
  if (m) {
    let hour = +(m[4] ?? 0);
    const ampm = (m[7] ?? "").toLowerCase();
    if (ampm === "pm" && hour < 12) hour += 12;
    if (ampm === "am" && hour === 12) hour = 0;
    return new Date(+m[3], +m[2] - 1, +m[1], hour, +(m[5] ?? 0), +(m[6] ?? 0)).getTime();
  }
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? NaN : t;
}

export interface ImportContext {
  pages: FbPage[];
  accounts: FbAccount[];
  media: MediaItem[];
  locations: SavedLocation[];
  defaultGapSeconds: number;
  nowMs?: number;
}

export function expandImport(rows: RawRow[], ctx: ImportContext): ImportPreview {
  const now = ctx.nowMs ?? Date.now();
  const issues: ImportIssue[] = [];
  const posts: ExpandedPost[] = [];
  const pageById = new Map(ctx.pages.map((p) => [p.id, p]));
  const pagesByName = new Map<string, FbPage[]>();
  for (const p of ctx.pages) {
    const key = p.name.trim().toLowerCase();
    pagesByName.set(key, [...(pagesByName.get(key) ?? []), p]);
  }
  const accountById = new Map(ctx.accounts.map((a) => [a.id, a]));
  const mediaByName = new Map<string, MediaItem>();
  for (const m of ctx.media) {
    const key = m.originalName.trim().toLowerCase();
    if (!mediaByName.has(key)) mediaByName.set(key, m);
  }
  const placeByLocation = new Map(
    ctx.locations.map((l) => [l.name.trim().toLowerCase(), l.placeId])
  );
  // Built-in worldwide directory fills Place IDs for known cities when
  // the sheet only names the location (saved locations win above).
  for (const entry of LOCATION_DIRECTORY) {
    const key = entry.name.trim().toLowerCase();
    if (entry.placeId && !placeByLocation.get(key)) {
      placeByLocation.set(key, entry.placeId);
    }
    const normalized = normalizeLocationName(entry.name);
    if (entry.placeId && !placeByLocation.get(normalized)) {
      placeByLocation.set(normalized, entry.placeId);
    }
  }

  const pageOrder = new Map<string, number>();
  const pageNextSlot = new Map<string, number>();
  const pagePostCount = new Map<string, number>();
  // First-image cursor per image pool (sab Pages mein shared): har post
  // ki pehli image unique hoti hai — post 1 -> image 1, post 2 -> image 2,
  // pool khatam honay tak repeat nahi. Baqi images har post par random
  // aati hain (post ke andar alag, pehli se mukhtalif).
  const poolCursor = new Map<string, number>();
  let validRows = 0;
  // comment_text: pehli row mein likha ho to sab posts par yehi comments;
  // kisi row mein apna likha ho to us row ki posts par wohi override.
  // Ek cell mein multiple comments: darmiyan mein akeli "---" wali line.
  // Har comment ki line breaks mehfooz, merge kabhi nahi.
  const sheetCommentText =
    rows
      .map((r) => normalizeCommentText(r.fields.comment_text ?? "").trim())
      .find(Boolean) ?? "";

  for (const row of rows) {
    const f = row.fields;
    const rowIssues: ImportIssue[] = [];
    const err = (message: string) =>
      rowIssues.push({ row: row.__row, level: "error", message });
    const warn = (message: string) =>
      rowIssues.push({ row: row.__row, level: "warning", message });

    // --- Page ---
    let page: FbPage | undefined;
    const pageIdRaw = (f.page_id ?? "").trim();
    const pageNameRaw = (f.page_name ?? "").trim();
    if (pageIdRaw) {
      page = pageById.get(pageIdRaw);
      if (!page) err(`page_id "${pageIdRaw}" connected Pages mein nahi mila. ID connect karke Pages sync karein, ya page_name use karein.`);
    } else if (pageNameRaw) {
      const matches = pagesByName.get(pageNameRaw.toLowerCase()) ?? [];
      if (!matches.length)
        err(`Page "${pageNameRaw}" connected nahi hai. Pehle us ID ko connect karein, phir naam bilkul waisa likhein jaisa Facebook par hai.`);
      else if (matches.length > 1)
        err(`"${pageNameRaw}" naam ke ${matches.length} Pages connected hain. Is row mein page_id likhein taake sahi Page select ho.`);
      else page = matches[0];
    } else {
      err("page_name ya page_id dono khaali hain. Ek lazmi likhein.");
    }
    if (page && !page.enabled)
      err(`Page "${page.name}" Pages menu mein disabled hai. Pehle enable karein.`);
    if (page) {
      const account = accountById.get(page.accountId);
      if (account && account.status !== "connected")
        warn(`"${page.name}" ki ID (${account.name}) reconnect mangti hai, posts fail ho sakti hain. Pehle Facebook Accounts se reconnect karein.`);
    }

    // --- Numbers ---
    let repeat = 1;
    if ((f.repeat ?? "").trim()) {
      const n = Number(f.repeat);
      if (!Number.isFinite(n) || n < 1) err(`repeat "${f.repeat}" sahi number nahi hai (1 ya zyada likhein).`);
      else repeat = Math.floor(n);
    }
    let imagesPerPost = 1;
    if ((f.images_per_post ?? "").trim()) {
      const n = Number(f.images_per_post);
      if (!Number.isFinite(n) || n < 0) err(`images_per_post "${f.images_per_post}" sahi number nahi hai.`);
      else {
        imagesPerPost = Math.floor(n);
        if (imagesPerPost > 10) {
          warn("images_per_post 10 se zyada tha, Facebook ki limit 10 hai, 10 kar diya gaya.");
          imagesPerPost = 10;
        }
      }
    }
    // Gap is in seconds, chosen by the user (10, 20, 60, ...). Legacy
    // gap_minutes sheets still work (converted x60); gap_seconds wins.
    let gapSeconds = ctx.defaultGapSeconds;
    if ((f.gap_minutes ?? "").trim()) {
      const n = Number(f.gap_minutes);
      if (!Number.isFinite(n) || n < 0) err(`gap_minutes "${f.gap_minutes}" sahi number nahi hai.`);
      else gapSeconds = Math.min(86_400, Math.round(n * 60));
    }
    if ((f.gap_seconds ?? "").trim()) {
      const n = Number(f.gap_seconds);
      if (!Number.isFinite(n) || n < 0) err(`gap_seconds "${f.gap_seconds}" sahi number nahi hai.`);
      else gapSeconds = Math.min(86_400, Math.round(n));
    }
    // Location tag IDs: place_id column (one ID, or comma list rotating
    // with locations). Blank = saved-location / Page-default Place ID.
    const placeIds = splitList(f.place_id ?? "");
    for (const pid of placeIds) {
      if (!/^\d+$/.test(pid))
        warn(`place_id "${pid}" numeric nahi lagta. Location tag ke liye sirf numbers wali Facebook Place ID chahiye (Settings mein "Search Place ID" se mil jayegi), warna tag nahi lagega.`);
    }
    if (gapSeconds < 10 && repeat > 1)
      warn(`gap_seconds ${gapSeconds} hai, posts foran ek ke baad ek jayengi. Spam restriction ka risk hai, lekin gap aap ki marzi hai, software rokega nahi.`);

    // --- Caption / CTA / start ---
    const captionTemplate = (f.caption ?? "").trim();
    const cta = parseCta(f.cta ?? "");
    if (cta === null)
      err(`cta "${f.cta}" samajh nahi aaya. Sirf ye likhein: none, message, whatsapp, call. Note: API par button nahi lagta, Page button use karein.`);
    let startMs = now;
    let startIsExplicit = false;
    if ((f.start_time ?? "").trim()) {
      const parsed = parseStartTime(f.start_time);
      if (parsed === null || Number.isNaN(parsed))
        err(`start_time "${f.start_time}" samajh nahi aaya. Format: 2026-12-07 09:00 ya khaali chhorein (abhi start).`);
      else {
        startMs = parsed;
        startIsExplicit = true;
        if (parsed < now - 60_000)
          warn("start_time guzra hua waqt hai, posts abhi se start ho jayengi.");
      }
    }
    // auto_comment: blank = yes (har post par message comment). Sirf
    // explicit no/off/false band karta hai.
    let autoComment = true;
    const autoCommentRaw = (f.auto_comment ?? "").trim().toLowerCase();
    if (["no", "off", "false", "0", "nahi"].includes(autoCommentRaw)) autoComment = false;
    else if (autoCommentRaw && !["yes", "on", "true", "1", "haan"].includes(autoCommentRaw))
      warn(`auto_comment "${f.auto_comment}" samajh nahi aaya, yes samajh liya gaya hai. Sirf yes ya no likhein.`);
    const commentTexts = splitCommentTexts(
      normalizeCommentText(f.comment_text ?? "").trim() || sheetCommentText
    );
    const commentText = joinCommentTexts(commentTexts);
    const phone = (f.phone ?? "").trim() || page?.defaults.whatsapp || "";
    if ((cta === "whatsapp" || cta === "call") && phone.replace(/\D/g, "").length < 7)
      warn(`cta ${cta} hai lekin phone number nahi diya, button shayad na lage. phone column mein number likhein.`);

    // --- Images ---
    const imageFiles = splitList(f.image_files);
    const imageTag = (f.image_tag ?? "").trim();
    let pool: MediaItem[] = [];
    let poolIsTag = false;
    if (imageFiles.length) {
      const missing: string[] = [];
      for (const name of imageFiles) {
        const item = mediaByName.get(path.basename(name).toLowerCase());
        if (item) pool.push(item);
        else missing.push(name);
      }
      if (missing.length)
        err(`Ye images Media Library mein nahi mili: ${missing.join(", ")}. ZIP mein yehi naam ki images rakhein ya pehle Media Library mein upload karein.`);
      if (imageTag) warn("image_files aur image_tag dono diye hain, image_files use hongi.");
    } else if (imageTag) {
      // Duplicate copies pool me aik hi dafa: pehli image unique rahe.
      const seenPoolHash = new Set<string>();
      pool = ctx.media
        .filter((m) => m.tag.trim().toLowerCase() === imageTag.toLowerCase())
        .sort((a, b) => a.originalName.localeCompare(b.originalName))
        .filter((m) => {
          if (seenPoolHash.has(m.hash)) return false;
          seenPoolHash.add(m.hash);
          return true;
        });
      poolIsTag = true;
      if (!pool.length && imagesPerPost > 0)
        err(`image_tag "${imageTag}" ki koi image Media Library mein nahi hai. Us tag se images upload karein ya ZIP mein "${imageTag}" naam ka folder banayein.`);
    }
    if (!pool.length && imagesPerPost > 0 && !imageFiles.length && !imageTag) {
      if (captionTemplate)
        warn("Koi image nahi di gayi (image_files / image_tag khaali), posts sirf text hongi.");
      imagesPerPost = 0;
    }
    if (!captionTemplate && imagesPerPost === 0)
      err("caption khaali hai aur images bhi nahi hain. Har post ke liye caption ya image lazmi hai.");
    if (pool.length && imagesPerPost > pool.length)
      warn(`Sirf ${pool.length} image(s) available hain lekin images_per_post ${imagesPerPost} hai, kuch images ek hi post mein repeat nahi hongi.`);
    if (pool.length && imagesPerPost > 0 && pool.length < repeat)
      warn(
        `Image pool chhota hai: ${pool.length} image(s) hain lekin is row ki ${repeat} posts hain. ` +
          "Har post ki pehli image pool khatam honay ke baad dobara aayegi. " +
          "Zyada images add karne se har post ki pehli image unique rahegi."
      );

    issues.push(...rowIssues);
    if (!page || cta === null || rowIssues.some((i) => i.level === "error")) continue;
    if (posts.length + repeat > MAX_IMPORT_POSTS) {
      issues.push({
        row: row.__row, level: "error",
        message: `Total posts ${MAX_IMPORT_POSTS} se zyada ho rahi hain, ye row skip kar di gayi. repeat kam karein ya import do hisson mein karein.`,
      });
      continue;
    }
    validRows += 1;

    if (!pageOrder.has(page.id)) pageOrder.set(page.id, pageOrder.size);
    const order = pageOrder.get(page.id)!;
    const locations = splitList(f.locations);
    const gapMs = gapSeconds * 1_000;
    // First-image cursor pool ke hisaab se sab Pages mein shared hai:
    // har post ki pehli image tartib se aagay barhti hai, is liye koi
    // do posts ki pehli image same nahi hoti jab tak pool khatam na ho.
    const poolKey = poolIsTag
      ? `tag:${imageTag.toLowerCase()}`
      : `files:${pool.map((m) => m.id).join(",")}`;
    const poolStart = poolCursor.get(poolKey) ?? 0;
    if (pool.length && imagesPerPost > 0)
      poolCursor.set(poolKey, poolStart + repeat);

    for (let i = 0; i < repeat; i++) {
      const locationName = locations.length
        ? locations[i % locations.length]
        : page.defaults.locationName || "";
      const placeId = placeIds.length
        ? placeIds[i % placeIds.length]
        : placeByLocation.get(locationName.trim().toLowerCase()) ??
          (locationName === page.defaults.locationName ? page.defaults.placeId : "");
      const pageIndex = pagePostCount.get(page.id) ?? 0;
      pagePostCount.set(page.id, pageIndex + 1);

      let spinSeed = order * 1000 + pageIndex;
      const caption = captionTemplate
        .replace(/\{([^{}|]+(?:\|[^{}|]+)+)\}/g, (_m, group: string) => {
          const opts = group.split("|");
          spinSeed = (spinSeed * 31 + 7) % 100000;
          return opts[spinSeed % opts.length];
        })
        .replaceAll("{location}", locationName)
        .replaceAll("{page}", page.name)
        .replaceAll("{index}", String(pageIndex + 1));

      const imageIds: string[] = [];
      const imageNames: string[] = [];
      if (pool.length && imagesPerPost > 0) {
        // Pehli image unique (cursor tartib se), baqi random —
        // post ke andar alag aur pehli se mukhtalif.
        const first = pool[(poolStart + i) % pool.length];
        imageIds.push(first.id);
        imageNames.push(first.originalName);
        const wanted = Math.min(imagesPerPost, pool.length);
        const used = new Set(imageIds);
        let guard = 0;
        while (imageIds.length < wanted && guard++ < pool.length * 20) {
          const pick = pool[Math.floor(Math.random() * pool.length)];
          if (!used.has(pick.id)) {
            used.add(pick.id);
            imageIds.push(pick.id);
            imageNames.push(pick.originalName);
          }
        }
        for (let k = 0; imageIds.length < wanted && k < pool.length; k++) {
          if (!used.has(pool[k].id)) {
            used.add(pool[k].id);
            imageIds.push(pool[k].id);
            imageNames.push(pool[k].originalName);
          }
        }
      }

      let slot = startMs + i * gapMs;
      if (!startIsExplicit && i === 0 && !pageNextSlot.has(page.id))
        slot = Math.max(slot, now + order * 20_000); // stagger Pages like Create Batch
      const nextFree = pageNextSlot.get(page.id);
      if (nextFree !== undefined) slot = Math.max(slot, nextFree);
      pageNextSlot.set(page.id, slot + gapMs);

      posts.push({
        pageId: page.id,
        pageName: page.name,
        caption,
        imageIds,
        imageNames,
        locationName,
        placeId: placeId ?? "",
        cta,
        whatsapp: phone,
        autoComment,
        commentText,
        commentTexts,
        runAfter: new Date(slot).toISOString(),
        sourceRow: row.__row,
      });
    }
  }

  // --- Duplicate protection (warnings only, posts still run) ---
  // Har post ka caption aur image alag hona chahiye, same repeat na ho.
  // Exact duplicate captions (case-insensitive) aur ek hi Page par dobara
  // use hui image preview mein warning ke tor par dikhayi jati hai, taake
  // user Run se pehle sheet theek kar le. Repeat-mode rows jin ke caption
  // mein {location}/{index}/spintax na ho, woh bhi yahan pakri jayengi.
  const rowsLabel = (rows: number[]) =>
    rows.length <= 6 ? rows.join(", ") : `${rows.slice(0, 6).join(", ")} aur ${rows.length - 6} aur`;
  const captionGroups = new Map<string, ExpandedPost[]>();
  for (const p of posts) {
    const key = p.caption.trim().toLowerCase().replace(/\s+/g, " ");
    if (!key) continue;
    captionGroups.set(key, [...(captionGroups.get(key) ?? []), p]);
  }
  for (const group of captionGroups.values()) {
    if (group.length < 2) continue;
    const pages = [...new Set(group.map((p) => p.pageName))];
    const rows = [...new Set(group.map((p) => p.sourceRow))];
    issues.push({
      row: group[1].sourceRow,
      level: "warning",
      message:
        pages.length === 1
          ? `Duplicate caption: yehi caption "${pages[0]}" par ${group.length} posts mein repeat ho raha hai (rows ${rowsLabel(rows)}). Har post ka caption alag likhein, same repeat na karein. Posts phir bhi chalengi.`
          : `Duplicate caption: yehi caption ${pages.length} Pages (${pages.join(", ")}) par kul ${group.length} posts mein repeat ho raha hai (rows ${rowsLabel(rows)}). Har Page aur har post ka caption alag likhein. Posts phir bhi chalengi.`,
    });
  }
  // Sirf pehli image ki duplicate warning: baqi images random hoti hain,
  // un ka repeat hona design hai, warning nahi banti.
  const imageUseByPage = new Map<string, { pageName: string; imageName: string; rows: number[]; count: number }>();
  for (const p of posts) {
    for (const name of p.imageNames.slice(0, 1)) {
      const key = `${p.pageId}|${name.trim().toLowerCase()}`;
      const entry = imageUseByPage.get(key) ?? { pageName: p.pageName, imageName: name, rows: [], count: 0 };
      entry.count += 1;
      if (!entry.rows.includes(p.sourceRow)) entry.rows.push(p.sourceRow);
      imageUseByPage.set(key, entry);
    }
  }
  for (const entry of imageUseByPage.values()) {
    if (entry.count < 2) continue;
    issues.push({
      row: entry.rows[1] ?? entry.rows[0],
      level: "warning",
      message: `Duplicate image: "${entry.imageName}" Page "${entry.pageName}" par ${entry.count} posts mein repeat ho rahi hai (rows ${rowsLabel(entry.rows)}). Har post ke liye alag image dein, same image repeat na karein. Posts phir bhi chalengi.`,
    });
  }

  const perPageMap = new Map<string, ImportPreview["perPage"][number]>();
  for (const p of posts) {
    const entry = perPageMap.get(p.pageId);
    if (!entry) {
      perPageMap.set(p.pageId, {
        pageId: p.pageId, pageName: p.pageName, posts: 1,
        firstRunAfter: p.runAfter, lastRunAfter: p.runAfter,
      });
    } else {
      entry.posts += 1;
      if (p.runAfter < entry.firstRunAfter) entry.firstRunAfter = p.runAfter;
      if (p.runAfter > entry.lastRunAfter) entry.lastRunAfter = p.runAfter;
    }
  }

  return {
    totals: {
      rows: rows.length,
      validRows,
      excludedRows: rows.length - validRows,
      totalPosts: posts.length,
      errors: issues.filter((i) => i.level === "error").length,
      warnings: issues.filter((i) => i.level === "warning").length,
    },
    perPage: [...perPageMap.values()],
    issues,
    posts,
  };
}
