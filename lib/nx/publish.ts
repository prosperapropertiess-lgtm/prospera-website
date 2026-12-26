// Server: geocode new addresses (free OpenStreetMap lookup, one per second) and publish neighbourhood rents.
// Every run is safe to repeat. A publication is written whole or not at all, so the site never shows half an update.

import { getSupabaseAdmin } from "@/lib/supabase";
import { districtAt } from "./data";
import { WINDOW_DAYS, aggregate, normalizeAddress, prepare, type RentRow } from "./rent";
import type { Aggregates, RentView } from "./types";

const UA = "prospera-neighbourhoods/1.0 (+https://residents.prosperaproperties.co/neighbourhoods)";
const STALE_DAYS = 14;

// ── geocoding ────────────────────────────────────────────────────────────────
export async function geocodeOne(query: string, city = "London"): Promise<{ lat: number; lng: number; precision: string } | null> {
  const u = new URL("https://nominatim.openstreetmap.org/search");
  u.searchParams.set("format", "jsonv2"); u.searchParams.set("addressdetails", "1"); u.searchParams.set("limit", "1");
  u.searchParams.set("street", query); u.searchParams.set("city", city); u.searchParams.set("state", "Ontario"); u.searchParams.set("countrycodes", "ca");
  const r = await fetch(u, { headers: { "User-Agent": UA }, cache: "no-store" });
  if (!r.ok) throw new Error(`nominatim ${r.status}`);
  const j = (await r.json()) as { lat: string; lon: string; address?: { house_number?: string } }[];
  if (!j[0]) return null;
  return { lat: +j[0].lat, lng: +j[0].lon, precision: j[0].address?.house_number ? "house" : "street" };
}

interface Pending { key: string; query: string; city: string; houseNumber: boolean }

async function recentRows(snapshotId: string) {
  const db = getSupabaseAdmin();
  const rows: { listing_id: string; cohort: string; norm: Record<string, unknown>; street: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("market_observations")
      .select("listing_id, cohort, norm, street:raw->>street_address")
      .eq("snapshot_id", snapshotId).in("cohort", ["whole", "room"]).order("id").range(from, from + 999);
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...(data as typeof rows));
    if (data.length < 1000) break;
  }
  return rows;
}

/** Look up addresses we haven't seen yet. Stops before the deadline. */
export async function geocodeBacklog(deadline: number, max = 400) {
  const db = getSupabaseAdmin();
  const snap = await latestSnapshot();
  const want = new Map<string, Pending>();
  if (snap) {
    for (const r of await recentRows(snap.id)) {
      const a = normalizeAddress((r.norm.address as string) || r.street);
      if (a) want.set(a.key, { key: a.key, query: a.query, city: "London", houseNumber: a.houseNumber });
    }
  }
  const { data: homes } = await db.from("properties").select("address, city").eq("status", "published").eq("is_managed", true).eq("available", true);
  for (const h of homes ?? []) {
    const a = normalizeAddress(h.address);
    if (a) want.set(homeKey(a.key, h.city), { key: homeKey(a.key, h.city), query: a.query, city: h.city || "London", houseNumber: a.houseNumber });
  }
  const keys = [...want.keys()];
  const known = new Set<string>();
  for (let i = 0; i < keys.length; i += 300) {
    const { data } = await db.from("nx_geocodes").select("key").in("key", keys.slice(i, i + 300));
    for (const k of data ?? []) known.add(k.key);
  }
  const todo = [...want.values()].filter((p) => !known.has(p.key));
  let done = 0, ok = 0, failed = 0;
  for (const p of todo) {
    if (Date.now() > deadline || done >= max) break;
    done++;
    if (!p.houseNumber) {
      await db.from("nx_geocodes").upsert({ key: p.key, query: p.query, status: "low_precision", precision: "none", looked_up_at: new Date().toISOString() });
      continue; // street-only: never guess a point
    }
    try {
      const g = await geocodeOne(p.query, p.city);
      const district = g && g.precision === "house" ? districtAt([g.lng, g.lat]) : null;
      const status = !g ? "not_found" : g.precision !== "house" ? "low_precision" : district || p.city.toLowerCase() !== "london" ? "ok" : "outside";
      if (status === "ok") ok++;
      await db.from("nx_geocodes").upsert({ key: p.key, query: p.query, lat: g?.lat ?? null, lng: g?.lng ?? null, precision: g?.precision ?? "none", district_id: district, status, looked_up_at: new Date().toISOString() });
    } catch {
      failed++;
      if (failed >= 5) break; // the service is having trouble; try again next run
    }
    await new Promise((r) => setTimeout(r, 1100)); // Nominatim usage policy: max one request per second
  }
  return { wanted: want.size, todo: todo.length, looked: done, ok, failed, remaining: Math.max(0, todo.length - done) };
}

export const homeKey = (key: string, city: string | null) => (city && city.toLowerCase() !== "london" ? `${key}|${city.toLowerCase()}` : key);

