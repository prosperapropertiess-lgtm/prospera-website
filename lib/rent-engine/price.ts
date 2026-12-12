import { km } from "@/lib/comp-enrich";
import { claude, json, MODEL } from "@/lib/rent-engine/sources";
import type { CompSource, EngineComp, Home, Premiums, PriceResult } from "@/lib/rent-engine/types";

// The price. Every comp gets a weight (how much it should count) and an adjusted rent
// (what it would ask if it had this home's bedrooms, bathrooms, laundry and parking).
// The range is the weighted 25th / 50th / 75th percentile of the adjusted rents.
// Adjustment amounts come from our own scan data when there's enough of it; the bathroom
// step is a fixed estimate and is labelled as one.

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN; };
const r25 = (n: number) => Math.round(n / 25) * 25;
const group = (t: string | null | undefined) => !t ? null : /base/i.test(t) ? "basement" : /apart|condo|flat/i.test(t) ? "apt" : /house|town|duplex|semi|detach|bungalow/i.test(t) ? "house" : null;
const garage = (p: string | null) => p != null && /garage/i.test(p);
const hasParking = (p: string | null) => p != null && !/^(none|street|no)/i.test(p);
const inUnit = (l: string | null) => l != null && /in.?unit|in.?suite/i.test(l);

function gap(a: number[], b: number[], min = 12, cap = 400): number | null {
  if (a.length < min || b.length < min) return null;
  const g = Math.round((median(a) - median(b)) / 5) * 5;
  return Math.max(-cap, Math.min(cap, g));
}

export function premiums(home: Home, scan: EngineComp[]): Premiums {
  const basis: string[] = [];
  const same = scan.filter((c) => c.beds === home.beds);
  const up = scan.filter((c) => c.beds === home.beds + 1), down = scan.filter((c) => c.beds === home.beds - 1);
  const steps = [gap(up.map((c) => c.rent), same.map((c) => c.rent), 12, 900), gap(same.map((c) => c.rent), down.map((c) => c.rent), 12, 900)].filter((x): x is number => x != null && x > 0);
  const bedStep = steps.length ? Math.round(steps.reduce((a, b) => a + b, 0) / steps.length / 5) * 5 : null;
  if (bedStep) basis.push(`One bedroom more or less: about $${bedStep}, from the gap between bedroom sizes in our scan.`);
  const stated = (f: (c: EngineComp) => string | null) => same.filter((c) => f(c) != null);
  const laundry = gap(stated((c) => c.laundry).filter((c) => inUnit(c.laundry)).map((c) => c.rent), stated((c) => c.laundry).filter((c) => !inUnit(c.laundry)).map((c) => c.rent));
  if (laundry != null) basis.push(`Laundry in the unit: ${laundry >= 0 ? "+" : "−"}$${Math.abs(laundry)}, ${home.beds}-bed ads in our scan with vs without it.`);
  const gar = gap(stated((c) => c.parking).filter((c) => garage(c.parking)).map((c) => c.rent), stated((c) => c.parking).filter((c) => !garage(c.parking)).map((c) => c.rent));
  if (gar != null) basis.push(`A garage: ${gar >= 0 ? "+" : "−"}$${Math.abs(gar)}, ${home.beds}-bed ads with vs without one.`);
  const park = gap(stated((c) => c.parking).filter((c) => hasParking(c.parking)).map((c) => c.rent), stated((c) => c.parking).filter((c) => !hasParking(c.parking)).map((c) => c.rent));
  if (park != null) basis.push(`Any parking: ${park >= 0 ? "+" : "−"}$${Math.abs(park)}, with vs without.`);
  const bsmt = gap(same.filter((c) => group(c.type) !== "basement" && group(c.type)).map((c) => c.rent), same.filter((c) => group(c.type) === "basement").map((c) => c.rent), 10, 700);
  if (bsmt != null) basis.push(`Basement vs above ground: $${Math.abs(bsmt)} ${bsmt >= 0 ? "less" : "more"} for a basement.`);
  basis.push("One bathroom more or less: $100. A fixed estimate, not measured from our data yet.");
  return { bedStep, bath: 100, laundry, garage: gar, parking: park, basement: bsmt, basis };
}

