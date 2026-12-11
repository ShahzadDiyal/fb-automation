import { NextRequest, NextResponse } from "next/server";
import { encrypt, newId, signState } from "@/lib/crypto";
import {
  exchangeCodeForToken,
  exchangeLongLivedToken,
  fetchMe,
  fetchUserPages,
} from "@/lib/graph";
import { addLog, updateStore } from "@/lib/store";
import { upsertPages } from "@/lib/sync";
import { appBaseUrl } from "@/lib/oauth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const base = appBaseUrl(req);
  const fail = (msg: string) =>
    NextResponse.redirect(`${base}/accounts?error=${encodeURIComponent(msg)}`);

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const fbError = req.nextUrl.searchParams.get("error_description");
  if (fbError) return fail(`Facebook login cancelled or denied: ${fbError}`);
  if (!code || !state) return fail("Facebook did not return a login code.");

  const cookie = req.cookies.get("fb_oauth_state")?.value ?? "";
  const [savedState, signature] = cookie.split(".");
  if (!savedState || savedState !== state || signature !== signState(state)) {
    return fail("Login state check failed. Please try connecting again.");
  }

  try {
    const redirectUri = `${base}/api/auth/facebook/callback`;
    const shortToken = await exchangeCodeForToken(code, redirectUri);
    const { token: longToken, expiresAt } = await exchangeLongLivedToken(shortToken);
    const me = await fetchMe(longToken);
    const graphPages = await fetchUserPages(longToken);

    let reconnected = false;
    await updateStore((store) => {
      let account = store.accounts.find((a) => a.fbUserId === me.id);
      reconnected = Boolean(account);
      if (!account) {
        account = {
          id: newId("acc"),
          fbUserId: me.id,
          name: me.name,
          userTokenEnc: "",
          tokenExpiresAt: null,
          status: "connected",
          connectedAt: new Date().toISOString(),
          lastSyncAt: null,
          lastError: null,
        };
        store.accounts.push(account);
      }
      account.name = me.name;
      account.userTokenEnc = encrypt(longToken);
      account.tokenExpiresAt = expiresAt;
      account.status = "connected";
      account.lastError = null;
      account.lastSyncAt = new Date().toISOString();
      upsertPages(store, account.id, graphPages);
      addLog(
        store,
        "info",
        `Connected Facebook ID "${me.name}" with ${graphPages.length} Page(s).`
      );
    });

    const res = NextResponse.redirect(
      `${base}/accounts?connected=${encodeURIComponent(me.name)}&pages=${graphPages.length}` +
        (reconnected ? "&reconnected=1" : "")
    );
    res.cookies.delete("fb_oauth_state");
    return res;
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Facebook connection failed.");
  }
}