// ── publish ──────────────────────────────────────────────────────────────────
async function latestSnapshot(id?: string) {
  const db = getSupabaseAdmin();
  let q = db.from("market_snapshots").select("id, scan_date, scan_key, published_at").not("published_at", "is", null).or("superseded.is.null,superseded.eq.false");
  if (id) q = q.eq("id", id);
  const { data } = await q.order("published_at", { ascending: false }).limit(1).maybeSingle();
  return data as { id: string; scan_date: string | null; scan_key: string; published_at: string } | null;
}

export async function publishRents(opts: { snapshotId?: string } = {}) {
  const db = getSupabaseAdmin();
  const snap = await latestSnapshot(opts.snapshotId);
  if (!snap) return { published: false, reason: "no published market scan" };
  const scanDate = snap.scan_date || snap.scan_key.split("|")[0] || snap.published_at.slice(0, 10);
  const end = new Date(`${scanDate}T12:00:00Z`);
  const start = new Date(end.getTime() - WINDOW_DAYS * 86400000).toISOString().slice(0, 10);

  const raw = await recentRows(snap.id);
  const parsed = raw.map((r) => ({ r, a: normalizeAddress((r.norm.address as string) || r.street) }));
  const keys = [...new Set(parsed.map((p) => p.a?.key).filter(Boolean) as string[])];
  const geo = new Map<string, string | null>();
  for (let i = 0; i < keys.length; i += 300) {
    const { data } = await db.from("nx_geocodes").select("key, district_id, status").in("key", keys.slice(i, i + 300));
    for (const g of data ?? []) geo.set(g.key, g.status === "ok" ? g.district_id : null);
  }
  const rows: RentRow[] = parsed.map(({ r, a }) => ({
    listingId: r.listing_id,
    addressKey: a?.key ?? null, unit: a?.unit ?? null,
    district: a ? geo.get(a.key) ?? null : null,
    type: String(r.norm.type ?? ""), cohort: r.cohort as "whole" | "room",
    beds: String(r.norm.beds_cat ?? "unknown"), price: Number(r.norm.price),
    lastSeen: ((r.norm.extra as Record<string, string> | undefined)?.last_seen || (r.norm.first_seen as string) || null),
  }));
  const { rows: kept, dropped } = prepare(rows, start);
  const aggregates = aggregate(kept);
  const placed = kept.filter((r) => r.district).length;
  const withAddress = kept.filter((r) => r.addressKey).length;
  const stats = { observations: raw.length, inWindow: kept.length, placedInDistrict: placed, withAddress, ...dropped, notYetLookedUp: keys.filter((k) => !geo.has(k)).length };

  // Idempotent: the same scan with the same result isn't published twice.
  const { data: last } = await db.from("nx_publications").select("id, snapshot_id, aggregates").eq("status", "published").eq("snapshot_id", snap.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (last && JSON.stringify(last.aggregates) === JSON.stringify(aggregates)) return { published: false, reason: "no change", id: last.id, stats };

  const { data: pub, error } = await db.from("nx_publications").insert({
    snapshot_id: snap.id, scan_date: scanDate, window_start: start, window_end: scanDate, stats, aggregates, status: "published",
  }).select("id").single();
  if (error) throw error;
  return { published: true, id: pub.id, scanDate, stats };
}

// ── read (pages) ─────────────────────────────────────────────────────────────
export async function rentView(): Promise<RentView | null> {
  const db = getSupabaseAdmin();
  const { data } = await db.from("nx_publications").select("created_at, scan_date, window_start, window_end, stats, aggregates")
    .eq("status", "published").order("scan_date", { ascending: false }).order("created_at", { ascending: false }).limit(40);
  if (!data?.length) return null;
  const cur = data[0];
  const months = new Map<string, Aggregates>();
  for (const p of data) { const m = String(p.scan_date).slice(0, 7); if (!months.has(m)) months.set(m, p.aggregates as Aggregates); }
  const ageDays = (Date.now() - new Date(`${cur.scan_date}T12:00:00Z`).getTime()) / 86400000;
  return {
    publishedAt: cur.created_at, scanDate: cur.scan_date, windowStart: cur.window_start, windowEnd: cur.window_end,
    stale: ageDays > STALE_DAYS, aggregates: cur.aggregates as Aggregates, stats: cur.stats as Record<string, number>,
    history: [...months.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-12).map(([month, aggregates]) => ({ month, aggregates })),
  };
}

/** Which district each live Prospera home is in (London homes geocoded to a house number). */
export async function homeDistricts(homes: { id: string; address: string; city: string | null }[]) {
  const db = getSupabaseAdmin();
  const keyOf = new Map<string, string>();
  for (const h of homes) { const a = normalizeAddress(h.address); if (a) keyOf.set(h.id, homeKey(a.key, h.city)); }
  const keys = [...new Set(keyOf.values())];
  const out = new Map<string, { district: string | null; lat: number | null; lng: number | null }>();
  if (!keys.length) return out;
  const { data } = await db.from("nx_geocodes").select("key, district_id, status, lat, lng").in("key", keys);
  const byKey = new Map((data ?? []).map((g) => [g.key, g]));
  for (const [id, k] of keyOf) {
    const g = byKey.get(k);
    if (g && g.status === "ok") out.set(id, { district: g.district_id, lat: g.lat, lng: g.lng });
  }
  return out;
}
