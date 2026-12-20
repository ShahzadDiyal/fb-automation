import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, loginGateEnabled, verifySessionToken } from "@/lib/auth";

/**
 * Login gate: when ADMIN_PASSWORD is set, every page/API needs the
 * session cookie except the login page itself and the public legal
 * pages Meta fetches (/privacy-policy, /data-deletion).
 */
const PUBLIC_PATHS = new Set([
  "/login",
  "/api/auth/login",
  "/api/health",
  "/privacy-policy",
  "/data-deletion",
  "/manifest.webmanifest",
  "/icon.svg",
  "/logo.svg",
  "/favicon.ico",
]);

export async function middleware(req: NextRequest) {
  if (!loginGateEnabled()) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.has(pathname) || pathname.startsWith("/icons/")) {
    return NextResponse.next();
  }

  const ok = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (ok) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  if (pathname !== "/") url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
