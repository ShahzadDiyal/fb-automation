"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  Badge, Card, Empty, Shimmer, Spinner, api, btnDanger, btnGhost, btnPrimary,
  fmtDateTime, statusTone, usePolling, waitMinVisible,
} from "@/components/ui";

interface AccountRow {
  id: string;
  fbUserId: string;
  name: string;
  status: string;
  tokenExpiresAt: string | null;
  connectedAt: string;
  lastSyncAt: string | null;
  lastError: string | null;
  pageCount: number;
}
interface AccountsData {
  appConfigured: boolean;
  encryptionWarning: boolean;
  accounts: AccountRow[];
}

function AccountsInner() {
  const params = useSearchParams();
  const { data, error, reload } = usePolling<AccountsData>("/api/accounts");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const connected = params.get("connected");
  const reconnected = params.get("reconnected") === "1";
  const urlError = params.get("error");

  async function sync(id: string) {
    setBusy(`sync-${id}`);
    const startedAt = Date.now();
    setNotice(null);
    try {
      const r = await api<{ pages: number }>("/api/accounts/sync", {
        method: "POST",
        body: JSON.stringify({ id }),
      });
      setNotice(`Synced ${r.pages} Page(s).`);
      reload();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Sync failed");
      reload();
    } finally {
      await waitMinVisible(startedAt);
      setBusy(null);
    }
  }

  async function disconnect(account: AccountRow) {
    if (!confirm(`Disconnect "${account.name}"? Its Pages will be removed from this app. Posted history stays.`)) return;
    setBusy(`disconnect-${account.id}`);
    const startedAt = Date.now();
    try {
      await api(`/api/accounts?id=${encodeURIComponent(account.id)}`, { method: "DELETE" });
      reload();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Disconnect failed");
    } finally {
      await waitMinVisible(startedAt);
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold lg:hidden">Facebook Accounts</h1>
        </div>
        {data?.appConfigured ? (
          <a href="/api/auth/facebook" className={btnPrimary}
            aria-disabled={busy === "connect"}
            onClick={(e) => { if (busy) e.preventDefault(); else setBusy("connect"); }}>
            {busy === "connect" && <Spinner />}
            {busy === "connect" ? "Facebook khul raha hai…" : "+ Connect Facebook ID"}
          </a>
        ) : (
          <Link href="/settings" className={btnPrimary}>Enter App ID / Secret first</Link>
        )}
      </div>

      {data && !data.appConfigured && (
        <div className="rounded-xl border border-blue-300 bg-blue-50 p-5 text-sm text-blue-950">
          <p className="text-base font-semibold">Meta App ID / Secret chahiye</p>
          <div className="mt-4">
            <Link href="/settings" className={btnPrimary}>Settings mein keys lagayein →</Link>
          </div>
        </div>
      )}

      {connected && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
          Connected <strong>{connected}</strong> — {params.get("pages") ?? "0"} Page(s) synced.
          {reconnected && (
            <span className="mt-1 block">
              Ye ID pehle se connected thi, sirf refresh hui hai — koi ID replace nahi hui.
              Dusri ID add karne ke liye pehle Facebook se <strong>logout</strong> karke dusri ID
              login karein, ya <strong>Incognito / alag Chrome profile</strong> se connect karein.
              Same browser me Facebook wohi pehli ID dobara connect kar deta hai.
            </span>
          )}
        </div>
      )}

      {data && data.accounts.length > 0 && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
          <strong>Dusri ID add karni hai?</strong> Pehle Facebook se logout karke dusri ID login
          karein (ya Incognito / alag Chrome profile use karein), phir{" "}
          <strong>+ Connect Facebook ID</strong> dabayein. Saari IDs aur unke saare Pages aik saath
          rahenge, aur Create Batch me sab Pages par aik saath post ho sakegi.
        </div>
      )}
      {urlError && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">{urlError}</div>
      )}
      {notice && (
        <div className="rounded-xl border border-slate-300 bg-white p-4 text-sm">{notice}</div>
      )}
      {data?.encryptionWarning && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <strong>Security warning:</strong> ENCRYPTION_KEY set nahi hai.
        </div>
      )}

      <Card title={`Connected IDs (${data?.accounts.length ?? 0})`}>
        {error ? (
          <p className="text-red-700">{error}</p>
        ) : !data ? (
          <Shimmer />
        ) : data.accounts.length === 0 ? (
          <Empty
            title="No Facebook ID connected yet"/>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Pages</th>
                  <th className="py-2 pr-3">Token expires</th>
                  <th className="py-2 pr-3">Last sync</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.accounts.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100 align-top">
                    <td className="py-3 pr-3">
                      <p className="font-medium">{a.name}</p>
                      <p className="text-xs text-slate-400">FB user {a.fbUserId}</p>
                      {a.lastError && <p className="mt-1 max-w-xs text-xs text-red-700">{a.lastError}</p>}
                    </td>
                    <td className="py-3 pr-3"><Badge tone={statusTone(a.status)}>{a.status.replace(/_/g, " ")}</Badge></td>
                    <td className="py-3 pr-3">{a.pageCount}</td>
                    <td className="py-3 pr-3">{fmtDateTime(a.tokenExpiresAt)}</td>
                    <td className="py-3 pr-3">{fmtDateTime(a.lastSyncAt)}</td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        <button className={btnGhost} disabled={busy !== null} onClick={() => sync(a.id)}>
                          {busy === `sync-${a.id}` && <Spinner className="h-3.5 w-3.5" />}
                          {busy === `sync-${a.id}` ? "Syncing…" : "Sync Pages"}
                        </button>
                        <a className={btnGhost} href="/api/auth/facebook"
                          aria-disabled={busy !== null}
                          onClick={(e) => { if (busy) e.preventDefault(); else setBusy(`reconnect-${a.id}`); }}>
                          {busy === `reconnect-${a.id}` && <Spinner className="h-3.5 w-3.5" />}
                          {busy === `reconnect-${a.id}` ? "Facebook khul raha hai…" : "Reconnect"}
                        </a>
                        <button className={btnDanger} disabled={busy !== null} onClick={() => disconnect(a)}>
                          {busy === `disconnect-${a.id}` && <Spinner className="h-3.5 w-3.5" />}
                          {busy === `disconnect-${a.id}` ? "Disconnecting…" : "Disconnect"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function AccountsPage() {
  return (
    <Suspense fallback={<Shimmer />}>
      <AccountsInner />
    </Suspense>
  );
}
