"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/accounts", label: "Facebook Accounts" },
  { href: "/pages", label: "Pages" },
  { href: "/media", label: "Media Library" },
  { href: "/batch", label: "Create Batch" },
  { href: "/import", label: "Import" },
  { href: "/queue", label: "Queue" },
  { href: "/history", label: "History / Logs" },
  { href: "/settings", label: "Settings" },
];

export default function Nav() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-lg font-bold text-white">
            f
          </span>
          <span className="leading-tight">
            <span className="block font-semibold">FB Page Poster</span>
            <span className="block text-xs text-slate-500">Official Graph API · Pages only</span>
          </span>
        </Link>
        <nav className="flex flex-wrap gap-1">
          {LINKS.map((l) => {
            const active =
              l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-xl px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-brand-soft text-brand-dark"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
