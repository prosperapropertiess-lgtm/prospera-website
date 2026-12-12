import Anthropic from "@anthropic-ai/sdk";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { EngineComp, Home } from "@/lib/rent-engine/types";

// Where comps come from. Each source returns plain EngineComps; the pricing step decides how much each counts.
// Nothing here invents a listing: every comp is a real ad we saw, with its link when we have one.

export const MODEL = "claude-sonnet-5-5";
const day = (d: string | null | undefined) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null);
const bedsOf = (cat: string | null | undefined) => (cat == null || cat === "unknown" ? null : cat === "5+" ? 5 : Number(cat));
const near = (home: Home, b: number | null) => b != null && Math.abs(b - home.beds) <= 1;

/** Every whole-home ad in our Marketplace scans (all published scans, newest copy of each ad). */
export async function scanComps(home: Home): Promise<EngineComp[]> {
  const db = getSupabaseAdmin();
  const { data: snaps } = await db.from("market_snapshots").select("id, scan_date")
    .not("published_at", "is", null).eq("superseded", false).order("scan_date", { ascending: false });
  const byId = new Map<string, EngineComp>();
  for (const s of snaps ?? []) {
    for (let from = 0; ; from += 1000) {
      const { data } = await db.from("market_observations").select("listing_id, norm, cohort")
        .eq("snapshot_id", s.id).eq("cohort", "whole").range(from, from + 999);
      for (const o of data ?? []) {
        if (byId.has(o.listing_id)) continue; // newest scan first, so the first copy wins
        const n = o.norm as Record<string, unknown>;
        const beds = bedsOf(n.beds_cat as string);
        const price = n.price as number | null;
        if (!price || price < 500 || price > 8000 || !near(home, beds)) continue;
        byId.set(o.listing_id, {
          id: `scan:${o.listing_id}`, source: "scan", site: "Facebook Marketplace",
          title: (n.title as string) || null, address: (n.address as string) || null, area: (n.area as string) || null,
          lat: null, lng: null, km: null, rent: price, beds, baths: (n.baths as number) ?? null,
          type: (n.type as string) || null, laundry: (n.laundry as string) || null, parking: (n.parking as string) || null,
          sqft: (n.sqft as number) ?? null, seen: day(n.first_seen as string) ?? s.scan_date, url: (n.url as string) || null, description: null,
        });
      }
      if (!data || data.length < 1000) break;
    }
  }
  return [...byId.values()];
}

/** Older ads saved from Kijiji scrapes (rent_submissions). Counted lightly: most are months old. */
export async function savedAdComps(home: Home, city: string): Promise<EngineComp[]> {
  const { data } = await getSupabaseAdmin().from("rent_submissions")
    .select("id, address, city, property_type, bedrooms, bathrooms, sqft, rent_amount, garage, parking_spots, laundry, submitted_at, source_note")
    .ilike("city", city).gte("bedrooms", home.beds - 1).lte("bedrooms", home.beds + 1).limit(500);
  return (data ?? []).filter((r) => Number(r.rent_amount) >= 500 && Number(r.rent_amount) <= 8000).map((r) => ({
    id: `saved:${r.id}`, source: "kijiji_db" as const, site: /kijiji/i.test(r.source_note ?? "") ? "Kijiji" : "Saved ad",
    title: null, address: r.address || null, area: null, lat: null, lng: null, km: null,
    rent: Math.round(Number(r.rent_amount)), beds: r.bedrooms, baths: r.bathrooms != null ? Number(r.bathrooms) : null,
    type: r.property_type, laundry: r.laundry === "in_unit" ? "in-unit" : r.laundry ?? null,
    parking: r.garage && r.garage !== "none" ? "garage" : r.parking_spots ? "included" : null,
    sqft: r.sqft, seen: day(r.submitted_at), url: null, description: null,
  }));
}

type SerperHit = { title: string; snippet: string; link: string; date?: string };
export async function serper(q: string, num = 10): Promise<SerperHit[]> {
  const key = process.env.SERPER_API_KEY;
  if (!key) return [];
  const r = await fetch("https://google.serper.dev/search", {
    method: "POST", headers: { "X-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify({ q, num, gl: "ca", hl: "en" }), signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  const d = r?.ok ? await r.json().catch(() => null) : null;
  return (d?.organic ?? []).map((x: SerperHit) => ({ title: x.title ?? "", snippet: x.snippet ?? "", link: x.link ?? "", date: x.date }));
}

export function claude() {
  return process.env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) : null;
}
export function json<T>(text: string): T | null {
  const m = text.match(/[[{][\s\S]*[\]}]/);
  try { return m ? (JSON.parse(m[0]) as T) : null; } catch { return null; }
}

const siteOf = (url: string) => /kijiji/.test(url) ? "Kijiji" : /rentals\.ca/.test(url) ? "Rentals.ca" : /zumper/.test(url) ? "Zumper"
  : /padmapper/.test(url) ? "PadMapper" : /facebook/.test(url) ? "Facebook" : /realtor\.ca/.test(url) ? "Realtor.ca"
  : /liv\.rent/.test(url) ? "liv.rent" : /rentfaster/.test(url) ? "RentFaster" : (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "Web"; } })();

