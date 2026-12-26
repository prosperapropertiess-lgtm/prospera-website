import { createHash } from "node:crypto";
import { addBusinessDays, businessDaysBetween, db, liveAgreement, loadEngagement, logEvent, setStage, signersFor, torontoDate, type Engagement } from "./core";
import { gapSummary, syncRequirements, type ReqRow } from "./intake";
import { enqueue, processOutbox, staffAlert } from "./outbox";
import { finalizeCopy } from "./signing";
import { fileDocument } from "./drive";

// Moving through the steps, honestly. Progress counts real requirements (not "a record exists"),
// names the actual blocker, and keeps contract, files, owner tasks and our tasks separate.

const OWNER_DONE = new Set(["answered", "dont_know", "dont_have", "not_applicable", "ask_manager", "accepted", "waived", "satisfied"]);

async function ownerSigner(engagementId: string) {
  const a = await liveAgreement(engagementId);
  if (!a) return [];
  return (await signersFor(a.id)).filter((s) => s.kind === "owner");
}

async function mailOwners(e: Engagement, template: string, key: string, payload: Record<string, unknown> = {}) {
  for (const s of await ownerSigner(e.id)) {
    await enqueue({ engagementId: e.id, template, to: s.email, dedupeKey: `${template}:${key}:${s.id}`, payload: { signer_id: s.id, ...payload } });
  }
}

export async function openOwnerRequests(engagementId: string): Promise<ReqRow[]> {
  const { data } = await db().from("mgmt_requests").select("*").eq("engagement_id", engagementId).eq("status", "open").in("priority", ["needed_for_signing", "needed_for_handover"]);
  return (data as ReqRow[]) ?? [];
}

/** Called after each file finishes reading. When nothing is left in the queue, decide the next step. */
export async function advanceAfterReading(engagementId: string) {
  const e = await loadEngagement(engagementId);
  if (!e || e.stage !== "processing") return;
  const { count } = await db().from("mgmt_documents").select("id", { count: "exact", head: true }).eq("engagement_id", e.id).in("read_status", ["waiting", "reading"]).eq("upload_status", "received");
  if (count) return;
  await decideAfterFiles(e, "system");
}

async function decideAfterFiles(e: Engagement, actor: string) {
  await syncRequirements(e.id);
  const open = await openOwnerRequests(e.id);
  const nextUpdate = addBusinessDays(new Date(), 2).toISOString();
  if (open.length) {
    const r = await setStage(e, "waiting_on_owner", actor, `${open.length} details still needed from the owner`, { waiting_on: "owner", next_action: `Owner answers ${open.length} questions`, last_owner_activity_at: new Date().toISOString() } as Partial<Engagement>);
    if (!r.ok) return;
    await sendGapsEmail(e.id);
  } else {
    const r = await setStage(e, "staff_review", actor, "Files read and nothing critical missing from the owner", { waiting_on: "us", next_action: "Review the property record", next_update_at: nextUpdate });
    if (!r.ok) return;
    const fresh = (await loadEngagement(e.id))!;
    await mailOwners(fresh, "review_started", fresh.stage_since);
    await staffAlert(fresh, "Ready for your review", `${fresh.owner_label}'s files are read. Check the facts and the handover list.`, `review:${fresh.id}:${fresh.stage_since}`);
  }
  await processOutbox(10);
}

/** One consolidated "A few details are missing" email per distinct set of open items. */
export async function sendGapsEmail(engagementId: string) {
  const e = await loadEngagement(engagementId);
  if (!e) return;
  const open = await openOwnerRequests(e.id);
  if (!open.length) return;
  const digest = createHash("sha1").update(open.map((r) => r.id).sort().join(",")).digest("hex").slice(0, 16);
  if ((e as unknown as { gaps_digest: string | null }).gaps_digest === digest) return;
  const { count: docs } = await db().from("mgmt_documents").select("id", { count: "exact", head: true }).eq("engagement_id", e.id).in("read_status", ["read", "partial"]);
  await db().from("mgmt_engagements").update({ gaps_digest: digest }).eq("id", e.id);
  await mailOwners(e, "gaps_ready", digest, {
    gap_count: open.length,
    gap_summary: gapSummary(open),
    done_summary: docs ? `read ${docs} of your files` : null,
    guard: { openRequests: true, stages: ["waiting_on_owner", "collecting_files", "processing"] },
  });
}

