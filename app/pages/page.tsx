"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Badge, Card, Empty, Shimmer, api, btnGhost, inputCls, labelCls, statusTone, usePolling,
} from "@/components/ui";
import PlaceSearch from "@/components/PlaceSearch";

interface PageRow {
  id: string;
  accountId: string;
  name: string;
  category: string | null;
  pictureUrl: string | null;
  enabled: boolean;
  defaults: { locationName: string; placeId: string; whatsapp: string; captionTemplate: string };
}
interface PagesData {
  accounts: { id: string; name: string; status: string }[];
  pages: PageRow[];
}

export default function PagesPage() {
  const { data, error, reload } = usePolling<PagesData>("/api/pages");
  const [drafts, setDrafts] = useState<Record<string, PageRow["defaults"]>>({});
  const [savedId, setSavedId] = useState<string | null>(null);

  useEffect(() => {
    if (data) {
      setDrafts(Object.fromEntries(data.pages.map((p) => [p.id, { ...p.defaults }])));
    }
  }, [data]);

  async function toggle(page: PageRow) {
    await api("/api/pages", {
      method: "PATCH",
      body: JSON.stringify({ id: page.id, enabled: !page.enabled }),
    });
    reload();
  }

  async function saveDefaults(page: PageRow) {
    await api("/api/pages", {
      method: "PATCH",
      body: JSON.stringify({ id: page.id, defaults: drafts[page.id] }),
    });
    setSavedId(page.id);
    setTimeout(() => setSavedId(null), 2000);
    reload();
  }

  if (error) return <p className="text-red-700">{error}</p>;
  if (!data) return <Shimmer rows={4} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold lg:hidden">Pages</h1>
        <p className="text-sm text-slate-500">
          Every Page fetched from your connected IDs, grouped by ID. Enable the Pages you post to
          and set per-Page defaults (location, WhatsApp, caption template) used in batches.
        </p>
      </div>

      {data.pages.length === 0 ? (
        <Card>
          <Empty
            title="No Pages yet"
            hint="Connect a Facebook ID first — its Pages are fetched automatically."
          />
          <div className="mt-4 text-center">
            <Link href="/accounts" className="text-sm font-medium text-brand hover:underline">
              Go to Facebook Accounts →
            </Link>
          </div>
        </Card>
      ) : (
        data.accounts.map((account) => {
          const pages = data.pages.filter((p) => p.accountId === account.id);
          if (!pages.length) return null;
          return (
            <Card
              key={account.id}
              title={`${account.name} — ${pages.length} Page(s)`}
              action={<Badge tone={statusTone(account.status)}>{account.status.replace(/_/g, " ")}</Badge>}
            >
              <div className="space-y-4">
                {pages.map((page) => {
                  const d = drafts[page.id] ?? page.defaults;
                  const set = (patch: Partial<PageRow["defaults"]>) =>
                    setDrafts((prev) => ({ ...prev, [page.id]: { ...d, ...patch } }));
                  return (
                    <div key={page.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center gap-3">
                        {page.pictureUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={page.pictureUrl} alt="" className="h-11 w-11 rounded-xl object-cover" />
                        ) : (
                          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft font-semibold text-brand-dark">
                            {page.name.slice(0, 1)}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{page.name}</p>
                          <p className="text-xs text-slate-400">
                            Page ID {page.id}{page.category ? ` · ${page.category}` : ""}
                          </p>
                        </div>
                        <label className="flex cursor-pointer items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={page.enabled}
                            onChange={() => toggle(page)}
                            className="h-4 w-4 accent-[#1877f2]"
                          />
                          Enabled for posting
                        </label>
                      </div>

                      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                        <div>
                          <label className={labelCls}>Default location name</label>
                          <input className={inputCls} value={d.locationName} placeholder="Camden Town, London"
                            onChange={(e) => set({ locationName: e.target.value })} />
                        </div>
                        <div>
                          <label className={labelCls}>Facebook Place ID (for tag)</label>
                          <input className={inputCls} value={d.placeId} placeholder="Numeric Place/Page ID"
                            onChange={(e) => set({ placeId: e.target.value })} />
                        </div>
                        <div>
                          <label className={labelCls}>WhatsApp / call number</label>
                          <input className={inputCls} value={d.whatsapp} placeholder="+44 7529 661726"
                            onChange={(e) => set({ whatsapp: e.target.value })} />
                        </div>
                        <div>
                          <label className={labelCls}>Default caption template</label>
                          <input className={inputCls} value={d.captionTemplate} placeholder="Use {location} {page}"
                            onChange={(e) => set({ captionTemplate: e.target.value })} />
                        </div>
                      </div>
                      <div className="mt-3">
                        <PlaceSearch
                          initialQuery={d.locationName}
                          onPick={(place) => set({ locationName: place.name, placeId: place.id })}
                        />
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <button className={btnGhost} onClick={() => saveDefaults(page)}>Save defaults</button>
                        {savedId === page.id && <span className="text-sm text-emerald-700">Saved ✓</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          );
        })
      )}

      <p className="text-sm text-slate-500">
        Location tag note: Facebook only accepts a numeric Place ID for the tag, not free text — use "Search Place ID" above to find it, then Save defaults.
        The name is used in captions via <code>{"{location}"}</code>. Save reusable locations in{" "}
        <Link href="/settings" className="text-brand hover:underline">Settings</Link>.
      </p>
    </div>
  );
}
