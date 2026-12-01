import { NextRequest, NextResponse, after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { refreshNearby } from "@/lib/nearby-store";

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await isAdminAuthenticated(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();
  const supabase = getSupabaseAdmin();

  // Which utilities are included decides what the title and description may claim
  // ("Utilities Included" vs "Water Included"). Note it before saving.
  let utilitiesChanged = false;
  let addressChanged = false;
  if (body.utilities_detail !== undefined || body.address !== undefined || body.city !== undefined) {
    const { data: before } = await supabase.from("properties").select("utilities_detail, description, address, city, nearby").eq("id", id).maybeSingle();
    if (body.utilities_detail !== undefined) utilitiesChanged = !!before?.description && includedKey(before.utilities_detail) !== includedKey(body.utilities_detail);
    addressChanged = !!before && ((body.address !== undefined && body.address !== before.address) || (body.city !== undefined && body.city !== before.city) || (!before.nearby && !!(body.address ?? before.address)));
  }

  const { data, error } = await supabase
    .from("properties")
    .update({ ...body, last_saved_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) {
    console.error("Update error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (addressChanged) after(() => refreshNearby(id).catch((e) => console.error("[properties] nearby failed:", e)));

  if (utilitiesChanged) {
    const origin = req.nextUrl.origin;
    const cookie = req.headers.get("cookie") ?? "";
    after(() => rewriteListingText(id, origin, cookie));
  }

  return NextResponse.json(data);
}

function includedKey(detail: unknown): string {
  if (!detail || typeof detail !== "object") return "";
  return Object.entries(detail as Record<string, { included?: boolean }>)
    .filter(([, v]) => v?.included).map(([k]) => k).sort().join(",");
}

// Rewrites the title, description and "a day here" text from the current facts,
// so the listing never claims utilities that aren't included.
async function rewriteListingText(id: string, origin: string, cookie: string) {
  const db = getSupabaseAdmin();
  const { data: p } = await db.from("properties").select("*").eq("id", id).single();
  if (!p) return;
  const res = await fetch(`${origin}/api/admin/generate-listing`, {
    method: "POST", headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({
      address: p.address, city: p.city, property_type: p.property_type, bedrooms: p.bedrooms, bathrooms: p.bathrooms,
      sqft: p.sqft, price: p.price, pet_friendly: p.pet_friendly, pet_policy: p.pet_policy, parking: p.parking,
      parking_type: p.parking_type, laundry_type: p.laundry_type, ac: p.ac, heating_type: p.heating_type, appliances: p.appliances,
      outdoor_space: p.outdoor_space, furnished: p.furnished, utilities_included: p.utilities_included, utilities_detail: p.utilities_detail,
      neighbourhood_data: p.neighbourhood_data, bus_routes: p.bus_routes, walk_score: p.walk_score, transit_score: p.transit_score,
      neighbourhood_vibe: p.neighbourhood_vibe, lease_term: p.lease_term, available_date: p.available_date, transparency: p.transparency,
      nearby: p.nearby,
    }),
  }).catch(() => null);
  const text = res?.ok ? await res.json() : null;
  if (!text?.description) return;
  await db.from("properties").update({
    title: text.title || p.title, description: text.description,
    life_simulation: text.life_simulation ?? p.life_simulation, ai_life_intro: text.life_intro || p.ai_life_intro,
  }).eq("id", id);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await isAdminAuthenticated(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const supabase = getSupabaseAdmin();

  // A home with applications or showings can't be wiped without losing those records,
  // so it's archived instead: gone from the website and the listings page, records kept.
  const [{ count: apps }, { count: appts }] = await Promise.all([
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("property_id", id),
    supabase.from("fo_appointments").select("id", { count: "exact", head: true }).eq("property_id", id),
  ]);
  if ((apps ?? 0) + (appts ?? 0) > 0) {
    const { error } = await supabase.from("properties").update({ status: "archived", available: false, published_at: null }).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, archived: true });
  }

  // Delete photos from storage first
  const { data: property } = await supabase.from("properties").select("images").eq("id", id).single();
  if (property?.images?.length) {
    const paths = property.images.map((url: string) => {
      const parts = url.split("/property-images/");
      return parts[1] || "";
    }).filter(Boolean);
    if (paths.length) {
      await supabase.storage.from("property-images").remove(paths);
    }
  }

  const { error } = await supabase.from("properties").delete().eq("id", id);
  if (error) {
    console.error("Delete error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
