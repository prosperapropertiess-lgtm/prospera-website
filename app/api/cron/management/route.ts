import { NextRequest, NextResponse } from "next/server";
import { dailySweep } from "@/lib/management/progress";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Daily at 9am Toronto on weekdays: owner reminders (2 and 5 business days), a staff task at 7,
// promised-update checks, and retries for signed copies, Drive filing, file reading and emails.
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await dailySweep();
  return NextResponse.json({ ok: true, ...result });
}
