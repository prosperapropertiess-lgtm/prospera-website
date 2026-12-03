import { unstable_cache } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase";

// Checks rents someone else found (Muse's Marketplace comps) against our own
// market scan: the latest published sweep of London Facebook Marketplace rentals.
//  1. Same listing? Marketplace item ids are matched across every past scan:
//     how long it has sat and whether its price dropped (a sign it's too high).
//  2. Same kind of home? Each comp is placed against the scan's whole-unit
//     rents for that bedroom count (and type, when there are enough of them).
//  3. Overall: Muse's middle rent vs. the scan's median, plus the median scan by scan.

interface ScanRow { id: string; price: number; beds: string; type: string; laundry: string; pets: string }
interface Scan { date: string; rows: ScanRow[] }

// Every published scan (oldest first), so comps are checked against history:
// how long a listing has sat and whether its price moved, and how rents trend.
const load = unstable_cache(async (): Promise<Scan[] | null> => {
  const db = getSupabaseAdmin();
  const { data: snaps } = await db.from("market_snapshots").select("id, scan_key, published_at")
    .not("published_at", "is", null).or("superseded.is.null,superseded.eq.false").order("published_at", { ascending: true });
  if (!snaps?.length) return null;
  const scans: Scan[] = [];
  for (const snap of snaps) {
    const rows: ScanRow[] = [];
    for (let from = 0; ; from += 1000) {
      const { data } = await db.from("market_observations")
        .select("id:raw->>listing_id, url:raw->>url, price:raw->>price, beds:raw->>bedrooms, basis:raw->>price_basis, type:raw->>type, laundry:raw->>laundry, pets:raw->>pets")
        .eq("snapshot_id", snap.id).range(from, from + 999);
      if (!data?.length) break;
      for (const r of data as { id: string | null; url: string | null; price: string | null; beds: string | null; basis: string | null; type: string | null; laundry: string | null; pets: string | null }[]) {
        const price = Number(r.price);
        if (r.basis !== "whole_unit" || r.type === "room" || !Number.isFinite(price) || price < 500 || price > 8000) continue;
        const id = r.id || r.url?.match(/marketplace\/item\/(\d+)/)?.[1] || "";
        rows.push({ id, price, beds: (r.beds ?? "").trim(), type: (r.type ?? "").trim().toLowerCase(), laundry: (r.laundry ?? "").trim().toLowerCase(), pets: (r.pets ?? "").trim().toLowerCase() });
      }
      if (data.length < 1000) break;
    }
    scans.push({ date: String(snap.scan_key ?? "").split("|")[0] || String(snap.published_at).slice(0, 10), rows });
  }
  // Same date twice (a re-run): keep the bigger one.
  const byDate = new Map<string, Scan>();
  for (const sc of scans) if (!byDate.has(sc.date) || byDate.get(sc.date)!.rows.length < sc.rows.length) byDate.set(sc.date, sc);
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}, ["scan-check-v3"], { revalidate: 3600 });

const q = (s: number[], p: number) => { const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return Math.round(s[lo] + (s[hi] - s[lo]) * (i - lo)); };

export interface CompCheck {
  in_scan: boolean;            // same Marketplace listing is in our scan
  scan_price: number | null;   // what our latest scan saw it at
  first_seen: string | null;   // first scan it showed up in
  first_price: number | null;  // its price back then
  scans_seen: number;          // how many scans it was in
  position: "low" | "typical" | "high" | null; // vs. our scan for that kind of home
  note: string | null;
}
export interface ScanCheck {
  scanned_on: string;
  group: string;               // e.g. "3-bed townhouses" or "3-bed homes"
  count: number;
  median: number; p25: number; p75: number;
  comps_median: number | null;
  trend: { date: string; median: number; count: number }[]; // this kind of home, scan by scan
  diff_pct: number | null;     // comps median vs scan median
  verdict: "matches" | "higher" | "lower" | "too_few";
  summary: string;
  comps: CompCheck[];
}

const itemId = (url?: string | null) => url?.match(/marketplace\/item\/(\d+)/)?.[1] ?? null;
const fmtDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
const money = (n: number) => `$${n.toLocaleString("en-CA")}`;

