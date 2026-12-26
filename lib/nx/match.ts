// "Find my neighbourhood": transparent, rule-based scoring. No AI, no boost for Prospera homes.
//
// Each thing you care about becomes a 0–100 score using the documented thresholds below.
// Things we don't know are left out (never counted as 0), and the result shows how much of
// what you asked for we could actually check ("coverage").

import { confidenceOf, type Aggregates, type Beds, type Commutes, type DistrictLite, type HomeType, type Mode } from "./types";

export type Want = "nature" | "groceries" | "cafes" | "gyms" | "transit";
export const WANT_LABEL: Record<Want, string> = {
  nature: "Parks, woods and trails", groceries: "Walking to groceries", cafes: "Cafés nearby", gyms: "A gym nearby", transit: "Lots of bus stops",
};

export interface Prefs {
  budget: number | null;        // monthly rent
  strictBudget: boolean;        // hide areas whose typical rent is clearly over (only when there's enough data)
  beds: Beds;
  homeType: HomeType;
  dest: string | null;          // destination key
  mode: Mode;
  maxMinutes: number;           // acceptable one-way time
  wants: Want[];
  walkMetres: 400 | 800 | 1200; // 5 / 10 / 15 minutes on foot, as straight-line distance
  includeUnknown: boolean;
}

export const WEIGHTS = { affordability: 30, commute: 25, nature: 20, essentials: 15, transit: 10 } as const;

const lerp = (v: number, best: number, worst: number) => {
  if (best === worst) return v <= best ? 100 : 0;
  const t = (v - best) / (worst - best);
  return Math.round(100 * Math.max(0, Math.min(1, 1 - t)));
};

export interface Part { key: string; label: string; weight: number; score: number | null; why: string }
export interface Match {
  id: string; score: number | null; coverage: number; parts: Part[];
  hidden: boolean; hiddenWhy?: string; partial: boolean;
  good: string[]; short: string[]; unknown: string[];
}

export function scoreDistrict(d: DistrictLite, p: Prefs, agg: Aggregates, commutes: Commutes, destLabel?: string): Match {
  const parts: Part[] = [];
  const f = d.facts;
  const w = f.within[String(p.walkMetres) as "400" | "800" | "1200"];

  // Affordability: 100 when typical rent is 10% or more under budget, 0 at 15% over.
  if (p.budget) {
    const s = p.homeType === "room" ? agg[d.id]?.room?.any : agg[d.id]?.[p.homeType]?.[p.beds];
    const ok = s && s.median != null && confidenceOf(s.n) !== "insufficient";
    parts.push({
      key: "affordability", label: "Fits your budget", weight: WEIGHTS.affordability,
      score: ok ? lerp(s!.median!, p.budget * 0.9, p.budget * 1.15) : null,
      why: ok ? `Typical asking rent $${s!.median!.toLocaleString()} vs your $${p.budget.toLocaleString()}` : "Not enough recent listings to compare",
    });
  }
  // Commute: 100 at or under your time, 0 at double it. Network routing, typical times, no traffic.
  if (p.dest) {
    const c = commutes[d.id]?.[p.dest]?.[p.mode];
    parts.push({
      key: "commute", label: `Time to ${destLabel ?? "your destination"}`, weight: WEIGHTS.commute,
      score: c ? lerp(c.min, p.maxMinutes, p.maxMinutes * 2) : null,
      why: c ? `About ${c.min} min (${c.km} km)` : "No route time for this trip",
    });
  }
  const want = (k: Want) => p.wants.includes(k);
  // Nature: named large parks/nature areas/trails touching the district, plus parks within your walk distance.
  if (want("nature")) {
    const big = f.majorGreen.length + f.trails.length;
    parts.push({ key: "nature", label: WANT_LABEL.nature, weight: WEIGHTS.nature, score: Math.min(100, big * 20 + w.park * 10), why: `${f.majorGreen.length} large parks or nature areas, ${f.trails.length} named trails, ${w.park} parks within ${p.walkMetres} m` });
  }
  // Everyday essentials, measured from the district's reference point.
  const ess: { s: number; why: string }[] = [];
  if (want("groceries")) {
    const n = f.nearest.grocery;
    ess.push(n ? { s: lerp(n.m, p.walkMetres, p.walkMetres * 3), why: `Nearest grocery store ${fmtM(n.m)} away${n.name ? ` (${n.name})` : ""}` } : { s: 0, why: "No grocery store found nearby" });
  }
  if (want("cafes")) ess.push({ s: Math.min(100, w.cafe * 34), why: `${w.cafe} cafés within ${p.walkMetres} m` });
  if (want("gyms")) { const n = f.nearest.gym; ess.push(n ? { s: lerp(n.m, p.walkMetres, p.walkMetres * 4), why: `Nearest gym ${fmtM(n.m)} away` } : { s: 0, why: "No gym found nearby" }); }
  if (ess.length) parts.push({ key: "essentials", label: "Everyday places", weight: WEIGHTS.essentials, score: Math.round(ess.reduce((a, b) => a + b.s, 0) / ess.length), why: ess.map((e) => e.why).join(" · ") });
  // Transit: bus stops per square km in the district. 100 at 25+/km², 0 at 2 or fewer. (Stop count, not bus frequency.)
  if (want("transit")) parts.push({ key: "transit", label: WANT_LABEL.transit, weight: WEIGHTS.transit, score: lerp(-f.stopsPerKm2, -25, -2), why: `${f.transitStops} bus stops (${f.stopsPerKm2} per km²)` });

  const known = parts.filter((x) => x.score != null);
  const totalW = parts.reduce((a, b) => a + b.weight, 0);
  const knownW = known.reduce((a, b) => a + b.weight, 0);
  const score = knownW ? Math.round(known.reduce((a, b) => a + b.score! * b.weight, 0) / knownW) : null;
  const coverage = totalW ? Math.round((knownW / totalW) * 100) : 0;

  let hidden = false; let hiddenWhy: string | undefined;
  const aff = parts.find((x) => x.key === "affordability");
  if (p.strictBudget && aff?.score === 0) { hidden = true; hiddenWhy = "Typical rent is well over your budget"; }
  if (!p.includeUnknown && coverage < 60) { hidden = true; hiddenWhy ??= "Not enough information to compare"; }

  return {
    id: d.id, score, coverage, parts, hidden, hiddenWhy, partial: coverage < 80,
    good: known.filter((x) => x.score! >= 70).map((x) => x.why),
    short: known.filter((x) => x.score! < 40).map((x) => x.why),
    unknown: parts.filter((x) => x.score == null).map((x) => `${x.label}: ${x.why}`),
  };
}

export const fmtM = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

export function rank(ds: DistrictLite[], p: Prefs, agg: Aggregates, commutes: Commutes, destLabel?: string) {
  return ds.map((d) => scoreDistrict(d, p, agg, commutes, destLabel))
    .sort((a, b) => Number(a.hidden) - Number(b.hidden) || (b.score ?? -1) - (a.score ?? -1) || b.coverage - a.coverage);
}
