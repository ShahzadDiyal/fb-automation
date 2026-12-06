import { NextRequest, NextResponse } from "next/server";
import { encryptionKeyIsDevOnly } from "@/lib/crypto";
import { metaConfig } from "@/lib/graph";
import { addLog, readStore, updateStore } from "@/lib/store";
import { ensureWorker } from "@/lib/queue";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureWorker();
  const store = readStore();
  const { appId, appSecret } = metaConfig();
  return NextResponse.json({
    appConfigured: Boolean(appId && appSecret),
    encryptionWarning: encryptionKeyIsDevOnly(),
    accounts: store.accounts.map((a) => ({
      id: a.id,
      fbUserId: a.fbUserId,
      name: a.name,
      status: a.status,
      tokenExpiresAt: a.tokenExpiresAt,
      connectedAt: a.connectedAt,
      lastSyncAt: a.lastSyncAt,
      lastError: a.lastError,
      pageCount: store.pages.filter((p) => p.accountId === a.id).length,
    })),
  });
}

/** Disconnect: removes the account and its Pages. History/jobs are kept. */
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing account id" }, { status: 400 });
  const removed = await updateStore((store) => {
    const account = store.accounts.find((a) => a.id === id);
    if (!account) return false;
    store.accounts = store.accounts.filter((a) => a.id !== id);
    store.pages = store.pages.filter((p) => p.accountId !== id);
    addLog(store, "warn", `Disconnected Facebook ID "${account.name}" and removed its Pages.`);
    return true;
  });
  if (!removed) return NextResponse.json({ error: "Account not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
