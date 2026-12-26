import { contentDigest, renderContract, signingStatement, withSignatures } from "./contract";
import { db, liveAgreement, loadEngagement, logEvent, setStage, signersFor, torontoDateTime, type Agreement, type Engagement, type Signer } from "./core";
import { newToken, sha } from "./auth";
import { enqueue, processOutbox, staffAlert } from "./outbox";
import { buildAgreementPdf } from "./pdf";
import { seal } from "./secure";
import { STATEMENT_VERSION, TEMPLATE_VERSION, issueProblems, type SignerLine } from "./terms";
import { fileSignedAgreement } from "./drive";

// Issuing, signing and execution. The order the business chose: the owner signs first, then an
// authorized Prospera person signs in admin. The agreement is only "executed" when every required
// signer has signed the same frozen version; only then does onboarding (file upload) open.

const INVITE_DAYS = 30;
const PORTAL_DAYS = 365;

export function draftSigners(e: Engagement): SignerLine[] {
  return ((e as unknown as { draft_signers: SignerLine[] }).draft_signers ?? []);
}

/**
 * Send an agreement. With managerSignsNow, pressing "Sign and send" is Prospera's own signature: it's
 * recorded against this exact version before the owner is invited, so the owner's signature completes it.
 */
export async function issueAgreement(e: Engagement, actor: string, opts: { managerSignsNow?: boolean; ip?: string | null; ua?: string | null } = {}): Promise<{ ok: true; agreementId: string } | { ok: false; problems: string[] }> {
  const signers = draftSigners(e);
  const problems = issueProblems(e.terms, e.properties, signers, e.terms._reviewed === "yes");
  if (problems.length) return { ok: false, problems };

  const current = await liveAgreement(e.id);
  if (current?.status === "executed") return { ok: false, problems: ["This agreement is already fully signed. Changes need a signed amendment, not a new version."] };

  const { data: last } = await db().from("mgmt_agreements").select("version").eq("engagement_id", e.id).order("version", { ascending: false }).limit(1);
  const version = (last?.[0]?.version ?? 0) + 1;

  if (current) {
    await db().from("mgmt_agreements").update({ status: "superseded" }).eq("id", current.id);
    await db().from("mgmt_signers").update({ invite_revoked_at: new Date().toISOString(), status: "superseded", session_hash: null }).eq("agreement_id", current.id).eq("status", "pending");
    await logEvent(e.id, actor, "agreement_superseded", { version: current.version, reason: "New version issued. Old invitations stopped working." });
  }

  const terms = { ...e.terms };
  delete (terms as Record<string, string>)._reviewed;
  const id = crypto.randomUUID();
  let body: string;
  try {
    body = renderContract({ terms, properties: e.properties, signers, agreementId: id, version });
  } catch (err) {
    return { ok: false, problems: [err instanceof Error ? err.message : "Couldn't build the contract."] };
  }
  const digest = contentDigest(body, terms, e.properties, signers);

  const { error } = await db().from("mgmt_agreements").insert({
    id, engagement_id: e.id, version, status: "issued", template_version: TEMPLATE_VERSION, terms, body_md: body, content_digest: digest, issued_by: actor,
  });
  if (error) return { ok: false, problems: [error.message] };

  const owners = signers.filter((s) => s.kind === "owner");
  const manager = signers.find((s) => s.kind === "manager")!;
  const rows: Record<string, unknown>[] = [];
  const tokens: { email: string; idx: number }[] = [];
  owners.forEach((s, i) => {
    const token = newToken();
    rows.push({
      engagement_id: e.id, agreement_id: id, kind: "owner", sort: i, name: s.name.trim(), email: s.email.trim().toLowerCase(), role_label: s.role_label.trim(), represents: s.represents.trim(),
      invite_hash: sha(token), invite_sealed: seal(token), invite_expires_at: new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString(),
    });
    tokens.push({ email: s.email, idx: i });
  });
  rows.push({ engagement_id: e.id, agreement_id: id, kind: "manager", sort: 0, name: manager.name.trim(), email: manager.email.trim().toLowerCase(), role_label: manager.role_label.trim(), represents: manager.represents.trim() });
  const { data: inserted, error: sErr } = await db().from("mgmt_signers").insert(rows).select("id, kind, email");
  if (sErr) return { ok: false, problems: [sErr.message] };

  if (opts.managerSignsNow) {
    const m = (inserted ?? []).find((s) => s.kind === "manager")!;
    const now = new Date().toISOString();
    const managerOf = terms.manager_legal_name ? `${terms.manager_legal_name}, doing business as Prospera Properties` : manager.represents;
    await db().from("mgmt_signers").update({
      status: "signed", signed_at: now, email_verified_at: now, typed_name: manager.name.trim(), role_confirmed: true, esign_consent: true,
      statement_text: signingStatement(manager.name.trim(), manager.role_label.trim(), managerOf).replace("When I finish Slide to sign", "When I press Sign and send"),
      statement_version: STATEMENT_VERSION, signing_method: "button", signed_digest: digest, signed_ip: opts.ip ?? null, signed_user_agent: opts.ua?.slice(0, 300) ?? null, idempotency_key: `issue:${id}`,
    }).eq("id", m.id).eq("status", "pending");
    await db().from("mgmt_agreements").update({ status: "partially_signed" }).eq("id", id).eq("status", "issued");
    await logEvent(e.id, actor, "signed", { signer: manager.name, role: manager.role_label, kind: "manager", version, digest, method: "sign_and_send" });
  }

  await setStage(e, "awaiting_signatures", actor, `Agreement version ${version} issued`, { waiting_on: "owner", next_action: "Owner reads and signs the agreement" });
  await logEvent(e.id, actor, "agreement_issued", { version, digest, signers: signers.map((s) => ({ name: s.name, kind: s.kind, role: s.role_label })) });

  for (const s of inserted ?? []) {
    if (s.kind !== "owner") continue;
    await enqueue({ engagementId: e.id, template: "agreement_issued", to: s.email, dedupeKey: `issued:${id}:${s.id}`, payload: { signer_id: s.id, guard: { signerPending: s.id, agreementId: id } } });
  }
  await processOutbox(5);
  return { ok: true, agreementId: id };
}

