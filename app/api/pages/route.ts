import { NextRequest, NextResponse } from "next/server";
import { readStore, updateStore } from "@/lib/store";
import type { PageDefaults } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = readStore();
  return NextResponse.json({
    accounts: store.accounts.map((a) => ({ id: a.id, name: a.name, status: a.status })),
    pages: store.pages.map((p) => ({
      id: p.id,
      accountId: p.accountId,
      name: p.name,
      category: p.category,
      pictureUrl: p.pictureUrl,
      enabled: p.enabled,
      defaults: p.defaults,
    })),
  });
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    enabled?: boolean;
    defaults?: Partial<PageDefaults>;
  };
  if (!body.id) return NextResponse.json({ error: "Missing page id" }, { status: 400 });
  const found = await updateStore((store) => {
    const page = store.pages.find((p) => p.id === body.id);
    if (!page) return false;
    if (typeof body.enabled === "boolean") page.enabled = body.enabled;
    if (body.defaults) page.defaults = { ...page.defaults, ...body.defaults };
    page.updatedAt = new Date().toISOString();
    return true;
  });
  if (!found) return NextResponse.json({ error: "Page not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
