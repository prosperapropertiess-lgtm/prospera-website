// The "receipt": a home's real monthly cost, line by line. Our signature element.
// Only shows numbers we actually have. Anything unknown is named, never counted as $0.

type Util = { included?: boolean; avg_cost?: number | string };
export type UtilitiesDetail = Record<string, Util> | null;

const NAMES: Record<string, string> = { heat: "Heat", gas: "Gas", hydro: "Hydro", water: "Water", internet: "Internet" };
const ORDER = ["heat", "gas", "hydro", "water", "internet"];

export interface ReceiptLine { label: string; value: string; muted?: boolean }

/** Monthly lines for a home: rent, then each utility as included / ~$X / not listed. */
export function monthlyLines(price: number, detail: UtilitiesDetail, includedList: string[] | null) {
  const lines: ReceiptLine[] = [{ label: "Rent", value: `$${Number(price).toLocaleString()}` }];
  let known = Number(price);
  const unknown: string[] = [];
  const d = detail ?? {};
  const keys = ORDER.filter((k) => k in d);

  if (keys.length === 0) {
    // Older listings only have a list of what's included.
    if (includedList?.length) lines.push({ label: includedList.join(", "), value: "Included" });
    return { lines, known, unknown: includedList?.length ? [] : ["utilities"], hasDetail: false };
  }

  const included = keys.filter((k) => d[k]?.included).map((k) => NAMES[k]);
  if (included.length) lines.push({ label: included.join(", "), value: "Included" });
  for (const k of keys) {
    const u = d[k];
    if (u?.included) continue;
    const cost = Number(u?.avg_cost);
    if (u?.avg_cost !== "" && Number.isFinite(cost) && cost > 0) {
      lines.push({ label: `${NAMES[k]} (avg.)`, value: `~$${Math.round(cost)}` });
      known += cost;
    } else {
      unknown.push(NAMES[k].toLowerCase());
    }
  }
  return { lines, known: Math.round(known), unknown, hasDetail: true };
}

export function Receipt({ price, detail, includedList, compact = false }: {
  price: number; detail: UtilitiesDetail; includedList: string[] | null; compact?: boolean;
}) {
  const { lines, known, unknown } = monthlyLines(price, detail, includedList);
  const total = unknown.length === 0;
  return (
    <div className={`rounded-lg ${compact ? "px-3.5 py-3" : "px-5 py-4"}`}
      style={{ backgroundColor: "#FBFAF7", border: "1px dashed #CFC7BA", fontVariantNumeric: "tabular-nums" }}>
      <p className="text-[11px] font-semibold uppercase tracking-widest mb-2" style={{ color: "#666666" }}>Monthly cost</p>
      <ul className="space-y-1">
        {lines.map((l) => (
          <li key={l.label} className="flex justify-between gap-3 text-sm" style={{ color: "#333333" }}>
            <span className="truncate">{l.label}</span><span className="shrink-0 font-semibold">{l.value}</span>
          </li>
        ))}
        {unknown.length > 0 && (
          <li className="flex justify-between gap-3 text-sm" style={{ color: "#666666" }}>
            <span className="truncate">{unknown.join(", ").replace(/^./, (c) => c.toUpperCase())}</span><span className="shrink-0">not listed</span>
          </li>
        )}
      </ul>
      <div className="mt-2 pt-2 flex justify-between gap-3 items-baseline" style={{ borderTop: "1px dashed #CFC7BA" }}>
        <span className="text-sm font-semibold" style={{ color: "#1F2F3A" }}>{total ? "All-in" : "Known so far"}</span>
        <span className="text-lg font-bold" style={{ color: "#1F2F3A" }}>${known.toLocaleString()}{total ? "" : " +"}</span>
      </div>
    </div>
  );
}
