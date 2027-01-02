import { NextRequest, NextResponse } from "next/server";
import { currentWindow, notifyEbin, saveDrafts } from "@/lib/owner-updates";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Runs on the 1st and 15th (vercel.json: 0 14 1,15 * *, 9am Toronto).
// Drafts an update for every managed owner covering the last two weeks and
// emails Ebin to check them. It never emails an owner; that only happens when
// Ebin presses Send on /admin/owner-updates.
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const win = currentWindow();
  try {
    const result = await saveDrafts(win);
    await notifyEbin(win.end);
    return NextResponse.json({ ok: true, ...win, ...result });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
