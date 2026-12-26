// Neighbourhood rents: pure aggregation rules (tested) plus the publish step that reads the market scans.
//
// Rules
// - Source: the latest published scan of the London Rent Market Data sheet (market_snapshots / market_observations).
// - Window: listings last seen in the 30 days up to the scan date. Each listing counts once.
// - Whole homes and private rooms are never mixed. Rows the market pipeline flags as unusable are already excluded
//   (cohort "whole" or "room" only).
// - Reposts are removed: same address + unit + bedrooms + rent counts once. Different units in one building stay separate.
// - A listing is placed in a district only when its address was found to the house number. Street-only or vague
//   addresses still count in the city figure but not in any district.
// - Headline is the median. Mean and the middle half (25th–75th percentile) are shown too.

import type { Aggregates, HomeType, Stat } from "./types";

export const WINDOW_DAYS = 30;
export const PRICE_MIN = 300;
export const PRICE_MAX = 10000;

export interface RentRow {
  listingId: string;
  addressKey: string | null;  // normalized street address without unit
  unit: string | null;
  district: string | null;    // planning district id when geocoded to a house number
  type: string;               // market type: apartment | house | basement | townhouse | room | condo | other
  cohort: "whole" | "room";
  beds: string;               // beds_cat: "0".."4", "5+", "unknown"
  price: number;
  lastSeen: string | null;    // YYYY-MM-DD
}

export function bedsKey(cat: string): string | null {
  if (cat === "0" || cat === "1" || cat === "2" || cat === "3") return cat;
  if (cat === "4" || cat === "5+") return "4+";
  return null;
}

export function homeTypeOf(r: Pick<RentRow, "cohort" | "type">): HomeType | null {
  if (r.cohort === "room") return "room";
  if (r.type === "apartment" || r.type === "house" || r.type === "basement" || r.type === "townhouse") return r.type;
  return null; // condo / other: counted in "Any whole home" only
}

export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return NaN;
  const i = (sorted.length - 1) * p; const lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

export function stat(prices: number[]): Stat {
  const s = [...prices].sort((a, b) => a - b);
  if (!s.length) return { n: 0, median: null, mean: null, p25: null, p75: null };
  const r = (n: number) => Math.round(n);
  return { n: s.length, median: r(percentile(s, 0.5)), mean: r(s.reduce((a, b) => a + b, 0) / s.length), p25: r(percentile(s, 0.25)), p75: r(percentile(s, 0.75)) };
}

/** Drop rows outside the window, unusable prices, and reposts. Returns kept rows + counts of what was dropped. */
export function prepare(rows: RentRow[], windowStart: string) {
  const out: RentRow[] = []; const seen = new Set<string>(); const byId = new Set<string>();
  let stale = 0, badPrice = 0, dupes = 0;
  for (const r of rows) {
    if (!r.lastSeen || r.lastSeen < windowStart) { stale++; continue; }
    if (!Number.isFinite(r.price) || r.price < PRICE_MIN || r.price > PRICE_MAX) { badPrice++; continue; }
    if (byId.has(r.listingId)) { dupes++; continue; }
    byId.add(r.listingId);
    if (r.addressKey) {
      const k = `${r.addressKey}|${r.unit ?? ""}|${r.cohort}|${r.beds}|${r.price}`;
      if (seen.has(k)) { dupes++; continue; }
      seen.add(k);
    }
    out.push(r);
  }
  return { rows: out, dropped: { stale, badPrice, dupes } };
}

/** City and per-district stats for every home type and bedroom count. */
export function aggregate(rows: RentRow[]): Aggregates {
  const buckets: Record<string, Record<string, Record<string, number[]>>> = {};
  const add = (area: string, type: string, beds: string, price: number) => (((buckets[area] ??= {})[type] ??= {})[beds] ??= []).push(price);
  for (const r of rows) {
    const t = homeTypeOf(r);
    const areas = ["city", ...(r.district ? [r.district] : [])];
    if (r.cohort === "room") { for (const a of areas) add(a, "room", "any", r.price); continue; }
    const b = bedsKey(r.beds); if (!b) continue;
    for (const a of areas) { add(a, "all", b, r.price); if (t) add(a, t, b, r.price); }
  }
  const out: Aggregates = {};
  for (const [area, types] of Object.entries(buckets)) {
    out[area] = {};
    for (const [type, beds] of Object.entries(types)) {
      out[area][type as HomeType] = Object.fromEntries(Object.entries(beds).map(([b, prices]) => [b, stat(prices)]));
    }
  }
  return out;
}

/** "906 - 758 Kipps Lane" -> { key: "758 kipps lane", unit: "906", houseNumber: true } */
export function normalizeAddress(input: string | null | undefined): { key: string; unit: string | null; houseNumber: boolean; query: string } | null {
  if (!input) return null;
  let s = input.replace(/\s+/g, " ").trim();
  if (!s || /^london,?\s*(on|ontario)/i.test(s)) return null;
  s = s.replace(/,?\s*london\b.*$/i, "").replace(/,?\s*(on|ontario)\b.*$/i, "").trim();
  let unit: string | null = null;
  const m1 = s.match(/^(?:unit|apt|suite|#)\s*([\w-]+)\s*[,-]?\s*(\d+.*)$/i);
  const m2 = s.match(/^([\w]+)\s*-\s*(\d+\s+\D.*)$/);
  const m3 = s.match(/^(\d+\s+.*?)\s*(?:,|\s)\s*(?:unit|apt|suite|#)\s*([\w-]+)$/i);
  if (m1) { unit = m1[1]; s = m1[2]; } else if (m2) { unit = m2[1]; s = m2[2]; } else if (m3) { s = m3[1]; unit = m3[2]; }
  s = s.replace(/[.,]+$/, "").trim();
  const houseNumber = /^\d+[a-z]?\s+\D/i.test(s);
  return { key: s.toLowerCase(), unit: unit?.toLowerCase() ?? null, houseNumber, query: s };
}
