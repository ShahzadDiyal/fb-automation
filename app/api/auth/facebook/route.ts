import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { signState } from "@/lib/crypto";
import { metaConfig } from "@/lib/graph";
import { appBaseUrl } from "@/lib/oauth";

export const dynamic = "force-dynamic";

const SCOPES =
  "pages_show_list,pages_read_engagement,pages_manage_posts,pages_messaging,pages_manage_engagement,business_management";

export async function GET(req: NextRequest) {
  const { appId, appSecret, graphVersion } = metaConfig();
  const base = appBaseUrl(req);
  if (!appId || !appSecret) {
    return NextResponse.redirect(
      `${base}/settings?error=${encodeURIComponent("Enter your Meta App ID and App Secret first, then connect an ID.")}`
    );
  }
  const state = crypto.randomBytes(16).toString("hex");
  const redirectUri = `${base}/api/auth/facebook/callback`;
  const dialog =
    `https://www.facebook.com/${graphVersion}/dialog/oauth` +
    `?client_id=${encodeURIComponent(appId)}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&scope=${encodeURIComponent(SCOPES)}` +
    // auth_type=reauthenticate: Facebook har connect par login dobara
    // maangta hai, taake same browser mein pehle se logged-in ID ki jagah
    // doosri ID se login karke connect kar saken (multi-ID use).
    `&auth_type=reauthenticate` +
    `&response_type=code&state=${state}`;
  const res = NextResponse.redirect(dialog);
  res.cookies.set("fb_oauth_state", `${state}.${signState(state)}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
