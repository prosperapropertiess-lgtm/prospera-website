// Fills an empty move-in with the home's rooms (each with its checklist) and
// its appliances, from what the listing already says. Runs once: only when
// the move-in has no rooms yet.
import type { SupabaseClient } from "@supabase/supabase-js";
import { walkthroughFor, appliancesFor, type HomeFacts } from "@/lib/move-in-template";

export async function seedWalkthrough(db: SupabaseClient, sessionId: string, propertyId: string | null): Promise<boolean> {
  const { count } = await db.from("move_in_rooms").select("id", { count: "exact", head: true }).eq("session_id", sessionId);
  if ((count ?? 0) > 0) return false;

  const { data: home } = propertyId
    ? await db.from("properties").select("bedrooms, bathrooms, property_type, laundry_type, parking, parking_type, appliances").eq("id", propertyId).maybeSingle()
    : { data: null };

  const plan = walkthroughFor(home as HomeFacts | null);
  const { data: rooms, error } = await db.from("move_in_rooms")
    .insert(plan.map((r, i) => ({ session_id: sessionId, name: r.name, sort_order: i })))
    .select("id, name, sort_order");
  if (error || !rooms) { console.error("[move-in seed] rooms:", error?.message); return false; }

  const items = rooms.flatMap((r) => (plan[r.sort_order]?.items ?? []).map((label, i) => ({ room_id: r.id, label, sort_order: i })));
  if (items.length) {
    const { error: e } = await db.from("move_in_items").insert(items);
    if (e) console.error("[move-in seed] items:", e.message);
  }

  const { count: appCount } = await db.from("move_in_appliances").select("id", { count: "exact", head: true }).eq("session_id", sessionId);
  const apps = appliancesFor(home as HomeFacts | null);
  if (!appCount && apps.length) {
    const { error: e } = await db.from("move_in_appliances").insert(apps.map((name, i) => ({ session_id: sessionId, name, sort_order: i })));
    if (e) console.error("[move-in seed] appliances:", e.message);
  }
  return true;
}
