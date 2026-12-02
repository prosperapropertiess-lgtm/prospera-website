import { NextRequest, NextResponse } from "next/server";
import { isLeasingOrAdminAuthenticated } from "@/lib/leasing-auth";
import { buildLandlords, createDashboard, sendWelcomeFor, sendListedFor } from "@/lib/landlords";

// GET — every landlord folder, and listings with no owner connected.
export async function GET(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await buildLandlords());
}

// POST { action: "create_dashboard" | "send_welcome" | "send_listed", ... }
export async function POST(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const r =
    b.action === "create_dashboard" ? await createDashboard(b, "admin")
    : b.action === "send_welcome" && b.placement_id ? await sendWelcomeFor(b.placement_id, "admin")
    : b.action === "send_listed" && b.placement_id ? await sendListedFor(b.placement_id)
    : { error: "Unknown action" };
  if ("error" in r && r.error) return NextResponse.json(r, { status: 400 });
  return NextResponse.json(r);
}
