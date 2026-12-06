"use client";

import Link from "next/link";
import { Badge, Card, Empty, Shimmer, btnPrimary, fmtDateTime, usePolling } from "@/components/ui";

interface DashboardData {
  appConfigured: boolean;
  encryptionWarning: boolean;
  accounts: number;
  accountsNeedingReconnect: number;
  pages: number;
  enabledPages: number;
  media: number;
  queued: number;
  running: number;
  doneToday: number;
  failedToday: number;
  logs: { id: string; ts: string; level: string; message: string }[];
}

export default function DashboardPage() {
  const { data, error } = usePolling<DashboardData>("/api/dashboard", 10000);

  if (error) return <p className="text-red-700">{error}</p>;
  if (!data) return <Shimmer rows={4} />;

  const stats: [string, number, string][] = [
    ["Connected IDs", data.accounts, "/accounts"],
    ["Pages (enabled)", data.enabledPages, "/pages"],
    ["Images in library", data.media, "/media"],
    ["Queued posts", data.queued, "/queue"],
    ["Posting now", data.running, "/queue"],
    ["Posted today", data.doneToday, "/history"],
    ["Failed today", data.failedToday, "/history"],
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold lg:hidden">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Batch posting to Facebook Pages through the official Graph API. No browser automation.
          </p>
        </div>
        <Link href="/batch" className={btnPrimary}>+ Create Batch</Link>
      </div>

      {!data.appConfigured && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Setup needed:</strong> keys lene ke steps project ki{" "}
          <code>SETUP-KEYS.md</code> file mein hain. Meta App ID aur App Secret{" "}
          <Link href="/settings" className="font-medium underline">Settings</Link> mein lagayein,
          phir apni pehli Facebook ID connect karein{" "}
          <Link href="/accounts" className="font-medium underline">Facebook Accounts</Link>.
        </div>
      )}
      {data.encryptionWarning && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <strong>Security warning:</strong> <code>ENCRYPTION_KEY</code> is not set, so tokens are
          encrypted with a dev-only key. Set it in <code>.env.local</code> before real use
          (see README).
        </div>
      )}
      {data.accountsNeedingReconnect > 0 && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          {data.accountsNeedingReconnect} account(s) need reconnecting — token expired or
          checkpoint. Open <Link href="/accounts" className="font-medium underline">Facebook Accounts</Link> and click Reconnect.
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
        {stats.map(([label, value, href], i) => {
          const accents = [
            "from-brand to-[#5b5bd6]",
            "from-[#7c3aed] to-[#a855f7]",
            "from-[#0ea5e9] to-[#2563eb]",
            "from-[#f59e0b] to-[#f97316]",
            "from-[#06b6d4] to-[#0ea5e9]",
            "from-[#10b981] to-[#059669]",
            "from-[#ef4444] to-[#e11d48]",
          ];
          return (
            <Link
              key={label}
              href={href}
              className="group relative overflow-hidden rounded-xl border border-slate-200/70 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <span
                className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accents[i % accents.length]}`}
              />
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {label}
              </p>
              <p className="mt-1.5 text-[28px] font-semibold leading-none text-ink">{value}</p>
              <p className="mt-2 text-xs font-medium text-brand opacity-0 transition group-hover:opacity-100">
                Open →
              </p>
            </Link>
          );
        })}
      </div>

      <Card title="Recent activity">
        {data.logs.length === 0 ? (
          <Empty
            title="Nothing yet"
            hint="Connect a Facebook ID, sync its Pages, upload images, then create your first batch."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.logs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2.5 text-sm">
                <Badge tone={log.level === "error" ? "red" : log.level === "warn" ? "amber" : "blue"}>
                  {log.level}
                </Badge>
                <span className="min-w-0 flex-1 break-words">{log.message}</span>
                <span className="text-xs text-slate-400">{fmtDateTime(log.ts)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
