import crypto from "crypto";
import fs from "fs";
import path from "path";
import { newId } from "./crypto";
import { addLog, readStore, updateStore, UPLOADS_DIR } from "./store";
import { dbEnabled, saveFileBytes } from "./db";

/**
 * Shared Media Library ingest: used by the Media Library upload route and by
 * ZIP import (images inside the zip). Exact duplicates (same SHA-256) are
 * skipped, so re-uploading the same image never creates a second copy.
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
  const existingHashes = new Set(readStore().media.map((m) => m.hash));
  const added: string[] = [];
  const duplicates: string[] = [];
  const rejected: string[] = [];

  for (const file of files) {
    const originalName = path.basename(file.name);
    if (!file.mime.startsWith("image/")) {
      rejected.push(`${originalName} (not an image)`);
      continue;
    }
    const hash = crypto.createHash("sha256").update(file.bytes).digest("hex");
    if (existingHashes.has(hash)) {
      duplicates.push(originalName);
      continue;
    }
    existingHashes.add(hash);
    const id = newId("img");
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
    const filename = `${id}-${safeName}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), file.bytes);
    if (dbEnabled()) await saveFileBytes(filename, file.bytes);
    const tag = file.tag.trim() || "general";
    await updateStore((store) => {
      store.media.unshift({
        id,
        filename,
        originalName,
        mime: file.mime,
        size: file.bytes.length,
        hash,
        tag,
        createdAt: new Date().toISOString(),
      });
    });
    added.push(originalName);
  }

  if (added.length) {
    await updateStore((store) =>
      addLog(store, "info", `Uploaded ${added.length} image(s) to Media Library (${logLabel}).`)
    );
  }
  return { added, duplicates, rejected };
}
