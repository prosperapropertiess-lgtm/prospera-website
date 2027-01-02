import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { currentPeriod, findMonthEvents, getMonth, saveDrafts, saveMonth, sendReady } from "@/lib/tenant-statements/store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const PERIOD = /^\d{4}-\d{2}$/;

// GET ?period=YYYY-MM: the month's statements, its shared note and tips, and every month that has any.
export async function GET(req: NextRequest) {
  if (!await isAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const period = req.nextUrl.searchParams.get("period") || currentPeriod();
  if (!PERIOD.test(period)) return NextResponse.json({ error: "Bad month" }, { status: 400 });
  const sb = getSupabaseAdmin();
  const [{ data: rows }, { data: all }, month] = await Promise.all([
    sb.from("tenant_statements").select("*").eq("period", period).order("tenant_name"),
    sb.from("tenant_statements").select("period"),
    getMonth(period),
  ]);
  const periods = [...new Set([currentPeriod(), ...(all ?? []).map((r) => r.period)])].sort().reverse();
  return NextResponse.json({ period, periods, month, statements: rows ?? [] });
}

// POST { action: "build" | "find_events" | "send_ready", period } | { action: "month", period, note?, tips?, events? }
export async function POST(req: NextRequest) {
  if (!await isAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (!PERIOD.test(b.period ?? "")) return NextResponse.json({ error: "Pick a month." }, { status: 400 });
  try {
    if (b.action === "build") return NextResponse.json({ ok: true, ...(await saveDrafts(b.period)) });
    if (b.action === "month") { await saveMonth(b.period, { note: b.note, tips: Array.isArray(b.tips) ? b.tips.map(String) : undefined, events: Array.isArray(b.events) ? b.events : undefined }); return NextResponse.json({ ok: true }); }
    if (b.action === "find_events") return NextResponse.json({ ok: true, ...(await findMonthEvents(b.period)) });
    if (b.action === "send_ready") return NextResponse.json({ ok: true, ...(await sendReady(b.period)) });
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
