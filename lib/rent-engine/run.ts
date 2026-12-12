import { getSupabaseAdmin } from "@/lib/supabase";
import { createCompRequest } from "@/lib/comp-requests";
import { locateHome, placeMany } from "@/lib/rent-engine/geo";
import { lookupAddress } from "@/lib/rent-engine/lookup";
import { scanComps, savedAdComps, webComps, museComps } from "@/lib/rent-engine/sources";
import { premiums, scoreComps, homeAreaOf, priceFrom, summarize } from "@/lib/rent-engine/price";
import type { EngineComp, Home, Lookup, StageKey, StageStatus, Stages, PriceResult } from "@/lib/rent-engine/types";

// Runs one rental analysis end to end, saving after every step so the admin page can show progress.
// Muse is asked at the start; when it posts its comps later, repriceAnalysis() folds them in.

const db = () => getSupabaseAdmin();
type Row = { id: string; address: string; city: string; lat: number | null; lng: number | null; home: Home; stages: Stages; comps: EngineComp[]; result: { price?: PriceResult; lookup?: Lookup } | null; comp_request_id: string | null };

async function load(id: string) {
  const { data } = await db().from("rental_analyses").select("*").eq("id", id).single();
  return data as Row;
}
async function patch(id: string, p: Record<string, unknown>) {
  await db().from("rental_analyses").update({ ...p, updated_at: new Date().toISOString() }).eq("id", id);
}
async function stage(id: string, stages: Stages, key: StageKey, status: StageStatus, note?: string | null) {
  stages[key] = { status, note: note ?? null, at: new Date().toISOString() };
  await patch(id, { stages });
}

export function homeSummary(h: Home) {
  return [
    `${h.beds} bed${h.baths != null ? `, ${h.baths} bath` : ""}${h.type ? ` ${h.type}` : ""}`,
    h.sqft ? `${h.sqft} sq ft` : null,
    h.parking ? `Parking: ${h.parking}` : null, h.laundry ? `Laundry: ${h.laundry}` : null,
    h.utilities ? `Utilities included: ${h.utilities}` : null, h.condition ? `Condition: ${h.condition}` : null,
    h.ac != null ? `Air conditioning: ${h.ac ? "yes" : "no"}` : null, h.yard != null ? `Yard: ${h.yard ? "yes" : "no"}` : null,
    h.notes,
  ].filter(Boolean).join(". ");
}

