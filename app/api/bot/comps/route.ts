import { NextRequest, NextResponse } from "next/server";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { openCompRequests } from "@/lib/comp-requests";

// Bot API (Muse): comps requests waiting for a Facebook Marketplace search. Needs "leasing".
export async function GET(req: NextRequest) {
  const auth = await verifyApiKey(req, "leasing");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const requests = await openCompRequests();
  if (requests.length) logApiKeyActivity(auth.keyId, "list_comp_requests", `${requests.length} open comps request(s)`);
  return NextResponse.json({ requests });
}
