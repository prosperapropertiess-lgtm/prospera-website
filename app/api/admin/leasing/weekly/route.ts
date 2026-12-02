import { NextRequest, NextResponse } from "next/server";
import { isLeasingOrAdminAuthenticated } from "@/lib/leasing-auth";
import { saveWeeklyTotals, mondayOf } from "@/lib/leasing-command";
import { getSupabaseAdmin } from "@/lib/supabase";

// GET ?property_id=&week_start= — that week's hand-entered numbers (if any).
export async function GET(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("property_id");
  if (!id) return NextResponse.json({ error: "property_id required" }, { status: 400 });
  const week = mondayOf(req.nextUrl.searchParams.get("week_start") ?? new Date());
  const { data } = await getSupabaseAdmin().from("leasing_weekly_totals").select("*").eq("property_id", id).eq("week_start", week).maybeSingle();
  return NextResponse.json({ week_start: week, week: data });
}

// POST — set a home's numbers for a week (replaces that week's numbers).
export async function POST(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await saveWeeklyTotals(await req.json(), "admin");
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(result);
}
