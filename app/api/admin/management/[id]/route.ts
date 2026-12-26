import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { renderContract } from "@/lib/management/contract";
import { OWNER_STEPS, db, liveAgreement, loadEngagement, logEvent, ownerStep, signersFor, type MgmtProperty } from "@/lib/management/core";
import { driveConnected, driveFolderUrl } from "@/lib/management/drive";
import { REQ_BY_KEY } from "@/lib/management/intake";
import { progressFor } from "@/lib/management/progress";
import { secureReady } from "@/lib/management/secure";
import { OWNER_FIELDS, TERM_FIELDS, issueProblems, summaryRows, type SignerLine } from "@/lib/management/terms";
import { differsFromStandard, getStandardTerms, missingStandard } from "@/lib/management/standard";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const e = await loadEngagement(id);
  if (!e) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const live = await liveAgreement(e.id);
  const [{ data: versions }, signers, { data: docs }, { data: facts }, { data: reqs }, { data: checks }, { data: secure }, { data: outbox }, { data: events }, progress, drive] = await Promise.all([
    db().from("mgmt_agreements").select("id, version, status, issued_at, issued_by, executed_at, pdf_status, pdf_error, content_digest").eq("engagement_id", e.id).order("version", { ascending: false }),
    live ? signersFor(live.id) : Promise.resolve([]),
    db().from("mgmt_documents").select("*").eq("engagement_id", e.id).order("created_at", { ascending: false }),
    db().from("mgmt_facts").select("*").eq("engagement_id", e.id).order("created_at"),
    db().from("mgmt_requests").select("*").eq("engagement_id", e.id).order("created_at"),
    db().from("mgmt_handover").select("*").eq("engagement_id", e.id).order("property_key"),
    db().from("mgmt_secure").select("id, kind, property_key, hint, submitted_by, submitted_at, verified_by, verified_at, superseded_at").eq("engagement_id", e.id).order("submitted_at", { ascending: false }),
    db().from("mgmt_outbox").select("id, created_at, template, to_email, status, attempts, error, sent_at, send_after").eq("engagement_id", e.id).order("created_at", { ascending: false }).limit(100),
    db().from("mgmt_events").select("*").eq("engagement_id", e.id).order("at", { ascending: false }).limit(300),
    progressFor(e),
    driveConnected(),
  ]);

  const draftSigners = e.draft_signers ?? [];
  // The "I checked" tick now happens on the Send button itself, so it isn't listed as a blocker here.
  const problems = issueProblems(e.terms, e.properties, draftSigners, true);
  const standard = await getStandardTerms();
  let preview: string | null = null;
  if (!problems.length) {
    try { const t = { ...e.terms }; delete (t as Record<string, string>)._reviewed; preview = renderContract({ terms: t, properties: e.properties, signers: draftSigners, agreementId: "(set when sent)", version: (versions?.[0]?.version ?? 0) + 1 }); } catch { preview = null; }
  }

  return NextResponse.json({
    engagement: e,
    fields: TERM_FIELDS,
    ownerFields: OWNER_FIELDS,
    standard: { missing: missingStandard(standard), differs: differsFromStandard(e.terms, standard) },
    problems,
    preview,
    summary: summaryRows(e.terms, e.properties),
    agreement: live ? { ...live, body_md: undefined } : null,
    versions: versions ?? [],
    signers,
    documents: docs ?? [],
    facts: facts ?? [],
    requests: (reqs ?? []).map((r) => ({ ...r, short: REQ_BY_KEY[r.key]?.short ?? r.key })),
    handover: checks ?? [],
    secure: secure ?? [],
    outbox: outbox ?? [],
    events: events ?? [],
    progress,
    journey: {
      step: ownerStep(e.stage, e.paused_from),
      steps: OWNER_STEPS.map((s) => ({ n: s.n, title: s.title })),
      lastOwnerAt: (events ?? []).find((x) => String(x.actor).startsWith("owner:"))?.at ?? null,
      lastOwnerAction: (events ?? []).find((x) => String(x.actor).startsWith("owner:"))?.action ?? null,
      payoutAdded: (secure ?? []).some((x) => x.kind === "payout" && !x.superseded_at),
      lastNudge: (outbox ?? []).find((o) => o.template === "reminder")?.created_at ?? null,
    },
    drive: { connected: drive, folder: driveFolderUrl(e.drive_root_id), status: e.drive_status },
    secureReady: secureReady(),
    locked: live?.status === "executed",
  });
}

