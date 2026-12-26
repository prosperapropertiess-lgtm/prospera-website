import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { siteUrl } from "@/lib/management/core";
import { DRIVE_SCOPE } from "@/lib/management/drive";

export const dynamic = "force-dynamic";

// One-time: connect the Prospera Google account so management files can be filed into Drive.
export async function GET(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.redirect(new URL("/admin/login", req.url));
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  if (!clientId) return NextResponse.json({ error: "GOOGLE_OAUTH_CLIENT_ID is not set" }, { status: 500 });
  const state = randomBytes(16).toString("hex");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${siteUrl()}/api/admin/drive/callback`,
    response_type: "code",
    scope: DRIVE_SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString();
  const res = NextResponse.redirect(url.toString());
  res.cookies.set({ name: "drive_oauth_state", value: state, httpOnly: true, secure: true, sameSite: "lax", path: "/api/admin/drive", maxAge: 600 });
  return res;
}