/** The owner pressed "That's all for now" (or left the page): close the batch and send one receipt. */
export async function closeBatch(engagementId: string, batchId: string, actor: string) {
  const { data: b } = await db().from("mgmt_batches").select("*").eq("id", batchId).eq("engagement_id", engagementId).maybeSingle();
  if (!b || b.closed_at) return;
  const { data: docs } = await db().from("mgmt_documents").select("upload_status").eq("batch_id", batchId).is("parent_id", null);
  const received = (docs ?? []).filter((d) => d.upload_status === "received").length;
  const failed = (docs ?? []).filter((d) => d.upload_status !== "received").length;
  await db().from("mgmt_batches").update({ closed_at: new Date().toISOString(), file_count: received, failed_count: failed }).eq("id", batchId);
  await logEvent(engagementId, actor, "batch_closed", { received, failed });
  const e = await loadEngagement(engagementId);
  if (!e) return;
  if (received) await mailOwners(e, "batch_received", batchId, { file_count: received, failed_count: failed });
  if (["collecting_files", "waiting_on_owner"].includes(e.stage)) {
    const { count: pending } = await db().from("mgmt_documents").select("id", { count: "exact", head: true }).eq("engagement_id", e.id).in("read_status", ["waiting", "reading"]).eq("upload_status", "received");
    if (pending) await setStage(e, "processing", actor, "Owner finished a batch of files", { waiting_on: "us", next_action: "Read the new files", next_update_at: addBusinessDays(new Date(), 1).toISOString() });
    else await decideAfterFiles(e, actor);
  }
  await processOutbox(10);
}

/** "I don't have any files yet": allowed. Missing paperwork never ends onboarding by itself. */
export async function noFilesYet(engagementId: string, actor: string) {
  const e = await loadEngagement(engagementId);
  if (!e) return;
  await db().from("mgmt_engagements").update({ no_files_yet: true }).eq("id", e.id);
  await logEvent(e.id, actor, "owner_has_no_files", {});
  if (e.stage === "collecting_files") await decideAfterFiles({ ...e, no_files_yet: true }, actor);
}

/** After the owner answers questions. */
export async function afterOwnerAnswers(engagementId: string, actor: string) {
  const e = await loadEngagement(engagementId);
  if (!e) return;
  await db().from("mgmt_engagements").update({ last_owner_activity_at: new Date().toISOString() }).eq("id", e.id);
  await syncRequirements(e.id);
  const open = await openOwnerRequests(e.id);
  if (e.stage === "waiting_on_owner" && !open.length) {
    const nextUpdate = addBusinessDays(new Date(), 2).toISOString();
    const r = await setStage(e, "staff_review", actor, "Owner answered every needed question", { waiting_on: "us", next_action: "Check the owner's answers", next_update_at: nextUpdate });
    if (r.ok) {
      const fresh = (await loadEngagement(e.id))!;
      await mailOwners(fresh, "answers_received", fresh.stage_since);
      await staffAlert(fresh, "Owner answered everything", `${fresh.owner_label} answered every needed question. Review and plan the handover.`, `answers:${fresh.id}:${fresh.stage_since}`);
      await processOutbox(10);
    }
  }
}

export interface Progress {
  agreement: { label: string; done: boolean; waitingFor: string[] };
  files: { received: number; read: number; needsAttention: number; pending: number };
  owner: { done: number; total: number; open: number };
  us: { done: number; total: number; blockers: string[] };
  blocker: string | null;
}

