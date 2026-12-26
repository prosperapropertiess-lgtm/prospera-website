import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { refresh } from "@/lib/nx/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Daily (after the Friday market sync it picks up the new scan): look up new listing addresses,
// then publish neighbourhood rents if anything changed. Safe to run any number of times.
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const snapshotId = req.nextUrl.searchParams.get("snapshot") || undefined;
  const result = await refresh({ budgetMs: 280000, geocode: req.nextUrl.searchParams.get("geocode") !== "0", snapshotId });
  revalidateTag("nx-rent", "max");
  revalidatePath("/residents/neighbourhoods", "layout");
  return NextResponse.json(result);
}
