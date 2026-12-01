import { NextResponse } from "next/server";
import { loadReport } from "@/lib/market/report";
import { buildRentReportPdf } from "@/lib/market/report-pdf";

// GET /api/rent-report/pdf: the latest monthly London Rent Report as a PDF.
// It rebuilds from the newest scan, so each month's edition appears on its own.
export const maxDuration = 60;
export const revalidate = 21600;

export async function GET() {
  const [month, week] = await Promise.all([loadReport("monthly"), loadReport("weekly")]);
  if (!month) return NextResponse.json({ error: "No report yet" }, { status: 404 });
  const bytes = await buildRentReportPdf(month, week);
  const name = `London-Rent-Report-${month.edition.key}.pdf`;
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400",
    },
  });
}
