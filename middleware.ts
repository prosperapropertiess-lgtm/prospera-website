import { NextRequest, NextResponse } from "next/server";

async function verifySessionToken(token: string): Promise<boolean> {
  try {
    const [expiresStr, sigHex] = token.split("|");
    if (!expiresStr || !sigHex) return false;
    if (Date.now() > Number(expiresStr)) return false;
    const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const expectedSig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(expiresStr));
    const expectedHex = Array.from(new Uint8Array(expectedSig)).map((b) => b.toString(16).padStart(2, "0")).join("");
    if (expectedHex.length !== sigHex.length) return false;
    let diff = 0;
    for (let i = 0; i < expectedHex.length; i++) {
      diff |= expectedHex.charCodeAt(i) ^ sigHex.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ── www redirect — enforce canonical domain ───────────────────────────────
  // Skip this for API routes: a 301 silently drops the Authorization header
  // on many HTTP clients when they follow the redirect, so any API caller
  // hitting the bare domain gets a mysterious 401 no matter how valid their
  // key is (confirmed live — this was the real cause behind Muse's "every
  // key is dead" reports, not the keys themselves). API routes just serve
  // directly regardless of which domain they came in on instead.
  const host = req.headers.get("host") ?? "";

  // ── residents.prosperaproperties.co — the renter-facing site ──────────────
  // Same app, its own pages under app/residents. The subdomain's "/" serves
  // /residents, "/x" serves /residents/x. API calls and assets pass through.
  if (host.startsWith("residents.")) {
    // The viewing form, RentMatch (/rent) and rental application are shared with www and open as-is here.
    const shared = pathname === "/view" || pathname.startsWith("/view/") || pathname.startsWith("/apply/") || pathname === "/rent";
    const isAsset = shared || pathname.startsWith("/_next") || pathname.startsWith("/api/") || /\.[a-z0-9]+$/i.test(pathname);
    if (!isAsset && !pathname.startsWith("/residents")) {
      const url = req.nextUrl.clone();
      url.pathname = `/residents${pathname === "/" ? "" : pathname}`;
      return NextResponse.rewrite(url);
    }
    if (!isAsset) return NextResponse.next();
  } else if (host.endsWith("prosperaproperties.co") && (pathname === "/residents" || pathname.startsWith("/residents/"))) {
    // Only ever shown on its own subdomain.
    const rest = pathname.slice("/residents".length) || "/";
    return NextResponse.redirect(`https://residents.prosperaproperties.co${rest}${req.nextUrl.search}`, { status: 301 });
  }

  if (host === "prosperaproperties.co" && !pathname.startsWith("/api/")) {
    const url = `https://www.prosperaproperties.co${pathname}${req.nextUrl.search}`;
    return NextResponse.redirect(url, { status: 301 });
  }

  // ── Coming soon curtain ───────────────────────────────────────────────────
  const siteLive = process.env.SITE_LIVE === "true";
  const rawToken = req.cookies.get("admin_session")?.value ?? "";
  const isAdminSession = rawToken ? await verifySessionToken(rawToken) : false;
  const isExcluded =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/coming-soon") ||
    pathname.startsWith("/_next") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/favicon.ico";

  if (!siteLive && !isAdminSession && !isExcluded) {
    const url = req.nextUrl.clone();
    url.pathname = "/coming-soon";
    return NextResponse.redirect(url);
  }

  // ── Admin auth guard ──────────────────────────────────────────────────────
  if (
    pathname.startsWith("/admin") &&
    !pathname.startsWith("/admin/login") &&
    // PWA manifests for the home-screen apps must be publicly fetchable
    pathname !== "/admin/ceo/manifest.json" &&
    pathname !== "/admin/scorecard/manifest.json"
  ) {
    if (!isAdminSession) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      return NextResponse.redirect(loginUrl);
    }
  }

  // ── Agent auth guard ──────────────────────────────────────────────────────
  // Cookie presence only — full token validation happens inside each route
  if (
    pathname.startsWith("/agents") &&
    !pathname.startsWith("/agents/login")
  ) {
    const agentSession = req.cookies.get("agent_session")?.value;
    if (!agentSession) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/agents/login";
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
