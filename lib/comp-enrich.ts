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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ok = (lat: unknown, lng: unknown) => typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

export interface Locatable { address: string; lat?: number | null; lng?: number | null; km?: number | null }

/** Fills lat/lng (when missing) and km from home. Nominatim allows ~1 lookup a second. */
export async function placeComps<T extends Locatable>(home: { lat?: number | null; lng?: number | null; address: string; city: string | null }, comps: T[]) {
  let h: [number, number] | null = ok(home.lat, home.lng) ? [home.lat!, home.lng!] : null;
  let lookups = 0;
  if (!h) { h = await geocode(home.address, home.city || "London").catch(() => null); lookups++; }
  for (const c of comps) {
    if (!ok(c.lat, c.lng)) {
      if (lookups++ > 0) await sleep(1100);
      const g = await geocode(c.address, home.city || "London").catch(() => null);
      if (g) { c.lat = g[0]; c.lng = g[1]; }
    }
    c.km = h && ok(c.lat, c.lng) ? Math.round(km(h, [c.lat!, c.lng!]) * 10) / 10 : null;
  }
  return h;
}

export interface Describable { address: string; rent: number; bedrooms?: number | null; bathrooms?: number | null; property_type?: string | null; description?: string | null; vs_home?: string | null }

/** One short line per comp: "Has: garage, utilities included. Doesn't have: backyard." */
export async function compareToHome<T extends Describable>(homeSummary: string | null, comps: T[]) {
  if (!homeSummary?.trim() || !process.env.ANTHROPIC_API_KEY) return;
  const withText = comps.map((c, i) => ({ c, i })).filter(({ c }) => c.description?.trim());
  if (!withText.length) return;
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
Return ONLY JSON: [{"i": <number>, "line": "<text>"}]` }],
    });
    const raw = msg.content.find((b) => b.type === "text")?.text ?? "";
    const m = raw.match(/\[[\s\S]*\]/);
    if (!m) return;
    for (const r of JSON.parse(m[0]) as { i: number; line: string }[]) {
      const c = comps[r.i];
      if (c && typeof r.line === "string" && r.line.trim()) c.vs_home = r.line.trim().slice(0, 160);
    }
  } catch (e) {
    console.error("[comp-enrich] compare failed:", (e as Error).message);
  }
}
