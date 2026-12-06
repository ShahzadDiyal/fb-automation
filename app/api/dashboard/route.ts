import { NextResponse } from "next/server";
import { encryptionKeyIsDevOnly } from "@/lib/crypto";
import { metaConfig } from "@/lib/graph";
import { ensureWorker } from "@/lib/queue";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureWorker();
  const store = readStore();
  const { appId, appSecret } = metaConfig();
  const today = new Date().toISOString().slice(0, 10);
  const isToday = (iso: string | null) => Boolean(iso && iso.slice(0, 10) === today);
  return NextResponse.json({
    appConfigured: Boolean(appId && appSecret),
    encryptionWarning: encryptionKeyIsDevOnly(),
    accounts: store.accounts.length,
    accountsNeedingReconnect: store.accounts.filter(
      (a) => a.status === "needs_reconnect"
    ).length,
    pages: store.pages.length,
    enabledPages: store.pages.filter((p) => p.enabled).length,
    media: store.media.length,
    queued: store.jobs.filter((j) => j.status === "pending").length,
    running: store.jobs.filter((j) => j.status === "running").length,
    doneToday: store.jobs.filter((j) => j.status === "done" && isToday(j.finishedAt)).length,
    failedToday: store.jobs.filter((j) => j.status === "failed" && isToday(j.finishedAt)).length,
    logs: store.logs.slice(0, 15),
  });
}
