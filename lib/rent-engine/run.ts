import { getSupabaseAdmin } from "@/lib/supabase";
import { createCompRequest } from "@/lib/comp-requests";
import { locateHome, placeMany } from "@/lib/rent-engine/geo";
import { lookupAddress } from "@/lib/rent-engine/lookup";
import { scanComps, savedAdComps, webComps, museComps } from "@/lib/rent-engine/sources";
import { premiums, scoreComps, homeAreaOf, priceFrom, summarize } from "@/lib/rent-engine/price";
import { fitToHome, loadFit, opportunity } from "@/lib/rent-engine/fit";
import type { EngineComp, Home, Lookup, StageKey, StageStatus, Stages, PriceResult } from "@/lib/rent-engine/types";

// Runs one rental analysis end to end, saving after every step so the admin page can show progress.
// Muse is asked at the start; when it posts its comps later, repriceAnalysis() folds them in.

const db = () => getSupabaseAdmin();
type Row = { id: string; address: string; city: string; lat: number | null; lng: number | null; home: Home; stages: Stages; comps: EngineComp[]; result: { price?: PriceResult; lookup?: Lookup } | null; comp_request_id: string | null; discovery_call_id: string | null; expected_rent: number | null; occupancy: string | null };

async function load(id: string) {
  const { data } = await db().from("rental_analyses").select("*").eq("id", id).single();
  return data as Row;
}
async function patch(id: string, p: Record<string, unknown>) {
  await db().from("rental_analyses").update({ ...p, updated_at: new Date().toISOString() }).eq("id", id);
}
async function stage(id: string, stages: Stages, key: StageKey, status: StageStatus, note?: string | null) {
  const now = new Date().toISOString();
  // `started` is kept so the page can show real time left (and learn how long each step takes).
  stages[key] = { status, note: note ?? null, at: now, started: status === "running" ? now : stages[key]?.started ?? null };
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
  const t0 = new Date().toISOString();
  const stages: Stages = { locate: { status: "running", started: t0 }, lookup: { status: "waiting" }, scan: { status: "waiting" }, web: { status: "waiting" }, muse: { status: "waiting" }, fit: { status: "waiting" }, price: { status: "waiting" } };
  await patch(id, { stages, status: "running" });

  // 1. Where is it?
  const at = await locateHome(address, city).catch(() => null);
  await patch(id, { lat: at?.[0] ?? null, lng: at?.[1] ?? null });
  await stage(id, stages, "locate", at ? "done" : "error", at ? null : "Couldn't place this address on the map. Distances will be missing, so the price leans on neighbourhood names instead.");

  // 2. Ask Muse now: it's the slowest.
  const muse = await createCompRequest({ address, city, bedrooms: home.beds, bathrooms: home.baths, property_type: home.type, lat: at?.[0], lng: at?.[1], home_summary: homeSummary(home), notes: "Send every similar ad you can find (aim for 10+), with the link, the full ad text, and anything the ad says about size, laundry, parking, utilities and move-in date." }).catch(() => null);
  if (muse && "request" in muse && muse.request) {
    await db().from("comp_requests").update({ analysis_id: id }).eq("id", muse.request.id);
    await patch(id, { comp_request_id: muse.request.id });
    await stage(id, stages, "muse", "running", muse.pinged ? "Emailed Muse. It checks its inbox every 5 minutes." : "Waiting for Muse to pick it up.");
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
  const now = () => new Date().toISOString();
  let comps = (row.comps ?? []).filter((c) => c.source !== "muse");
  if (row.comp_request_id) {
    const { data: req } = await db().from("comp_requests").select("status, comps, completed_at, claimed_at").eq("id", row.comp_request_id).maybeSingle();
    if (req?.status === "done" && Array.isArray(req.comps)) {
      comps = [...comps, ...museComps(req.comps, req.completed_at ?? now())];
      stages.muse = { ...stages.muse, status: "done", note: `${req.comps.length} ads on Facebook Marketplace right now.`, at: req.completed_at };
    } else if (req?.status === "working" && stages.muse?.status === "running") stages.muse = { ...stages.muse, note: "Muse is searching Facebook Marketplace." };
  }
  // The owner's fit form, once it's in: fills what wasn't known on the call.
  const fit = await loadFit(row.discovery_call_id);
  if (fit) stages.fit = { ...stages.fit, status: "done", note: "Answers are in. The price uses them.", at: fit.fit_submitted_at };
  else if (row.discovery_call_id) stages.fit = { status: "running", started: stages.fit?.started ?? now(), note: "Waiting for the owner to fill it in (it's in your Zoho welcome email).", at: now() };
  else stages.fit = { status: "skipped", note: "No owner email on this one.", at: now() };

  stages.price = { status: "running", started: now(), at: now() };
  await patch(id, { stages });
  const home = fitToHome(row.home, fit);
  const scan = comps.filter((c) => c.source === "scan");
  const p = premiums(home, scan);
  const area = homeAreaOf(at, scan);
  scoreComps(home, at, area, comps, p);
  const base = priceFrom(home, comps, p, area);
  if (!base) {
    stages.price = { status: "error", note: "Fewer than 3 usable comps. Add details or try again once Muse is back.", at: now() };
    await patch(id, { stages, comps, status: "needs_data" });
    return;
  }
  const lookup = row.result?.lookup ?? null;
  const used = comps.filter((c) => c.used);
  // Muse's ads go to the summary even if the weighting didn't pick them all.
  const forSummary = [...used, ...comps.filter((c) => c.source === "muse" && !c.used)];
  const summary = await summarize(row.address, home, base, forSummary, lookup?.pastAds ?? [], { expected: row.expected_rent, fit: fit as unknown as Record<string, unknown> | null }).catch(() => null);
  const price: PriceResult = { ...base, summary, opportunity: opportunity(base.market, base.confidence, row.expected_rent, row.occupancy, fit), computedAt: now() };
  stages.price = { status: "done", note: `${base.usedComps} comps used.`, at: price.computedAt };
  // Ready only when Muse and the fit form are both in (or Muse couldn't be asked).
  const museOpen = stages.muse?.status === "running" || stages.muse?.status === "waiting";
  const fitOpen = stages.fit?.status === "running";
  await patch(id, { stages, comps, result: { ...(row.result ?? {}), lookup, price }, status: museOpen || fitOpen ? "waiting" : "done" });
}
