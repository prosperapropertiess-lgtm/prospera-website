import { NextRequest, NextResponse } from "next/server";
import { isLeasingOrAdminAuthenticated } from "@/lib/leasing-auth";
import { saveShowingReport } from "@/lib/leasing-command";
import { getSupabaseAdmin } from "@/lib/supabase";

// GET ?property_id= — showing reports for a home, newest first.
export async function GET(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("property_id");
  if (!id) return NextResponse.json({ error: "property_id required" }, { status: 400 });
  const { data } = await getSupabaseAdmin().from("showing_reports").select("*").eq("property_id", id).order("showing_at", { ascending: false }).limit(100);
  return NextResponse.json({ reports: data ?? [] });
}

// POST — log one showing (came or not, interest, what held them back).
export async function POST(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await saveShowingReport(await req.json(), "admin", "admin");
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(result, { status: 201 });
}
