import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { staffEmail } from "@/lib/nx/jobs";

// "Report incorrect information" on a neighbourhood page. Stored for review; staff get an email.
export async function POST(req: NextRequest) {
  if (!rateLimit(`nx-report:${getClientIp(req)}`, 5, 3600000).allowed) return NextResponse.json({ error: "Too many reports. Try again later." }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const message = String(body.message ?? "").trim().slice(0, 2000);
  const slug = String(body.slug ?? "").replace(/[^a-z0-9-]/g, "").slice(0, 60);
  const contact = String(body.contact ?? "").trim().slice(0, 200) || null;
  if (message.length < 5) return NextResponse.json({ error: "Tell us what's wrong." }, { status: 400 });
  await getSupabaseAdmin().from("nx_reports").insert({ slug, message, contact });
  await staffEmail(`Neighbourhood correction: ${slug || "explorer"}`, `${message}\n\nContact: ${contact ?? "none given"}\nPage: https://residents.prosperaproperties.co/neighbourhoods/${slug}`);
  return NextResponse.json({ ok: true });
}
