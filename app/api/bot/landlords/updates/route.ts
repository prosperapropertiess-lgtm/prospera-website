import { NextRequest, NextResponse } from "next/server";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { saveUpdate } from "@/lib/placements/actions";
import { weekOf } from "@/lib/placements/core";
import { getSupabaseAdmin } from "@/lib/supabase";

// Bot API (Muse): write or improve this week's owner update as a DRAFT.
// Ebin checks it and sends it; the bot can never publish or email an owner.
// POST { placement_id, summary, recommendations?, prospect_feedback?, market_feedback?, action_items?: [{ item, owner, due }] }
export async function POST(req: NextRequest) {
  const auth = await verifyApiKey(req, "leasing");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (!b.placement_id || typeof b.summary !== "string" || !b.summary.trim()) return NextResponse.json({ error: "placement_id and summary are required" }, { status: 400 });
  const db = getSupabaseAdmin();
  const { data: pl } = await db.from("placements").select("id").eq("id", b.placement_id).maybeSingle();
  if (!pl) return NextResponse.json({ error: "No placement with that id" }, { status: 404 });
  const week = weekOf();
  const { data: cur } = await db.from("placement_updates").select("id, status").eq("placement_id", b.placement_id).eq("week_start", week.start).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (cur?.status === "published") return NextResponse.json({ error: "This week's update was already sent. It can't be changed." }, { status: 409 });
  const items = Array.isArray(b.action_items) ? b.action_items.slice(0, 6).map((a: { item?: string; owner?: string; due?: string }) => ({ item: String(a.item ?? "").slice(0, 200), owner: a.owner === "Owner" ? "Owner" : "Prospera", due: String(a.due ?? "").slice(0, 40) })).filter((a: { item: string }) => a.item) : undefined;
  const id = await saveUpdate(b.placement_id, {
    ...(cur ? { id: cur.id } : {}), week_start: week.start, week_end: week.end, ai_drafted: true,
    summary: b.summary.trim(),
    ...(typeof b.recommendations === "string" ? { recommendations: b.recommendations } : {}),
    ...(typeof b.prospect_feedback === "string" ? { prospect_feedback: b.prospect_feedback } : {}),
    ...(typeof b.market_feedback === "string" ? { market_feedback: b.market_feedback } : {}),
    ...(items ? { action_items: items } : {}),
  });
  logApiKeyActivity(auth.keyId, "landlord_update_draft", `Drafted the week of ${week.start} for ${b.placement_id}`);
  return NextResponse.json({ ok: true, update_id: id, week_start: week.start, status: "draft" }, { status: cur ? 200 : 201 });
}
