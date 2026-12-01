/**
 * Change who's moving in on a move-in that's already started — for when the
 * approved tenant fell through and someone else (who viewed or applied) is
 * taking the home.
 *
 * GET ?sessionId=  → { tenants, candidates }
 * PUT { sessionId, tenants: [{name, email}] }
 *
 * If the report already went out for signatures, changing the tenant starts
 * a new version (back to draft), like "new-version" does: the old tenant's
 * report is superseded and the new tenant signs the new one.
 */
import { NextRequest, NextResponse } from "next/server";
import { isLeasingOrAdminAuthenticated } from "@/lib/leasing-auth";
import { getSupabaseAdmin } from "@/lib/supabase";

type Row = { name: string; email: string };

export async function GET(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sessionId = req.nextUrl.searchParams.get("sessionId");
  if (!sessionId) return NextResponse.json({ error: "sessionId required" }, { status: 400 });
  const db = getSupabaseAdmin();
  const { data: s } = await db.from("move_in_sessions").select("id, property_id, application_id").eq("id", sessionId).maybeSingle();
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: app } = s.application_id
    ? await db.from("leasing_applications").select("legal_name, email, co_tenants").eq("id", s.application_id).maybeSingle()
    : { data: null };
  const tenants: Row[] = app?.legal_name
    ? [{ name: app.legal_name, email: app.email ?? "" }, ...((app.co_tenants as { name: string; email: string | null }[] | null) ?? []).map((c) => ({ name: c.name, email: c.email ?? "" }))]
    : [];

  let candidates: { name: string; email: string | null; source: "Applied" | "Viewed"; date: string | null }[] = [];
  if (s.property_id) {
    const [{ data: apps }, { data: views }, { data: reqs }] = await Promise.all([
      db.from("applications").select("tenant_name, tenant_email, created_at").eq("property_id", s.property_id).order("created_at", { ascending: false }).limit(30),
      db.from("viewings").select("tenant_name, tenant_email, viewing_date, created_at").eq("property_id", s.property_id).order("created_at", { ascending: false }).limit(30),
      db.from("viewing_requests").select("full_name, email, created_at").eq("property_id", s.property_id).order("created_at", { ascending: false }).limit(30),
    ]);
    const raw = [
      ...(apps ?? []).filter((a) => a.tenant_name).map((a) => ({ name: a.tenant_name as string, email: a.tenant_email ?? null, source: "Applied" as const, date: a.created_at })),
      ...(views ?? []).filter((v) => v.tenant_name).map((v) => ({ name: v.tenant_name as string, email: v.tenant_email ?? null, source: "Viewed" as const, date: v.viewing_date ?? v.created_at })),
      ...(reqs ?? []).filter((v) => v.full_name).map((v) => ({ name: v.full_name as string, email: v.email ?? null, source: "Viewed" as const, date: v.created_at })),
    ];
    const seen = new Set<string>();
    candidates = raw.filter((c) => { const k = (c.email || c.name).trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 12);
  }
  return NextResponse.json({ tenants, candidates });
}

export async function PUT(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { sessionId, tenants } = (await req.json()) as { sessionId?: string; tenants?: Row[] };
  const valid = (tenants ?? []).filter((t) => t.name?.trim()).map((t) => ({ name: t.name.trim(), email: t.email?.trim() || null }));
  if (!sessionId) return NextResponse.json({ error: "sessionId required" }, { status: 400 });
  if (!valid.length) return NextResponse.json({ error: "Add at least one tenant" }, { status: 400 });

  const db = getSupabaseAdmin();
  const { data: s } = await db.from("move_in_sessions").select("id, campaign_id, application_id, status, report_version").eq("id", sessionId).maybeSingle();
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [primary, ...co] = valid;
  const fields = { legal_name: primary.name, email: primary.email, co_tenants: co };
  let applicationId = s.application_id as string | null;
  if (applicationId) {
    const { error } = await db.from("leasing_applications").update(fields).eq("id", applicationId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else {
    const { data, error } = await db.from("leasing_applications").insert({
      campaign_id: s.campaign_id, token: crypto.randomUUID(), stage: "APPROVED", decision: "APPROVED", decision_at: new Date().toISOString(), ...fields,
    }).select("id").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    applicationId = data.id;
  }

  const patch: Record<string, unknown> = { application_id: applicationId, updated_at: new Date().toISOString() };
  if (s.status !== "draft") Object.assign(patch, { status: "draft", report_version: s.report_version + 1, finished_at: null });
  const { data: session, error } = await db.from("move_in_sessions").update(patch).eq("id", sessionId).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ session, newVersion: s.status !== "draft" });
}
