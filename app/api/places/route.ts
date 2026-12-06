import { NextRequest, NextResponse } from "next/server";
import { decrypt } from "@/lib/crypto";
import { searchPlaces } from "@/lib/graph";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * GET /api/places?q=Camden+Town
 * Searches Facebook Places/Pages near London using a connected ID's stored
 * user token, so the user can pick the numeric Place ID a location tag
 * needs. The token never leaves the server.
 */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (!q) {
    return NextResponse.json(
      { error: "Location ka naam likhein, maslan ?q=Camden Town" },
      { status: 400 }
    );
  }
  const store = readStore();
  const account =
    store.accounts.find((a) => a.status === "connected" && a.userTokenEnc) ??
    store.accounts.find((a) => a.userTokenEnc);
  if (!account) {
    return NextResponse.json(
      {
        error:
          "Pehle ek Facebook ID connect karein (Facebook Accounts), phir Place ID search chalega.",
      },
      { status: 400 }
    );
  }
  let userToken: string;
  try {
    userToken = decrypt(account.userTokenEnc);
  } catch {
    return NextResponse.json(
      { error: "Saved token parha nahi ja saka. ID ko Reconnect karke dobara try karein." },
      { status: 400 }
    );
  }
  try {
    const places = await searchPlaces(userToken, q);
    return NextResponse.json({ places });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          "Facebook se Place search nahi ho saka: " +
          (e instanceof Error ? e.message : String(e)) +
          " — ID ko Reconnect karke dobara try karein, ya Place ID haath se likh dein.",
      },
      { status: 502 }
    );
  }
}
