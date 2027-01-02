import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadReport } from "@/lib/market/report";
import ReportView from "../ReportView";
import { reportMetadata } from "../meta";

// Cached for an hour: the report only changes when the weekly market sync runs.
export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ edition: string }> }): Promise<Metadata> {
  const { edition } = await params;
  const data = await loadReport(edition);
  return reportMetadata(data?.edition.key ?? null, data?.whole.median ?? null, data?.edition.label ?? "");
}

export default async function EditionPage({ params }: { params: Promise<{ edition: string }> }) {
  const { edition } = await params;
  if (!/^(\d{4}-\d{2}(-\d{2})?|weekly|monthly)$/.test(edition)) notFound();
  const data = await loadReport(edition);
  if (!data) notFound();
  return <ReportView data={data} />;
}
