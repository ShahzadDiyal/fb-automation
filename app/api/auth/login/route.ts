import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  loginGateEnabled,
  passwordMatches,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

// Small in-memory brake against password guessing (per server process).
const attempts = new Map<string, { count: number; until: number }>();

export async function POST(req: NextRequest) {
  if (!loginGateEnabled()) {
    return NextResponse.json({ error: "Login password set nahi hai (ADMIN_PASSWORD)." }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const rec = attempts.get(ip);
  if (rec && rec.until > now) {
    return NextResponse.json(
      { error: "Bohat zyada ghalat koshishein. 5 minute baad dobara try karein." },
      { status: 429 }
    );
  }

  let password = "";
  try {
    const body = await req.json();
    password = typeof body?.password === "string" ? body.password : "";
  } catch {
    password = "";
  }

  if (!(await passwordMatches(password))) {
    const count = (rec?.count ?? 0) + 1;
    attempts.set(ip, { count, until: count >= 8 ? now + 5 * 60 * 1000 : 0 });
    return NextResponse.json({ error: "Password ghalat hai." }, { status: 401 });
  }

  attempts.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return res;
}
