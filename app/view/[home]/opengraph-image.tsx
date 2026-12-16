import { availableHomes, findHome } from "../render";
import { generalCard, homeCard } from "../og";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Request a viewing with Prospera Properties";

export default async function Image({ params }: { params: Promise<{ home: string }> }) {
  const { home } = await params;
  const homes = await availableHomes();
  const match = findHome(homes, decodeURIComponent(home));
  return match ? homeCard(match) : generalCard(homes);
}
