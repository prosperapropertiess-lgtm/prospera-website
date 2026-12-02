import { NextRequest, NextResponse } from "next/server";
import { isLeasingOrAdminAuthenticated } from "@/lib/leasing-auth";
import { buildCommandCentre } from "@/lib/leasing-command";

// GET — the leasing command centre (every live home as a pipeline).
export async function GET(req: NextRequest) {
  if (!await isLeasingOrAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const propertyId = req.nextUrl.searchParams.get("property_id") ?? undefined;
  return NextResponse.json(await buildCommandCentre({ propertyId }));
}
