import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { ensurePeople, sendPersonLink, inviteEveryone, joinApplications, splitApplication, likelyGroup, personLink } from "@/lib/application-people";

export const maxDuration = 60;

// Everyone on the lease for one application: who's in, who still owes their part,
// and other applications for the same home that can be joined into this group.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const db = getSupabaseAdmin();
  const { data: app } = await db.from("applications").select("id, property_id, tenant_name, monthly_income, monthly_rent, merged_into").eq("id", id).maybeSingle();
  if (!app) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (app.merged_into) {
    const { data: lead } = await db.from("applications").select("id, tenant_name").eq("id", app.merged_into).maybeSingle();
    return NextResponse.json({ merged_into: lead });
  }
  const people = await ensurePeople(id);
  const [{ data: others }, suggested] = await Promise.all([
    db.from("applications").select("id, tenant_name, monthly_income, status, created_at").eq("property_id", app.property_id).neq("id", id).is("merged_into", null).neq("status", "approved").order("created_at"),
    likelyGroup(id),
  ]);
  return NextResponse.json({
    lead: { name: app.tenant_name, monthly_income: app.monthly_income != null ? Number(app.monthly_income) : null },
    rent: Number(app.monthly_rent),
    people: people.map((x) => ({ ...x, monthly_income: x.monthly_income != null ? Number(x.monthly_income) : null, link: x.completed_at ? null : personLink(x.id) })),
    others: (others ?? []).map((o) => ({ ...o, monthly_income: o.monthly_income != null ? Number(o.monthly_income) : null, suggested: suggested.some((s) => s.id === o.id) })),
  });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    if (body.action === "send" && body.person_id) await sendPersonLink(body.person_id);
    else if (body.action === "send_all") return NextResponse.json({ ok: true, sent: await inviteEveryone(id) });
    else if (body.action === "join") await joinApplications(id, Array.isArray(body.ids) ? body.ids : []);
    else if (body.action === "split" && body.person_id) await splitApplication(body.person_id);
    else return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Something went wrong" }, { status: 400 });
  }
}
