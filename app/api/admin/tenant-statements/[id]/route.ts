import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { render, sendOne, type StatementRow } from "@/lib/tenant-statements/store";

export const dynamic = "force-dynamic";

// GET: the exact email the tenant would get.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await isAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const { data: row } = await getSupabaseAdmin().from("tenant_statements").select("*").eq("id", id).single();
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(await render(row as StatementRow));
}

// POST { action: "save", home_lines?, note? } | "send" | "skip" | "unskip"
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await isAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const sb = getSupabaseAdmin();
  try {
    if (b.action === "save") {
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (Array.isArray(b.home_lines)) { patch.home_lines = b.home_lines.map(String).map((s: string) => s.trim()).filter(Boolean).slice(0, 10); patch.home_edited = true; }
      if (typeof b.note === "string") patch.note = b.note.trim().slice(0, 2000) || null;
      const { data } = await sb.from("tenant_statements").update(patch).eq("id", id).eq("status", "draft").select("id");
      if (!data?.length) throw new Error("Only drafts can be changed.");
    } else if (b.action === "send") await sendOne(id);
    else if (b.action === "skip") await sb.from("tenant_statements").update({ status: "skipped" }).eq("id", id).eq("status", "draft");
    else if (b.action === "unskip") await sb.from("tenant_statements").update({ status: "draft" }).eq("id", id).eq("status", "skipped");
    else return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}
