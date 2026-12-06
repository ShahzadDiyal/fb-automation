export interface VerificationRow {
  locationAttached: string | null;
  ctaAttached: string | null;
  checkedAt: string;
  error: string | null;
}

const CTA_LABEL: Record<string, string> = {
  MESSAGE_PAGE: "Send message",
  WHATSAPP_MESSAGE: "WhatsApp",
  CALL_NOW: "Call now",
};

/**
 * One-line proof under a finished post, e.g.
 * "Location: Bradford United Kindom ✓ · Button: Send message ✓"
 * read back from Facebook after publishing.
 */
export default function JobVerification({
  verification,
}: {
  verification?: VerificationRow | null;
}) {
  if (!verification) return null;
  if (verification.error) {
    return (
      <p className="max-w-sm text-xs text-amber-700">
        Location/button verify nahi ho saka (post publish ho gayi hai).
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
    </p>
  );
}
