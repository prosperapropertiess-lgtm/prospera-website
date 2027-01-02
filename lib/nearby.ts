// "What's nearby" for a listing, from OpenStreetMap (free, no API key).
// Geocodes the address, then finds the real stores, schools, parks and
// services around it. Times are estimates from straight-line distance.

const UA = "prospera-listings/1.0 (+https://www.prosperaproperties.co)";

export type NearbyCat = "groceries" | "errands" | "coffee" | "fastfood" | "school" | "park" | "health" | "campus" | "transit";
export interface NearbyPlace { cat: NearbyCat; name: string; km: number }
export interface Nearby {
  lat: number; lng: number;
  places: NearbyPlace[];
  counts: { schools: number; parks: number; busStops: number };
  source: "openstreetmap";
}

const GROCERY = ["Walmart", "Costco", "Real Canadian Superstore", "No Frills", "Food Basics", "FreshCo", "Metro", "Sobeys", "Zehrs", "Loblaws", "Giant Tiger", "Farm Boy", "T&T Supermarket", "Valu-mart", "Independent", "Your Independent Grocer"];
const ERRANDS = ["Shoppers Drug Mart", "Rexall", "Canadian Tire", "Dollarama", "Dollar Tree", "LCBO", "The Beer Store", "Home Depot", "Staples", "Winners"];
const COFFEE = ["Tim Hortons", "Starbucks", "Second Cup"];
const FAST = ["McDonald's", "A&W", "Wendy's", "Burger King", "Subway", "Harvey's", "KFC", "Pizza Pizza", "Popeyes", "Taco Bell", "Mary Brown's", "Domino's", "Pizza Hut", "Little Caesars", "Dairy Queen", "Chipotle"];

function km(a: [number, number], b: [number, number]) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** "6 min walk" up to ~1.6 km, otherwise "9 min drive". Estimates, from straight-line distance. */
export function travel(kmAway: number): { minutes: number; mode: "walk" | "drive"; label: string } {
  if (kmAway <= 1.6) {
    const minutes = Math.max(1, Math.round((kmAway * 1.25 * 1000) / 80));
    return { minutes, mode: "walk", label: `${minutes} min walk` };
  }
  const minutes = Math.round((kmAway * 1.4) / 0.5) + 2;
  return { minutes, mode: "drive", label: `${minutes} min drive` };
}

