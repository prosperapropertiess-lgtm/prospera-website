/**
 * The owner on a move-in (stored on its leasing campaign).
 * GET ?campaignId=  → { name, email, phone } — blanks filled from the home's
 *                     onboarding or application records when we have them.
 * PUT { campaignId, name, email, phone }
 */
import { NextRequest, NextResponse } from "next/server";
import { isLeasingOrAdminAuthenticated } from "@/lib/leasing-auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const campaignId = req.nextUrl.searchParams.get("campaignId");
  if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });
  const db = getSupabaseAdmin();
  const { data: lp } = await db.from("leasing_properties").select("property_id, owner_name, owner_email, owner_phone").eq("id", campaignId).maybeSingle();
  if (!lp) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let { owner_name: name, owner_email: email, owner_phone: phone } = lp as { owner_name: string | null; owner_email: string | null; owner_phone: string | null };
  if (lp.property_id && (!name || !email || !phone)) {
    const [{ data: ob }, { data: app }] = await Promise.all([
      db.from("onboarding_sessions").select("owner_name, owner_email, owner_phone").eq("property_id", lp.property_id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("applications").select("owner_name, owner_email").eq("property_id", lp.property_id).not("owner_email", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    name = name || ob?.owner_name || app?.owner_name || null;
    email = email || ob?.owner_email || app?.owner_email || null;
    phone = phone || ob?.owner_phone || null;
  }
  return NextResponse.json({ name, email, phone });
}

export async function PUT(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { campaignId, name, email, phone } = (await req.json()) as { campaignId?: string; name?: string; email?: string; phone?: string };
  if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });
  const clean = (v?: string) => v?.trim() || null;
  const db = getSupabaseAdmin();
  const { error } = await db.from("leasing_properties").update({ owner_name: clean(name), owner_email: clean(email), owner_phone: clean(phone) }).eq("id", campaignId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ name: clean(name), email: clean(email), phone: clean(phone) });
}
