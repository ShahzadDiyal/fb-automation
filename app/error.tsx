"use client";

import { useEffect } from "react";

/**
 * Koi client error aaye to poora app "Application error" par na atke:
 * - Redeploy ke baad purane JS chunk ka error ho to aik dafa khud
 *   reload ho jata hai (nayi files aa jati hain).
 * - Warna saaf message + reload button; server par posting is se
 *   bilkul mutasir nahi hoti, woh apni jagah chalti rehti hai.
 */
export default function ErrorPage({ error }: { error: Error }) {
  useEffect(() => {
    const msg = error?.message ?? "";
    const chunkError = /chunk|loading.*failed|dynamically imported/i.test(msg);
    if (chunkError && !sessionStorage.getItem("poster-chunk-reloaded")) {
      sessionStorage.setItem("poster-chunk-reloaded", "1");
      window.location.reload();
    }
  }, [error]);

  return (
    <div className="mx-auto max-w-md rounded-xl border border-slate-300 bg-white p-6 text-center">
      <p className="font-semibold text-slate-900">Page load mein masla aa gaya</p>
      <p className="mt-2 text-sm text-slate-600">
        Fikar na karein — server par posting chalti rahegi, ye sirf is
        screen ka masla hai. Reload dabayein, page wapas aa jayega.
      </p>
      <button
        className="mt-4 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
        onClick={() => window.location.reload()}
      >
        Reload karein
      </button>
    </div>
  );
}
