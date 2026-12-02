import { NextRequest, NextResponse } from "next/server";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { saveShowingReport, OBJECTIONS } from "@/lib/leasing-command";

// Bot API (Muse): log a showing. Needs the "leasing" scope.
// POST { property_id, showing_at?, viewer_name?, viewer_email?, showed_up?, interest?: yes|maybe|no, objections?: [...], notes? }
export async function POST(req: NextRequest) {
  const auth = await verifyApiKey(req, "leasing");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "JSON body required", objections: OBJECTIONS }, { status: 400 });
  const result = await saveShowingReport(body, "muse", "muse");
  if ("error" in result) return NextResponse.json({ error: result.error, objections: OBJECTIONS }, { status: 400 });
  logApiKeyActivity(auth.keyId, "log_showing", `Logged a showing for ${body.property_id}`);
  return NextResponse.json(result, { status: 201 });
}
