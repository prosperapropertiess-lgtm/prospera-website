import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { sendInfoRequest, infoRequestLink, REQUESTABLE, sendEmail } from "@/lib/application-info-request";
import { esc } from "@/lib/application-emails";
import { DOC_LABELS, type DocType } from "@/lib/application-requirements";

// Bot API: see past "send us more" requests (GET) or email the applicant a new
// one (POST) — same flow as the "Ask for more" button in admin.

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyApiKey(req, "applications");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const { data } = await supabaseAdmin.from("application_info_requests").select("*").eq("application_id", id).order("sent_at", { ascending: false });
  return NextResponse.json({ requests: (data ?? []).map((r) => ({ ...r, url: infoRequestLink(r.id) })), requestable_doc_types: REQUESTABLE });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyApiKey(req, "applications");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const docTypes = Array.isArray(body.doc_types) ? body.doc_types.map(String) : [];
  const questions = Array.isArray(body.questions) ? body.questions.map(String) : [];
  const unknown = docTypes.filter((t: string) => !REQUESTABLE.includes(t as (typeof REQUESTABLE)[number]));
  if (unknown.length) {
    return NextResponse.json({ error: `Unknown doc_types: ${unknown.join(", ")}`, requestable_doc_types: REQUESTABLE }, { status: 400 });
  }
  try {
    const r = await sendInfoRequest(id, { docTypes, questions, note: typeof body.note === "string" ? body.note : null });
    logApiKeyActivity(auth.keyId, "request_info", `Asked applicant for ${[...docTypes, ...questions.map((q: string) => `"${q.slice(0, 60)}"`)].join(", ")}`, undefined, id);
    // The applicant's email is signed by Ebin, so Ebin gets a copy of what was asked.
    const { data: app } = await supabaseAdmin.from("applications").select("tenant_name").eq("id", id).maybeSingle();
    const asked = [...docTypes.map((t: string) => DOC_LABELS[t as DocType]), ...questions];
    await sendEmail("prosperapropertiess@gmail.com", `Your bot asked ${app?.tenant_name ?? "an applicant"} for more`,
      `<p style="font-family:Arial;font-size:15px">Your bot (API key) emailed ${esc(app?.tenant_name ?? "an applicant")} asking for:</p>
<p style="font-family:Arial;font-size:15px">${asked.map((x) => `• ${esc(x)}`).join("<br>")}</p>
<p style="font-family:Arial;font-size:15px"><a href="https://www.prosperaproperties.co/admin/applications/${id}">Open the application</a></p>`).catch((e) => console.error("[bot/request-info] FYI email failed:", e));
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Couldn't send." }, { status: 400 });
  }
}
