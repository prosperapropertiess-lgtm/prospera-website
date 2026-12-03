import Anthropic from "@anthropic-ai/sdk";
import { geocode } from "@/lib/nearby";

// Makes Muse's comps owner-ready:
//  - how far each one is from the owner's home (so the report can say
//    "2 within 1 km, 4 within 5 km"), using the coordinates Muse sends or by
//    looking up the address/cross-streets on OpenStreetMap.
//  - what each comp has that the owner's home doesn't (and the reverse),
//    read from its listing description. Only what the ad actually says.

export function km(a: [number, number], b: [number, number]) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

const UA = "prospera-listings/1.0 (+https://www.prosperaproperties.co)";

/** Cross-streets ("Huron St & Highbury Ave N"): street lookups can't place an intersection,
 *  so search both names together near the home. Usually lands on a stop or corner
 *  named after that intersection. Good to a few hundred metres, enough for 1 km / 5 km. */
async function intersection(address: string, near: [number, number] | null): Promise<[number, number] | null> {
  const parts = address.split(/,/)[0].split(/\s*(?:&|\band\b|\/|@)\s*/i).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const short = (x: string) => x.replace(/\b(street|st|avenue|ave|road|rd|drive|dr|crescent|cres|boulevard|blvd|court|ct|lane|ln|way|place|pl|north|south|east|west|n|s|e|w)\b\.?/gi, "").trim();
  const q = `${short(parts[0])} ${short(parts[1])} London Ontario`;
  const bias = near ? `&lat=${near[0]}&lon=${near[1]}` : "&lat=42.9849&lon=-81.2453";
  const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5${bias}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!r?.ok) return null;
  const d = await r.json().catch(() => null) as { features?: { geometry: { coordinates: [number, number] }; properties: { name?: string; street?: string; city?: string } }[] } | null;
  const a = short(parts[0]).toLowerCase(), b = short(parts[1]).toLowerCase();
  const hit = d?.features?.find((f) => {
    const text = `${f.properties.name ?? ""} ${f.properties.street ?? ""}`.toLowerCase();
    return text.includes(a) && text.includes(b);
  });
  return hit ? [hit.geometry.coordinates[1], hit.geometry.coordinates[0]] : null;
}

