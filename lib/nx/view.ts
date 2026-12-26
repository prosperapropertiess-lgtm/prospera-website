// Server: everything a neighbourhood page needs, in one place.
import { unstable_cache } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase";
import { BASEMAP, DESTINATIONS, GEO_SOURCES, PROJECTION, VIEW, districts } from "./data";
import { project } from "./geo";
import { homeDistricts, rentView } from "./publish";
import type { ProsperaHomeLite } from "./types";

export const loadRent = unstable_cache(async () => rentView().catch(() => null), ["nx-rent-v1"], { revalidate: 900, tags: ["nx-rent"] });

/** Live Prospera homes with the district each one is in (London homes only; others have no district). */
export const loadHomes = unstable_cache(async (): Promise<ProsperaHomeLite[]> => loadHomesRaw().catch(() => []), ["nx-homes-v1"], { revalidate: 300 });

async function loadHomesRaw(): Promise<ProsperaHomeLite[]> {
  const { data } = await getSupabaseAdmin().from("properties").select("id, slug, address, city, price, bedrooms")
    .eq("status", "published").eq("is_managed", true).eq("available", true);
  const homes = data ?? [];
  const where = await homeDistricts(homes).catch(() => new Map());
  return homes.map((h) => {
    const g = where.get(h.id);
    return {
      id: h.id, slug: h.slug, address: h.address, price: h.price, bedrooms: h.bedrooms,
      district: g?.district ?? null, xy: g?.lat != null ? project([g.lng, g.lat], PROJECTION) : null,
    };
  });
}

export async function explorerData() {
  const [rent, homes] = await Promise.all([loadRent(), loadHomes()]);
  return {
    view: VIEW,
    base: { river: BASEMAP.river, roads: BASEMAP.roads, roadLabels: BASEMAP.roadLabels },
    districts: districts(),
    destinations: DESTINATIONS,
    rent: rent ? { aggregates: rent.aggregates, scanDate: rent.scanDate, windowStart: rent.windowStart, windowEnd: rent.windowEnd, stale: rent.stale } : null,
    homes,
    sources: {
      districts: GEO_SOURCES.districts.retrievedAt.slice(0, 10),
      places: GEO_SOURCES.places.retrievedAt.slice(0, 10),
      commutes: GEO_SOURCES.commutes.retrievedAt.slice(0, 10),
    },
  };
}
export type ExplorerData = Awaited<ReturnType<typeof explorerData>>;
