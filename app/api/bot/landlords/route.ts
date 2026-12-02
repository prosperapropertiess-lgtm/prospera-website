import { NextRequest, NextResponse } from "next/server";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { buildLandlords } from "@/lib/landlords";

// Bot API (Muse): every landlord folder with each home's checklist.
// Needs the "leasing" scope. Read-only; see docs/AGENT_LANDLORDS_API.md.
export async function GET(req: NextRequest) {
  const auth = await verifyApiKey(req, "leasing");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await buildLandlords();
  // Owners' private dashboard links stay out of the bot's hands.
  const strip = <T extends { dashboard_url: string | null }>(x: T) => ({ ...x, dashboard_url: null });
  const out = {
    landlords: data.landlords.map((l) => ({ ...strip(l), homes: l.homes.map(strip) })),
    unowned: data.unowned.map(strip),
  };
  logApiKeyActivity(auth.keyId, "landlords_list", `Read ${out.landlords.length} landlord folder(s)`);
  return NextResponse.json(out);
}