export async function geocode(address: string, city: string): Promise<[number, number] | null> {
  const e = encodeURIComponent;
  const tries = [
    `street=${e(address)}&city=${e(city)}&state=Ontario&country=Canada`,
    `q=${e(`${address}, ${city}, Ontario, Canada`)}`,
  ];
  for (const q of tries) {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${q}&format=json&limit=1`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10_000) })
      .catch((e) => { console.error("[nearby] geocode error:", e?.message); return null; });
    if (res && !res.ok) console.error("[nearby] geocode HTTP", res.status);
    const d = res?.ok ? ((await res.json()) as { lat: string; lon: string }[]) : [];
    if (d[0]) return [Number(d[0].lat), Number(d[0].lon)];
  }
  return null;
}

type Hit = { name: string; key: string; value: string; km: number };

// Photon (komoot's OpenStreetMap search): fast, free, and can be limited to a box around the home.
async function photon(q: string, lat: number, lng: number, radiusKm: number, tag?: string): Promise<Hit[]> {
  const dLat = radiusKm / 111, dLng = radiusKm / (111 * Math.cos((lat * Math.PI) / 180));
  const bbox = [lng - dLng, lat - dLat, lng + dLng, lat + dLat].map((n) => n.toFixed(5)).join(",");
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&bbox=${bbox}&lat=${lat}&lon=${lng}&limit=15${tag ? `&osm_tag=${tag}` : ""}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(6_000) })
      .catch((e) => { console.error("[nearby] photon error:", e?.message); return null; });
    if (res && !res.ok) console.error("[nearby] photon HTTP", res.status, q);
    if (res?.ok) {
      const d = (await res.json()) as { features: { geometry: { coordinates: [number, number] }; properties: { name?: string; osm_key?: string; osm_value?: string } }[] };
      return d.features
        .filter((f) => f.properties.name)
        .map((f) => ({ name: f.properties.name!, key: f.properties.osm_key ?? "", value: f.properties.osm_value ?? "", km: Math.round(km([lat, lng], [f.geometry.coordinates[1], f.geometry.coordinates[0]]) * 100) / 100 }))
        .filter((h) => h.km <= radiusKm * 1.05)
        .sort((a, b) => a.km - b.km);
    }
    await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
  }
  throw new Error(`photon failed: ${q}`);
}

async function inBatches<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  // Gentle on the free service: small batches with a pause between them.
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
    await new Promise((r) => setTimeout(r, 250));
  }
  return out;
}

export async function fetchNearby(lat: number, lng: number): Promise<Nearby | null> {
  // Nearest store of each well-known brand.
  const brandHit = async (brand: string, radius: number): Promise<Hit | null> => {
    // One store the free service can't find shouldn't throw away every other result.
    const hits = await photon(brand, lat, lng, radius).catch(() => [] as Hit[]);
    const b = brand.toLowerCase().replace(/[^a-z0-9]/g, "");
    return hits.find((h) => (h.key === "shop" || h.key === "amenity") && h.name.toLowerCase().replace(/[^a-z0-9]/g, "").includes(b)) ?? null;
  };
  try {
    const groups: [NearbyCat, string[], number, number][] = [
      ["groceries", GROCERY, 5, 3], ["errands", ERRANDS, 4, 3], ["coffee", COFFEE, 3, 2], ["fastfood", FAST, 3, 3],
    ];
    const places: NearbyPlace[] = [];
    for (const [cat, list, radius, max] of groups) {
      const hits = (await inBatches(list, 1, (b) => brandHit(b, radius).then((h) => (h ? { ...h, brand: b } : null)))).filter(Boolean) as (Hit & { brand: string })[];
      hits.sort((a, b) => a.km - b.km).slice(0, max).forEach((h) => places.push({ cat, name: h.brand, km: h.km }));
    }

    const [schools, parks, hospitals, western, fanshawe] = await inBatches([
      () => photon("school", lat, lng, 2, "amenity:school"),
      () => photon("park", lat, lng, 2, "leisure:park"),
      () => photon("hospital", lat, lng, 8, "amenity:hospital"),
      () => photon("Western University", lat, lng, 15, "amenity:university"),
      () => photon("Fanshawe College", lat, lng, 15, "amenity:college"),
    ], 1, (f) => f().catch(() => [] as Hit[]));
    const uniq = (hs: Hit[]) => hs.filter((h, i) => hs.findIndex((x) => x.name === h.name) === i);
    const realSchools = uniq(schools.filter((h) => !/adult|continuing|education centre|driving|dance|music|language/i.test(h.name)));
    const realParks = uniq(parks);
    realSchools.slice(0, 3).forEach((h) => places.push({ cat: "school", name: h.name, km: h.km }));
    realParks.slice(0, 3).forEach((h) => places.push({ cat: "park", name: h.name, km: h.km }));
    const hosp = uniq(hospitals).find((h) => !/outpatient|building|clinic|rehab/i.test(h.name));
    if (hosp) places.push({ cat: "health", name: hosp.name, km: hosp.km });
    const w = western.find((h) => /^western university$/i.test(h.name));
    const f = fanshawe.find((h) => /^fanshawe college$/i.test(h.name));
    if (w) places.push({ cat: "campus", name: "Western University", km: w.km });
    if (f) places.push({ cat: "campus", name: "Fanshawe College", km: f.km });

    // Nothing found at all means the service was down: return null so it's tried again tomorrow.
    if (!places.length) return null;
    return {
      lat, lng, places, source: "openstreetmap",
      counts: { schools: realSchools.filter((h) => h.km <= 1.2).length, parks: realParks.filter((h) => h.km <= 1.2).length, busStops: 0 },
    };
  } catch (err) {
    console.error("[nearby] lookup failed:", err);
    return null;
  }
}

/** Geocode (unless coordinates are known) and look up what's nearby. */
export async function lookupNearby(address: string, city: string, coords?: [number, number] | null): Promise<Nearby | null> {
  const at = coords ?? (await geocode(address, city));
  return at ? fetchNearby(at[0], at[1]) : null;
}

/** NEARBY PLACES lines for the AI listing writer, so it only names real places. */
export function nearbyForPrompt(n: Nearby | null | undefined): string | null {
  if (!n?.places?.length) return null;
  return n.places.map((p) => `${p.cat}: ${p.name} (${travel(p.km).label}, ${p.km} km)`).join("\n");
}
