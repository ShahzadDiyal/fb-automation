import { NextRequest, NextResponse } from "next/server";
import { decrypt } from "@/lib/crypto";
import { readStore, updateStore } from "@/lib/store";
import { syncAccountPages } from "@/lib/sync";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id) return NextResponse.json({ error: "Missing account id" }, { status: 400 });
  const account = readStore().accounts.find((a) => a.id === id);
  if (!account) return NextResponse.json({ error: "Account not found" }, { status: 404 });
  try {
    const count = await syncAccountPages(id, decrypt(account.userTokenEnc));
    return NextResponse.json({ ok: true, pages: count });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Sync failed";
    await updateStore((store) => {
      const a = store.accounts.find((x) => x.id === id);
      if (a) {
        a.status = "needs_reconnect";
        a.lastError = message;
      }
    });
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