function wQuantile(pairs: { v: number; w: number }[], q: number) {
  const s = [...pairs].sort((a, b) => a.v - b.v);
  const total = s.reduce((a, b) => a + b.w, 0);
  let acc = 0;
  for (const p of s) { acc += p.w; if (acc >= total * q) return p.v; }
  return s[s.length - 1]?.v ?? NaN;
}

const SOURCE_W: Record<CompSource, number> = { muse: 1.1, scan: 1, web: 0.9, kijiji_db: 0.5 };

export function scoreComps(home: Home, at: [number, number] | null, homeArea: string | null, comps: EngineComp[], p: Premiums, today = new Date()) {
  const hg = group(home.type);
  for (const c of comps) {
    c.km = at && c.lat != null && c.lng != null ? Math.round(km(at, [c.lat, c.lng]) * 10) / 10 : null;
    const adj: { label: string; amount: number }[] = [];
    let w = SOURCE_W[c.source];
    // Distance (or same neighbourhood when we couldn't place the ad).
    if (c.km != null) w *= c.km > 20 ? 0 : Math.max(0.05, Math.exp(-c.km / 2.5));
    else w *= homeArea && c.area && c.area.toLowerCase() === homeArea.toLowerCase() ? 0.45 : 0.15;
    // Bedrooms.
    if (c.beds == null) w *= 0.4;
    else if (c.beds !== home.beds) {
      if (!p.bedStep) w = 0;
      else { w *= 0.3; adj.push({ label: `${c.beds > home.beds ? "One more" : "One less"} bedroom`, amount: (home.beds - c.beds) * p.bedStep }); }
    }
    // Type.
    const cg = group(c.type);
    if (hg && cg && hg !== cg) {
      w *= hg === "basement" || cg === "basement" ? 0.35 : 0.45;
      if (p.basement != null && (hg === "basement") !== (cg === "basement")) adj.push({ label: cg === "basement" ? "Basement unit" : "Above ground", amount: cg === "basement" ? p.basement : -p.basement });
    } else if (hg && !cg) w *= 0.7;
    // Bathrooms.
    if (home.baths != null && c.baths != null && c.baths !== home.baths) {
      const d = Math.max(-2, Math.min(2, home.baths - c.baths));
      if (Math.abs(d) >= 1) w *= 0.75;
      adj.push({ label: `${Math.abs(d)} ${d > 0 ? "fewer" : "more"} bathroom${Math.abs(d) === 1 ? "" : "s"}`, amount: Math.round(d * p.bath) });
    }
    // Laundry and parking, only when both sides say.
    if (p.laundry != null && home.laundry && c.laundry && inUnit(home.laundry) !== inUnit(c.laundry))
      adj.push({ label: inUnit(c.laundry) ? "Has laundry in the unit" : "No laundry in the unit", amount: inUnit(home.laundry) ? p.laundry : -p.laundry });
    if (home.parking && c.parking) {
      if (p.garage != null && garage(home.parking) !== garage(c.parking)) adj.push({ label: garage(c.parking) ? "Has a garage" : "No garage", amount: garage(home.parking) ? p.garage : -p.garage });
      else if (p.parking != null && hasParking(home.parking) !== hasParking(c.parking)) adj.push({ label: hasParking(c.parking) ? "Has parking" : "No parking", amount: hasParking(home.parking) ? p.parking : -p.parking });
    }
    // Recency.
    const age = c.seen ? Math.max(0, (today.getTime() - Date.parse(`${c.seen}T12:00:00Z`)) / 86_400_000) : null;
    w *= age == null ? 0.5 : Math.max(0.15, Math.exp(-age / 60));
    c.weight = Math.round(w * 1000) / 1000;
    c.adjustments = adj;
    c.adjusted = r25(c.rent + adj.reduce((a, b) => a + b.amount, 0));
  }
  comps.sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0));
  comps.forEach((c, i) => { c.used = (c.weight ?? 0) >= 0.02 && i < 60; });
  return comps;
}

