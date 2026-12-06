"use client";

import { useId } from "react";

/**
 * Original FB Page Poster logo mark: stacked Pages with a send badge,
 * on a blue-to-violet gradient rounded square. No third-party logos.
 */
export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const gradId = `logo-grad-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="FB Page Poster logo"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1877f2" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${gradId})`} />
      {/* back page */}
      <rect
        x="25"
        y="11"
        width="24"
        height="33"
        rx="4"
        fill="#ffffff"
        opacity="0.35"
        transform="rotate(9 37 27)"
      />
      {/* front page */}
      <rect x="15" y="14" width="27" height="35" rx="4" fill="#ffffff" />
      <rect x="20" y="21" width="17" height="3.4" rx="1.7" fill="#2563eb" />
      <rect x="20" y="27.5" width="17" height="3.4" rx="1.7" fill="#2563eb" opacity="0.55" />
      <rect x="20" y="34" width="11" height="3.4" rx="1.7" fill="#2563eb" opacity="0.35" />
      {/* send badge */}
      <circle cx="45" cy="45" r="10.5" fill="#0f172a" stroke="#ffffff" strokeWidth="2.5" />
      <path
        d="M39.8 45.6 50.4 40.6 46.9 50.6 44.9 46.9Z"
        fill="#ffffff"
        stroke="#ffffff"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Logo({ size = 40 }: { size?: number }) {
  return (
    <span className="flex items-center gap-3">
      <LogoMark size={size} className="shrink-0 drop-shadow-sm" />
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight text-white">
          FB Page Poster
        </span>
        <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Admin Panel
        </span>
      </span>
    </span>
  );
}