export interface SignInput {
  typedName: string;
  roleConfirmed: boolean;
  esignConsent: boolean;
  statementAccepted: boolean;
  method: "slide" | "button";
  digest: string;
  version: number;
  idempotencyKey: string;
}

const norm = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

export type SignResult = { ok: true; already?: boolean; executed: boolean; waitingFor: string[] } | { ok: false; error: string; code?: string };

/**
 * Record one signature. Safe to call twice: the second call returns the first result. A signature
 * only counts against the exact version and digest the signer was shown.
 */
export async function recordSignature(signerId: string, input: SignInput, meta: { ip: string | null; ua: string | null; actor: string; verifiedAt?: string }): Promise<SignResult> {
  const { data: s } = await db().from("mgmt_signers").select("*").eq("id", signerId).maybeSingle();
  if (!s) return { ok: false, error: "We couldn't find this signer." };
  const { data: a } = await db().from("mgmt_agreements").select("*").eq("id", s.agreement_id).maybeSingle();
  if (!a) return { ok: false, error: "We couldn't find this agreement." };

  if (s.status === "signed") {
    const rest = await signersFor(a.id);
    return { ok: true, already: true, executed: a.status === "executed", waitingFor: rest.filter((x) => x.status !== "signed").map(labelFor) };
  }
  if (s.status === "superseded" || !["issued", "partially_signed"].includes(a.status)) return { ok: false, code: "superseded", error: "This version was replaced. Open the newest email from us to sign the current one." };
  if (input.version !== a.version || input.digest !== a.content_digest) return { ok: false, code: "changed", error: "The agreement changed since you opened it. Refresh the page to see the current version." };
  if (s.kind === "owner" && !s.email_verified_at) return { ok: false, error: "Confirm your email code first." };
  if (!input.roleConfirmed || !input.esignConsent || !input.statementAccepted) return { ok: false, error: "Tick each box before you sign." };
  if (norm(input.typedName) !== norm(s.name)) return { ok: false, error: `Type your full legal name exactly as it shows: ${s.name}. If that name is wrong, tap "Ask for a change".` };
  if (!input.idempotencyKey || input.idempotencyKey.length < 16) return { ok: false, error: "Refresh the page and try again." };

  const ownerName = a.terms.owner_legal_names;
  const statement = signingStatement(s.name, s.role_label, s.kind === "manager" ? (a.terms.manager_legal_name ? `${a.terms.manager_legal_name}, doing business as Prospera Properties` : s.represents) : s.represents || ownerName);
  const now = new Date().toISOString();
  const { data: updated, error } = await db().from("mgmt_signers").update({
    status: "signed", signed_at: now, typed_name: input.typedName.trim(), role_confirmed: true, esign_consent: true,
    statement_text: statement, statement_version: STATEMENT_VERSION, signing_method: input.method, signed_digest: a.content_digest,
    signed_ip: meta.ip, signed_user_agent: meta.ua?.slice(0, 300) ?? null, idempotency_key: input.idempotencyKey,
    ...(meta.verifiedAt ? { email_verified_at: meta.verifiedAt } : {}),
  }).eq("id", s.id).eq("status", "pending").select("id");

  if (error && /idempotency_key/.test(error.message)) {
    const { data: again } = await db().from("mgmt_signers").select("status").eq("id", s.id).maybeSingle();
    if (again?.status === "signed") return recordSignature(signerId, input, meta);
  }
  if (error) return { ok: false, error: "We couldn't save your signature. Nothing was signed. Try again." };
  if (!updated?.length) return recordSignature(signerId, input, meta);

  await logEvent(s.engagement_id, meta.actor, "signed", { signer: s.name, role: s.role_label, kind: s.kind, version: a.version, digest: a.content_digest, method: input.method });

  const all = await signersFor(a.id);
  const left = all.filter((x) => x.status !== "signed");
  const e = await loadEngagement(s.engagement_id);
  if (!e) return { ok: true, executed: false, waitingFor: left.map(labelFor) };

  if (left.length) {
    await db().from("mgmt_agreements").update({ status: "partially_signed" }).eq("id", a.id).eq("status", "issued");
    const managerLeft = left.some((x) => x.kind === "manager");
    const ownersLeft = left.filter((x) => x.kind === "owner");
    await db().from("mgmt_engagements").update({
      waiting_on: ownersLeft.length ? "owner" : "us",
      next_action: ownersLeft.length ? `Waiting for ${ownersLeft.map((x) => x.name).join(" and ")} to sign` : "Prospera signs the agreement",
      updated_at: now,
    }).eq("id", e.id);
    if (s.kind === "owner") {
      await enqueue({ engagementId: e.id, template: "signature_saved", to: s.email, dedupeKey: `saved:${a.id}:${s.id}`, payload: { signer_id: s.id, remaining: left.map(labelFor).join(" and ") } });
      if (!ownersLeft.length && managerLeft) await staffAlert(e, "Your signature is needed", `${e.owner_label} signed version ${a.version}. Sign it in admin to open their onboarding.`, `needsig:${a.id}`);
    }
    await processOutbox(5);
    return { ok: true, executed: false, waitingFor: left.map(labelFor) };
  }

  const { data: won } = await db().from("mgmt_agreements").update({ status: "executed", executed_at: now, pdf_status: "pending" }).eq("id", a.id).in("status", ["issued", "partially_signed"]).select("id");
  if (won?.length) {
    await logEvent(e.id, "system", "agreement_executed", { version: a.version, digest: a.content_digest });
    // Owner links keep working for their page after signing.
    await db().from("mgmt_signers").update({ invite_expires_at: new Date(Date.now() + PORTAL_DAYS * 86_400_000).toISOString() }).eq("agreement_id", a.id).eq("kind", "owner");
    const fresh = (await loadEngagement(e.id))!;
    await setStage(fresh, "collecting_files", "system", "Agreement fully signed", { waiting_on: "owner", next_action: "Owner adds property files" });
    await seedOnboarding(fresh);
    await finalizeCopy(a.id, true);
  }
  return { ok: true, executed: true, waitingFor: [] };
}

