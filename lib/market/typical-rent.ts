import { unstable_cache } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase";

// The typical (median) asking rent for whole homes in London, by bedroom count,
// from the latest published market scan. Used to say "$X less than a typical 2-bedroom".
export interface TypicalRent { median: number; count: number; scannedOn: string }

const MIN_LISTINGS = 30; // below this, a median isn't worth quoting

const load = unstable_cache(async (): Promise<{ byBeds: Record<string, { median: number; count: number }>; scannedOn: string } | null> => {
  const db = getSupabaseAdmin();
  const { data: snap } = await db.from("market_snapshots").select("id, scan_key, published_at")
    .not("published_at", "is", null).or("superseded.is.null,superseded.eq.false").order("published_at", { ascending: false }).limit(1).maybeSingle();
  if (!snap) return null;

  const rows: { price: string | null; beds: string | null; basis: string | null; type: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from("market_observations")
      .select("price:raw->>price, beds:raw->>bedrooms, basis:raw->>price_basis, type:raw->>type")
      .eq("snapshot_id", snap.id).range(from, from + 999);
    if (!data?.length) break;
    rows.push(...(data as typeof rows));
    if (data.length < 1000) break;
  }

  const groups: Record<string, number[]> = {};
  for (const r of rows) {
    const price = Number(r.price);
    if (r.basis !== "whole_unit" || r.type === "room" || !Number.isFinite(price) || price < 500 || price > 8000) continue;
    (groups[r.beds ?? ""] ??= []).push(price);
  }
  const byBeds: Record<string, { median: number; count: number }> = {};
  for (const [beds, prices] of Object.entries(groups)) {
    prices.sort((a, b) => a - b);
    const mid = prices.length / 2;
    const median = prices.length % 2 ? prices[Math.floor(mid)] : (prices[mid - 1] + prices[mid]) / 2;
    byBeds[beds] = { median: Math.round(median), count: prices.length };
  }
  const scannedOn = String(snap.scan_key ?? "").split("|")[0] || String(snap.published_at).slice(0, 10);
  return { byBeds, scannedOn };
}, ["typical-rent-v1"], { revalidate: 3600 });

export async function typicalRent(city: string | null | undefined, bedrooms: number | null | undefined): Promise<TypicalRent | null> {
  if ((city ?? "").trim().toLowerCase() !== "london" || bedrooms == null) return null;
  const data = await load().catch(() => null);
  const g = data?.byBeds[String(bedrooms)];
  if (!data || !g || g.count < MIN_LISTINGS) return null;
  return { ...g, scannedOn: data.scannedOn };
}