export async function checkAgainstScan(
  home: { bedrooms?: number | null; property_type?: string | null },
  comps: { rent: number; url?: string | null; bedrooms?: number | null }[],
): Promise<ScanCheck | null> {
  const scans = await load().catch(() => null);
  if (!scans?.length || home.bedrooms == null) return null;
  const latest = scans[scans.length - 1];
  const beds = String(Math.round(home.bedrooms));
  const type = (home.property_type ?? "").toLowerCase();
  const typeKey = /town/.test(type) ? "townhouse" : /condo|apart/.test(type) ? "apartment" : /house|detached|semi|bungalow/.test(type) ? "house" : "";
  const inGroup = (useType: boolean) => (r: ScanRow) => r.beds === beds && (!useType || r.type.includes(typeKey));
  const useType = !!typeKey && latest.rows.filter(inGroup(true)).length >= 15;
  const match = inGroup(useType);
  const group = `${beds}-bed ${useType ? `${typeKey}s` : "homes"}`;

  const prices = latest.rows.filter(match).map((r) => r.price).sort((a, b) => a - b);
  const enough = prices.length >= 10;
  const median = enough ? q(prices, 0.5) : 0, p25 = enough ? q(prices, 0.25) : 0, p75 = enough ? q(prices, 0.75) : 0;
  const data = { scannedOn: latest.date };

  const trend = scans.map((sc) => {
    const ps = sc.rows.filter(match).map((r) => r.price).sort((a, b) => a - b);
    return ps.length >= 10 ? { date: sc.date, median: q(ps, 0.5), count: ps.length } : null;
  }).filter((x): x is { date: string; median: number; count: number } => !!x);

  // Every price each listing had, scan by scan.
  const seenIn = new Map<string, { date: string; price: number }[]>();
  for (const sc of scans) for (const r of sc.rows) if (r.id) (seenIn.get(r.id) ?? seenIn.set(r.id, []).get(r.id)!).push({ date: sc.date, price: r.price });

  const checks: CompCheck[] = comps.map((c) => {
    const id = itemId(c.url);
    const hist = id ? seenIn.get(id) ?? [] : [];
    const first = hist[0] ?? null, last = hist[hist.length - 1] ?? null;
    const position = !enough ? null : c.rent < p25 ? "low" : c.rent > p75 ? "high" : "typical";
    const notes: string[] = [];
    if (first && last) {
      if (hist.length > 1) notes.push(`On Marketplace since ${fmtDate(first.date)} (${hist.length} scans)`);
      else notes.push(`In our ${fmtDate(first.date)} scan`);
      if (first.price !== c.rent) notes.push(`${first.price > c.rent ? "dropped" : "raised"} from ${money(first.price)}`);
    }
    if (c.bedrooms != null && String(Math.round(c.bedrooms)) !== beds) notes.push(`${c.bedrooms} bed, not ${beds}`);
    if (position === "low") notes.push("Below most of our scan");
    if (position === "high") notes.push("Above most of our scan");
    return { in_scan: !!last, scan_price: last?.price ?? null, first_seen: first?.date ?? null, first_price: first?.price ?? null, scans_seen: hist.length, position, note: notes.join(" · ") || null };
  });

  const rents = comps.map((c) => c.rent).sort((a, b) => a - b);
  const compsMedian = rents.length ? q(rents, 0.5) : null;
  const diff = enough && compsMedian ? Math.round(((compsMedian - median) / median) * 100) : null;
  const verdict: ScanCheck["verdict"] = !enough ? "too_few" : diff! > 7 ? "higher" : diff! < -7 ? "lower" : "matches";
  const seenCount = checks.filter((c) => c.in_scan).length;
  const sat = checks.filter((c, i) => c.scans_seen >= 2 || (c.first_price != null && c.first_price > comps[i].rent));
  const summary = !enough
    ? `Our scan (${data.scannedOn}) has only ${prices.length} ${group} listed, too few to compare.`
    : `Our scan (${data.scannedOn}): ${prices.length} ${group}, most at ${money(p25)} to ${money(p75)}, median ${money(median)}. ` +
      `Muse's comps sit at ${money(compsMedian!)}, ${verdict === "matches" ? `in line (${diff! >= 0 ? "+" : ""}${diff}%)` : `${Math.abs(diff!)}% ${verdict}. Worth a second look`}.` +
      (seenCount ? ` ${seenCount} of ${comps.length} comps ${seenCount === 1 ? "is" : "are"} also in our scans.` : "") +
      (trend.length >= 2 ? ` Median over time: ${trend.map((t) => `${fmtDate(t.date)} ${money(t.median)}`).join(" → ")}.` : "") +
      (sat.length ? ` ${sat.length} comp${sat.length > 1 ? "s have" : " has"} sat 2+ scans or dropped price, so ${sat.length > 1 ? "they're" : "it's"} likely priced too high.` : "");
  return { scanned_on: data.scannedOn, group, count: prices.length, median, p25, p75, comps_median: compsMedian, diff_pct: diff, trend, verdict, summary, comps: checks };
}

