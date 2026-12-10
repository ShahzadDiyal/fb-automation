export interface VerificationRow {
  locationAttached: string | null;
  ctaAttached: string | null;
  checkedAt: string;
  error: string | null;
  commentRequested?: boolean;
  commentId?: string | null;
  commentError?: string | null;
  commentIds?: (string | null)[];
  commentsPosted?: number;
  commentsTotal?: number;
}

const CTA_LABEL: Record<string, string> = {
  MESSAGE_PAGE: "Send message",
  WHATSAPP_MESSAGE: "WhatsApp",
  CALL_NOW: "Call now",
};

/**
 * One-line proof under a finished post, e.g.
 * "Location: Bradford United Kindom ✓ · Button: nahi laga ✗ · Message comment ✓"
 * read back from Facebook after publishing. The auto first comment
 * (m.me + WhatsApp links) is the per-post message entry that works via API.
 */
export default function JobVerification({
  verification,
}: {
  verification?: VerificationRow | null;
}) {
  if (!verification) return null;
  const total =
    verification.commentsTotal ?? verification.commentIds?.length ?? 1;
  const posted =
    verification.commentsPosted ??
    verification.commentIds?.filter(Boolean).length ??
    (verification.commentId ? 1 : 0);
  const comment = verification.commentRequested ? (
    <>
      {" "}· Message comments:{" "}
      {posted === total ? (
        <span className="font-medium text-emerald-700">
          {posted}/{total} lag gaye ✓
        </span>
      ) : (
        <span className="text-amber-700">
          {posted}/{total} lag gaye ✗
        </span>
      )}
    </>
  ) : null;
  if (verification.error) {
    return (
      <p className="max-w-sm text-xs text-amber-700">
        Verify nahi ho saka.
        {comment}
      </p>
    );
  }
  const loc = verification.locationAttached;
  const cta = verification.ctaAttached;
  return (
    <p className="max-w-sm text-xs text-slate-600">
      Location:{" "}
      {loc ? (
        <span className="font-medium text-emerald-700">{loc} ✓</span>
      ) : (
        <span className="text-amber-700">nahi laga ✗</span>
      )}{" "}
      · Button:{" "}
      {cta ? (
        <span className="font-medium text-emerald-700">
          {CTA_LABEL[cta] ?? cta} ✓
        </span>
      ) : (
        <span className="text-amber-700">nahi laga ✗</span>
      )}
      {comment}
    </p>
  );
}
