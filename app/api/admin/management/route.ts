import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { db, loadEngagement, logEvent, type Engagement } from "@/lib/management/core";
import { issueAgreement } from "@/lib/management/signing";
import { getStandardTerms } from "@/lib/management/standard";
import { type SignerLine } from "@/lib/management/terms";

export const dynamic = "force-dynamic";

const email = (s: unknown) => String(s ?? "").trim().toLowerCase();

export async function GET(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: list } = await db().from("mgmt_engagements").select("id, created_at, updated_at, stage, stage_since, owner_label, owner_email, assigned_to, waiting_on, next_action, next_update_at, properties").order("updated_at", { ascending: false }).limit(300);
  const ids = (list ?? []).map((e) => e.id);
  if (!ids.length) return NextResponse.json({ engagements: [] });
  const [{ data: signers }, { data: docs }, { data: reqs }, { data: mail }, { data: facts }] = await Promise.all([
    db().from("mgmt_signers").select("engagement_id, kind, status, name").in("engagement_id", ids).eq("status", "pending"),
    db().from("mgmt_documents").select("engagement_id, read_status, drive_status").in("engagement_id", ids).eq("upload_status", "received"),
    db().from("mgmt_requests").select("engagement_id, status, priority").in("engagement_id", ids).eq("status", "open"),
    db().from("mgmt_outbox").select("engagement_id, status").in("engagement_id", ids).in("status", ["failed", "bounced"]),
    db().from("mgmt_facts").select("engagement_id, review_status, critical").in("engagement_id", ids).in("review_status", ["conflict", "proposed"]),
  ]);
  const by = <T extends { engagement_id: string }>(rows: T[] | null, id: string) => (rows ?? []).filter((r) => r.engagement_id === id);
  return NextResponse.json({
    engagements: (list ?? []).map((e) => {
      const pend = by(signers, e.id);
      const d = by(docs, e.id);
      const f = by(facts, e.id);
      return {
        ...e,
        pending_signers: pend.map((s) => (s.kind === "manager" ? "Prospera" : s.name)),
        prospera_must_sign: pend.length > 0 && pend.every((s) => s.kind === "manager"),
        file_problems: d.filter((x) => ["unreadable", "locked", "unsupported", "rejected"].includes(x.read_status) || x.drive_status === "failed").length,
        files_reading: d.filter((x) => ["waiting", "reading"].includes(x.read_status)).length,
        open_questions: by(reqs, e.id).filter((r) => r.priority !== "helpful_history").length,
        failed_emails: by(mail, e.id).length,
        conflicts: f.filter((x) => x.review_status === "conflict").length,
        to_confirm: f.filter((x) => x.critical && x.review_status === "proposed").length,
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const ownerLabel = String(b.ownerLabel ?? "").trim();
  const ownerEmail = email(b.ownerEmail);
  const ownerType = ["individual", "co_owners", "company"].includes(String(b.ownerType)) ? String(b.ownerType) : "individual";
  if (!ownerLabel) return NextResponse.json({ error: "Type the owner's full legal name or company name." }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ownerEmail)) return NextResponse.json({ error: "Type a real email." }, { status: 400 });
  const props = (Array.isArray(b.properties) ? b.properties : []).map((p: Record<string, unknown>, i: number) => ({
    key: `p${i + 1}`,
    address: String(p.address ?? "").trim(),
    city: String(p.city ?? "").trim(),
    unit: String(p.unit ?? "").trim() || null,
    type: String(p.type ?? "").trim() || null,
    occupancy: ["occupied", "vacant"].includes(String(p.occupancy)) ? String(p.occupancy) : "unknown",
    status: "onboarding",
  })).filter((p) => p.address);
  if (!props.length) return NextResponse.json({ error: "Add at least one property address." }, { status: 400 });
  if (b.send === true && !/^\d{4}-\d{2}-\d{2}$/.test(String(b.plannedStart ?? ""))) return NextResponse.json({ error: "Pick the start date before sending." }, { status: 400 });

  const signerName = String(b.signerName ?? "").trim() || (ownerType === "individual" ? ownerLabel : "");
  const signers: SignerLine[] = [
    { kind: "owner", name: signerName, email: ownerEmail, role_label: ownerType === "company" ? String(b.signerRole ?? "").trim() || "Authorized representative" : "Owner", represents: ownerLabel },
    { kind: "manager", name: "Ebin Jaison", email: "hello@prosperaproperties.co", role_label: "Authorized representative", represents: "Ebin Jaison, doing business as Prospera Properties" },
  ];
  const start = String(b.plannedStart ?? "").trim();
  const terms = {
    ...(await getStandardTerms()),
    owner_legal_names: ownerLabel,
    owner_notice_email: ownerEmail,
    owner_mailing_address: String(b.ownerMailingAddress ?? "").trim(),
    planned_management_start_date: /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : "",
  };

  const { data, error } = await db().from("mgmt_engagements").insert({
    owner_label: ownerLabel,
    owner_email: ownerEmail,
    owner_first_name: String(b.ownerFirstName ?? "").trim() || signerName.split(" ")[0] || null,
    owner_type: ownerType,
    owner_phone: String(b.ownerPhone ?? "").trim() || null,
    landlord_id: typeof b.landlordId === "string" && b.landlordId ? b.landlordId : null,
    discovery_call_id: typeof b.discoveryCallId === "string" && b.discoveryCallId ? b.discoveryCallId : null,
    has_current_manager: b.hasCurrentManager === true ? true : b.hasCurrentManager === false ? false : null,
    properties: props,
    terms,
    draft_signers: signers,
    waiting_on: "us",
    next_action: "Fill in the terms and send the agreement",
  }).select("id").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await logEvent(data.id, "staff:admin", "engagement_created", { owner: ownerLabel, properties: props.length });

  // The fast path: create and send in one go, using the standard terms (checked once on the Standard terms page).
  if (b.send === true) {
    const e = (await loadEngagement(data.id))!;
    const terms = { ...e.terms, _reviewed: "yes" };
    await db().from("mgmt_engagements").update({ terms }).eq("id", e.id);
    await logEvent(e.id, "staff:admin", "terms_checked", { via: "standard terms" });
    const r = await issueAgreement({ ...e, terms }, "staff:admin", { managerSignsNow: true, ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null, ua: req.headers.get("user-agent") });
    if (!r.ok) return NextResponse.json({ id: data.id, sent: false, problems: r.problems });
    return NextResponse.json({ id: data.id, sent: true });
  }
  return NextResponse.json({ id: data.id });
}

export type { Engagement };
