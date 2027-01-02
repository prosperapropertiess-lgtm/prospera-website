import { NextRequest, NextResponse } from "next/server";
import { currentPeriod, notifyEbin, saveDrafts } from "@/lib/tenant-statements/store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Runs on the 5th of every month (vercel.json: 0 14 5 * *, 9am Toronto), once rent has had time to land.
// Builds this month's tenant statements as drafts and emails Ebin. It never emails a tenant;
// that only happens when Ebin presses Send on /admin/tenant-statements.
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const period = currentPeriod();
  try {
    const result = await saveDrafts(period);
    await notifyEbin(period);
    return NextResponse.json({ ok: true, period, ...result });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
