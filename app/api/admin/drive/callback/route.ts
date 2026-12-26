import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { siteUrl } from "@/lib/management/core";
import { findOrCreateFolder, saveSetting } from "@/lib/management/drive";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.redirect(new URL("/admin/login", req.url));
  const back = (msg: string) => NextResponse.redirect(`${siteUrl()}/admin/management?drive=${encodeURIComponent(msg)}`);
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get("drive_oauth_state")?.value) return back("Google didn't finish connecting. Try again.");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_OAUTH_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? "", redirect_uri: `${siteUrl()}/api/admin/drive/callback`, grant_type: "authorization_code" }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.refresh_token) return back(`Google said no: ${j.error_description || j.error || "no refresh token"}`);
  await saveSetting("drive_refresh_token", j.refresh_token);
  try {
    const root = await findOrCreateFolder("Prospera Management", null);
    await saveSetting("drive_root_id", root);
  } catch (err) {
    return back(`Connected, but couldn't make the folder: ${err instanceof Error ? err.message : "unknown"}. Is the Drive API turned on?`);
  }
  const out = back("connected");
  out.cookies.delete("drive_oauth_state");
  return out;
}
