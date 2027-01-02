import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { redraft, renderUpdate, sendUpdate, type OwnerUpdateRow } from "@/lib/owner-updates";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// GET: the exact email the owner would get.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await isAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const { data: row } = await getSupabaseAdmin().from("owner_updates").select("*").eq("id", id).single();
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(await renderUpdate(row as OwnerUpdateRow));
}

// POST { action: "save", summary, coming_up, note } | "redraft" | "send" | "skip" | "unskip"
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await isAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const sb = getSupabaseAdmin();
  try {
    if (b.action === "save") {
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (typeof b.summary === "string") patch.summary = b.summary.slice(0, 8000);
      if (typeof b.note === "string") patch.note = b.note.slice(0, 4000) || null;
      if (Array.isArray(b.coming_up)) patch.coming_up = b.coming_up.map(String).map((s: string) => s.trim()).filter(Boolean).slice(0, 8);
      const { data } = await sb.from("owner_updates").update(patch).eq("id", id).eq("status", "draft").select("id");
      if (!data?.length) throw new Error("Only drafts can be changed.");
    } else if (b.action === "redraft") await redraft(id);
    else if (b.action === "send") await sendUpdate(id);
    else if (b.action === "skip") await sb.from("owner_updates").update({ status: "skipped" }).eq("id", id).eq("status", "draft");
    else if (b.action === "unskip") await sb.from("owner_updates").update({ status: "draft" }).eq("id", id).eq("status", "skipped");
    else return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}
