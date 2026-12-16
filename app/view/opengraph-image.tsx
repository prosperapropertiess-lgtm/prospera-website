import { availableHomes } from "./render";
import { generalCard } from "./og";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Request a viewing with Prospera Properties";

export default async function Image() {
  return generalCard(await availableHomes());
}