// ── Plain facts for the owner's rental analysis ──────────────────────────────
// Every number comes from our own scans of real London listings. If there isn't
// enough data for a fact, it's left out rather than guessed.

export interface OwnerFacts {
  scanned_on: string;
  group: string;                 // "3-bed homes"
  count: number;                 // homes like theirs in the latest scan
  median: number | null;
  trend: { date: string; median: number }[];
  drops: { watched: number; dropped: number; typical_drop: number | null } | null;
  laundry: { in_unit: number; other: number; diff: number } | null; // medians
  pets: { allow_pct: number } | null;
}

export async function ownerFacts(home: { bedrooms?: number | null; property_type?: string | null }): Promise<OwnerFacts | null> {
  const scans = await load().catch(() => null);
  if (!scans?.length || home.bedrooms == null) return null;
  const latest = scans[scans.length - 1];
  const beds = String(Math.round(home.bedrooms));
  const type = (home.property_type ?? "").toLowerCase();
  const typeKey = /town/.test(type) ? "townhouse" : /condo|apart/.test(type) ? "apartment" : /house|detached|semi|bungalow/.test(type) ? "house" : "";
  const useType = !!typeKey && latest.rows.filter((r) => r.beds === beds && r.type.includes(typeKey)).length >= 30;
  const match = (r: ScanRow) => r.beds === beds && (!useType || r.type.includes(typeKey));
  const group = `${beds}-bed ${useType ? `${typeKey}s` : "homes"}`;
  const now = latest.rows.filter(match);
  const med = (xs: number[]) => (xs.length ? Math.round(q([...xs].sort((a, b) => a - b), 0.5) / 5) * 5 : null);

  const trend = scans.map((sc) => {
    const ps = sc.rows.filter(match).map((r) => r.price);
    return ps.length >= 10 ? { date: sc.date, median: med(ps)! } : null;
  }).filter((x): x is { date: string; median: number } => !!x);

  // Homes seen in 2+ scans: did they have to lower the price?
  const hist = new Map<string, number[]>();
  for (const sc of scans) for (const r of sc.rows) if (r.id && match(r)) (hist.get(r.id) ?? hist.set(r.id, []).get(r.id)!).push(r.price);
  const watched = [...hist.values()].filter((p) => p.length >= 2);
  const drops = watched.map((p) => p[0] - Math.min(...p.slice(1))).filter((d) => d > 0);

  const inUnit = now.filter((r) => r.laundry === "in-unit").map((r) => r.price);
  const otherL = now.filter((r) => r.laundry && r.laundry !== "in-unit").map((r) => r.price);
  const lMed = med(inUnit), oMed = med(otherL);

  const petKnown = now.filter((r) => r.pets);
  const petYes = petKnown.filter((r) => r.pets !== "no pets");

  return {
    scanned_on: latest.date, group, count: now.length, median: now.length >= 10 ? med(now.map((r) => r.price)) : null,
    trend,
    drops: watched.length >= 15 ? { watched: watched.length, dropped: drops.length, typical_drop: drops.length >= 3 ? med(drops) : null } : null,
    laundry: inUnit.length >= 8 && otherL.length >= 8 && lMed! > oMed! ? { in_unit: lMed!, other: oMed!, diff: lMed! - oMed! } : null,
    pets: petKnown.length >= 20 ? { allow_pct: Math.round((petYes.length / petKnown.length) * 100) } : null,
  };
}
