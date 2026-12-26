import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db, logEvent } from "@/lib/management/core";
import { staffAlert } from "@/lib/management/outbox";

export const dynamic = "force-dynamic";

// Resend delivery events (delivered / bounced / complained) for management onboarding emails.
// Set it up in Resend → Webhooks with this URL and put the signing secret in RESEND_WEBHOOK_SECRET.
function verified(req: NextRequest, raw: string): boolean {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return false;
  const id = req.headers.get("svix-id"), ts = req.headers.get("svix-timestamp"), sigs = req.headers.get("svix-signature");
  if (!id || !ts || !sigs || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key).update(`${id}.${ts}.${raw}`).digest("base64");
  return sigs.split(" ").some((s) => {
    const v = s.split(",")[1] ?? "";
    const a = Buffer.from(v), b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verified(req, raw)) return NextResponse.json({ error: "bad signature" }, { status: 401 });
  const evt = JSON.parse(raw) as { type: string; data: { email_id?: string } };
  const providerId = evt.data?.email_id;
  if (!providerId) return NextResponse.json({ ok: true });
  const { data: row } = await db().from("mgmt_outbox").select("id, engagement_id, template, to_email, status").eq("provider_id", providerId).maybeSingle();
  if (!row) return NextResponse.json({ ok: true });
  if (evt.type === "email.bounced" || evt.type === "email.complained") {
    await db().from("mgmt_outbox").update({ status: "bounced", error: evt.type }).eq("id", row.id);
    if (row.engagement_id) {
      await logEvent(row.engagement_id, "system", "email_bounced", { template: row.template, to: row.to_email });
      const { data: e } = await db().from("mgmt_engagements").select("id, owner_label, properties").eq("id", row.engagement_id).maybeSingle();
      if (e) await staffAlert(e, "An owner email bounced", `The "${row.template}" email to ${row.to_email} bounced. Check the address with the owner.`, `bounce:${row.id}`);
    }
  } else if (evt.type === "email.delivered" && row.engagement_id) {
    await logEvent(row.engagement_id, "system", "email_delivered", { template: row.template });
  }
  return NextResponse.json({ ok: true });
}
