import { NextRequest, NextResponse } from "next/server";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { saveWeeklyTotals } from "@/lib/leasing-command";

// Bot API (Muse): set a home's weekly numbers from outside the website
// (Facebook Marketplace views/messages, phone showings). Needs "leasing".
// POST { property_id, week_start?, views?, inquiries?, qualified_leads?, showings_booked?, showings_completed?, applications?, notes? }
// The week is the Monday-start week containing week_start (default: this week); posting again replaces it,
// unless "add": true, which adds the numbers on top and appends the note (log one lead at a time).
export async function POST(req: NextRequest) {
  const auth = await verifyApiKey(req, "leasing");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "JSON body required" }, { status: 400 });
  const result = await saveWeeklyTotals(body, "muse");
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  logApiKeyActivity(auth.keyId, "set_weekly_totals", `${body.add ? "Added to" : "Set"} weekly numbers for ${body.property_id}`);
  return NextResponse.json(result);
}
