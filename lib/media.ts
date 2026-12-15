import crypto from "crypto";
import fs from "fs";
import path from "path";
import { newId } from "./crypto";
import { addLog, updateStore, UPLOADS_DIR } from "./store";
import { dbEnabled, saveFileBytes } from "./db";

/**
 * Shared Media Library ingest: used by the Media Library upload route and by
 * ZIP import (images inside the zip). Duplicates bhi upload ho jati
 * hain (user ki marzi) — posting ke waqt pehli image content ke hisaab
 * se unique rakhi jati hai, is liye duplicate copies masla nahi karti.
 */

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
  ".avif": "image/avif",
};

export function imageMimeForName(name: string): string | null {
  return MIME_BY_EXT[path.extname(name).toLowerCase()] ?? null;
}

export interface IncomingImage {
  name: string; // original filename (basename is stored as originalName)
  mime: string;
  bytes: Buffer;
  tag: string;
}

export interface AddMediaResult {
  added: string[];
  duplicates: string[];
  rejected: string[];
}

export async function addMediaImages(
  files: IncomingImage[],
  logLabel: string
): Promise<AddMediaResult> {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const added: string[] = [];
  const duplicates: string[] = []; // ab istemal nahi hota, API shape ke liye rakha hai
  const rejected: string[] = [];

  const prepared: {
    id: string;
    filename: string;
    originalName: string;
    mime: string;
    size: number;
    hash: string;
    tag: string;
    createdAt: string;
  }[] = [];

  for (const file of files) {
    const originalName = path.basename(file.name);
    if (!file.mime.startsWith("image/")) {
      rejected.push(`${originalName} (not an image)`);
      continue;
    }
    const hash = crypto.createHash("sha256").update(file.bytes).digest("hex");
    const id = newId("img");
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
    const filename = `${id}-${safeName}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), file.bytes);
    if (dbEnabled()) await saveFileBytes(filename, file.bytes);
    prepared.push({
      id,
      filename,
      originalName,
      mime: file.mime,
      size: file.bytes.length,
      hash,
      tag: file.tag.trim() || "general",
      createdAt: new Date().toISOString(),
    });
    added.push(originalName);
  }

  // Store aik hi dafa update hota hai (har image par alag save se
  // hosted MySQL par poora store bar bar likha jata tha).
  if (prepared.length) {
    await updateStore((store) => {
      store.media.unshift(...prepared);
      addLog(store, "info", `Uploaded ${prepared.length} image(s) to Media Library (${logLabel}).`);
    });
  }
  return { added, duplicates, rejected };
}
