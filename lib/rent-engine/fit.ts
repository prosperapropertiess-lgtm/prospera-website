import { getSupabaseAdmin } from "@/lib/supabase";
import type { FitAnswers, Home, Opportunity } from "@/lib/rent-engine/types";

// The landlord call flow: Ebin takes 5 details on the phone, which saves a discovery call and
// starts an analysis. He sends the Zoho welcome email (with the general /fit link) by hand.
// When the owner fills in the fit form, it's matched back to that call by email and the
// engine is pinged, so the price is worked out again with the owner's answers.

const FIT_COLS = "property_condition, laundry, air_conditioning, parking_spots, highlights, highlights_note, concerns, concerns_note, rent_expectation, rent_utilities, rent_basis, rent_last_rented, rent_flexibility, occupancy_status, tenant_needed_by, rented_before, past_manager_note, service_type, timeline, condition_notes, update_frequency, fit_submitted_at";

/** The open call (started from the call screen, fit form not in yet) for this email, newest first. */
export async function openCallForEmail(email: string): Promise<{ id: string } | null> {
  if (!email.trim()) return null;
  const since = new Date(Date.now() - 45 * 86_400_000).toISOString();
  const { data } = await getSupabaseAdmin().from("discovery_calls").select("id")
    .ilike("landlord_email", email.trim()).eq("source", "call").is("fit_submitted_at", null)
    .gte("created_at", since).order("created_at", { ascending: false }).limit(1);
  return data?.[0] ?? null;
}

export async function loadFit(callId: string | null): Promise<FitAnswers | null> {
  if (!callId) return null;
  const { data } = await getSupabaseAdmin().from("discovery_calls").select(FIT_COLS).eq("id", callId).maybeSingle();
  return (data as FitAnswers | null)?.fit_submitted_at ? (data as FitAnswers) : null;
}

/** The ping: a fit form came in for this call, so redo the price of every analysis tied to it. */
export async function notifyEngineOfFit(callId: string) {
  const { data } = await getSupabaseAdmin().from("rental_analyses").select("id").eq("discovery_call_id", callId);
  if (!data?.length) return 0;
  const { repriceAnalysis } = await import("@/lib/rent-engine/run");
  for (const a of data) await repriceAnalysis(a.id).catch((e) => console.error("[rent-engine] fit reprice failed:", e?.message));
  return data.length;
}

const has = (xs: string[] | null | undefined, re: RegExp) => (xs ?? []).some((x) => re.test(x));

/** Fill what Ebin left as "Not sure" with the owner's own answers. Never overrides what he set. */
export function fitToHome(home: Home, fit: FitAnswers | null): Home {
  if (!fit) return home;
  const h = { ...home };
  if (!h.laundry && fit.laundry) h.laundry = /in the unit/i.test(fit.laundry) ? "in-unit" : /shared/i.test(fit.laundry) ? "shared" : "none";
  if (h.ac == null && fit.air_conditioning) h.ac = !/^none/i.test(fit.air_conditioning);
  if (!h.parking && fit.parking_spots) h.parking = fit.parking_spots === "0" ? "none" : has(fit.highlights, /garage/i) ? "garage" : has(fit.concerns, /street parking/i) ? "street" : "driveway";
  if (h.yard == null && (has(fit.highlights, /yard/i) || has(fit.concerns, /no yard/i))) h.yard = has(fit.highlights, /yard/i);
  if (!h.condition && fit.property_condition) {
    h.condition = /real work/i.test(fit.property_condition) ? "dated"
      : /ready now/i.test(fit.property_condition) && has(fit.highlights, /updated (kitchen|bathroom)/i) ? "updated" : "average";
  }
  return h;
}

const money = (n: number) => `$${Math.round(n).toLocaleString("en-CA")}`;

/** Plain signals for "is this worth taking on?", each from something the owner or the data told us. */
export function opportunity(market: number, confidence: string, expected: number | null, occupancy: string | null, fit: FitAnswers | null): Opportunity {
  const signals: Opportunity["signals"] = [];
  const gapPct = expected ? Math.round(((expected - market) / market) * 1000) / 10 : null;
  if (expected && gapPct != null) {
    if (gapPct > 10) signals.push({ tone: "bad", text: `They want ${money(expected)}. That's ${gapPct}% above the market price of ${money(market)}.` });
    else if (gapPct > 3) signals.push({ tone: "watch", text: `They want ${money(expected)}, a bit above the market price of ${money(market)} (+${gapPct}%).` });
    else if (gapPct >= -3) signals.push({ tone: "good", text: `Their number (${money(expected)}) is close to the market price of ${money(market)}.` });
    else signals.push({ tone: "good", text: `Their number (${money(expected)}) is below the market price of ${money(market)}. There may be room to ask more.` });
  }
  if (fit?.rent_utilities && /^(some|all) included/i.test(fit.rent_utilities)) signals.push({ tone: "watch", text: `Their number has utilities in it ("${fit.rent_utilities}"). Take those off before you compare it to the market price.` });
  if (fit?.rent_flexibility) {
    const firm = /my number/i.test(fit.rent_flexibility);
    signals.push({ tone: firm && (gapPct ?? 0) > 3 ? "bad" : firm ? "watch" : "good", text: `On price they said: "${fit.rent_flexibility}".` });
  }
  if (fit?.property_condition) signals.push({ tone: /real work/i.test(fit.property_condition) ? "watch" : /ready now/i.test(fit.property_condition) ? "good" : "watch", text: `Move-in ready: "${fit.property_condition}".` });
  const occ = occupancy ?? fit?.occupancy_status;
  if (occ && /occupied|lives there/i.test(occ)) signals.push({ tone: "watch", text: "Someone lives there now. Showings need to work around them." });
  if (fit?.tenant_needed_by) signals.push({ tone: "good", text: `New tenant needed: ${fit.tenant_needed_by}.` });
  const weak = (fit?.concerns ?? []).filter((c) => !c.startsWith("None of these ("));
  if (weak.length >= 3) signals.push({ tone: "watch", text: `They listed ${weak.length} weak spots: ${weak.slice(0, 4).join(", ").toLowerCase()}.` });
  if (fit?.rented_before && /another company/i.test(fit.rented_before)) signals.push({ tone: "watch", text: `Used another company before${fit.past_manager_note ? `: "${fit.past_manager_note.slice(0, 160)}"` : "."}` });
  if (confidence === "low") signals.push({ tone: "watch", text: "Not many close matches. Check the price by hand before you quote it." });
  if (!fit) signals.push({ tone: "watch", text: "Fit form not in yet. This uses only what you took on the call." });
  return { expected, gapPct, signals };
}
