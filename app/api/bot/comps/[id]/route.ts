import { NextRequest, NextResponse } from "next/server";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { saveCompResults } from "@/lib/comp-requests";

export const maxDuration = 120; // geocoding is ~1 lookup a second, plus one AI comparison

// Bot API (Muse): { "status": "working" } to claim a request, or { comps: [...], summary? } to finish it.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyApiKey(req, "leasing");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "JSON body required" }, { status: 400 });
  const result = await saveCompResults(id, body);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  const r = result.request;
  logApiKeyActivity(auth.keyId, r?.status === "done" ? "post_comps" : "claim_comp_request",
    r?.status === "done" ? `${(r.comps as unknown[]).length} Marketplace comps for ${r.address}` : `Searching Marketplace for ${r?.address}`);
  return NextResponse.json(result);
}