export async function runAnalysis(id: string) {
  const row = await load(id);
  const { address, city, home } = row;
  const stages: Stages = { locate: { status: "running" }, lookup: { status: "waiting" }, scan: { status: "waiting" }, web: { status: "waiting" }, muse: { status: "waiting" }, price: { status: "waiting" } };
  await patch(id, { stages, status: "running" });

  // 1. Where is it?
  const at = await locateHome(address, city).catch(() => null);
  await patch(id, { lat: at?.[0] ?? null, lng: at?.[1] ?? null });
  await stage(id, stages, "locate", at ? "done" : "error", at ? null : "Couldn't place this address on the map. Distances will be missing, so the price leans on neighbourhood names instead.");

  // 2. Ask Muse now: it's the slowest.
  const muse = await createCompRequest({ address, city, bedrooms: home.beds, bathrooms: home.baths, property_type: home.type, lat: at?.[0], lng: at?.[1], home_summary: homeSummary(home), notes: `Rental analysis ${id}` }).catch(() => null);
  if (muse && "request" in muse && muse.request) {
    await db().from("comp_requests").update({ analysis_id: id }).eq("id", muse.request.id);
    await patch(id, { comp_request_id: muse.request.id });
    await stage(id, stages, "muse", "running", muse.pinged ? "Asked Muse. Waiting for its Facebook Marketplace comps." : "Request is waiting for Muse to pick it up.");
  } else await stage(id, stages, "muse", "error", "Couldn't create the Muse request.");

  // 3. The address online (runs alongside the data steps).
  await stage(id, stages, "lookup", "running");
  const lookupP = lookupAddress(address, city).then(async (lookup) => {
    await stage(id, stages, "lookup", "done", lookup.facts.length || lookup.pastAds.length ? `${lookup.facts.length} facts and ${lookup.pastAds.length} past ad${lookup.pastAds.length === 1 ? "" : "s"} found.` : "Nothing found about this exact address.");
    return lookup;
  }).catch(async () => { await stage(id, stages, "lookup", "error", "The search didn't work."); return null; });

  // 4. Our own data.
  await stage(id, stages, "scan", "running");
  const [scan, saved] = await Promise.all([scanComps(home).catch(() => []), savedAdComps(home, city).catch(() => [])]);
  // Place the closest-matching ads first (same bedrooms), within a lookup budget.
  const sameBeds = [...scan, ...saved].sort((a, b) => Number(b.beds === home.beds) - Number(a.beds === home.beds));
  const placed = await placeMany(sameBeds, city, 120);
  await stage(id, stages, "scan", scan.length + saved.length ? "done" : "error",
    `${scan.length} Marketplace ads from our scans and ${saved.length} saved Kijiji ads with ${home.beds - 1}–${home.beds + 1} bedrooms.${placed.waiting ? ` ${placed.waiting} addresses still to map; they're added on the next run.` : ""}`);

  // 5. Live ads on the web.
  const area = homeAreaOf(at, scan);
  await stage(id, stages, "web", "running");
  const web = await webComps(home, city, area).catch(() => ({ comps: [] as EngineComp[], searched: 0 }));
  await placeMany(web.comps, city, 30);
  await stage(id, stages, "web", web.comps.length ? "done" : "error", web.comps.length ? `${web.comps.length} live ads read from ${web.searched} search results.` : "No usable live ads found.");

  const lookup = await lookupP;
  await patch(id, { comps: [...scan, ...saved, ...web.comps], result: { ...(row.result ?? {}), lookup } });
  await reprice(id, stages);
}

/** Recompute the price from saved comps, plus Muse's when they're in. */
export async function repriceAnalysis(id: string) {
  const row = await load(id);
  await reprice(id, row.stages ?? {});
}

async function reprice(id: string, stages: Stages) {
  const row = await load(id);
  const at: [number, number] | null = row.lat != null && row.lng != null ? [row.lat, row.lng] : null;
  let comps = (row.comps ?? []).filter((c) => c.source !== "muse");
  if (row.comp_request_id) {
    const { data: req } = await db().from("comp_requests").select("status, comps, completed_at").eq("id", row.comp_request_id).maybeSingle();
    if (req?.status === "done" && Array.isArray(req.comps)) {
      comps = [...comps, ...museComps(req.comps, req.completed_at ?? new Date().toISOString())];
      stages.muse = { status: "done", note: `${req.comps.length} Facebook Marketplace comps from Muse.`, at: req.completed_at };
    }
  }
  stages.price = { status: "running", at: new Date().toISOString() };
  await patch(id, { stages });
  const scan = comps.filter((c) => c.source === "scan");
  const p = premiums(row.home, scan);
  const area = homeAreaOf(at, scan);
  scoreComps(row.home, at, area, comps, p);
  const base = priceFrom(row.home, comps, p, area);
  if (!base) {
    stages.price = { status: "error", note: "Fewer than 3 usable comps. Add details or try again once Muse is back.", at: new Date().toISOString() };
    await patch(id, { stages, comps, status: "needs_data" });
    return;
  }
  const lookup = row.result?.lookup ?? null;
  const summary = await summarize(row.address, row.home, base, comps.filter((c) => c.used), lookup?.pastAds ?? []).catch(() => null);
  const price: PriceResult = { ...base, summary, computedAt: new Date().toISOString() };
  stages.price = { status: "done", note: `${base.usedComps} comps used.`, at: price.computedAt };
  const museWaiting = stages.muse?.status === "running";
  await patch(id, { stages, comps, result: { ...(row.result ?? {}), lookup, price }, status: museWaiting ? "waiting_muse" : "done" });
}
