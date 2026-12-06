"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  Badge, Card, Empty, Shimmer, api, btnDanger, btnGhost, btnPrimary,
  fmtDateTime, statusTone, usePolling,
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
  const urlError = params.get("error");

  async function sync(id: string) {
    setBusy(id);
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
      setBusy(null);
    }
  }

  async function disconnect(account: AccountRow) {
    if (!confirm(`Disconnect "${account.name}"? Its Pages will be removed from this app. Posted history stays.`)) return;
    setBusy(account.id);
    try {
      await api(`/api/accounts?id=${encodeURIComponent(account.id)}`, { method: "DELETE" });
      reload();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Disconnect failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold lg:hidden">Facebook Accounts</h1>
          <p className="text-sm text-slate-500">
            Har ID sirf ek dafa connect karein. Password kabhi save nahi hota — sirf
            encrypted token software mein save ho jata hai, is liye connect ke baad
            browser se Facebook logout kar sakte hain, posting chalti rahe gi.
            Doosri ID ke liye dobara Connect dabayein: Facebook login dobara maangega,
            us ID se login kar lein. Chahein to alag Chrome profile ya incognito
            window bhi use kar sakte hain.
          </p>
        </div>
        {data?.appConfigured ? (
          <a href="/api/auth/facebook" className={btnPrimary}>+ Connect Facebook ID</a>
        ) : (
          <Link href="/settings" className={btnPrimary}>Enter App ID / Secret first</Link>
        )}
      </div>

      {data && !data.appConfigured && (
        <div className="rounded-xl border border-blue-300 bg-blue-50 p-5 text-sm text-blue-950">
          <p className="text-base font-semibold">Pehle Meta keys lagayein — phir ID connect hoga</p>
          <p className="mt-1">
            Software complete hai, sirf aapki apni Meta App ID aur App Secret chahiye.
            Keys khud lene ke exact steps project ki <code>SETUP-KEYS.md</code> file mein
            Roman Urdu mein likhe hain (developers.facebook.com → Create App → Facebook
            Login → redirect URI → App settings → Basic se App ID / App Secret).
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5">
            <li>developers.facebook.com par app banayein aur keys lein (<code>SETUP-KEYS.md</code> follow karein).</li>
            <li>Keys yahan lagayein: <Link href="/settings" className="font-medium underline">Settings page</Link> par paste karke Save karein — ya <code>.env.local</code> mein <code>META_APP_ID</code> / <code>META_APP_SECRET</code> likh kar server restart karein.</li>
            <li>Phir is page par <strong>Connect Facebook ID</strong> ka button aa jayega; har ID aik dafa login karke connect karein.</li>
          </ol>
          <div className="mt-4">
            <Link href="/settings" className={btnPrimary}>Settings mein keys lagayein →</Link>
          </div>
        </div>
      )}

      {connected && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
          Connected <strong>{connected}</strong> — {params.get("pages") ?? "0"} Page(s) synced.
          Next: check <Link href="/pages" className="font-medium underline">Pages</Link> defaults,
          upload images, then create a batch.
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
          <strong>Security warning:</strong> ENCRYPTION_KEY is not set (dev-only key in use). See README.
        </div>
      )}

      <Card title={`Connected IDs (${data?.accounts.length ?? 0})`}>
        {error ? (
          <p className="text-red-700">{error}</p>
        ) : !data ? (
          <Shimmer />
        ) : data.accounts.length === 0 ? (
          <Empty
            title="No Facebook ID connected yet"
            hint={
              data.appConfigured
                ? "Click “Connect Facebook ID”, log in, and allow the Page permissions. Its Pages will appear automatically."
                : "First add your Meta App ID and App Secret in Settings."
            }
          />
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
                        <button className={btnGhost} disabled={busy === a.id} onClick={() => sync(a.id)}>
                          {busy === a.id ? "Syncing…" : "Sync Pages"}
                        </button>
                        <a className={btnGhost} href="/api/auth/facebook">Reconnect</a>
                        <button className={btnDanger} disabled={busy === a.id} onClick={() => disconnect(a)}>
                          Disconnect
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

      <Card title="How connecting works">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
          <li>Click Connect, log in to that Facebook ID, allow <code>pages_show_list</code>, <code>pages_read_engagement</code>, <code>pages_manage_posts</code>, <code>pages_messaging</code>, <code>pages_manage_engagement</code> (har post par message comment ke liye), <code>business_management</code> (needed for Pages inside a business portfolio). On the Page-picker step, tick every Page.</li>
          <li>The app exchanges the login for a long-lived token (~60 days) and fetches every Page that ID manages, each with its own Page token. Tokens are encrypted before saving.</li>
          <li>Doosri ID ke liye dobara Connect dabayein — Facebook login dobara maangega (reauthenticate), us ID se login kar lein, pehli ID logout karne ki zaroorat nahi. Token software mein save ho jata hai, connect ke baad browser se Facebook logout kar sakte hain, posting chalti rahe gi. Alag Chrome profile ya incognito window bhi chalega.</li>
          <li>When a token expires or Facebook checkpoints the ID, status changes to “needs reconnect” — click Reconnect and log in again.</li>
        </ol>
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
