import { NextRequest, NextResponse } from "next/server";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { updatePlacement } from "@/lib/placements/actions";
import { getSupabaseAdmin } from "@/lib/supabase";

// Bot API (Muse): set what happens next on a home (shown on the owner's dashboard).
// POST { placement_id, next_action, next_action_owner?: "Prospera"|"Owner", next_action_due?: "YYYY-MM-DD" }
export async function POST(req: NextRequest) {
  const auth = await verifyApiKey(req, "leasing");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (!b.placement_id || typeof b.next_action !== "string" || !b.next_action.trim()) return NextResponse.json({ error: "placement_id and next_action are required" }, { status: 400 });
  if (b.next_action_owner && !["Prospera", "Owner"].includes(b.next_action_owner)) return NextResponse.json({ error: "next_action_owner must be Prospera or Owner" }, { status: 400 });
  const { data: pl } = await getSupabaseAdmin().from("placements").select("id").eq("id", b.placement_id).maybeSingle();
  if (!pl) return NextResponse.json({ error: "No placement with that id" }, { status: 404 });
  await updatePlacement(b.placement_id, { next_action: b.next_action.trim().slice(0, 300), next_action_owner: b.next_action_owner ?? "Prospera", next_action_due: b.next_action_due ?? null });
  logApiKeyActivity(auth.keyId, "landlord_next_action", `Next action set on ${b.placement_id}`);
  return NextResponse.json({ ok: true });
}
