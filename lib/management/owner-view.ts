import { withSignatures, signingStatement } from "./contract";
import { db, liveAgreement, loadEngagement, OWNER_STEPS, ownerStep, signersFor, torontoDate, torontoDateTime, type Signer } from "./core";
import { REQ_BY_KEY } from "./intake";
import { progressFor } from "./progress";
import { propertyLabel, summaryRows } from "./terms";

// Everything the owner's page shows, scoped to the one engagement their signer belongs to.
// Internal notes, staff review details and other owners' signing details are left out.

export async function ownerView(signer: Signer) {
  const e = await loadEngagement(signer.engagement_id);
  if (!e) return null;
  const a = await liveAgreement(e.id);
  const signers = a ? await signersFor(a.id) : [];
  const me = signers.find((s) => s.id === signer.id) ?? signer;
  const progress = await progressFor(e);
  const executed = a?.status === "executed";

  const agreement = a ? {
    id: a.id,
    version: a.version,
    status: a.status,
    digest: a.content_digest,
    issued_at: a.issued_at,
    executed_at: a.executed_at,
    pdf_status: a.pdf_status,
    summary: summaryRows(a.terms, e.properties),
    body: withSignatures(a.body_md, signers.map((s) => ({
      email: s.email,
      record: s.signed_at ? `Signed electronically as "${s.typed_name}"` : null,
      at: s.signed_at ? torontoDateTime(s.signed_at) : null,
    }))),
    statement: signingStatement(me.name, me.role_label, me.represents),
    parties: signers.map((s) => ({ name: s.name, role: s.role_label, represents: s.represents, kind: s.kind, signed: s.status === "signed", signed_at: s.signed_at, me: s.id === me.id })),
  } : null;

  let uploads: unknown[] = [], requests: unknown[] = [], secure: unknown[] = [], openBatch: string | null = null;
  if (executed) {
    const [{ data: docs }, { data: reqs }, { data: sec }, { data: batch }] = await Promise.all([
      db().from("mgmt_documents").select("id, created_at, original_name, size_bytes, upload_status, read_status, read_note, doc_type, summary, property_key, parent_id").eq("engagement_id", e.id).order("created_at", { ascending: false }).limit(300),
      db().from("mgmt_requests").select("id, property_key, key, question, why, priority, status, answer, answered_at, answered_by").eq("engagement_id", e.id).order("created_at"),
      db().from("mgmt_secure").select("id, kind, property_key, hint, submitted_at, verified_at").eq("engagement_id", e.id).is("superseded_at", null),
      db().from("mgmt_batches").select("id").eq("engagement_id", e.id).eq("uploaded_by", `owner:${signer.id}`).is("closed_at", null).order("created_at", { ascending: false }).limit(1),
    ]);
    uploads = docs ?? [];
    secure = sec ?? [];
    openBatch = batch?.[0]?.id ?? null;
    // Show the owner values our reader found, so they can say "that's right" instead of retyping.
    const { data: found } = await db().from("mgmt_facts").select("field, property_key, value, source_document_id, review_status").eq("engagement_id", e.id).in("review_status", ["proposed", "confirmed", "corrected", "conflict"]);
    const names = new Map((docs ?? []).map((d) => [d.id, d.original_name]));
    requests = (reqs ?? []).map((r) => {
      const def = REQ_BY_KEY[r.key];
      const hints = (found ?? []).filter((f) => def?.facts?.includes(f.field) && (f.property_key === r.property_key || r.property_key === "*")).slice(0, 4)
        .map((f) => ({ value: String(f.value), from: names.get(f.source_document_id) ?? "your files", conflict: f.review_status === "conflict" }));
      return { ...r, short: def?.short ?? r.key, secure: def?.secure ?? null, choices: r.key === "occupancy" ? ["occupied", "vacant"] : r.key === "current_manager" ? ["yes", "no"] : null, hints };
    });
  }

  const { data: events } = await db().from("mgmt_events").select("at, action, detail").eq("engagement_id", e.id)
    .in("action", ["agreement_issued", "signed", "agreement_executed", "signed_copy_ready", "batch_closed", "stage_changed", "property_activated", "owner_has_no_files"]).order("at", { ascending: false }).limit(30);

  const step = ownerStep(e.stage, e.paused_from);
  return {
    me: { name: me.name, first: e.owner_first_name ?? me.name.split(" ")[0], role: me.role_label, represents: me.represents, email: me.email, signed: me.status === "signed", signed_at: me.signed_at },
    engagement: {
      stage: e.stage,
      paused: e.stage === "paused",
      cancelled: e.stage === "cancelled" || e.stage === "declined",
      step,
      steps: OWNER_STEPS.map((s) => ({ n: s.n, title: s.title, state: s.n < step || e.stage === "active" ? "done" : s.n === step ? "current" : "next" })),
      assigned_to: e.assigned_to,
      next_update: e.next_update_at ? torontoDate(e.next_update_at, { weekday: "long", month: "long", day: "numeric" }) : null,
      waiting_on: e.waiting_on,
      no_files_yet: e.no_files_yet,
      properties: e.properties.map((p) => ({ key: p.key, label: propertyLabel(p), occupancy: p.occupancy ?? null, status: p.status, effective_date: p.effective_date ?? null })),
    },
    agreement,
    progress,
    uploads,
    requests,
    secure,
    openBatch,
    events: (events ?? []).map((x) => ({ at: x.at, action: x.action, detail: x.action === "stage_changed" ? { to: (x.detail as { to?: string }).to } : x.action === "batch_closed" ? x.detail : {} })),
  };
}
