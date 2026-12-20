"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Shimmer({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="shimmer h-16 w-full" />
      ))}
    </div>
  );
}

/** Chhota spinner jo button ke andar chalta hai jab action chal raha ho. */
export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z" />
    </svg>
  );
}

/**
 * Button loading state: ek waqt mein ek action, double click rukta hai.
 * busy = chal rahe action ki key (maslan "sync-<id>"), null = khaali.
 */
/** Spinner kam az kam itni dair dikhe, warna fast action par nazar hi nahi aata. */
export const MIN_BUSY_MS = 700;
export async function waitMinVisible(startedAt: number): Promise<void> {
  const left = MIN_BUSY_MS - (Date.now() - startedAt);
  if (left > 0) await new Promise((r) => setTimeout(r, left));
}

export function useBusy() {
  const [busy, setBusy] = useState<string | null>(null);
  const guard = useRef(false);
  async function run<T>(key: string, fn: () => Promise<T> | T): Promise<T | undefined> {
    if (guard.current) return undefined;
    guard.current = true;
    setBusy(key);
    const startedAt = Date.now();
    try {
      return await fn();
    } finally {
      await waitMinVisible(startedAt);
      guard.current = false;
      setBusy(null);
    }
  }
  return { busy, setBusy, run, isBusy: (key: string) => busy === key };
}

/** Link-button: click par andar spinner, navigation tak disabled jaisa. */
export function LoadingLink({
  href, className, children, loadingText, download,
}: {
  href: string; className?: string; children: React.ReactNode; loadingText?: string; download?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const pathname = usePathname();
  // Client-side navigation: plain <a> poora page reload karta tha jis
  // se background upload marr jata tha. Route badalte hi spinner band.
  useEffect(() => {
    setLoading(false);
  }, [pathname]);
  if (download) {
    return (
      <a href={href} className={className} aria-disabled={loading} download
        onClick={(e) => {
          if (loading) { e.preventDefault(); return; }
          setLoading(true);
          setTimeout(() => setLoading(false), MIN_BUSY_MS);
        }}>
        {loading && <Spinner />}
        {loading ? (loadingText ?? "Khul raha hai…") : children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} aria-disabled={loading}
      onClick={(e) => {
        if (loading) { e.preventDefault(); return; }
        setLoading(true);
      }}>
      {loading && <Spinner />}
      {loading ? (loadingText ?? "Khul raha hai…") : children}
    </Link>
  );
}

export function Card({
  title,
  children,
  action,
}: {
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-card ring-1 ring-white/60">
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          {title && (
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <span className="h-4 w-1 rounded-full bg-gradient-to-b from-brand to-[#7c3aed]" />
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-5 py-10 text-center">
      <p className="font-medium text-slate-700">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{hint}</p>}
    </div>
  );
}

export function Badge({ tone, children }: { tone: string; children: React.ReactNode }) {
  const tones: Record<string, string> = {
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    red: "bg-red-50 text-red-700 ring-red-200",
    amber: "bg-amber-50 text-amber-700 ring-amber-200",
    blue: "bg-brand-soft text-brand-dark ring-brand/20",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
  };
  const dots: Record<string, string> = {
    green: "bg-emerald-500",
    red: "bg-red-500",
    amber: "bg-amber-500",
    blue: "bg-brand",
    slate: "bg-slate-400",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${tones[tone] ?? tones.slate}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dots[tone] ?? dots.slate}`} />
      {children}
    </span>
  );
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-[#5b5bd6] px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand/30 transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-700 shadow-sm transition hover:border-red-300 hover:bg-red-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
export const inputCls =
  "w-full rounded-xl border border-slate-300 bg-slate-50/80 px-3.5 py-2.5 text-sm shadow-inner transition placeholder:text-slate-400 hover:border-slate-400 focus:bg-white";
export const labelCls = "mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500";

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof json.error === "string" ? json.error : `Request failed (${res.status})`);
  }
  return json as T;
}

export function usePolling<T>(url: string, intervalMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    // Aik dafa fail ho (masalan server restart par 503) to 2 second baad
    // khud dobara try — user ko refresh na karna pade.
    api<T>(url)
      .catch(
        () =>
          new Promise<T>((resolve, reject) =>
            setTimeout(() => api<T>(url).then(resolve, reject), 2000)
          )
      )
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e) => alive && setError(e instanceof Error ? e.message : "Failed to load"));
    return () => {
      alive = false;
    };
  }, [url, tick]);

  useEffect(() => {
    if (!intervalMs) return;
    const t = setInterval(() => setTick((x) => x + 1), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);

  return { data, error, reload: () => setTick((x) => x + 1) };
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function statusTone(status: string): string {
  switch (status) {
    case "done":
    case "completed":
    case "connected":
      return "green";
    case "failed":
    case "needs_reconnect":
    case "error":
      return "red";
    case "running":
    case "queued":
      return "blue";
    case "ready":
    case "paused":
    case "partial":
    case "pending":
      return "amber";
    default:
      return "slate";
  }
}
