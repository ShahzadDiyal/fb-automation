/**
 * Auto first comment text.
 *
 * User apna comment text likh sakta hai (Create Batch textarea / Settings
 * default / import comment_text column) — wohi comment sab posts par
 * lagega. Khaali ho to neeche wala default message lagega.
 *
 * Placeholders (har post par bhar jate hain):
 *   {whatsapp}  -> https://wa.me/<number> (set kiya hua number, warna default)
 *   {messenger} -> https://m.me/<pageId>
 *   {page}      -> Page ka naam
 *   {location}  -> post ki location
 */

/** Default WhatsApp number (+44 7529 661726) jab koi phone set na ho. */
export const DEFAULT_WHATSAPP_DIGITS = "447529661726";

/** Default comment: attractive short message + WhatsApp + Messenger link. */
export const DEFAULT_COMMENT_TEXT =
  "🛋️ Pasand aaya? Abhi order karein, Free UK Delivery + Cash on Delivery, " +
  "pehle check karein phir pay karein! " +
  `📲 WhatsApp: https://wa.me/${DEFAULT_WHATSAPP_DIGITS} · Messenger: {messenger}`;

/**
 * Line breaks mehfooz rakhein: Windows wale \r\n (aur purane \r) ko \n
 * bana dein, lekin andar ki blank lines / spacing bilkul na chhedein.
 * Facebook comment mein har line alag dikhni chahiye, merge nahi.
 */
export function normalizeCommentText(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

export interface CommentContext {
  pageId: string;
  pageName?: string;
  locationName?: string;
  whatsapp?: string;
}

/**
 * Comment text tayyar karein: user ka likha hua text ho to wohi,
 * khaali ho to default message. Placeholders har post ke hisaab se
 * bhar jate hain.
 */
export function renderCommentText(
  template: string | null | undefined,
  ctx: CommentContext
): string {
  const digits =
    (ctx.whatsapp ?? "").replace(/[^\d]/g, "") || DEFAULT_WHATSAPP_DIGITS;
  // Sirf shuru/aakhir ki khaali jagah hate, andar ki lines/blank lines nahi.
  let text = normalizeCommentText(template ?? "").trim() || DEFAULT_COMMENT_TEXT;
  // Default text bilkul waisa hi ho aur number set kiya gaya ho to
  // WhatsApp link usi number ka lagega, default number ka nahi.
  if (text === DEFAULT_COMMENT_TEXT && digits !== DEFAULT_WHATSAPP_DIGITS) {
    text = text.replace(
      `https://wa.me/${DEFAULT_WHATSAPP_DIGITS}`,
      `https://wa.me/${digits}`
    );
  }
  return text
    .replaceAll("{whatsapp}", `https://wa.me/${digits}`)
    .replaceAll("{messenger}", `https://m.me/${ctx.pageId}`)
    .replaceAll("{page}", ctx.pageName ?? "")
    .replaceAll("{location}", ctx.locationName ?? "");
}

/** Ek post par zyada se zyada kitne comments (spam/rate-limit hifazat). */
export const MAX_COMMENTS_PER_POST = 10;
/** Har ek comment ki zyada se zyada lambai. */
export const MAX_COMMENT_CHARS = 2000;
/** Import/settings single-text mein comments alag karne wali line. */
export const COMMENT_SEPARATOR = "---";

/**
 * Single text ko multiple comments mein baantein: sirf woh line separator
 * hai jis par akeli "---" ho. Har comment ke andar ki line breaks aur
 * blank lines bilkul mehfooz rehti hain — merge kabhi nahi hotin.
 * Sirf har comment ke shuru/aakhir ki khaali jagah trim hoti hai.
 */
export function splitCommentTexts(
  text: string | null | undefined
): string[] {
  if (!text) return [];
  return normalizeCommentText(text)
    .split(/^[ \t]*---[ \t]*$/m)
    .map((part) => part.trim().slice(0, MAX_COMMENT_CHARS))
    .filter(Boolean)
    .slice(0, MAX_COMMENTS_PER_POST);
}

/**
 * String ya string[] dono ko saaf comment list banayein. Array ke har
 * item ke andar bhi "---" separator chal sakta hai (import/settings se
 * aaya hua single text bhi isi raaste se guzarta hai).
 */
export function normalizeCommentTexts(
  input: string | string[] | null | undefined
): string[] {
  if (!input) return [];
  const parts = Array.isArray(input) ? input : [input];
  const out: string[] = [];
  for (const part of parts) {
    if (typeof part !== "string") continue;
    out.push(...splitCommentTexts(part));
    if (out.length >= MAX_COMMENTS_PER_POST) break;
  }
  return out.slice(0, MAX_COMMENTS_PER_POST);
}

/** Pehla candidate jis mein asal comment ho, wohi list use hogi. */
export function resolveCommentTexts(
  ...candidates: (string | string[] | null | undefined)[]
): string[] {
  for (const candidate of candidates) {
    const texts = normalizeCommentTexts(candidate);
    if (texts.length) return texts;
  }
  return [];
}

/** Back-compat single-text roop (purana commentText field). */
export function joinCommentTexts(texts: string[]): string {
  return normalizeCommentTexts(texts).join(`\n${COMMENT_SEPARATOR}\n`);
}

/**
 * Saare comments publish ke liye tayyar karein, tartib wohi jo user ne
 * di. Koi comment na ho to built-in default ek comment lagega.
 * Har comment mein placeholders alag se bharte hain aur line breaks
 * har haal mein mehfooz rehte hain.
 */
export function renderCommentTexts(
  templates: string | string[] | null | undefined,
  ctx: CommentContext
): string[] {
  const texts = normalizeCommentTexts(templates);
  if (!texts.length) return [renderCommentText("", ctx)];
  return texts.map((text) => renderCommentText(text, ctx));
}
