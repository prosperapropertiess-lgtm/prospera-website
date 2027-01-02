import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { currentWindow, saveDrafts } from "@/lib/owner-updates";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// GET ?end=YYYY-MM-DD: that window's updates, plus every window that has any.
export async function GET(req: NextRequest) {
  if (!await isAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sb = getSupabaseAdmin();
  const { data: all } = await sb.from("owner_updates").select("period_start, period_end");
  const windows = [...new Map((all ?? []).map((r) => [r.period_end, { start: r.period_start, end: r.period_end }])).values()]
    .sort((a, b) => b.end.localeCompare(a.end));
  const end = req.nextUrl.searchParams.get("end") || windows[0]?.end || currentWindow().end;
  const { data: rows } = await sb.from("owner_updates").select("*").eq("period_end", end).order("owner_names");
  return NextResponse.json({ end, windows, now: currentWindow(), updates: rows ?? [] });
}

// POST {}: draft the last two weeks now (same as the 1st/15th run). Sent ones are left alone.
export async function POST(req: NextRequest) {
  if (!await isAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const win = currentWindow();
    return NextResponse.json({ ok: true, ...win, ...(await saveDrafts(win)) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
