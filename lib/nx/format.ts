// Client-safe helpers for showing rents and bands.
import { confidenceOf, type Aggregates, type Beds, type HomeType, type Stat } from "./types";

export const money = (n: number | null | undefined) => (n == null ? "—" : `$${Math.round(n).toLocaleString("en-CA")}`);

export function statFor(agg: Aggregates | undefined | null, area: string, type: HomeType, beds: Beds): Stat | null {
  if (!agg) return null;
  const t = agg[area]?.[type];
  return (type === "room" ? t?.any : t?.[beds]) ?? null;
}

/** The figure we're allowed to show, or why not. Under 5 listings: nothing. */
export function shown(s: Stat | null) {
  const n = s?.n ?? 0;
  const c = confidenceOf(n);
  if (!s || c === "insufficient" || s.median == null) return { ok: false as const, n, label: "Not enough recent listings" };
  return { ok: true as const, n, median: s.median, mean: s.mean, p25: s.p25, p75: s.p75, limited: c === "limited" };
}

/** Five navy bands, light to dark. Single hue so it reads without colour vision, never red/green. */
export const BAND_FILL = ["#EEE9E1", "#D3D9DE", "#A3B1BC", "#647A8A", "#2C4050"];
export const BAND_TEXT = ["#222222", "#222222", "#222222", "#FAF8F5", "#FAF8F5"];

export function bands(values: number[]): number[] {
  // 4 cut points from quantiles of the districts that have a figure, rounded to $50.
  const v = [...values].sort((a, b) => a - b);
  if (v.length < 2) return [];
  const q = (p: number) => Math.round(v[Math.min(v.length - 1, Math.floor(p * v.length))] / 50) * 50;
  return [...new Set([q(0.2), q(0.4), q(0.6), q(0.8)])];
}
export const bandOf = (value: number, cuts: number[]) => { let i = 0; while (i < cuts.length && value >= cuts[i]) i++; return Math.min(i, BAND_FILL.length - 1); };

export const fmtDate = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" }) : "");
export const fmtMonth = (ym: string) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", year: "numeric" });

export function track(event: string, params?: Record<string, string | number | boolean>) {
  if (typeof window === "undefined") return;
  const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  if (typeof g === "function") g("event", event, params ?? {});
}
