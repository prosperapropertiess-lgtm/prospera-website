import { NextRequest, NextResponse } from "next/server";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { buildCommandCentre } from "@/lib/leasing-command";

// Bot API (Muse): the leasing command centre. Needs the "leasing" scope.
// GET /api/bot/leasing            → every live home's pipeline + totals
// GET /api/bot/leasing?property_id=… → one home
// See docs/AGENT_LEASING_API.md.
export async function GET(req: NextRequest) {
  const auth = await verifyApiKey(req, "leasing");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const propertyId = req.nextUrl.searchParams.get("property_id") ?? undefined;
  const data = await buildCommandCentre({ propertyId });
  logApiKeyActivity(auth.keyId, "leasing_command_centre", `Read ${data.homes.length} home pipeline(s)`);
  return NextResponse.json(data);
}
