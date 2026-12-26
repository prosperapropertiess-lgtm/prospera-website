import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { refresh } from "@/lib/nx/jobs";
import { GEO_SOURCES } from "@/lib/nx/data";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Staff view of the Neighbourhood Explorer data: latest publication, job runs, address lookups, reports.
export async function GET(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getSupabaseAdmin();
  const [pubs, runs, reports, geo] = await Promise.all([
    db.from("nx_publications").select("id, created_at, status, scan_date, window_start, window_end, stats").order("created_at", { ascending: false }).limit(12),
    db.from("nx_job_runs").select("id, started_at, finished_at, ok, log").order("started_at", { ascending: false }).limit(10),
    db.from("nx_reports").select("*").eq("resolved", false).order("created_at", { ascending: false }).limit(50),
    db.from("nx_geocodes").select("status"),
  ]);
  const geocodes: Record<string, number> = {};
  for (const g of geo.data ?? []) geocodes[g.status] = (geocodes[g.status] ?? 0) + 1;
  const live = (pubs.data ?? []).find((p) => p.status === "published");
  const ageDays = live ? Math.floor((Date.now() - new Date(`${live.scan_date}T12:00:00Z`).getTime()) / 86400000) : null;
  return NextResponse.json({ publications: pubs.data ?? [], runs: runs.data ?? [], reports: reports.data ?? [], geocodes, geo: GEO_SOURCES, ageDays });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getSupabaseAdmin();
  const { action, id } = await req.json().catch(() => ({}));
  if (action === "refresh") {
    const r = await refresh({ budgetMs: 270000 });
    revalidateTag("nx-rent", "max"); revalidatePath("/residents/neighbourhoods", "layout");
    return NextResponse.json(r);
  }
  if (action === "rollback" && id) {
    await db.from("nx_publications").update({ status: "rolled_back" }).eq("id", id);
    revalidateTag("nx-rent", "max"); revalidatePath("/residents/neighbourhoods", "layout");
    return NextResponse.json({ ok: true });
  }
  if (action === "restore" && id) {
    await db.from("nx_publications").update({ status: "published" }).eq("id", id);
    revalidateTag("nx-rent", "max"); revalidatePath("/residents/neighbourhoods", "layout");
    return NextResponse.json({ ok: true });
  }
  if (action === "resolve" && id) {
    await db.from("nx_reports").update({ resolved: true }).eq("id", id);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
