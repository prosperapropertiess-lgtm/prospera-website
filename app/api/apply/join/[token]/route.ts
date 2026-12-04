import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { personIdFromToken, completePerson } from "@/lib/application-people";
import { ALL_DOC_TYPES } from "@/lib/application-requirements";

export const maxDuration = 300;

// A roommate's private link: signed uploads straight to Storage, then send.

const MAX_SIZE = 15 * 1024 * 1024;
const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const id = personIdFromToken(token);
  if (!id) return NextResponse.json({ error: "This link isn't working." }, { status: 404 });
  const { data: person } = await supabaseAdmin.from("application_people").select("application_id, completed_at").eq("id", id).maybeSingle();
  if (!person) return NextResponse.json({ error: "This link isn't working." }, { status: 404 });
  if (person.completed_at) return NextResponse.json({ error: "You've already sent yours. Thank you." }, { status: 409 });
  const body = await req.json().catch(() => ({}));

  if (body.action === "sign") {
    const { doc_type, content_type, size } = body;
    if (!ALL_DOC_TYPES.includes(doc_type)) return NextResponse.json({ error: "Upload failed" }, { status: 400 });
    if (!EXT[content_type]) return NextResponse.json({ error: "Please upload a PDF or a photo." }, { status: 400 });
    if (typeof size !== "number" || size <= 0 || size > MAX_SIZE) return NextResponse.json({ error: "That file is over 15MB. Try a photo or a smaller PDF." }, { status: 400 });
    const path = `applications/${person.application_id}/person-${id}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${doc_type}.${EXT[content_type]}`;
    const { data, error } = await supabaseAdmin.storage.from("applications").createSignedUploadUrl(path);
    if (error || !data) return NextResponse.json({ error: "Upload failed. Try again." }, { status: 500 });
    return NextResponse.json({ storage_path: data.path, token: data.token });
  }

  if (body.action === "submit") {
    try {
      await completePerson(id, body);
      return NextResponse.json({ ok: true });
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "Couldn't send. Try again." }, { status: 400 });
    }
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
