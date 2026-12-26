// Server-side: the static geography (districts, places, trails, travel times) and the facts derived from it.
// Built by scripts/build-neighbourhoods.mjs. Never import this from a client component.

import districtsJson from "./data/districts.json";
import geometryJson from "./data/geometry.json";
import placesJson from "./data/places.json";
import commutesJson from "./data/commutes.json";
import { aliasesFor } from "./aliases";
import { inGeom, metres, type MultiPolygon } from "./geo";
import type { Commutes, Destination, DistrictFacts, DistrictLite } from "./types";

interface RawDistrict { id: string; slug: string; name: string; infoUrl: string | null; lastEdited: string | null; areaKm2: number; ref: [number, number]; refLabel: string; refXY: [number, number]; path: string; labelXY: [number, number] }
interface Place { id: string; cat: string; name: string | null; pt: [number, number]; d: string; ds?: string[]; ha?: number; note?: string; esa?: boolean }
interface Trail { id: string; name: string; km: number; kind: string; ds: string[] }

const D = districtsJson as unknown as {
  source: { url: string; retrievedAt: string; attribution: string };
  view: { w: number; h: number };
  base: { attribution: string; river: string[]; roads: Record<"motorway" | "trunk" | "primary", string[]>; roadLabels: { name: string; xy: [number, number] }[] };
  projection: { minX: number; maxY: number; lat0: number; k: number };
  districts: RawDistrict[];
};
const G = geometryJson as unknown as { districts: { id: string; geometry: MultiPolygon }[] };
const P = placesJson as unknown as { source: { url: string; retrievedAt: string; attribution: string }; places: Place[]; trails: Trail[] };
const T = commutesJson as unknown as { source: { url: string; retrievedAt: string; attribution: string; note: string }; destinations: (Destination & { pt: [number, number] })[]; times: Commutes };

export const GEO_SOURCES = { districts: D.source, places: P.source, commutes: T.source, base: D.base.attribution };
export const VIEW = D.view;
export const BASEMAP = D.base;
export const PROJECTION = D.projection;
export const DESTINATIONS: Destination[] = T.destinations.map(({ key, label, xy }) => ({ key, label, xy }));
export const COMMUTES: Commutes = T.times;

const GEOM = new Map(G.districts.map((d) => [d.id, d.geometry]));
export function districtAt(pt: [number, number]): string | null {
  for (const [id, g] of GEOM) if (inGeom(pt, g)) return id;
  return null;
}

function factsFor(d: RawDistrict): DistrictFacts {
  const inD = P.places.filter((p) => p.d === d.id);
  const count = (c: string) => inD.filter((p) => p.cat === c).length;
  const near = (cats: string[]) => {
    let best: { name: string | null; m: number } | null = null;
    for (const p of P.places) {
      if (!cats.includes(p.cat)) continue;
      const m = metres(d.ref, p.pt);
      if (!best || m < best.m) best = { name: p.name, m: Math.round(m / 10) * 10 };
    }
    return best ?? undefined;
  };
  const within = (r: number) => {
    const c = { grocery: 0, cafe: 0, gym: 0, transit: 0, park: 0 };
    for (const p of P.places) {
      const k = p.cat === "nature" ? "park" : p.cat;
      if (!(k in c)) continue;
      if (metres(d.ref, p.pt) <= r) c[k as keyof typeof c]++;
    }
    return c;
  };
  const green = P.places.filter((p) => (p.cat === "park" || p.cat === "nature") && (p.d === d.id || p.ds?.includes(d.id)));
  const stops = count("transit");
  return {
    grocery: count("grocery"), gym: count("gym"), cafe: count("cafe"), pharmacy: count("pharmacy"), library: count("library"),
    community: count("community"), health: count("health"), school: count("school"),
    transitStops: stops, stopsPerKm2: d.areaKm2 ? Math.round((stops / d.areaKm2) * 10) / 10 : 0,
    parks: green.filter((p) => p.d === d.id).length,
    parksHa: Math.round(green.filter((p) => p.d === d.id).reduce((s, p) => s + (p.ha ?? 0), 0)),
    majorGreen: green.filter((p) => p.cat === "nature" || (p.ha ?? 0) >= 10).sort((a, b) => (b.ha ?? 0) - (a.ha ?? 0)).map((p) => p.name!).slice(0, 6),
    trails: P.trails.filter((t) => t.ds.includes(d.id)).map((t) => ({ name: t.name, km: t.km })),
    nearest: {
      grocery: near(["grocery"]), pharmacy: near(["pharmacy"]), gym: near(["gym"]), cafe: near(["cafe"]), transit: near(["transit"]), park: near(["park", "nature"]),
    },
    within: { "400": within(400), "800": within(800), "1200": within(1200) },
  };
}

let cache: DistrictLite[] | null = null;
export function districts(): DistrictLite[] {
  if (cache) return cache;
  cache = D.districts.map((d) => ({
    id: d.id, slug: d.slug, name: d.name, areaKm2: d.areaKm2, path: d.path, labelXY: d.labelXY, refXY: d.refXY, refLabel: d.refLabel,
    aliases: aliasesFor(d.slug).map((a) => a.name),
    facts: factsFor(d),
  }));
  return cache;
}

export const districtBySlug = (slug: string) => districts().find((d) => d.slug === slug) ?? null;
export const districtById = (id: string) => districts().find((d) => d.id === id) ?? null;
export const rawDistrict = (id: string) => D.districts.find((d) => d.id === id)!;

/** Named places in a district for the profile page, closest to the reference point first. */
export function placesIn(id: string) {
  const ref = rawDistrict(id).ref;
  const list = P.places.filter((p) => p.cat !== "transit" && (p.d === id || p.ds?.includes(id)))
    .map((p) => ({ cat: p.cat, name: p.name ?? "", m: Math.round(metres(ref, p.pt) / 10) * 10, ha: p.ha, note: p.note, esa: p.esa }));
  const by: Record<string, typeof list> = {};
  for (const p of list) (by[p.cat] ??= []).push(p);
  for (const k of Object.keys(by)) by[k].sort((a, b) => a.m - b.m);
  return by;
}

/** Districts that share a border (or nearly), for "explore nearby". Computed once. */
let nb: Map<string, string[]> | null = null;
export function neighboursOf(id: string): string[] {
  if (!nb) {
    nb = new Map();
    const grid = new Map<string, Set<string>>(); // ~150 m cells -> districts with a boundary point there
    for (const [did, g] of GEOM) for (const poly of g.coordinates) for (const [x, y] of poly[0]) {
      const k = `${Math.round(x / 0.0018)}|${Math.round(y / 0.0013)}`;
      (grid.get(k) ?? grid.set(k, new Set()).get(k)!).add(did);
    }
    for (const set of grid.values()) for (const a of set) for (const b of set) if (a !== b) {
      const l = nb.get(a) ?? []; if (!l.includes(b)) l.push(b); nb.set(a, l);
    }
  }
  return nb.get(id) ?? [];
}