/** Live ads on the rental sites, found by search and read by Claude. Only single ads with a clear monthly rent count. */
export async function webComps(home: Home, city: string, area: string | null): Promise<{ comps: EngineComp[]; searched: number }> {
  const b = `${home.beds} bedroom`;
  const t = home.type && home.type !== "apartment" ? home.type : "";
  const qs = [
    `${b} ${t} for rent ${area ? `"${area}" ` : ""}${city} Ontario site:kijiji.ca`,
    `${b} ${t} for rent ${city} ON site:rentals.ca`,
    `${b} ${t} for rent ${city} Ontario site:zumper.com OR site:padmapper.com OR site:liv.rent`,
    `${b} ${t} for rent ${area ?? ""} ${city} Ontario "$"`,
  ];
  const hits = (await Promise.all(qs.map((q) => serper(q)))).flat();
  const seen = new Set<string>();
  const uniq = hits.filter((h) => h.link && !seen.has(h.link) && seen.add(h.link));
  const ai = claude();
  if (!ai || !uniq.length) return { comps: [], searched: uniq.length };
  const list = uniq.slice(0, 40).map((h, i) => `#${i} ${h.link}\n${h.title}\n${h.snippet}${h.date ? `\n(date: ${h.date})` : ""}`).join("\n\n");
  const msg = await ai.messages.create({
    model: MODEL, max_tokens: 4000,
    messages: [{ role: "user", content: `These are search results for rentals in ${city}, Ontario. Pick out the ones that are ONE specific rental ad (not a search page or list of many ads) with a clear monthly rent.

${list}

For each single ad, return what the title and snippet actually say. Never guess: use null when not stated.
Return ONLY a JSON array: [{"i": <number>, "rent": <monthly $>, "beds": <number|null>, "baths": <number|null>, "type": "apartment|condo|townhouse|house|basement|null", "address": "<street address or cross streets, or null>", "area": "<neighbourhood named, or null>", "laundry": "in-unit|shared|none|null", "parking": "garage|included|none|null", "sqft": <number|null>, "date": "YYYY-MM-DD or null"}]
Skip rooms for rent, sublets of one room, commercial space, and anything outside ${city}.` }],
  }).catch((e) => { console.error("[rent-engine] web read failed:", e?.message); return null; });
  const rows = json<Record<string, unknown>[]>(msg?.content.find((c) => c.type === "text")?.text ?? "") ?? [];
  const comps: EngineComp[] = [];
  for (const r of rows) {
    const h = uniq[Number(r.i)];
    const rent = Number(r.rent);
    const beds = r.beds == null ? null : Number(r.beds);
    if (!h || !(rent >= 500 && rent <= 8000) || (beds != null && !near(home, beds))) continue;
    comps.push({
      id: `web:${h.link}`, source: "web", site: siteOf(h.link), title: h.title, address: (r.address as string) || null, area: (r.area as string) || null,
      lat: null, lng: null, km: null, rent: Math.round(rent), beds, baths: r.baths == null ? null : Number(r.baths),
      type: (r.type as string) || null, laundry: (r.laundry as string) || null, parking: (r.parking as string) || null,
      sqft: r.sqft == null ? null : Number(r.sqft), seen: day(r.date as string), url: h.link, description: h.snippet,
    });
  }
  return { comps, searched: uniq.length };
}

/** Muse's Facebook Marketplace comps, once it has posted them. */
type MuseComp = { address: string; rent: number; bedrooms?: number | null; bathrooms?: number | null; property_type?: string | null; url?: string | null; description?: string | null; lat?: number | null; lng?: number | null; km?: number | null; days_listed?: number | null; title?: string | null; sqft?: number | null; laundry?: string | null; parking?: string | null; utilities?: string | null; available?: string | null; listed_date?: string | null; photos?: string[] | null; vs_home?: string | null; features?: Record<string, boolean | null> | null };

/** Muse's Facebook Marketplace ads, with whatever it read off each ad (and what the website read from the ad text). */
export function museComps(comps: MuseComp[], at: string): EngineComp[] {
  return comps.map((c, i) => {
    const seen = c.listed_date && /^\d{4}-\d{2}-\d{2}/.test(c.listed_date) ? c.listed_date.slice(0, 10)
      : c.days_listed != null ? new Date(Date.parse(at) - c.days_listed * 86_400_000).toISOString().slice(0, 10) : at.slice(0, 10);
    const f = c.features ?? null;
    const laundry = c.laundry ?? (f?.laundry_in_unit === true ? "in-unit" : f?.laundry_in_unit === false ? "none" : null);
    const parking = c.parking ?? (f?.parking === true ? "driveway" : f?.parking === false ? "none" : null);
    return {
      id: `muse:${c.url ?? i}`, source: "muse" as const, site: "Facebook Marketplace", title: c.title ?? null, address: c.address, area: null,
      lat: c.lat ?? null, lng: c.lng ?? null, km: c.km ?? null, rent: c.rent, beds: c.bedrooms ?? null, baths: c.bathrooms ?? null,
      type: c.property_type ?? null, laundry, parking, sqft: c.sqft ?? null, seen, url: c.url ?? null, description: c.description ?? null,
      vsHome: c.vs_home ?? null, features: f, utilities: c.utilities ?? (f?.utilities_included === true ? "included" : null),
      photos: c.photos ?? null, available: c.available ?? null, daysListed: c.days_listed ?? null,
    };
  });
}
