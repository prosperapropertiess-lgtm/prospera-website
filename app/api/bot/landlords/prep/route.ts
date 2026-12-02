import { NextRequest, NextResponse } from "next/server";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { updatePrep } from "@/lib/placements/actions";
import { PREP_ITEMS, type PrepKey } from "@/lib/placements/core";
import { getSupabaseAdmin } from "@/lib/supabase";

const STATUSES = ["not_started", "in_progress", "completed", "not_applicable"];
const ITEMS = PREP_ITEMS.map((p) => p.key).filter((k) => k !== "listing"); // "listing" ticks itself when you publish

// Bot API (Muse): tick a home's preparation item on the owner's dashboard.
// POST { placement_id, item: walkthrough|photos|lawn_sign|floor_plan, status: not_started|in_progress|completed|not_applicable, notes?, completed_on? }
export async function POST(req: NextRequest) {
  const auth = await verifyApiKey(req, "leasing");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (!b.placement_id) return NextResponse.json({ error: "placement_id is required" }, { status: 400 });
  if (!ITEMS.includes(b.item)) return NextResponse.json({ error: `item must be one of: ${ITEMS.join(", ")}` }, { status: 400 });
  if (!STATUSES.includes(b.status)) return NextResponse.json({ error: `status must be one of: ${STATUSES.join(", ")}` }, { status: 400 });
  const { data: pl } = await getSupabaseAdmin().from("placements").select("id").eq("id", b.placement_id).maybeSingle();
  if (!pl) return NextResponse.json({ error: "No placement with that id" }, { status: 404 });
  await updatePrep(b.placement_id, b.item as PrepKey, { status: b.status, notes: typeof b.notes === "string" ? b.notes : undefined, completed_on: b.completed_on ?? null });
  logApiKeyActivity(auth.keyId, "landlord_prep", `${b.item} → ${b.status} on ${b.placement_id}`);
  return NextResponse.json({ ok: true });
}