export function labelFor(s: Pick<Signer, "kind" | "name">): string {
  return s.kind === "manager" ? "Prospera's signature" : s.name;
}

/** Build the signed PDF, store it, file it, then send the one "you're signed" email. Retried by cron. */
export async function finalizeCopy(agreementId: string, sendWelcome: boolean): Promise<boolean> {
  const { data: a } = await db().from("mgmt_agreements").select("*").eq("id", agreementId).maybeSingle() as { data: Agreement | null };
  if (!a || a.status !== "executed") return false;
  const signers = await signersFor(a.id);
  const owners = signers.filter((s) => s.kind === "owner");
  let ok = false;
  try {
    const { data: events } = await db().from("mgmt_events").select("at, actor, action").eq("engagement_id", a.engagement_id)
      .in("action", ["agreement_issued", "email_verified", "agreement_viewed", "signed", "agreement_executed"]).gte("at", a.issued_at).order("at");
    const body = withSignatures(a.body_md, signers.map((s) => ({
      email: s.email,
      record: s.signed_at ? `Signed electronically as "${s.typed_name}" (${s.signing_method === "slide" ? "Slide to sign" : "Sign agreement button"})` : null,
      at: s.signed_at ? torontoDateTime(s.signed_at) : null,
    })));
    const pdf = await buildAgreementPdf({
      body, agreementId: a.id, version: a.version, digest: a.content_digest, executedAt: a.executed_at, preview: false,
      signers: signers.map((s) => ({ ...s })), events: (events ?? []).map((x) => ({ at: x.at, actor: x.actor.startsWith("owner:") ? "owner" : x.actor, action: x.action })),
    });
    const path = `${a.engagement_id}/agreement/v${a.version}-signed-${a.content_digest.slice(0, 12)}.pdf`;
    const { error } = await db().storage.from("management-files").upload(path, Buffer.from(pdf), { contentType: "application/pdf", upsert: true });
    if (error) throw new Error(error.message);
    await db().from("mgmt_agreements").update({ pdf_status: "ready", pdf_path: path, pdf_error: null }).eq("id", a.id);
    await logEvent(a.engagement_id, "system", "signed_copy_ready", { version: a.version });
    ok = true;
    fileSignedAgreement(a.engagement_id, path, a.version).catch((err) => console.error("[mgmt] drive agreement filing failed", err?.message));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db().from("mgmt_agreements").update({ pdf_status: "failed", pdf_error: msg.slice(0, 400) }).eq("id", a.id);
    const e = await loadEngagement(a.engagement_id);
    if (e) await staffAlert(e, "Signed copy didn't build", `The agreement is fully signed, but the PDF failed: ${msg.slice(0, 200)}. It will retry. The signatures are safe.`, `pdf-failed:${a.id}`);
  }

  for (const s of owners) {
    if (sendWelcome) {
      await enqueue({ engagementId: a.engagement_id, template: "executed", to: s.email, dedupeKey: `executed:${a.id}:${s.id}`, payload: { signer_id: s.id, attach_agreement: ok ? a.id : undefined, pdf_attached: ok } });
    } else if (ok) {
      await enqueue({ engagementId: a.engagement_id, template: "copy_ready", to: s.email, dedupeKey: `copy:${a.id}:${s.id}`, payload: { signer_id: s.id, attach_agreement: a.id } });
    }
  }
  await processOutbox(10);
  return ok;
}

/** First set of owner questions and handover checks, once the agreement is executed. */
async function seedOnboarding(e: Engagement) {
  const { syncRequirements, seedHandover } = await import("./intake");
  await syncRequirements(e.id);
  await seedHandover(e.id);
}