export async function progressFor(e: Engagement): Promise<Progress> {
  const a = await liveAgreement(e.id);
  const signers = a ? await signersFor(a.id) : [];
  const [{ data: docs }, { data: reqs }, { data: checks }, { data: facts }] = await Promise.all([
    db().from("mgmt_documents").select("upload_status, read_status, drive_status").eq("engagement_id", e.id).is("parent_id", null),
    db().from("mgmt_requests").select("priority, status").eq("engagement_id", e.id),
    db().from("mgmt_handover").select("state, critical, label, property_key").eq("engagement_id", e.id),
    db().from("mgmt_facts").select("review_status, critical").eq("engagement_id", e.id),
  ]);
  const left = signers.filter((s) => s.status !== "signed");
  const recv = (docs ?? []).filter((d) => d.upload_status === "received");
  const weighted = (reqs ?? []).filter((r) => r.priority !== "helpful_history");
  const conflicts = (facts ?? []).filter((f) => f.review_status === "conflict").length;
  const toConfirm = (facts ?? []).filter((f) => f.critical && f.review_status === "proposed").length;
  const openChecks = (checks ?? []).filter((c) => c.state === "open");
  const usBlockers = [
    ...(conflicts ? [`${conflicts} conflicting ${conflicts === 1 ? "value" : "values"} to settle`] : []),
    ...(toConfirm ? [`${toConfirm} money or legal ${toConfirm === 1 ? "fact" : "facts"} to confirm`] : []),
    ...(a?.status === "partially_signed" && left.every((s) => s.kind === "manager") ? ["Prospera still has to sign"] : []),
    ...(a?.pdf_status === "failed" ? ["Signed copy failed to build"] : []),
  ];
  const ownerOpen = weighted.filter((r) => r.status === "open").length;
  let blocker: string | null = null;
  if (!a) blocker = "Agreement not sent yet";
  else if (left.length) blocker = `Waiting for ${left.map((s) => (s.kind === "manager" ? "Prospera" : s.name)).join(" and ")} to sign`;
  else if (e.stage === "processing") blocker = "We're reading the files";
  else if (ownerOpen && e.stage === "waiting_on_owner") blocker = `${ownerOpen} ${ownerOpen === 1 ? "detail" : "details"} needed from the owner`;
  else if (usBlockers.length) blocker = usBlockers[0];
  else if (openChecks.length && ["handover", "ready", "staff_review"].includes(e.stage)) blocker = `${openChecks.length} handover ${openChecks.length === 1 ? "check" : "checks"} open`;
  return {
    agreement: { label: a ? (a.status === "executed" ? "Signed by everyone" : left.length ? `${signers.length - left.length} of ${signers.length} signed` : a.status) : "Not sent", done: a?.status === "executed", waitingFor: left.map((s) => s.name) },
    files: { received: recv.length, read: recv.filter((d) => ["read", "partial", "duplicate"].includes(d.read_status)).length, needsAttention: recv.filter((d) => ["unreadable", "locked", "unsupported", "rejected"].includes(d.read_status) || d.drive_status === "failed").length, pending: recv.filter((d) => ["waiting", "reading"].includes(d.read_status)).length },
    owner: { done: weighted.filter((r) => OWNER_DONE.has(r.status)).length, total: weighted.length, open: ownerOpen },
    us: { done: (checks ?? []).filter((c) => c.state !== "open").length, total: (checks ?? []).length, blockers: usBlockers },
    blocker,
  };
}

/** Switch one property on. Others keep their own status. The engagement is "active" only when all are. */
export async function activateProperty(engagementId: string, propertyKey: string, effectiveDate: string, actor: string, extras: { statementDate?: string; checkInDate?: string; contact?: string }) {
  const e = await loadEngagement(engagementId);
  if (!e) return { ok: false as const, error: "Not found" };
  const a = await liveAgreement(e.id);
  if (a?.status !== "executed") return { ok: false as const, error: "The agreement isn't fully signed." };
  if (!["handover", "ready", "active"].includes(e.stage)) return { ok: false as const, error: "Move this to the handover step first." };
  const p = e.properties.find((x) => x.key === propertyKey);
  if (!p) return { ok: false as const, error: "Property not found" };
  if (p.status === "active") return { ok: true as const };
  const { data: open } = await db().from("mgmt_handover").select("label").eq("engagement_id", e.id).eq("property_key", propertyKey).eq("critical", true).eq("state", "open");
  if (open?.length) return { ok: false as const, error: `Finish or note an exception for: ${open.map((o) => o.label).join("; ")}` };
  const { count: conflicts } = await db().from("mgmt_facts").select("id", { count: "exact", head: true }).eq("engagement_id", e.id).eq("property_key", propertyKey).eq("review_status", "conflict");
  if (conflicts) return { ok: false as const, error: "Settle the conflicting values for this property first." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) return { ok: false as const, error: "Pick the agreed start date." };

  const props = e.properties.map((x) => (x.key === propertyKey ? { ...x, status: "active" as const, effective_date: effectiveDate, activated_at: new Date().toISOString(), activated_by: actor } : x));
  await db().from("mgmt_engagements").update({ properties: props, updated_at: new Date().toISOString() }).eq("id", e.id);
  await logEvent(e.id, actor, "property_activated", { property: propertyKey, effective_date: effectiveDate });
  const fresh = (await loadEngagement(e.id))!;
  const fmt = (d?: string) => (d ? torontoDate(`${d}T12:00:00`, { month: "long", day: "numeric", year: "numeric" }) : null);
  for (const s of await ownerSigner(e.id)) {
    await enqueue({ engagementId: e.id, template: "active", to: s.email, dedupeKey: `active:${e.id}:${propertyKey}:${s.id}`, payload: { signer_id: s.id, effective_date: fmt(effectiveDate), statement_date: fmt(extras.statementDate), check_in_date: fmt(extras.checkInDate), contact: extras.contact ?? fresh.assigned_to, property_override: `${p.address}${p.unit ? `, ${p.unit}` : ""}` } });
  }
  if (props.every((x) => x.status === "active")) await setStage(fresh, "active", actor, "Every property is switched on", { waiting_on: "none", next_action: null });
  await processOutbox(10);
  return { ok: true as const };
}

