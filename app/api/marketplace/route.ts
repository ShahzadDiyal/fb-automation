import { NextRequest, NextResponse } from "next/server";
import { addLog, readStore, updateStore } from "@/lib/store";
import { generateMarketplaceListings, type MarketplaceProduct } from "@/lib/marketplace";
import { LOCATION_DIRECTORY } from "@/lib/locations";
import type { MarketplaceStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = readStore();
  const saved = store.settings.locations.map((l) => l.name).filter(Boolean);
  const directory = LOCATION_DIRECTORY.filter((l) => l.city.includes("United Kingdom")).map(
    (l) => l.name
  );
  return NextResponse.json({
    listings: store.marketplace,
    media: store.media.map((m) => ({ id: m.id, originalName: m.originalName, tag: m.tag })),
    locations: saved.length ? saved : directory,
    accounts: store.accounts.map((a) => ({ id: a.id, name: a.name })),
  });
}

/** Listings tayyar karein (pending). Lagana user khud Marketplace par karega. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    product?: string;
    customName?: string;
    count?: number;
    price?: number;
    imagesPerListing?: number;
    locations?: string[];
    mediaTag?: string;
    whatsapp?: string;
  };
  const product: MarketplaceProduct =
    body.product === "wardrobe" || body.product === "custom" ? body.product : "sofa";
  const price = Number(body.price);
  if (!Number.isFinite(price) || price <= 0) {
    return NextResponse.json({ error: "Price likhein (maslan 499)." }, { status: 400 });
  }

  const created = await updateStore((store) => {
    const media = body.mediaTag
      ? store.media.filter((m) => m.tag === body.mediaTag)
      : store.media;
    const listings = generateMarketplaceListings({
      product,
      customName: body.customName,
      count: Number(body.count) || 10,
      price,
      imagesPerListing: Number(body.imagesPerListing) || 4,
      locations: Array.isArray(body.locations) ? body.locations.filter(Boolean) : [],
      media,
      whatsapp: (body.whatsapp || "").trim(),
      accounts: store.accounts.map((a) => ({ id: a.id, name: a.name })),
    });
    store.marketplace = [...listings, ...store.marketplace];
    addLog(store, "info", `Marketplace: ${listings.length} listing(s) tayyar (${product}).`);
    const wanted = listings.length * (Number(body.imagesPerListing) || 4);
    const got = listings.reduce((n, l) => n + l.imageIds.length, 0);
    return { created: listings.length, imagesShort: Math.max(0, wanted - got) };
  });

  return NextResponse.json({ ok: true, ...created });
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    status?: MarketplaceStatus;
    title?: string;
    price?: number;
    description?: string;
    location?: string;
  };
  if (!body.id) return NextResponse.json({ error: "Missing listing id" }, { status: 400 });
  const updated = await updateStore((store) => {
    const item = store.marketplace.find((l) => l.id === body.id);
    if (!item) return false;
    if (body.status) {
      item.status = body.status;
      item.doneAt = body.status === "done" ? new Date().toISOString() : null;
    }
    if (typeof body.title === "string" && body.title.trim()) item.title = body.title.trim();
    if (typeof body.description === "string") item.description = body.description;
    if (typeof body.location === "string" && body.location.trim()) item.location = body.location.trim();
    if (Number.isFinite(Number(body.price)) && Number(body.price) > 0) item.price = Number(body.price);
    return true;
  });
  if (!updated) return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  const clearDone = req.nextUrl.searchParams.get("clearDone") === "1";
  await updateStore((store) => {
    if (clearDone) {
      store.marketplace = store.marketplace.filter((l) => l.status === "pending");
    } else if (id) {
      store.marketplace = store.marketplace.filter((l) => l.id !== id);
    }
  });
  return NextResponse.json({ ok: true });
}
