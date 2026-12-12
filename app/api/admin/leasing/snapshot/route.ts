import { NextRequest, NextResponse } from "next/server";
import { isLeasingOrAdminAuthenticated } from "@/lib/leasing-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { SnapshotTile } from "@/lib/leasing-command";

const TILES: SnapshotTile[] = ["days", "views", "inquiries", "showings", "applications", "approved", "saves"];

// POST {property_id, overrides: {tile: number | null}, suggestions}: hand edits on the owner's leasing update card.
// A null or empty value clears that edit, so the card goes back to the worked-out number.
export async function POST(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b?.property_id) return NextResponse.json({ error: "property_id required" }, { status: 400 });
  const overrides: Partial<Record<SnapshotTile, number>> = {};
  for (const t of TILES) {
    const v = b.overrides?.[t];
    if (v === null || v === undefined || v === "") continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0 && n < 1_000_000) overrides[t] = Math.round(n);
  }
  const suggestions = typeof b.suggestions === "string" && b.suggestions.trim() ? b.suggestions.trim().slice(0, 1000) : null;
  const { error } = await getSupabaseAdmin().from("properties").update({ leasing_snapshot: { overrides, suggestions } }).eq("id", b.property_id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
