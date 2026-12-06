/** Post gap helpers — gap is always in SECONDS, chosen by the user. */

export const GAP_PRESETS = [0, 10, 20, 30, 60, 120, 300] as const;
export const DEFAULT_GAP_SECONDS = 20;
export const MAX_GAP_SECONDS = 86_400; // 24 hours

export function clampGapSeconds(value: unknown, fallback = DEFAULT_GAP_SECONDS): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(MAX_GAP_SECONDS, Math.round(n)));
}

/** "0 sec (no gap)", "10 sec", "60 sec (1 min)", "300 sec (5 min)", "3661 sec (1 hr 1 min)" */
export function formatGap(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s === 0) return "0 sec (no gap)";
  if (s < 60) return `${s} sec`;
  const hours = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const parts = [
    hours ? `${hours} hr` : "",
    mins ? `${mins} min` : "",
    secs ? `${secs} sec` : "",
  ].filter(Boolean);
  return `${s} sec (${parts.join(" ")})`;
}