/** Forgiving lookup for typed-in addresses ("241 homestead cresent"): free-text search near London. */
export async function fuzzyPlace(address: string, city: string | null): Promise<[number, number] | null> {
  const q = `${address.replace(/\bcresent\b/gi, "crescent")}, ${city || "London"}, Ontario`;
  const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=1&lat=42.9849&lon=-81.2453`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!r?.ok) return null;
  const d = await r.json().catch(() => null) as { features?: { geometry: { coordinates: [number, number] } }[] } | null;
  const c = d?.features?.[0]?.geometry.coordinates;
  // Must land in the London area, or it's a wrong match.
  return c && Math.abs(c[1] - 42.98) < 0.4 && Math.abs(c[0] + 81.25) < 0.6 ? [c[1], c[0]] : null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ok = (lat: unknown, lng: unknown) => typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

export interface Locatable { address: string; lat?: number | null; lng?: number | null; km?: number | null }

/** Fills lat/lng (when missing) and km from home. Nominatim allows ~1 lookup a second. */
export async function placeComps<T extends Locatable>(home: { lat?: number | null; lng?: number | null; address: string; city: string | null }, comps: T[]) {
  let h: [number, number] | null = ok(home.lat, home.lng) ? [home.lat!, home.lng!] : null;
  let lookups = 0;
  if (!h) { h = await geocode(home.address, home.city || "London").catch(() => null) ?? await fuzzyPlace(home.address, home.city).catch(() => null); lookups++; }
  for (const c of comps) {
    if (!ok(c.lat, c.lng)) {
      if (lookups++ > 0) await sleep(1100);
      let g = /&|\band\b|\/|@/i.test(c.address.split(",")[0]) ? null : await geocode(c.address, home.city || "London").catch(() => null);
      if (!g) g = await intersection(c.address, h).catch(() => null);
      if (!g) g = await fuzzyPlace(c.address, home.city).catch(() => null);
      if (g) { c.lat = g[0]; c.lng = g[1]; }
    }
    c.km = h && ok(c.lat, c.lng) ? Math.round(km(h, [c.lat!, c.lng!]) * 10) / 10 : null;
  }
  return h;
}

export const FEATURES = [
  ["parking", "Parking"], ["laundry_in_unit", "Laundry inside"], ["ac", "Air conditioning"],
  ["yard", "Yard"], ["utilities_included", "Utilities included"], ["pets_ok", "Pets OK"],
] as const;
export type FeatureKey = typeof FEATURES[number][0];
/** true = has it, false = says it doesn't, null = not mentioned */
export type Features = Partial<Record<FeatureKey, boolean | null>>;

export interface Describable { address: string; rent: number; bedrooms?: number | null; bathrooms?: number | null; property_type?: string | null; description?: string | null; vs_home?: string | null; features?: Features | null }

/** One short line per comp ("Has: garage, utilities included. Doesn't have: backyard.")
 *  plus a yes/no/unknown feature list for the home and each comp (the side-by-side grid).
 *  Returns the home's features. */
export async function compareToHome<T extends Describable>(homeSummary: string | null, comps: T[]): Promise<Features | null> {
  if (!homeSummary?.trim() || !process.env.ANTHROPIC_API_KEY) return null;
  const withText = comps.map((c, i) => ({ c, i })).filter(({ c }) => c.description?.trim());
  if (!withText.length) return null;
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const list = withText.map(({ c, i }) => `#${i} ${c.address}, $${c.rent}/mo, ${c.bedrooms ?? "?"} bed, ${c.bathrooms ?? "?"} bath${c.property_type ? `, ${c.property_type}` : ""}\n${c.description!.slice(0, 1500)}`).join("\n\n");
    const msg = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1500,
      messages: [{ role: "user", content: `You compare rental listings with an owner's home for a rental analysis the owner will read.

THE OWNER'S HOME:
${homeSummary}

COMPARABLE LISTINGS (from their ads):
${list}

For each listing, write one short line saying what it has that the owner's home doesn't, and what the owner's home has that it doesn't. Format: "Has: garage, utilities included. Doesn't have: backyard."
Rules:
- Only use features stated in the ad or the home details above. Never guess. If something isn't mentioned, leave it out.
- Concrete features only (parking, garage, laundry, utilities, AC, yard, finishes, furnished, pets, size). No opinions or hype.
- Max 15 words. If nothing differs, write "Similar features."
- Don't describe tenants or who the home suits.
Also fill in features for the owner's home and for each listing:
parking, laundry_in_unit, ac, yard, utilities_included, pets_ok.
true = clearly has it, false = clearly says it doesn't, null = not mentioned. Never guess.

Return ONLY JSON:
{"home": {"parking": true, ...}, "comps": [{"i": <number>, "line": "<text>", "features": {"parking": null, ...}}]}` }],
    });
    const raw = msg.content.find((b) => b.type === "text")?.text ?? "";
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const out = JSON.parse(m[0]) as { home?: Features; comps?: { i: number; line: string; features?: Features }[] };
    const clean = (f?: Features): Features | null => {
      if (!f || typeof f !== "object") return null;
      const o: Features = {};
      for (const [k] of FEATURES) { const v = f[k]; o[k] = v === true || v === false ? v : null; }
      return o;
    };
    for (const r of out.comps ?? []) {
      const c = comps[r.i];
      if (!c) continue;
      if (typeof r.line === "string" && r.line.trim()) c.vs_home = r.line.trim().slice(0, 160);
      c.features = clean(r.features);
    }
    return clean(out.home);
  } catch (e) {
    console.error("[comp-enrich] compare failed:", (e as Error).message);
    return null;
  }
}
