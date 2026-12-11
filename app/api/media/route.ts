import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { addMediaImages } from "@/lib/media";
import { readStore, updateStore, UPLOADS_DIR } from "@/lib/store";
import { dbEnabled, deleteFileBytes } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = readStore();
  return NextResponse.json({ media: store.media });
}

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const tag = String(form.get("tag") ?? "general").trim() || "general";
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (!files.length) {
    return NextResponse.json({ error: "No image files received" }, { status: 400 });
  }
  const incoming = await Promise.all(
    files.map(async (file) => ({
      name: file.name,
      mime: file.type,
      bytes: Buffer.from(await file.arrayBuffer()),
      tag,
    }))
  );
  const result = await addMediaImages(incoming, `tag: ${tag}`);
  return NextResponse.json(result);
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { id?: string; tag?: string };
  if (!body.id || typeof body.tag !== "string") {
    return NextResponse.json({ error: "Missing id or tag" }, { status: 400 });
  }
  await updateStore((store) => {
    const item = store.media.find((m) => m.id === body.id);
    if (item) item.tag = body.tag!.trim() || "general";
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing media id" }, { status: 400 });
  const removed = await updateStore((store) => {
    const item = store.media.find((m) => m.id === id);
    if (!item) return null;
    store.media = store.media.filter((m) => m.id !== id);
    return item;
  });
  if (!removed) return NextResponse.json({ error: "Image not found" }, { status: 404 });
  try {
    fs.unlinkSync(path.join(UPLOADS_DIR, removed.filename));
  } catch {
    /* file already gone */
  }
  if (dbEnabled()) await deleteFileBytes(removed.filename).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
