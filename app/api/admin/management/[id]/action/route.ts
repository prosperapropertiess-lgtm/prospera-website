import { after, NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { clientIp } from "@/lib/management/auth";
import { addBusinessDays, db, liveAgreement, loadEngagement, logEvent, setStage, signersFor, type Stage } from "@/lib/management/core";
import { fileDocument } from "@/lib/management/drive";
import { processDocument } from "@/lib/management/extract";
import { syncRequirements } from "@/lib/management/intake";
import { enqueue, processOutbox } from "@/lib/management/outbox";
import { activateProperty, sendGapsEmail } from "@/lib/management/progress";
import { open } from "@/lib/management/secure";
import { finalizeCopy, issueAgreement, recordSignature } from "@/lib/management/signing";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const ACTOR = "staff:admin";
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated(req))) return bad("Unauthorized", 401);
  const { id } = await params;
  const e = await loadEngagement(id);
  if (!e) return bad("Not found", 404);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const action = String(b.action ?? "");
  const reason = String(b.reason ?? "").trim().slice(0, 1000);

  switch (action) {
    case "issue": {
      // The Send button carries the "I checked these terms" tick, so checking and sending is one step.
      if (b.reviewed !== true) return bad("Tick \"I checked these terms\" first.");
      const terms = { ...e.terms, _reviewed: "yes" };
      await db().from("mgmt_engagements").update({ terms }).eq("id", e.id);
      await logEvent(e.id, ACTOR, "terms_checked", {});
      const r = await issueAgreement({ ...e, terms }, ACTOR, { managerSignsNow: true, ip: clientIp(req), ua: req.headers.get("user-agent") });
      return r.ok ? NextResponse.json(r) : NextResponse.json({ error: "Not ready to send yet.", problems: r.problems }, { status: 400 });
    }

    case "resend_invite": {
      const a = await liveAgreement(e.id);
      if (!a || a.status === "executed") return bad("Nothing to resend.");
      const owners = (await signersFor(a.id)).filter((s) => s.kind === "owner" && s.status === "pending");
      for (const s of owners) await enqueue({ engagementId: e.id, template: "agreement_issued", to: s.email, dedupeKey: `reissue:${a.id}:${s.id}:${Date.now()}`, payload: { signer_id: s.id, guard: { signerPending: s.id, agreementId: a.id } } });
      await logEvent(e.id, ACTOR, "invite_resent", { count: owners.length });
      await processOutbox(5);
      return NextResponse.json({ ok: true, sent: owners.length });
    }

    case "nudge_owner": {
      // Pick-up link for an owner who stopped halfway: one short email with their private link.
      const a = await liveAgreement(e.id);
      if (!a) return bad("Nothing sent yet.");
      const owners = (await signersFor(a.id)).filter((x) => x.kind === "owner");
      const line = a.status !== "executed"
        ? "Your management agreement is still waiting for you. It only takes a few minutes to read and sign."
        : String(b.line || "You're partway through setting up your property with us. Pick up right where you left off. Your files and answers are saved.");
      for (const s of owners) await enqueue({ engagementId: e.id, template: "reminder", to: s.email, dedupeKey: `nudge:${e.id}:${s.id}:${Date.now()}`, payload: { signer_id: s.id, heading: "Pick up where you left off", subject: "Your property setup is saved. Pick up where you left off.", line, button: a.status !== "executed" ? "Review my agreement" : "Continue my setup" } });
      await logEvent(e.id, ACTOR, "owner_nudged", { count: owners.length });
      const r = await processOutbox(5);
      return r.failed ? bad("The email didn't send. Check the Emails tab.") : NextResponse.json({ ok: true });
    }

    case "manager_sign": {
      const a = await liveAgreement(e.id);
      if (!a) return bad("No agreement to sign.");
      const signers = await signersFor(a.id);
      const m = signers.find((s) => s.kind === "manager");
      if (!m) return bad("No Prospera signer on this version.");
      if (signers.some((s) => s.kind === "owner" && s.status !== "signed")) return bad("The owner signs first. You'll get an email when they have.");
      const r = await recordSignature(m.id, {
        typedName: String(b.typedName ?? ""), roleConfirmed: b.roleConfirmed === true, esignConsent: b.esignConsent === true, statementAccepted: b.statementAccepted === true,
        method: b.method === "button" ? "button" : "slide", digest: String(b.digest ?? ""), version: Number(b.version), idempotencyKey: String(b.idempotencyKey ?? ""),
      }, { ip: clientIp(req), ua: req.headers.get("user-agent"), actor: `staff:${m.name}`, verifiedAt: new Date().toISOString() });
      return r.ok ? NextResponse.json(r) : bad(r.error, 409);
    }

    case "retry_copy": {
      const a = await liveAgreement(e.id);
      if (a?.status !== "executed") return bad("Not signed yet.");
      const ok = await finalizeCopy(a.id, false);
      return NextResponse.json({ ok });
    }

    case "stage": {
      const to = String(b.to ?? "") as Stage;
      if (!reason) return bad("Say why, so the history makes sense later.");
      const r = await setStage(e, to, ACTOR, reason, to === "paused" ? { waiting_on: "none" } : {});
      if (!r.ok) return bad(r.error);
      if (to === "paused" || to === "cancelled") {
        const a = await liveAgreement(e.id);
        const owners = a ? (await signersFor(a.id)).filter((s) => s.kind === "owner") : [];
        if (b.notifyOwner === true) for (const s of owners) await enqueue({ engagementId: e.id, template: to, to: s.email, dedupeKey: `${to}:${e.id}:${Date.now()}:${s.id}`, payload: { signer_id: s.id, reason: String(b.ownerReason || reason), guard: { stages: [to] } } });
        if (to === "cancelled" && a && a.status !== "executed") {
          await db().from("mgmt_agreements").update({ status: "void" }).eq("id", a.id);
          await db().from("mgmt_signers").update({ invite_revoked_at: new Date().toISOString() }).eq("agreement_id", a.id).eq("status", "pending");
        }
        await processOutbox(5);
      }
      if (to === "handover") {
        const fresh = (await loadEngagement(e.id))!;
        await db().from("mgmt_engagements").update({ waiting_on: "us", next_action: "Work through the handover checks" }).eq("id", e.id);
        if (b.handoverDate) {
          const a = await liveAgreement(e.id);
          const owners = a ? (await signersFor(a.id)).filter((s) => s.kind === "owner") : [];
          const date = new Date(`${b.handoverDate}T12:00:00`).toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
          for (const s of owners) await enqueue({ engagementId: e.id, template: "handover_set", to: s.email, dedupeKey: `handover:${e.id}:${b.handoverDate}:${s.id}`, payload: { signer_id: s.id, handover_date: date, owner_action: b.ownerAction ? String(b.ownerAction) : undefined } });
          await logEvent(fresh.id, ACTOR, "handover_date_set", { date: b.handoverDate });
          await processOutbox(5);
        }
      }
      if (to === "waiting_on_owner") await sendGapsEmail(e.id);
      return NextResponse.json({ ok: true });
    }

    case "resume": {
      if (e.stage !== "paused" || !e.paused_from) return bad("Not paused.");
      const r = await setStage(e, e.paused_from, ACTOR, reason || "Resumed");
      return r.ok ? NextResponse.json({ ok: true }) : bad(r.error);
    }

    case "next_update": {
      const days = Math.max(1, Math.min(20, Number(b.days) || 2));
      const when = addBusinessDays(new Date(), days).toISOString();
      await db().from("mgmt_engagements").update({ next_update_at: when }).eq("id", e.id);
      return NextResponse.json({ ok: true, next_update_at: when });
    }

    case "delay_update": {
      if (!reason) return bad("Write the plain reason the owner will see.");
      const days = Math.max(1, Math.min(20, Number(b.days) || 2));
      const when = addBusinessDays(new Date(), days).toISOString();
      await db().from("mgmt_engagements").update({ next_update_at: when }).eq("id", e.id);
      const a = await liveAgreement(e.id);
      for (const s of a ? (await signersFor(a.id)).filter((x) => x.kind === "owner") : []) {
        await enqueue({ engagementId: e.id, template: "delay_update", to: s.email, dedupeKey: `delay:${e.id}:${Date.now()}:${s.id}`, payload: { signer_id: s.id, reason, responsible: b.responsible ? String(b.responsible) : e.assigned_to, owner_action: b.ownerAction ? String(b.ownerAction) : undefined } });
      }
      await logEvent(e.id, ACTOR, "delay_update_sent", { reason, next_update_at: when });
      await processOutbox(5);
      return NextResponse.json({ ok: true });
    }

    case "send_gaps": {
      await db().from("mgmt_engagements").update({ gaps_digest: null }).eq("id", e.id);
      await sendGapsEmail(e.id);
      await processOutbox(5);
      return NextResponse.json({ ok: true });
    }

    case "fact": {
      const factId = String(b.factId ?? "");
      const decision = String(b.decision ?? "");
      const { data: f } = await db().from("mgmt_facts").select("*").eq("id", factId).eq("engagement_id", e.id).maybeSingle();
      if (!f) return bad("Not found", 404);
      const now = new Date().toISOString();
      if (decision === "confirm") {
        // Confirming one value for a field retires the other live proposals for the same thing.
        await db().from("mgmt_facts").update({ review_status: "confirmed", confirmed_by: ACTOR, confirmed_at: now, review_note: reason || null }).eq("id", f.id);
        let q = db().from("mgmt_facts").update({ review_status: "superseded", review_note: `Replaced by confirmed value` }).eq("engagement_id", e.id).eq("field", f.field).neq("id", f.id).in("review_status", ["proposed", "conflict", "confirmed", "corrected"]);
        q = f.property_key ? q.eq("property_key", f.property_key) : q.is("property_key", null);
        if (f.unit_label) q = q.eq("unit_label", f.unit_label);
        if (f.critical) await q;
      } else if (decision === "correct") {
        const value = String(b.value ?? "").trim();
        if (!value) return bad("Type the right value.");
        const { data: made } = await db().from("mgmt_facts").insert({ engagement_id: e.id, property_key: f.property_key, unit_label: f.unit_label, field: f.field, value, unit: f.unit, source_document_id: f.source_document_id, source_ref: f.source_ref, excerpt: f.excerpt, doc_date: f.doc_date, method: "staff_correction", critical: f.critical, review_status: "corrected", review_note: reason || null, confirmed_by: ACTOR, confirmed_at: now, supersedes: f.id }).select("id").single();
        await db().from("mgmt_facts").update({ review_status: "superseded", review_note: "Corrected by staff" }).eq("id", f.id);
        if (f.critical) {
          let q = db().from("mgmt_facts").update({ review_status: "superseded" }).eq("engagement_id", e.id).eq("field", f.field).neq("id", made!.id).in("review_status", ["proposed", "conflict"]);
          q = f.property_key ? q.eq("property_key", f.property_key) : q.is("property_key", null);
          await q;
        }
      } else if (decision === "reject") {
        await db().from("mgmt_facts").update({ review_status: "rejected", review_note: reason || null, confirmed_by: ACTOR, confirmed_at: now }).eq("id", f.id);
      } else return bad("Pick confirm, correct or reject.");
      await logEvent(e.id, ACTOR, "fact_reviewed", { field: f.field, property: f.property_key, decision, from: f.value, to: decision === "correct" ? b.value : undefined, evidence: f.source_ref });
      await syncRequirements(e.id);
      return NextResponse.json({ ok: true });
    }

    case "add_fact": {
      const field = String(b.field ?? "").trim();
      const value = String(b.value ?? "").trim();
      if (!field || !value) return bad("Pick a field and type the value.");
      await db().from("mgmt_facts").insert({ engagement_id: e.id, property_key: b.propertyKey ? String(b.propertyKey) : null, field, value, method: "staff_entry", review_status: "confirmed", confirmed_by: ACTOR, confirmed_at: new Date().toISOString(), review_note: reason || "Entered by staff (no document)", critical: false });
      await logEvent(e.id, ACTOR, "fact_added", { field, property: b.propertyKey ?? null });
      await syncRequirements(e.id);
      return NextResponse.json({ ok: true });
    }

    case "request": {
      const reqId = String(b.requestId ?? "");
      const decision = String(b.decision ?? "");
      const status = decision === "accept" ? "accepted" : decision === "waive" ? "waived" : decision === "reopen" ? "open" : null;
      if (!status) return bad("Pick accept, waive or reopen.");
      if (status === "waived" && !reason) return bad("Say why it's not needed.");
      const { data: r } = await db().from("mgmt_requests").select("id, key").eq("id", reqId).eq("engagement_id", e.id).maybeSingle();
      if (!r) return bad("Not found", 404);
      await db().from("mgmt_requests").update({ status, accepted_by: status === "open" ? null : ACTOR, ...(status === "waived" ? { answer: reason } : {}) }).eq("id", r.id);
      await logEvent(e.id, ACTOR, "request_reviewed", { question: r.key, decision, reason });
      return NextResponse.json({ ok: true });
    }

    case "check": {
      const checkId = String(b.checkId ?? "");
      const state = String(b.state ?? "");
      if (!["done", "exception", "open", "not_applicable"].includes(state)) return bad("Pick a state.");
      if ((state === "exception" || state === "not_applicable") && !reason) return bad("Write the plan or the reason.");
      const { data: c } = await db().from("mgmt_handover").select("id, label, property_key").eq("id", checkId).eq("engagement_id", e.id).maybeSingle();
      if (!c) return bad("Not found", 404);
      await db().from("mgmt_handover").update({ state, note: reason || null, by_name: state === "open" ? null : ACTOR, at: state === "open" ? null : new Date().toISOString() }).eq("id", c.id);
      await logEvent(e.id, ACTOR, "handover_check", { check: c.label, property: c.property_key, state, note: reason });
      // A property with every critical check closed is "ready"; an engagement with all ready moves to ready.
      const { data: openChecks } = await db().from("mgmt_handover").select("property_key").eq("engagement_id", e.id).eq("critical", true).eq("state", "open");
      const openProps = new Set((openChecks ?? []).map((x) => x.property_key));
      const props = e.properties.map((p) => (p.status === "active" ? p : { ...p, status: openProps.has(p.key) ? "onboarding" as const : "ready" as const }));
      await db().from("mgmt_engagements").update({ properties: props }).eq("id", e.id);
      const fresh = (await loadEngagement(e.id))!;
      if (fresh.stage === "handover" && props.every((p) => p.status !== "onboarding")) await setStage(fresh, "ready", "system", "Every handover check is closed");
      return NextResponse.json({ ok: true });
    }

    case "activate": {
      const r = await activateProperty(e.id, String(b.propertyKey ?? ""), String(b.effectiveDate ?? ""), ACTOR, { statementDate: b.statementDate ? String(b.statementDate) : undefined, checkInDate: b.checkInDate ? String(b.checkInDate) : undefined, contact: b.contact ? String(b.contact) : undefined });
      return r.ok ? NextResponse.json({ ok: true }) : bad(r.error);
    }

    case "verify_secure": {
      const sid = String(b.secureId ?? "");
      if (!reason) return bad("Write how you checked it (for example: called the owner on the number from our first call).");
      await db().from("mgmt_secure").update({ verified_by: ACTOR, verified_at: new Date().toISOString() }).eq("id", sid).eq("engagement_id", e.id);
      await logEvent(e.id, ACTOR, "secure_verified", { id: sid, how: reason });
      return NextResponse.json({ ok: true });
    }

    case "reveal_secure": {
      const sid = String(b.secureId ?? "");
      const { data: s } = await db().from("mgmt_secure").select("ciphertext, kind").eq("id", sid).eq("engagement_id", e.id).maybeSingle();
      if (!s) return bad("Not found", 404);
      await logEvent(e.id, ACTOR, "secure_revealed", { id: sid, kind: s.kind });
      try { return NextResponse.json({ value: open(s.ciphertext) }); } catch { return bad("Couldn't decrypt. Check MGMT_ENCRYPTION_KEY.", 500); }
    }

    case "retry_outbox": {
      await db().from("mgmt_outbox").update({ status: "queued", send_after: new Date().toISOString(), error: null }).eq("id", String(b.outboxId ?? "")).eq("engagement_id", e.id).in("status", ["failed", "bounced", "suppressed"]);
      const r = await processOutbox(5);
      return NextResponse.json({ ok: true, ...r });
    }

    case "retry_doc": {
      const docId = String(b.docId ?? "");
      await db().from("mgmt_documents").update({ read_status: "waiting", attempts: 0 }).eq("id", docId).eq("engagement_id", e.id).in("read_status", ["unreadable", "partial", "read", "unsupported"]);
      after(() => processDocument(docId).catch(() => undefined));
      return NextResponse.json({ ok: true });
    }

    case "retry_drive": {
      const docId = String(b.docId ?? "");
      await db().from("mgmt_documents").update({ drive_status: "pending" }).eq("id", docId).eq("engagement_id", e.id);
      await fileDocument(docId);
      return NextResponse.json({ ok: true });
    }

    case "doc_review": {
      const docId = String(b.docId ?? "");
      const patch: Record<string, unknown> = { review_status: String(b.decision) === "approve" ? "approved" : "corrected" };
      if (b.docType) patch.doc_type = String(b.docType);
      if (b.propertyKey !== undefined) { patch.property_key = b.propertyKey || null; patch.property_match = b.propertyKey ? "matched" : "none"; }
      if (b.docDate !== undefined) patch.doc_date = b.docDate || null;
      const { data: d } = await db().from("mgmt_documents").select("drive_status").eq("id", docId).eq("engagement_id", e.id).maybeSingle();
      if (!d) return bad("Not found", 404);
      // Re-file approved classifications that were waiting in Needs Review.
      if (d.drive_status === "needs_review" || d.drive_status === "failed") { patch.drive_status = "pending"; patch.drive_file_id = null; }
      await db().from("mgmt_documents").update(patch).eq("id", docId);
      await logEvent(e.id, ACTOR, "document_reviewed", { doc: docId, ...patch });
      await syncRequirements(e.id);
      if (patch.drive_status === "pending") after(() => fileDocument(docId).catch(() => undefined));
      return NextResponse.json({ ok: true });
    }

    case "batch_approve_docs": {
      const ids = Array.isArray(b.docIds) ? (b.docIds as string[]).slice(0, 200) : [];
      await db().from("mgmt_documents").update({ review_status: "approved" }).in("id", ids).eq("engagement_id", e.id).eq("property_match", "matched").in("read_status", ["read"]);
      await logEvent(e.id, ACTOR, "documents_batch_approved", { count: ids.length });
      return NextResponse.json({ ok: true });
    }

    case "note": {
      if (!reason) return bad("Write the note.");
      await logEvent(e.id, ACTOR, "staff_note", { text: reason });
      return NextResponse.json({ ok: true });
    }

    default:
      return bad("Unknown action");
  }
}
