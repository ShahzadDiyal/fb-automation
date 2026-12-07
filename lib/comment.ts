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
