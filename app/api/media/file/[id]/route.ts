import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { readStore, UPLOADS_DIR } from "@/lib/store";
import { dbEnabled, loadFileBytes } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const item = readStore().media.find((m) => m.id === id);
  if (!item) return new NextResponse("Not found", { status: 404 });
  const filePath = path.join(UPLOADS_DIR, item.filename);
  let bytes: Buffer;
  if (fs.existsSync(filePath)) {
    bytes = fs.readFileSync(filePath);
  } else if (dbEnabled() && (bytes = (await loadFileBytes(item.filename)) as Buffer)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(filePath, bytes);
  } else {
    return new NextResponse("File missing", { status: 404 });
  }
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": item.mime,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
