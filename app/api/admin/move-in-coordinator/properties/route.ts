/**
 * Properties to pick from when starting a move-in, each with what we already
 * know: owner (from its leasing campaign) and the approved tenant (from the
 * newest approved application), so nothing has to be typed twice.
 */
import { NextRequest, NextResponse } from "next/server";
import { isLeasingOrAdminAuthenticated } from "@/lib/leasing-auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getSupabaseAdmin();

  const [{ data: props }, { data: campaigns }, { data: apps }, { data: sessions }] = await Promise.all([
    db.from("properties").select("id, address, city, title, images, status").order("created_at", { ascending: false }),
    db.from("leasing_properties").select("id, property_id, owner_name, owner_email, created_at").order("created_at", { ascending: false }),
    db.from("applications").select("id, property_id, tenant_name, tenant_email, move_in_date, owner_name, owner_email, created_at")
      .eq("status", "approved").order("created_at", { ascending: false }),
    db.from("move_in_sessions").select("campaign_id, status"),
  ]);

  const openCampaigns = new Set((sessions ?? []).filter((s) => s.status !== "completed").map((s) => s.campaign_id));

  const list = (props ?? []).map((p) => {
    const campaign = (campaigns ?? []).find((c) => c.property_id === p.id) ?? null;
    const app = (apps ?? []).find((a) => a.property_id === p.id) ?? null;
    return {
      id: p.id,
      address: p.address || p.title,
      city: p.city,
      image: (p.images as string[] | null)?.[0] ?? null,
      owner_name: campaign?.owner_name || app?.owner_name || null,
      owner_email: campaign?.owner_email || app?.owner_email || null,
      tenant_name: app?.tenant_name ?? null,
      tenant_email: app?.tenant_email ?? null,
      move_in_date: app?.move_in_date ?? null,
      // A move-in already open for this home: picking it just resumes that one.
      open_move_in: campaign && openCampaigns.has(campaign.id) ? campaign.id : null,
    };
  });

  // Homes with an approved tenant first, then the rest.
  list.sort((a, b) => Number(!!b.tenant_name) - Number(!!a.tenant_name));
  return NextResponse.json({ properties: list });
}