/** Daily: reminders on owner waits (2 and 5 business days), a staff task at 7, retries for copies, Drive and reads. */
export async function dailySweep(): Promise<Record<string, number>> {
  const out: Record<string, number> = { reminders: 0, staffTasks: 0, pdfRetries: 0, driveRetries: 0, readRetries: 0, batchesClosed: 0 };
  const now = new Date();
  const { data: list } = await db().from("mgmt_engagements").select("*").in("stage", ["awaiting_signatures", "collecting_files", "processing", "waiting_on_owner", "staff_review", "handover", "ready"]);
  for (const e of (list ?? []) as Engagement[]) {
    const since = new Date((e as unknown as { last_owner_activity_at: string | null }).last_owner_activity_at ?? e.stage_since);
    const waited = businessDaysBetween(new Date(Math.max(since.getTime(), new Date(e.stage_since).getTime())), now);
    const owners = await ownerSigner(e.id);

    if (e.stage === "awaiting_signatures") {
      for (const s of owners.filter((x) => x.status === "pending")) {
        for (const n of [2, 5]) if (waited >= n) {
          await enqueue({ engagementId: e.id, template: "reminder", to: s.email, dedupeKey: `remind-sign:${s.agreement_id}:${s.id}:${n}`, payload: { signer_id: s.id, heading: "Your agreement is waiting", subject: "Your management agreement is waiting for you", line: "Your management agreement is ready for you to read and sign. Need a change first? Tell us.", button: "Review my agreement", guard: { signerPending: s.id, agreementId: s.agreement_id } } });
          out.reminders++;
        }
      }
    }
    if (e.stage === "collecting_files" || e.stage === "waiting_on_owner") {
      const line = e.stage === "collecting_files" ? "When you have a minute, add the property files you have. You don't need to sort them. No files yet? Tell us on your page." : "A few details are still missing from your checklist. If you don't have something, just say so. That's an answer too.";
      for (const s of owners) for (const n of [2, 5]) if (waited >= n) {
        await enqueue({ engagementId: e.id, template: "reminder", to: s.email, dedupeKey: `remind:${e.id}:${e.stage}:${e.stage_since}:${s.id}:${n}`, payload: { signer_id: s.id, line, guard: { stages: [e.stage], ...(e.stage === "waiting_on_owner" ? { openRequests: true } : {}) } } });
        out.reminders++;
      }
    }
    if (e.waiting_on === "owner" && waited >= 7) {
      await staffAlert(e, "Owner hasn't replied in 7 business days", `${e.owner_label} has been at "${e.stage.replace(/_/g, " ")}" for ${waited} business days. Give them a call.`, `followup:${e.id}:${e.stage}:${e.stage_since}`);
      out.staffTasks++;
    }
    if (e.waiting_on === "us" && e.next_update_at && new Date(e.next_update_at) < now) {
      await staffAlert(e, "You promised an update", `${e.owner_label} was told they'd hear from us by ${torontoDate(e.next_update_at)}. Send a truthful update or finish the step.`, `promise:${e.id}:${e.next_update_at}`);
      out.staffTasks++;
    }
  }

  const { data: pdfs } = await db().from("mgmt_agreements").select("id").eq("status", "executed").in("pdf_status", ["pending", "failed"]);
  for (const a of pdfs ?? []) { await finalizeCopy(a.id, false); out.pdfRetries++; }

  const { data: driveDocs } = await db().from("mgmt_documents").select("id").in("drive_status", ["pending", "failed"]).eq("upload_status", "received").not("read_status", "in", "(waiting,reading,rejected,duplicate)").limit(50);
  for (const d of driveDocs ?? []) { await fileDocument(d.id); out.driveRetries++; }

  const { processDocument } = await import("./extract");
  const { data: stuck } = await db().from("mgmt_documents").select("id").eq("upload_status", "received").in("read_status", ["waiting", "reading"]).lt("created_at", new Date(Date.now() - 15 * 60_000).toISOString()).limit(20);
  for (const d of stuck ?? []) { await processDocument(d.id); out.readRetries++; }

  const { data: open } = await db().from("mgmt_batches").select("id, engagement_id").is("closed_at", null).lt("created_at", new Date(Date.now() - 6 * 3_600_000).toISOString());
  for (const b of open ?? []) { await closeBatch(b.engagement_id, b.id, "system"); out.batchesClosed++; }

  const sent = await processOutbox(50);
  return { ...out, ...sent };
}
