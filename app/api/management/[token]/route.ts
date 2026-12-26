import { after, NextRequest, NextResponse } from "next/server";
import { authedSigner, clientIp, issueOtp, maskEmail, sameOrigin, sessionCookie, signerForInvite, verifyOtp } from "@/lib/management/auth";
import { db, liveAgreement, loadEngagement, logEvent } from "@/lib/management/core";
import { processDocument } from "@/lib/management/extract";
import { REQ_BY_KEY, syncRequirements } from "@/lib/management/intake";
import { ownerView } from "@/lib/management/owner-view";
import { sendCodeNow, staffAlert } from "@/lib/management/outbox";
import { afterOwnerAnswers, closeBatch, noFilesYet } from "@/lib/management/progress";
import { lastDigits, seal, secureReady } from "@/lib/management/secure";
import { recordSignature } from "@/lib/management/signing";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_FILE = 50 * 1024 * 1024;
const MAX_BATCH = 100;
const ANSWER_STATES = ["answered", "dont_know", "dont_have", "not_applicable", "ask_manager"] as const;

const no = (msg: string, status = 400, extra: Record<string, unknown> = {}) => NextResponse.json({ error: msg, ...extra }, { status });

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const s = await signerForInvite(token);
  if (!s) return no("This link doesn't work any more. It may have been replaced by a newer email from us.", 404);
  const authed = await authedSigner(req, token);
  if (!authed) return NextResponse.json({ verified: false, name: s.name.split(" ")[0], email: maskEmail(s.email) });
  const view = await ownerView(authed);
  if (!view) return no("Not found", 404);
  return NextResponse.json({ verified: true, ...view }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!sameOrigin(req)) return no("Bad request", 403);
  const body = await req.json().catch(() => ({})) as Record<string, unknown>;
  const action = String(body.action ?? "");
  const ip = clientIp(req) ?? "unknown";

  if (action === "send_code") {
    const rl = rateLimit(`mgmt-otp:${ip}`, 10, 3_600_000);
    if (!rl.allowed) return no("Too many tries from here. Wait a bit and try again.", 429);
    const s = await signerForInvite(token);
    if (!s) return no("This link doesn't work any more.", 404);
    const r = await issueOtp(s);
    if ("error" in r) return no(r.error, 429);
    const sent = await sendCodeNow(s.email, r.code);
    if (!sent) return no("We couldn't send the code. Try again in a minute.", 502);
    return NextResponse.json({ ok: true, email: maskEmail(s.email) });
  }

  if (action === "verify_code") {
    const s = await signerForInvite(token);
    if (!s) return no("This link doesn't work any more.", 404);
    const r = await verifyOtp(s, String(body.code ?? ""));
    if ("error" in r) return no(r.error, 400);
    await logEvent(s.engagement_id, `owner:${s.id}`, "email_verified", { signer: s.name });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(sessionCookie(r.session));
    return res;
  }

  const s = await authedSigner(req, token);
  if (!s) return no("Please confirm your email code again.", 401, { code: "reauth" });
  const actor = `owner:${s.id}`;
  const e = await loadEngagement(s.engagement_id);
  if (!e) return no("Not found", 404);

  if (action === "viewed") {
    await logEvent(e.id, actor, "agreement_viewed", { signer: s.name });
    return NextResponse.json({ ok: true });
  }

  if (action === "sign") {
    const r = await recordSignature(s.id, {
      typedName: String(body.typedName ?? ""),
      roleConfirmed: body.roleConfirmed === true,
      esignConsent: body.esignConsent === true,
      statementAccepted: body.statementAccepted === true,
      method: body.method === "button" ? "button" : "slide",
      digest: String(body.digest ?? ""),
      version: Number(body.version),
      idempotencyKey: String(body.idempotencyKey ?? ""),
    }, { ip: clientIp(req), ua: req.headers.get("user-agent"), actor });
    if (!r.ok) return no(r.error, 409, { code: r.code });
    return NextResponse.json(r);
  }

  if (action === "message") {
    const kind = ["change", "help", "paper"].includes(String(body.kind)) ? String(body.kind) : "help";
    const text = String(body.text ?? "").trim().slice(0, 3000);
    if (kind !== "paper" && text.length < 3) return no("Tell us a little more.");
    await logEvent(e.id, actor, kind === "change" ? "change_requested" : kind === "paper" ? "paper_signing_requested" : "help_requested", { signer: s.name, text });
    if (kind === "change") await db().from("mgmt_engagements").update({ waiting_on: "us", next_action: "Owner asked for a change to the agreement" }).eq("id", e.id);
    const title = kind === "change" ? "Owner asked for a change" : kind === "paper" ? "Owner wants to sign on paper" : "Owner asked for help";
    await staffAlert(e, title, `${s.name} wrote: ${text || "(no message)"}`, `msg:${e.id}:${Date.now()}`);
    const { processOutbox } = await import("@/lib/management/outbox");
    await processOutbox(3);
    return NextResponse.json({ ok: true });
  }

  // Everything below needs a fully signed agreement.
  const a = await liveAgreement(e.id);
  if (a?.status !== "executed") return no("Your files area opens once the agreement is fully signed.", 403);
  if (["cancelled", "declined"].includes(e.stage)) return no("This setup has been closed. Contact us if you need help.", 403);

  if (action === "upload_start") {
    const files = Array.isArray(body.files) ? (body.files as { name: string; size: number; type?: string }[]).slice(0, MAX_BATCH) : [];
    if (!files.length) return no("Pick some files first.");
    let batchId = typeof body.batchId === "string" ? body.batchId : null;
    if (batchId) {
      const { data: b } = await db().from("mgmt_batches").select("id, closed_at").eq("id", batchId).eq("engagement_id", e.id).maybeSingle();
      if (!b || b.closed_at) batchId = null;
    }
    if (!batchId) {
      const { data: b } = await db().from("mgmt_batches").insert({ engagement_id: e.id, uploaded_by: actor }).select("id").single();
      batchId = b!.id;
    }
    const out: { docId: string; name: string; path?: string; token?: string; error?: string }[] = [];
    for (const f of files) {
      const name = String(f.name ?? "file").replace(/[\\/]+/g, "_").replace(/[^\w.\- ()]+/g, "_").slice(0, 140) || "file";
      if (!(Number(f.size) > 0)) { out.push({ docId: "", name, error: "This file is empty." }); continue; }
      if (Number(f.size) > MAX_FILE) { out.push({ docId: "", name, error: "Too big. Each file can be up to 50 MB." }); continue; }
      const id = crypto.randomUUID();
      const path = `${e.id}/uploads/${id}/${name}`;
      const { data: signed, error } = await db().storage.from("management-files").createSignedUploadUrl(path);
      if (error || !signed) { out.push({ docId: "", name, error: "Couldn't start this upload. Try again." }); continue; }
      await db().from("mgmt_documents").insert({ id, engagement_id: e.id, batch_id: batchId, uploaded_by: actor, original_name: name, size_bytes: Number(f.size), claimed_mime: String(f.type ?? "").slice(0, 100) || null, storage_path: path, upload_status: "expected" });
      out.push({ docId: id, name, path, token: signed.token });
    }
    return NextResponse.json({ batchId, files: out });
  }

  if (action === "upload_done") {
    const docId = String(body.docId ?? "");
    const ok = body.ok === true;
    const { data: d } = await db().from("mgmt_documents").select("id, storage_path, upload_status").eq("id", docId).eq("engagement_id", e.id).maybeSingle();
    if (!d) return no("Not found", 404);
    if (d.upload_status === "received") return NextResponse.json({ ok: true });
    if (ok) {
      // Trust what's stored, not what the browser says: confirm the bytes are really there.
      const folder = d.storage_path.split("/").slice(0, -1).join("/");
      const { data: listed } = await db().storage.from("management-files").list(folder);
      const there = (listed ?? []).find((x) => d.storage_path.endsWith(`/${x.name}`));
      if (!there) return no("We didn't get that file. Try it again.", 409);
      await db().from("mgmt_documents").update({ upload_status: "received", size_bytes: (there.metadata as { size?: number } | null)?.size ?? undefined }).eq("id", d.id);
      await db().from("mgmt_engagements").update({ last_owner_activity_at: new Date().toISOString() }).eq("id", e.id);
      after(() => processDocument(d.id).catch((err) => console.error("[mgmt] read failed", err)));
    } else {
      await db().from("mgmt_documents").update({ upload_status: "failed" }).eq("id", d.id);
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "close_batch") {
    const batchId = String(body.batchId ?? "");
    after(() => closeBatch(e.id, batchId, actor).catch((err) => console.error("[mgmt] close batch failed", err)));
    return NextResponse.json({ ok: true });
  }

  if (action === "no_files") {
    await noFilesYet(e.id, actor);
    return NextResponse.json({ ok: true });
  }

  if (action === "answer") {
    const id = String(body.requestId ?? "");
    const status = String(body.status ?? "answered");
    const answer = String(body.answer ?? "").trim().slice(0, 4000);
    if (!(ANSWER_STATES as readonly string[]).includes(status)) return no("Pick an answer.");
    if (status === "answered" && !answer) return no("Type an answer, or pick one of the other choices.");
    const { data: r } = await db().from("mgmt_requests").select("id, key, property_key, status").eq("id", id).eq("engagement_id", e.id).maybeSingle();
    if (!r) return no("Not found", 404);
    if (["accepted", "satisfied"].includes(r.status)) return no("We've already checked this one. Message us if it changed.");
    await db().from("mgmt_requests").update({ status, answer: answer || null, answered_at: new Date().toISOString(), answered_by: actor }).eq("id", r.id);
    await logEvent(e.id, actor, "owner_answered", { question: r.key, property: r.property_key, status });
    // Two answers change what else we need to ask.
    if (r.key === "occupancy" && ["occupied", "vacant"].includes(answer)) {
      const props = e.properties.map((p) => (p.key === r.property_key ? { ...p, occupancy: answer } : p));
      await db().from("mgmt_engagements").update({ properties: props }).eq("id", e.id);
      await syncRequirements(e.id);
    }
    if (r.key === "current_manager" && ["yes", "no"].includes(answer)) {
      await db().from("mgmt_engagements").update({ has_current_manager: answer === "yes" }).eq("id", e.id);
      await syncRequirements(e.id);
      const { seedHandover } = await import("@/lib/management/intake");
      await seedHandover(e.id);
    }
    after(() => afterOwnerAnswers(e.id, actor).catch((err) => console.error("[mgmt] after answers failed", err)));
    return NextResponse.json({ ok: true, needs: REQ_BY_KEY[r.key]?.short ?? null });
  }

  if (action === "secure") {
    if (!secureReady()) return no("The secure form isn't switched on yet. Call us and we'll take it by phone.", 503);
    const kind = body.kind === "access" ? "access" : "payout";
    const propertyKey = kind === "access" ? String(body.propertyKey ?? "*") : "*";
    let hint: string;
    let payload: Record<string, string>;
    if (kind === "payout") {
      const holder = String(body.holder ?? "").trim(), institution = String(body.institution ?? "").replace(/\D/g, ""), transit = String(body.transit ?? "").replace(/\D/g, ""), account = String(body.account ?? "").replace(/\D/g, "");
      if (!holder || institution.length !== 3 || transit.length !== 5 || account.length < 5 || account.length > 12) return no("Check the numbers. Institution is 3 digits, transit is 5, account is 5 to 12.");
      payload = { holder, institution, transit, account };
      hint = `Account ending ${lastDigits(account)}`;
    } else {
      const codes = String(body.codes ?? "").trim().slice(0, 2000);
      if (!codes) return no("Type the codes or access notes.");
      payload = { codes };
      hint = "Access codes saved";
    }
    await db().from("mgmt_secure").update({ superseded_at: new Date().toISOString() }).eq("engagement_id", e.id).eq("kind", kind).eq("property_key", propertyKey).is("superseded_at", null);
    await db().from("mgmt_secure").insert({ engagement_id: e.id, property_key: propertyKey, kind, ciphertext: seal(payload), hint, submitted_by: actor });
    await logEvent(e.id, actor, kind === "payout" ? "payout_details_submitted" : "access_codes_submitted", { hint });
    await staffAlert(e, kind === "payout" ? "Payout details to verify" : "Access codes added", kind === "payout" ? `${s.name} added payout details (${hint}). Call them on a number you already have to confirm before using it.` : `${s.name} added access codes for a property.`, `secure:${e.id}:${kind}:${Date.now()}`);
    after(() => afterOwnerAnswers(e.id, actor).catch(() => undefined));
    return NextResponse.json({ ok: true, hint });
  }

  return no("Unknown action");
}