/** Edit the draft. Terms, properties and signers lock once an agreement is fully signed. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const e = await loadEngagement(id);
  if (!e) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const live = await liveAgreement(e.id);
  const locked = live?.status === "executed";
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  const changed: string[] = [];

  if (b.terms && typeof b.terms === "object") {
    if (locked) return NextResponse.json({ error: "The agreement is signed. Changes need a signed amendment." }, { status: 409 });
    const allowed = new Set(TERM_FIELDS.flatMap((f) => [f.key, `${f.key}_custom`]).concat("_reviewed"));
    const next = { ...e.terms };
    for (const [k, v] of Object.entries(b.terms as Record<string, unknown>)) if (allowed.has(k)) next[k] = String(v ?? "");
    // Any real change to the terms needs a fresh "I checked every term".
    if (!("_reviewed" in (b.terms as object))) next._reviewed = "";
    patch.terms = next;
    changed.push("terms");
  }
  if (Array.isArray(b.properties)) {
    if (locked) return NextResponse.json({ error: "The agreement is signed. Adding or changing properties needs a signed amendment." }, { status: 409 });
    patch.properties = (b.properties as Partial<MgmtProperty>[]).map((p, i) => ({
      key: p.key || `p${i + 1}`, address: String(p.address ?? "").trim(), city: String(p.city ?? "").trim(), unit: p.unit ? String(p.unit).trim() : null,
      type: p.type ? String(p.type).trim() : null, occupancy: ["occupied", "vacant"].includes(String(p.occupancy)) ? p.occupancy : "unknown", status: "onboarding",
    }));
    patch.terms = { ...(patch.terms as object ?? e.terms), _reviewed: "" };
    changed.push("properties");
  }
  if (Array.isArray(b.draft_signers)) {
    if (locked) return NextResponse.json({ error: "The agreement is signed." }, { status: 409 });
    patch.draft_signers = (b.draft_signers as SignerLine[]).map((s) => ({ kind: s.kind === "manager" ? "manager" : "owner", name: String(s.name ?? "").trim(), email: String(s.email ?? "").trim().toLowerCase(), role_label: String(s.role_label ?? "").trim(), represents: String(s.represents ?? "").trim() }));
    patch.terms = { ...(patch.terms as object ?? e.terms), _reviewed: "" };
    changed.push("signers");
  }
  for (const k of ["assigned_to", "notes", "owner_first_name", "next_action"] as const) if (typeof b[k] === "string") { patch[k] = (b[k] as string).trim() || null; changed.push(k); }
  if (k("next_update_at", b)) { patch.next_update_at = b.next_update_at ? new Date(String(b.next_update_at)).toISOString() : null; changed.push("next_update_at"); }
  if (typeof b.waiting_on === "string" && ["us", "owner", "third_party", "none"].includes(b.waiting_on)) { patch.waiting_on = b.waiting_on; changed.push("waiting_on"); }
  if (typeof b.has_current_manager === "boolean") { patch.has_current_manager = b.has_current_manager; changed.push("has_current_manager"); }
  if (typeof b.occupancy === "object" && b.occupancy && locked) {
    // After signing, staff may record a confirmed occupancy per property (not a contract change).
    const occ = b.occupancy as Record<string, string>;
    patch.properties = e.properties.map((p) => (occ[p.key] && ["occupied", "vacant"].includes(occ[p.key]) ? { ...p, occupancy: occ[p.key] } : p));
    changed.push("occupancy");
  }

  if (assigned(patch.assigned_to) === null) patch.assigned_to = "Ebin";
  await db().from("mgmt_engagements").update(patch).eq("id", e.id);
  if (changed.length) await logEvent(e.id, "staff:admin", "draft_edited", { fields: changed });
  if (changed.includes("occupancy") || changed.includes("has_current_manager")) {
    const { syncRequirements, seedHandover } = await import("@/lib/management/intake");
    if (locked) { await syncRequirements(e.id); await seedHandover(e.id); }
  }
  return NextResponse.json({ ok: true, draftOutOfDate: !!live && !locked && changed.some((c) => ["terms", "properties", "signers"].includes(c)) });
}

const k = (key: string, b: Record<string, unknown>) => key in b;
const assigned = (v: unknown) => (v === undefined ? undefined : v === null || v === "" ? null : v);

/** Delete a draft that was never sent. Anything an owner has received is cancelled instead, so its history stays. */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const e = await loadEngagement(id);
  if (!e) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { count } = await db().from("mgmt_agreements").select("id", { count: "exact", head: true }).eq("engagement_id", id);
  if (e.stage !== "draft" || count) return NextResponse.json({ error: "This one was already sent to the owner, so it can't be deleted. Use Cancel instead; the history stays." }, { status: 409 });
  const { data: files } = await db().from("mgmt_documents").select("storage_path").eq("engagement_id", id);
  if (files?.length) await db().storage.from("management-files").remove(files.map((f) => f.storage_path));
  await db().from("mgmt_engagements").delete().eq("id", id).eq("stage", "draft");
  return NextResponse.json({ ok: true });
}
