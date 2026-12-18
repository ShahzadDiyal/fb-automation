"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo, { LogoMark } from "@/components/Logo";
import { LoadingLink, Spinner, waitMinVisible } from "@/components/ui";
import { getUploadState, subscribeUpload } from "@/lib/upload-manager";

/** Har page par background upload ki progress (route change par bhi). */
function UploadIndicator() {
  const [up, setUp] = useState(getUploadState());
  useEffect(() => subscribeUpload(() => setUp({ ...getUploadState() })), []);
  if (!up.active) return null;
  return (
    <span className="inline-flex items-center gap-2 rounded-xl bg-brand-soft px-3 py-1.5 text-xs font-medium text-brand">
      <Spinner className="h-3.5 w-3.5" />
      Upload {up.done}/{up.total}
    </span>
  );
}

type IconName =
  | "dashboard"
  | "accounts"
  | "pages"
  | "media"
  | "batch"
  | "import"
  | "queue"
  | "history"
  | "marketplace"
  | "settings";

const ICON_PATHS: Record<IconName, React.ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>
  ),
  accounts: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
      <path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M18.5 14.9c1.7.8 2.8 2.5 2.8 5.1" />
    </>
  ),
  pages: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4.5c3-1.8 5.5 1.4 8.5 0 2-.9 3.8-.7 5.5.3v8.4c-1.7-1-3.5-1.2-5.5-.3-3 1.4-5.5-1.8-8.5 0" />
    </>
  ),
  media: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.8" />
      <path d="m4 18 5-5 3.5 3.5L16 13l4 4" />
    </>
  ),
  batch: (
    <>
      <rect x="3" y="7" width="14" height="14" rx="2" />
      <path d="M7 7V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2" />
      <path d="M10 12v5M7.5 14.5h5" />
    </>
  ),
  import: (
    <>
      <path d="M12 16V4m0 0 4 4m-4-4L8 8" />
      <path d="M4 16v3a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-3" />
    </>
  ),
  queue: (
    <>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <circle cx="4" cy="6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  history: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 1 2.5 6" />
      <path d="M3.5 18.5v-5h5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  marketplace: (
    <>
      <path d="M4 7l1.5-3h13L20 7" />
      <path d="M4 7h16v3a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-4-3z" />
      <path d="M6 13v7h12v-7" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" />
    </>
  ),
};

function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

interface NavLink {
  href: string;
  label: string;
  icon: IconName;
}

const GROUPS: { title: string; links: NavLink[] }[] = [
  {
    title: "Overview",
    links: [{ href: "/", label: "Dashboard", icon: "dashboard" }],
  },
  {
    title: "Manage",
    links: [
      { href: "/accounts", label: "Facebook Accounts", icon: "accounts" },
      { href: "/pages", label: "Pages", icon: "pages" },
      { href: "/media", label: "Media Library", icon: "media" },
    ],
  },
  {
    title: "Posting",
    links: [
      { href: "/batch", label: "Create Batch", icon: "batch" },
      { href: "/import", label: "Import", icon: "import" },
      { href: "/queue", label: "Queue", icon: "queue" },
    ],
  },
  {
    title: "Marketplace",
    links: [{ href: "/marketplace", label: "Marketplace Listings", icon: "marketplace" }],
  },
  {
    title: "System",
    links: [
      { href: "/history", label: "History / Logs", icon: "history" },
      { href: "/settings", label: "Settings", icon: "settings" },
    ],
  },
];

const ALL_LINKS = GROUPS.flatMap((g) => g.links);

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function StatusPill({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
        dark
          ? "bg-white/10 text-slate-200 ring-1 ring-white/15"
          : "bg-brand-soft text-brand-dark ring-1 ring-brand/20"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Ready
    </span>
  );
}

/** Public pages: no admin chrome — legal pages (Meta fetches) + login. */
const PUBLIC_PATHS = ["/privacy-policy", "/data-deletion", "/login"];

function LogoutButton({ dark = false }: { dark?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function logout() {
    if (busy) return;
    setBusy(true);
    const startedAt = Date.now();
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* cookie clear best-effort; login page par bhej dein */
    }
    await waitMinVisible(startedAt);
    router.replace("/login");
    router.refresh();
  }
  return (
    <button
      type="button"
      onClick={logout}
      disabled={busy}
      className={
        dark
          ? "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200 ring-1 ring-white/15 transition hover:bg-white/20 disabled:opacity-60"
          : "inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
      }
    >
      {busy && <Spinner className="h-3.5 w-3.5" />}
      {busy ? "Logout ho raha hai…" : "Logout"}
    </button>
  );
}

export default function Nav({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  if (PUBLIC_PATHS.includes(pathname)) {
    return <>{children}</>;
  }
  const current = ALL_LINKS.find((l) => isActive(pathname, l.href)) ?? ALL_LINKS[0];

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col bg-gradient-to-b from-[#0b1a33] via-[#0e2142] to-[#0a1526] text-slate-300 shadow-xl lg:flex">
        <div className="border-b border-white/10 px-5 py-5">
          <Link href="/" aria-label="FB Page Poster home">
            <Logo size={42} />
          </Link>
        </div>

        <nav className="sidebar-scroll flex-1 overflow-y-auto px-3 py-4" aria-label="Main">
          {GROUPS.map((group) => (
            <div key={group.title} className="mb-5 last:mb-0">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {group.title}
              </p>
              <ul className="space-y-1">
                {group.links.map((l) => {
                  const active = isActive(pathname, l.href);
                  return (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        aria-current={active ? "page" : undefined}
                        className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                          active
                            ? "bg-gradient-to-r from-brand to-[#6d4bd8] text-white shadow-lg shadow-brand/25"
                            : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                        }`}
                      >
                        <Icon
                          name={l.icon}
                          className={`h-5 w-5 shrink-0 ${active ? "text-white" : "text-slate-400 group-hover:text-slate-200"}`}
                        />
                        <span className="truncate">{l.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.06] px-3 py-3 ring-1 ring-white/10">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-[#7c3aed] text-xs font-bold text-white">
              AD
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-medium text-white">Admin</span>
            </span>
            <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-emerald-400" title="Ready" />
          </div>
        </div>
      </aside>

      {/* Mobile / tablet top bar */}
      <header className="sticky top-0 z-30 bg-[#0b1a33] text-white shadow-md lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5" aria-label="FB Page Poster home">
            <LogoMark size={34} />
            <span className="leading-tight">
              <span className="block text-sm font-semibold">FB Page Poster</span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Admin Panel
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <StatusPill dark />
            <LogoutButton dark />
          </div>
        </div>
        <nav className="sidebar-scroll flex gap-1 overflow-x-auto px-3 pb-3" aria-label="Main">
          {ALL_LINKS.map((l) => {
            const active = isActive(pathname, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-medium transition ${
                  active ? "bg-brand text-white" : "bg-white/[0.07] text-slate-300 hover:text-white"
                }`}
              >
                <Icon name={l.icon} className="h-4 w-4" />
                {l.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Content column */}
      <div className="flex min-h-screen flex-col lg:pl-[248px]">
        <div className="sticky top-0 z-20 hidden items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-6 py-3.5 backdrop-blur lg:flex">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold leading-tight text-ink">
              {current.label}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <UploadIndicator />
            <StatusPill />
            <LogoutButton />
            <LoadingLink
              href="/batch"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-dark"
              loadingText="Create Batch khul raha hai…"
            >
              + Create Batch
            </LoadingLink>
          </div>
        </div>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 sm:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
