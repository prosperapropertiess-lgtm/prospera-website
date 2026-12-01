/**
 * Properties to pick from when starting a move-in, each with what we already
 * know: owner (from its leasing campaign) and the approved tenant (from the
 * newest approved application), so nothing has to be typed twice.
 */
import { NextRequest, NextResponse } from "next/server";
import { isLeasingOrAdminAuthenticated } from "@/lib/leasing-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { ownersForProperties } from "@/lib/property-owner";

export async function GET(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getSupabaseAdmin();

  const [{ data: props }, { data: campaigns }, { data: apps }, { data: sessions }, { data: allApps }, { data: requests }, { data: viewings }] = await Promise.all([
    db.from("properties").select("id, address, city, title, images, status").order("created_at", { ascending: false }),
    db.from("leasing_properties").select("id, property_id, owner_name, owner_email, created_at").order("created_at", { ascending: false }),
    db.from("applications").select("id, property_id, tenant_name, tenant_email, move_in_date, owner_name, owner_email, created_at")
      .eq("status", "approved").order("created_at", { ascending: false }),
    db.from("move_in_sessions").select("campaign_id, status"),
    // Everyone else who applied for or viewed each home, so a tenant who fell
    // through can be swapped for the one who's actually moving in.
    db.from("applications").select("property_id, tenant_name, tenant_email, status, created_at").order("created_at", { ascending: false }).limit(1000),
    db.from("viewing_requests").select("property_id, full_name, email, created_at").order("created_at", { ascending: false }).limit(1000),
    db.from("viewings").select("property_id, tenant_name, tenant_email, viewing_date, created_at").order("created_at", { ascending: false }).limit(1000),
  ]);

  type Candidate = { name: string; email: string | null; source: "Applied" | "Viewed"; date: string | null };
  const candidatesFor = (propertyId: string): Candidate[] => {
    const raw: Candidate[] = [
      ...(allApps ?? []).filter((a) => a.property_id === propertyId && a.tenant_name)
        .map((a) => ({ name: a.tenant_name as string, email: a.tenant_email ?? null, source: "Applied" as const, date: a.created_at })),
      ...(viewings ?? []).filter((v) => v.property_id === propertyId && v.tenant_name)
        .map((v) => ({ name: v.tenant_name as string, email: v.tenant_email ?? null, source: "Viewed" as const, date: v.viewing_date ?? v.created_at })),
      ...(requests ?? []).filter((v) => v.property_id === propertyId && v.full_name)
        .map((v) => ({ name: v.full_name as string, email: v.email ?? null, source: "Viewed" as const, date: v.created_at })),
    ];
    const seen = new Set<string>();
    return raw.filter((c) => {
      const k = (c.email || c.name).trim().toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 12);
  };

  const owners = await ownersForProperties((props ?? []).map((p) => ({ id: p.id, address: p.address || p.title })));

  const openCampaigns = new Set((sessions ?? []).filter((s) => s.status !== "completed").map((s) => s.campaign_id));

  const list = (props ?? []).map((p) => {
    const campaign = (campaigns ?? []).find((c) => c.property_id === p.id) ?? null;
    const app = (apps ?? []).find((a) => a.property_id === p.id) ?? null;
    return {
      id: p.id,
      address: p.address || p.title,
      city: p.city,
      image: (p.images as string[] | null)?.[0] ?? null,
      owner_name: owners[p.id]?.name || app?.owner_name || null,
      owner_email: owners[p.id]?.email || app?.owner_email || null,
      owner_phone: owners[p.id]?.phone || null,
      tenant_name: app?.tenant_name ?? null,
      tenant_email: app?.tenant_email ?? null,
      move_in_date: app?.move_in_date ?? null,
      candidates: candidatesFor(p.id),
      // A move-in already open for this home: picking it just resumes that one.
      open_move_in: campaign && openCampaigns.has(campaign.id) ? campaign.id : null,
    };
  });

  // Homes with an approved tenant first, then the rest.
  list.sort((a, b) => Number(!!b.tenant_name) - Number(!!a.tenant_name));
  return NextResponse.json({ properties: list });
}
