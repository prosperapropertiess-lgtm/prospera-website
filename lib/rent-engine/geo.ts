import { getSupabaseAdmin } from "@/lib/supabase";
import { geocode } from "@/lib/nearby";
import { fuzzyPlace, km } from "@/lib/comp-enrich";

// Addresses → coordinates, cached forever in geo_cache so each address is looked up once.
// Misses are cached too (lat null), so a bad address isn't retried on every analysis.

const keyOf = (address: string, city: string) =>
  `${address}|${city}`.toLowerCase().replace(/[.,#]/g, " ").replace(/\b(unit|apt|suite)\s*\w+/g, "").replace(/\s+/g, " ").trim();

// A hit on the city centre usually means the street wasn't found.
const isCentroid = (p: [number, number]) => km(p, [42.9849, -81.2453]) < 0.4;

export async function cachedCoords(pairs: { address: string; city: string }[]) {
  const keys = [...new Set(pairs.map((p) => keyOf(p.address, p.city)))];
  const out = new Map<string, [number, number] | null>();
  for (let i = 0; i < keys.length; i += 300) {
    const { data } = await getSupabaseAdmin().from("geo_cache").select("key, lat, lng").in("key", keys.slice(i, i + 300));
    for (const r of data ?? []) out.set(r.key, r.lat != null && r.lng != null ? [r.lat, r.lng] : null);
  }
  return { get: (address: string, city: string) => out.get(keyOf(address, city)), has: (address: string, city: string) => out.has(keyOf(address, city)) };
}

async function save(address: string, city: string, p: [number, number] | null, source: string) {
  await getSupabaseAdmin().from("geo_cache").upsert({ key: keyOf(address, city), lat: p?.[0] ?? null, lng: p?.[1] ?? null, source });
}

/** Careful lookup for the owner's home: Nominatim first (exact street), then Photon. */
export async function locateHome(address: string, city: string): Promise<[number, number] | null> {
  const c = await cachedCoords([{ address, city }]);
  const hit = c.get(address, city);
  if (hit) return hit;
  let p = await geocode(address.split(",")[0], city).catch(() => null);
  if (p && isCentroid(p)) p = null;
  if (!p) p = await fuzzyPlace(address, city).catch(() => null);
  if (p && isCentroid(p)) p = null;
  await save(address, city, p, p ? "home" : "miss");
  return p;
}

/** Quick lookups for comps (Photon, no rate limit to wait on). Looks up at most `budget` new addresses. */
export async function placeMany<T extends { address: string | null; lat: number | null; lng: number | null }>(items: T[], city: string, budget = 40) {
  const need = items.filter((i) => i.address && (i.lat == null || i.lng == null));
  const c = await cachedCoords(need.map((i) => ({ address: i.address!, city })));
  let looked = 0;
  const todo: T[] = [];
  for (const i of need) {
    const hit = c.get(i.address!, city);
    if (hit) { i.lat = hit[0]; i.lng = hit[1]; }
    else if (!c.has(i.address!, city)) todo.push(i);
  }
  for (let k = 0; k < todo.length && looked < budget; k += 5) {
    const batch = todo.slice(k, k + 5);
    await Promise.all(batch.map(async (i) => {
      looked++;
      let p = await fuzzyPlace(i.address!, city).catch(() => null);
      if (p && isCentroid(p)) p = null;
      if (p) { i.lat = p[0]; i.lng = p[1]; }
      await save(i.address!, city, p, p ? "photon" : "miss");
    }));
  }
  return { looked, waiting: Math.max(0, todo.length - looked) };
}
