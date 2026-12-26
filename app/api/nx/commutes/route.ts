import { NextResponse } from "next/server";
import { COMMUTES, DESTINATIONS, GEO_SOURCES } from "@/lib/nx/data";

// Typical travel times from each district to common destinations (pre-calculated, no traffic). Public, cached.
export const dynamic = "force-static";
export function GET() {
  return NextResponse.json({ destinations: DESTINATIONS, times: COMMUTES, source: GEO_SOURCES.commutes }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