/** The neighbourhood name most of the nearby scan ads use. */
export function homeAreaOf(at: [number, number] | null, scan: EngineComp[]): string | null {
  if (!at) return null;
  const counts = new Map<string, number>();
  for (const c of scan) if (c.area && c.lat != null && c.lng != null && km(at, [c.lat, c.lng]) <= 1.5) counts.set(c.area, (counts.get(c.area) ?? 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  return top && top[1] >= 2 ? top[0] : null;
}

export function priceFrom(home: Home, comps: EngineComp[], p: Premiums, area: string | null): Omit<PriceResult, "summary" | "computedAt" | "opportunity"> | null {
  const used = comps.filter((c) => c.used);
  if (used.length < 3) return null;
  const pairs = used.map((c) => ({ v: c.adjusted!, w: c.weight! }));
  const sw = pairs.reduce((a, b) => a + b.w, 0), sw2 = pairs.reduce((a, b) => a + b.w * b.w, 0);
  const eff = Math.round(((sw * sw) / sw2) * 10) / 10;
  const low = r25(wQuantile(pairs, 0.25)), market = r25(wQuantile(pairs, 0.5)), premium = r25(wQuantile(pairs, 0.75));
  const spread = (premium - low) / market;
  const confidence = eff >= 8 && spread <= 0.2 ? "high" : eff >= 4 && spread <= 0.35 ? "medium" : "low";
  const bySource = new Map<CompSource, number>();
  used.forEach((c) => bySource.set(c.source, (bySource.get(c.source) ?? 0) + 1));
  const hg = group(home.type);
  const sg = comps.filter((c) => c.source === "scan" && c.beds === home.beds && (!hg || group(c.type) === hg)).map((c) => c.rent).sort((a, b) => a - b);
  const q = (x: number) => sg[Math.floor((sg.length - 1) * x)];
  return {
    low, market, premium, confidence, usedComps: used.length, effectiveComps: eff,
    sources: [...bySource].map(([source, n]) => ({ source, n })).sort((a, b) => b.n - a.n),
    nearby: { within1: used.filter((c) => c.km != null && c.km <= 1).length, within3: used.filter((c) => c.km != null && c.km <= 3).length },
    scanGroup: sg.length >= 10 ? { label: `${home.beds}-bed ${hg === "apt" ? "apartments" : hg === "house" ? "houses and townhouses" : hg === "basement" ? "basement units" : "homes"}`, n: sg.length, median: r25(median(sg)), p25: r25(q(0.25)), p75: r25(q(0.75)) } : null,
    premiums: p, area,
  };
}

/** Plain-words summary from the numbers above. Says nothing the numbers don't. */
export async function summarize(address: string, home: Home, r: Omit<PriceResult, "summary" | "computedAt" | "opportunity">, top: EngineComp[], pastAds: { rent: number | null; date: string | null }[], owner?: { expected: number | null; fit: Record<string, unknown> | null }) {
  const ai = claude();
  if (!ai) return null;
  const facts = {
    address, home, range: { low: r.low, market: r.market, premium: r.premium }, confidence: r.confidence,
    comps_used: r.usedComps, within_1km: r.nearby.within1, within_3km: r.nearby.within3, area: r.area,
    our_scan_group: r.scanGroup, adjustments_basis: r.premiums.basis,
    closest_comps: top.slice(0, 8).map((c) => ({ rent: c.rent, adjusted: c.adjusted, km: c.km, beds: c.beds, baths: c.baths, type: c.type, source: c.site, adjustments: c.adjustments, vs_this_home: c.vsHome ?? undefined })),
    facebook_marketplace_now: top.filter((c) => c.source === "muse").map((c) => ({ rent: c.rent, km: c.km, days_listed: c.daysListed, vs_this_home: c.vsHome })),
    past_ads_for_this_address: pastAds.filter((a) => a.rent),
    owner_expected_rent: owner?.expected ?? null,
    owner_fit_form: owner?.fit ?? null,
  };
  const msg = await ai.messages.create({
    model: MODEL, max_tokens: 900,
    messages: [{ role: "user", content: `Write a short rental pricing summary for a property manager, from these numbers only:
${JSON.stringify(facts)}

Rules:
- Grade 3 reading level. Short sentences. Plain words.
- Use only numbers given above. Never invent facts, places or features.
- No guarantees. Say "similar homes ask", "likely", never "will rent for".
- Don't describe tenants or who the home suits.
- Don't say AI or a computer decided anything.
Return ONLY JSON: {"headline": "<one sentence with the market rent>", "points": ["<3-5 short facts that explain the price>"], "advice": ["<2-3 short pricing tips grounded in the numbers, e.g. when to use the low or high end>"]}` }],
  }).catch((e) => { console.error("[rent-engine] summary failed:", e?.message); return null; });
  return json<{ headline: string; points: string[]; advice: string[] }>(msg?.content.find((c) => c.type === "text")?.text ?? "");
}
