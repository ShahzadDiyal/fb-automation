import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { newId } from "@/lib/crypto";
import { addLog, readStore, updateStore, UPLOADS_DIR } from "@/lib/store";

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
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const existingHashes = new Set(readStore().media.map((m) => m.hash));
  const added: string[] = [];
  const duplicates: string[] = [];
  const rejected: string[] = [];

  for (const file of files) {
    if (!file.type.startsWith("image/")) {
      rejected.push(`${file.name} (not an image)`);
      continue;
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const hash = crypto.createHash("sha256").update(bytes).digest("hex");
    if (existingHashes.has(hash)) {
      duplicates.push(file.name);
      continue;
    }
    existingHashes.add(hash);
    const id = newId("img");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
    const filename = `${id}-${safeName}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), bytes);
    await updateStore((store) => {
      store.media.unshift({
        id,
        filename,
        originalName: file.name,
        mime: file.type,
        size: bytes.length,
        hash,
        tag,
        createdAt: new Date().toISOString(),
      });
    });
    added.push(file.name);
  }

  if (added.length) {
    await updateStore((store) =>
      addLog(store, "info", `Uploaded ${added.length} image(s) to Media Library (tag: ${tag}).`)
    );
  }
  return NextResponse.json({ added, duplicates, rejected });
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
  return NextResponse.json({ ok: true });
}
