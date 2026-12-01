import { getSupabaseAdmin } from "@/lib/supabase";
import { lookupNearby } from "@/lib/nearby";

/** Looks up what's near a property and saves it (plus coordinates if missing). */
export async function refreshNearby(id: string): Promise<boolean> {
  const db = getSupabaseAdmin();
  const { data: p } = await db.from("properties").select("address, city, latitude, longitude").eq("id", id).maybeSingle();
  if (!p?.address) return false;
  // Mark the attempt first, so a failing lookup isn't retried on every page view.
  await db.from("properties").update({ nearby_updated_at: new Date().toISOString() }).eq("id", id);
  const n = await lookupNearby(p.address, p.city || "London");
  console.log("[nearby]", p.address, n ? `${n.places.length} places` : "no result");
  if (!n) return false;
  await db.from("properties").update({
    nearby: n, nearby_updated_at: new Date().toISOString(),
    ...(p.latitude == null ? { latitude: n.lat, longitude: n.lng } : {}),
  }).eq("id", id);
  return true;
}

/** For listing pages: true when this home has no nearby data and hasn't been tried in the last day. */
export function needsNearby(p: Record<string, unknown>): boolean {
  if (p.nearby || !p.address) return false;
  const last = p.nearby_updated_at ? Date.parse(String(p.nearby_updated_at)) : 0;
  return Date.now() - last > 24 * 60 * 60 * 1000;
}
