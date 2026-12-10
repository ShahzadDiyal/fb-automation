/**
 * Publish fallbacks: post kabhi location tag ya CTA button ki wajah se
 * fail nahi honi chahiye.
 *
 * - Place ID invalid ho (Facebook #100 "Param place must be a valid
 *   place tag ID") to ek dafa baghair location tag retry karo.
 * - CTA button reject ho (#10/#200 permission) to ek dafa baghair
 *   button retry karo.
 * - Dono maslay hon to dono hata kar teesri koshish hoti hai.
 * Jo cheez hati, us ki warning History mein jaati hai asal Facebook
 * error ke saath. Baqi errors (token, rate limit, network) waisay hi
 * fail hote hain taake asal wajah chhup na jaye.
 */

export interface PublishAttemptFlags {
  includeCta: boolean;
  includePlace: boolean;
}

export interface PublishFallbackResult {
  postId: string;
  warnings: string[];
}

/** Facebook ne place tag reject kiya? (#100 Param place ...) */
export function isPlaceTagError(message: string, code: number | null): boolean {
  if (/valid place tag|param place/i.test(message)) return true;
  return code === 100 && /\bplace\b/i.test(message);
}

/** Facebook ne CTA button reject kiya? (#10/#200 permission) */
export function isCtaError(message: string, code: number | null): boolean {
  return (
    code === 10 ||
    code === 200 ||
    /call_to_action|does not have permission|permission for this action/i.test(message)
  );
}

export const PLACE_FALLBACK_WARNING =
  "Location tag nahi laga, post baghair location publish ho gayi.";

export const CTA_FALLBACK_WARNING =
  "Send message button Facebook API se post par nahi lagta, is liye post button ke baghair publish ho gayi. " +
  "Har Page par ek dafa Send message action button on kar dein, phir har post mein select nahi karna pare ga.";

/**
 * attempt(flags) ko chalao; place/CTA error par wohi cheez hata kar
 * dobara koshish karo. Har cheez sirf ek dafa hatti hai, is liye zyada
 * se zyada 3 koshishain hoti hain.
 */
export async function runWithPublishFallbacks(
  attempt: (flags: PublishAttemptFlags) => Promise<string>,
  opts: { hasCta: boolean; hasPlace: boolean },
  errorCode: (e: unknown) => number | null
): Promise<PublishFallbackResult> {
  const warnings: string[] = [];
  let includeCta = opts.hasCta;
  let includePlace = opts.hasPlace;

  for (;;) {
    try {
      const postId = await attempt({ includeCta, includePlace });
      return { postId, warnings };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const code = errorCode(e);
      if (includePlace && isPlaceTagError(msg, code)) {
        includePlace = false;
        warnings.push(`${PLACE_FALLBACK_WARNING} Facebook error: ${msg}`);
        continue;
      }
      if (includeCta && isCtaError(msg, code)) {
        includeCta = false;
        warnings.push(`${CTA_FALLBACK_WARNING} Facebook error: ${msg}`);
        continue;
      }
      throw e;
    }
  }
}
