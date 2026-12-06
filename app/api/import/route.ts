import { NextRequest, NextResponse } from "next/server";
import path from "path";
import {
  expandImport,
  parseCsv,
  parseXlsx,
  readImportZip,
} from "@/lib/import";
import { addMediaImages } from "@/lib/media";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB (zip with many images)

/**
 * Import preview: parse an uploaded .xlsx / .csv / .zip, validate every row
 * against connected Pages + Media Library, and return the expanded posts.
 * Nothing is queued or posted here. Images found inside a ZIP are added to
 * the Media Library (duplicates skipped) so rows can match them by filename
 * or folder tag. The client then sends the previewed posts to /api/batches,
 * which is the same queue path as Create Batch.
 */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Koi file nahi mili. .xlsx, .csv ya .zip upload karein." }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "File 100 MB se bari hai. Images kam karke dobara zip banayein." }, { status: 400 });
  }
  const ext = path.extname(file.name).toLowerCase();
  if (![".xlsx", ".csv", ".zip"].includes(ext)) {
    return NextResponse.json(
      {
        error:
          `"${file.name}" supported nahi hai. Sirf Excel (.xlsx), CSV (.csv) ya ZIP (.zip) chalegi. ` +
          "PDF/Word se rows reliably nahi parhi ja sakti, is liye template wali Excel sheet use karein.",
      },
      { status: 400 }
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const notes: string[] = [];
  let mediaResult: { added: string[]; duplicates: string[]; rejected: string[] } | null = null;

  try {
    let rows;
    if (ext === ".zip") {
      const zip = await readImportZip(bytes);
      notes.push(...zip.notes, `Sheet: ${zip.sheetName}`);
      if (zip.images.length) {
        mediaResult = await addMediaImages(zip.images, "zip import");
        notes.push(
          `ZIP se ${mediaResult.added.length} nayi image(s) Media Library mein add hui` +
            (mediaResult.duplicates.length
              ? `, ${mediaResult.duplicates.length} pehle se thi (duplicate skip)`
              : "") +
            "."
        );
      } else {
        notes.push("ZIP mein koi image nahi mili, sirf sheet parhi gayi hai.");
      }
      rows =
        zip.sheetExt === ".xlsx"
          ? await parseXlsx(zip.sheetBytes)
          : parseCsv(zip.sheetBytes.toString("utf8"));
    } else if (ext === ".xlsx") {
      rows = await parseXlsx(bytes);
    } else {
      rows = parseCsv(bytes.toString("utf8"));
    }

    if (!rows.length) {
      return NextResponse.json(
        {
          error:
            "Sheet mein koi data row nahi mili. Pehli row mein column naam (page_name, caption, ...) honay chahiye, us ke neeche data. Template download karke usi format mein bharein.",
        },
        { status: 400 }
      );
    }

    const store = readStore();
    const preview = expandImport(rows, {
      pages: store.pages,
      accounts: store.accounts,
      media: store.media,
      locations: store.settings.locations,
      defaultGapSeconds: store.settings.defaultGapSeconds,
    });

    return NextResponse.json({ ok: true, fileName: file.name, notes, media: mediaResult, ...preview });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json(
      { error: `File parhi nahi ja saki: ${message}` },
      { status: 400 }
    );
  }
}
