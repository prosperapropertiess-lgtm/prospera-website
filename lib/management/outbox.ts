import { Resend } from "resend";
import { db, liveAgreement, loadEngagement, siteUrl, torontoDate, type Engagement, type Stage } from "./core";
import { FROM, STAFF_FROM, STAFF_INBOX, renderTemplate } from "./emails";
import { open } from "./secure";
import { propertyLabel } from "./terms";

// Transactional outbox. Every owner email is queued with a unique key (so retries can't send it
// twice), re-checked against the live state right before it goes out (so a stale reminder is
// dropped), and tracked queued → sent / failed / bounced / suppressed.

export interface Guard {
  stages?: Stage[];
  signerPending?: string;
  openRequests?: boolean;
  agreementId?: string;
}

export interface OutboxPayload {
  /** Resolve the owner's private link for this signer at send time. */
  signer_id?: string;
  admin?: boolean;
  guard?: Guard;
  attach_agreement?: string;
  [k: string]: unknown;
}

export async function enqueue(o: { engagementId: string | null; template: string; to: string; dedupeKey: string; payload?: OutboxPayload; sendAfter?: Date }) {
  const { data, error } = await db().from("mgmt_outbox").insert({
    engagement_id: o.engagementId,
    template: o.template,
    to_email: o.to.trim().toLowerCase(),
    dedupe_key: o.dedupeKey,
    payload: o.payload ?? {},
    send_after: (o.sendAfter ?? new Date()).toISOString(),
  }).select("id").maybeSingle();
  if (error && !/duplicate key/i.test(error.message)) console.error("[mgmt outbox] enqueue failed", error.message);
  return data?.id as string | undefined;
}

export async function staffAlert(e: Pick<Engagement, "id" | "owner_label" | "properties">, title: string, body: string, dedupeKey: string) {
  return enqueue({ engagementId: e.id, template: "staff_alert", to: STAFF_INBOX, dedupeKey: `staff:${dedupeKey}`, payload: { admin: true, title, body } });
}

async function ownerLink(signerId: string): Promise<string | null> {
  const { data } = await db().from("mgmt_signers").select("invite_sealed, invite_revoked_at, status").eq("id", signerId).maybeSingle();
  if (!data?.invite_sealed || data.invite_revoked_at) return null;
  try { return `${siteUrl()}/management/${open<string>(data.invite_sealed)}`; } catch { return null; }
}

async function guardHolds(e: Engagement | null, g: Guard | undefined): Promise<string | null> {
  if (!g) return null;
  if (!e) return "engagement gone";
  if (g.stages && !g.stages.includes(e.stage)) return `stage is now ${e.stage}`;
  if (g.signerPending) {
    const { data } = await db().from("mgmt_signers").select("status, invite_revoked_at").eq("id", g.signerPending).maybeSingle();
    if (!data || data.status !== "pending" || data.invite_revoked_at) return "signer no longer pending";
  }
  if (g.agreementId) {
    const a = await liveAgreement(e.id);
    if (!a || a.id !== g.agreementId) return "agreement replaced";
  }
  if (g.openRequests) {
    const { count } = await db().from("mgmt_requests").select("id", { count: "exact", head: true }).eq("engagement_id", e.id).eq("status", "open").in("priority", ["needed_for_handover", "needed_for_signing"]);
    if (!count) return "nothing open any more";
  }
  return null;
}

/** Send what's due. Safe to call from anywhere, any number of times. */
export async function processOutbox(limit = 20): Promise<{ sent: number; failed: number; suppressed: number }> {
  const res = { sent: 0, failed: 0, suppressed: 0 };
  const { data: due } = await db().from("mgmt_outbox").select("*").eq("status", "queued").lte("send_after", new Date().toISOString()).order("created_at").limit(limit);
  if (!due?.length) return res;
  const resend = new Resend(process.env.RESEND_API_KEY);

  for (const row of due) {
    const { data: claimed } = await db().from("mgmt_outbox").update({ status: "sending", attempts: row.attempts + 1 }).eq("id", row.id).eq("status", "queued").select("id");
    if (!claimed?.length) continue;
    const payload = (row.payload ?? {}) as OutboxPayload;
    try {
      const e = row.engagement_id ? await loadEngagement(row.engagement_id) : null;
      const stale = await guardHolds(e, payload.guard);
      if (stale) {
        await db().from("mgmt_outbox").update({ status: "suppressed", error: stale }).eq("id", row.id);
        res.suppressed++;
        continue;
      }
      let link = `${siteUrl()}/admin/management${e ? `/${e.id}` : ""}`;
      if (payload.signer_id) {
        const l = await ownerLink(payload.signer_id);
        if (!l) {
          await db().from("mgmt_outbox").update({ status: "suppressed", error: "owner link no longer valid" }).eq("id", row.id);
          res.suppressed++;
          continue;
        }
        link = l;
      }
      const label = e?.properties?.length ? (e.properties.length === 1 ? propertyLabel(e.properties[0]) : `${e.properties.length} properties`) : "your property";
      const mail = renderTemplate(row.template, {
        ...payload,
        first_name: e?.owner_first_name,
        owner_label: e?.owner_label,
        property_label: typeof payload.property_override === "string" ? payload.property_override : label,
        staff_name: e?.assigned_to,
        next_update: e?.next_update_at ? torontoDate(e.next_update_at, { weekday: "long", month: "long", day: "numeric" }) : null,
        link,
      });

      const attachments: { filename: string; content: Buffer }[] = [];
      if (payload.attach_agreement) {
        const { data: a } = await db().from("mgmt_agreements").select("pdf_status, pdf_path, version").eq("id", payload.attach_agreement).maybeSingle();
        if (a?.pdf_status === "ready" && a.pdf_path) {
          const { data: file } = await db().storage.from("management-files").download(a.pdf_path);
          if (file) attachments.push({ filename: `Prospera-management-agreement-v${a.version}-signed.pdf`, content: Buffer.from(await file.arrayBuffer()) });
        }
      }

      const { data, error } = await resend.emails.send({
        from: payload.admin ? STAFF_FROM : FROM,
        to: [row.to_email],
        replyTo: "hello@prosperaproperties.co",
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        ...(attachments.length ? { attachments } : {}),
      }, { idempotencyKey: `mgmt-${row.id}` });
      if (error) throw new Error(error.message);
      await db().from("mgmt_outbox").update({ status: "sent", provider_id: data?.id ?? null, sent_at: new Date().toISOString(), error: null }).eq("id", row.id);
      res.sent++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const tries = row.attempts + 1;
      const final = tries >= 5;
      await db().from("mgmt_outbox").update({
        status: final ? "failed" : "queued",
        error: msg.slice(0, 500),
        send_after: new Date(Date.now() + tries * 15 * 60_000).toISOString(),
      }).eq("id", row.id);
      res.failed++;
      if (final && row.template !== "staff_alert" && row.engagement_id) {
        const e = await loadEngagement(row.engagement_id);
        if (e) await staffAlert(e, "An owner email failed", `The "${row.template}" email to ${row.to_email} failed 5 times: ${msg.slice(0, 200)}. Retry it from the Emails tab.`, `outbox-failed:${row.id}`);
      }
    }
  }
  return res;
}

/** Send one code email right now (codes can't wait for a queue). */
export async function sendCodeNow(to: string, code: string): Promise<boolean> {
  const mail = renderTemplate("otp", { code, property_label: "", link: "" });
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({ from: FROM, to: [to], subject: mail.subject, html: mail.html, text: mail.text });
  if (error) console.error("[mgmt] code email failed", error.message);
  return !error;
}
