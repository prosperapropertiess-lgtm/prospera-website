/**
 * The owner on a move-in (stored on its leasing campaign).
 * GET ?campaignId=  → { name, email, phone } — blanks filled from the home's
 *                     onboarding form, applications or Notion.
 * PUT { campaignId, name, email, phone }
 */
import { NextRequest, NextResponse } from "next/server";
import { isLeasingOrAdminAuthenticated } from "@/lib/leasing-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { ownersForProperties } from "@/lib/property-owner";

export async function GET(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const campaignId = req.nextUrl.searchParams.get("campaignId");
  if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });
  const db = getSupabaseAdmin();
  const { data: lp } = await db.from("leasing_properties").select("property_id, owner_name, owner_email, owner_phone").eq("id", campaignId).maybeSingle();
  if (!lp) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let name = lp.owner_name as string | null, email = lp.owner_email as string | null, phone = lp.owner_phone as string | null;
  if (lp.property_id && (!name || !email || !phone)) {
    const { data: home } = await db.from("properties").select("address, title").eq("id", lp.property_id).maybeSingle();
    const found = (await ownersForProperties([{ id: lp.property_id, address: home?.address || home?.title || null }]))[lp.property_id];
    name = name || found?.name || null;
    email = email || found?.email || null;
    phone = phone || found?.phone || null;
    // Save what we found onto the move-in, so the owner's copy of the report
    // goes to them (it's sent to the address saved here).
    if ((!lp.owner_name && name) || (!lp.owner_email && email) || (!lp.owner_phone && phone)) {
      await db.from("leasing_properties").update({ owner_name: name, owner_email: email, owner_phone: phone }).eq("id", campaignId);
    }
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
