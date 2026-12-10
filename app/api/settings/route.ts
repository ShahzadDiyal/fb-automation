import { NextRequest, NextResponse } from "next/server";
import { encryptionKeyIsDevOnly, encrypt, newId } from "@/lib/crypto";
import { readStore, updateStore } from "@/lib/store";
import type { CaptionTemplate, SavedLocation } from "@/lib/types";
import { clampGapSeconds } from "@/lib/gap";
import { joinCommentTexts, resolveCommentTexts } from "@/lib/comment";

export const dynamic = "force-dynamic";

export async function GET() {
  const { settings } = readStore();
  return NextResponse.json({
    appId: settings.appId || process.env.META_APP_ID || "",
    hasSecret: Boolean(settings.appSecretEnc || process.env.META_APP_SECRET),
    secretFromEnv: Boolean(!settings.appSecretEnc && process.env.META_APP_SECRET),
    graphVersion: settings.graphVersion,
    defaultGapSeconds: settings.defaultGapSeconds,
    timezone: settings.timezone,
    locations: settings.locations,
    templates: settings.templates,
    defaultCommentText:
      settings.defaultCommentText ??
      joinCommentTexts(settings.defaultCommentTexts ?? []),
    defaultCommentTexts: resolveCommentTexts(
      settings.defaultCommentTexts,
      settings.defaultCommentText
    ),
    encryptionWarning: encryptionKeyIsDevOnly(),
    appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  });
}

export async function PUT(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    appId?: string;
    appSecret?: string; // blank = keep existing; never echoed back
    graphVersion?: string;
    defaultGapSeconds?: number;
    defaultGapMinutes?: number; // legacy clients
    timezone?: string;
    locations?: SavedLocation[];
    templates?: CaptionTemplate[];
    defaultCommentText?: string; // blank = built-in default ("---" = alag comment)
    defaultCommentTexts?: string[]; // multiple default comments, tartib se
  };
  await updateStore((store) => {
    const s = store.settings;
    if (typeof body.appId === "string") s.appId = body.appId.trim();
    if (typeof body.appSecret === "string" && body.appSecret.trim()) {
      s.appSecretEnc = encrypt(body.appSecret.trim());
    }
    if (typeof body.graphVersion === "string" && /^v\d+\.\d+$/.test(body.graphVersion)) {
      s.graphVersion = body.graphVersion;
    }
    if (typeof body.defaultGapSeconds === "number") {
      s.defaultGapSeconds = clampGapSeconds(body.defaultGapSeconds);
    } else if (typeof body.defaultGapMinutes === "number") {
      s.defaultGapSeconds = clampGapSeconds(body.defaultGapMinutes * 60);
    }
    if (typeof body.timezone === "string" && body.timezone.trim()) {
      s.timezone = body.timezone.trim();
    }
    if (Array.isArray(body.locations)) {
      s.locations = body.locations
        .filter((l) => l && typeof l.name === "string" && l.name.trim())
        .map((l) => ({
          id: l.id || newId("loc"),
          name: l.name.trim(),
          placeId: String(l.placeId ?? "").trim(),
        }));
    }
    if (Array.isArray(body.defaultCommentTexts) || typeof body.defaultCommentText === "string") {
      // Line breaks mehfooz, comments merge nahi hote.
      s.defaultCommentTexts = resolveCommentTexts(
        body.defaultCommentTexts,
        body.defaultCommentText
      );
      s.defaultCommentText = joinCommentTexts(s.defaultCommentTexts);
    }
    if (Array.isArray(body.templates)) {
      s.templates = body.templates
        .filter((t) => t && typeof t.body === "string" && t.body.trim())
        .map((t) => ({
          id: t.id || newId("tpl"),
          name: (t.name || "Template").trim(),
          body: t.body,
        }));
    }
  });
  return NextResponse.json({ ok: true });
}
