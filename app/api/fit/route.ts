import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { notifyFitSubmitted } from "@/lib/fit-notify";
import { getSupabaseAdmin } from "@/lib/supabase";
import { rateLimit } from "@/lib/rate-limit";
import { FIT_WRITABLE_FIELDS, cleanFitValue } from "@/lib/fit-form";
import { openCallForEmail, notifyEngineOfFit } from "@/lib/rent-engine/fit";
import { after } from "next/server";

export const maxDuration = 300;

// Evergreen entry point: anyone can submit, each submission becomes its own discovery row.
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  if (!rateLimit(`fit-new:${ip}`, 5, 60 * 60_000).allowed) {
    return NextResponse.json({ error: "Too many tries, please try again later" }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  if (body.website) return NextResponse.json({ ok: true }); // honeypot: pretend success

  const email = String(body.landlord_email ?? "").trim().slice(0, 200);
  const name = String(body.landlord_name ?? "").trim();
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) {
    return NextResponse.json({ error: "Name and a valid email are required" }, { status: 400 });
  }

  const row: Record<string, unknown> = {};
  for (const f of FIT_WRITABLE_FIELDS) {
    if (!(f in body)) continue;
    row[f] = cleanFitValue(body[f]);
  }

  const now = new Date().toISOString();
  const db = getSupabaseAdmin();

  // Ebin already took this owner's call: fill in that call instead of making a new row,
  // then ping the rental analysis engine so the price uses these answers.
  const open = await openCallForEmail(email);
  if (open) {
    const { error } = await db.from("discovery_calls")
      .update({ ...row, fit_submitted_at: now, outcome: "pending_decision", updated_at: now }).eq("id", open.id);
    if (error) return NextResponse.json({ error: "Couldn't save, try again" }, { status: 500 });
    after(() => notifyEngineOfFit(open.id).catch((e) => console.error("[fit] engine ping failed:", e?.message)));
    await notifyFitSubmitted(open.id, name);
    return NextResponse.json({ ok: true });
  }

  const { data, error } = await db
    .from("discovery_calls")
    .insert({
      ...row,
      landlord_email: email,
      source: "link",
      fit_token: `fit-${randomBytes(9).toString("hex")}`,
      fit_sent_at: now,
      fit_submitted_at: now,
      outcome: "pending_decision",
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "Couldn't save, try again" }, { status: 500 });

  await notifyFitSubmitted(data.id, name);

  return NextResponse.json({ ok: true });
}
