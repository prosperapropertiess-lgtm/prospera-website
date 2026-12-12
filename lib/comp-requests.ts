import { getSupabaseAdmin } from "@/lib/supabase";
import { checkAgainstScan } from "@/lib/market/scan-check";
import { placeComps, compareToHome, type Features } from "@/lib/comp-enrich";

// Marketplace comps from Muse. Facebook Marketplace has no API, so the website
// can't search it. Muse can, in a logged-in browser. The admin asks
// for comps ("Ask Muse"), the request waits here, Muse picks it up, searches
// Marketplace and posts the listings back. The Add a Landlord form fills them in.

export interface Comp {
  address: string;
  rent: number;
  bedrooms?: number | null;
  bathrooms?: number | null;
  property_type?: string | null;
  days_listed?: number | null;
  url?: string | null;
  description?: string | null;
  notes?: string | null;
  source?: string | null;
  lat?: number | null;
  lng?: number | null;
  km?: number | null;          // straight-line distance from the owner's home
  vs_home?: string | null;     // "Has: garage. Doesn't have: backyard."
  features?: Features | null;  // yes/no/unknown per feature, read from the ad
  // Extra detail Muse can read off the ad (all optional).
  title?: string | null;
  sqft?: number | null;
  laundry?: string | null;     // "in-unit" | "shared" | "none"
  parking?: string | null;     // "garage" | "driveway" | "street" | "none"
  utilities?: string | null;   // "included" | "some" | "extra"
  pets?: string | null;
  furnished?: boolean | null;
  available?: string | null;   // move-in date as the ad says it
  listed_date?: string | null; // YYYY-MM-DD
  photos?: string[] | null;
  seller?: string | null;      // "owner" | "company" | "agent"
}

export interface CompRequestInput {
  address: string; city?: string | null; bedrooms?: number | null; bathrooms?: number | null;
  property_type?: string | null; asking_rent?: number | null; notes?: string | null; session_token?: string | null;
  lat?: number | null; lng?: number | null;
  /** What the owner's home has (parking, laundry, condition…), used to compare against each comp's ad. */
  home_summary?: string | null;
}

// Muse checks a Gmail inbox every 5 minutes, so the ping is an email with everything it needs.
// Only the home and the search go in it: never the owner's name, email, phone or any dashboard link.
const MUSE_INBOX = process.env.MUSE_INBOX ?? "ebinjaison02@gmail.com";
const API = "https://api.prosperaproperties.co";

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function museEmail(row: Record<string, unknown>) {
  const v = (x: unknown) => (x === null || x === undefined || x === "" ? "not given" : String(x));
  const short = String(row.id).slice(0, 8);
  const subject = `MUSE COMPS REQUEST ${short}: ${row.bedrooms ?? "?"} bed ${row.property_type ?? "rental"}, ${row.address}`;
  const map = row.lat != null && row.lng != null ? `${row.lat}, ${row.lng}` : "not given (use the address)";
  const text = `MUSE: NEW FACEBOOK MARKETPLACE COMPS REQUEST
Ebin is on a call with this owner and calls back in about 5 minutes. Start now.

REQUEST ID: ${row.id}

THE HOME
- Address: ${row.address}${row.city ? `, ${row.city}` : ""}
- Map location: ${map}
- Bedrooms: ${v(row.bedrooms)}
- Bathrooms: ${v(row.bathrooms)}
- Type: ${v(row.property_type)}
- What it has: ${v(row.home_summary)}

WHAT TO DO
1. Claim it:  POST ${API}/api/bot/comps/${row.id}   body {"status":"working"}
2. Search Facebook Marketplace > Property Rentals, centred on the address above.
   - Same bedrooms (${v(row.bedrooms)}), same type, listed in the last 30 days.
   - Start within 5 km. Fewer than 8 found? Widen to 10 km.
   - Aim for 10+ ads (max 25). Open every ad and read all of it.
3. Post the results:  POST ${API}/api/bot/comps/${row.id}
   Header: Authorization: Bearer <your pk_live key>
   {
     "comps": [{
       "address": "street address or cross-streets",   (required)
       "rent": 2350,                                     (required, monthly)
       "url": "https://www.facebook.com/marketplace/item/...",  (required)
       "description": "the FULL ad text, word for word",
       "title": "", "bedrooms": 0, "bathrooms": 0, "property_type": "", "sqft": 0,
       "laundry": "in-unit | shared | none", "parking": "garage | driveway | street | none",
       "utilities": "included | some | extra", "pets": "allowed | no pets | ask",
       "furnished": false, "available": "", "listed_date": "YYYY-MM-DD", "days_listed": 0,
       "photos": ["photo url"], "seller": "owner | company | agent", "lat": 0, "lng": 0
     }],
     "summary": "1-2 plain sentences: how many ads, the rent range, what stood out."
   }

RULES
- Only real ads you opened. Never invent or guess an ad, a rent or a detail.
- Leave out any field the ad doesn't show.
- Address = most exact spot the ad shows (street or cross-streets), never just a neighbourhood.
- Always include the url and the full ad text.
- Only post to the API above. Never email, message or contact the owner or anyone else.
- Can't finish? Still post what you found (at least 3 ads).
`;
  return { subject, text, html: `<pre style="font-family:Menlo,Consolas,monospace;font-size:13px;white-space:pre-wrap;">${escHtml(text)}</pre>` };
}

/** The instant ping: email Muse's inbox (and a webhook too, if one is ever set). */
async function pingMuse(row: Record<string, unknown>) {
  let ok = false;
  if (process.env.RESEND_API_KEY && MUSE_INBOX) {
    try {
      const { Resend } = await import("resend");
      const m = museEmail(row);
      const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: "Prospera Comps <hello@prosperaproperties.co>", to: [MUSE_INBOX], subject: m.subject, text: m.text, html: m.html,
      });
      if (error) console.error("[comp-requests] Muse email failed:", error.message); else ok = true;
    } catch (e) { console.error("[comp-requests] Muse email failed:", (e as Error).message); }
  }
  const url = process.env.MUSE_WEBHOOK_URL;
  if (url) {
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(process.env.MUSE_WEBHOOK_SECRET ? { Authorization: `Bearer ${process.env.MUSE_WEBHOOK_SECRET}` } : {}) },
        body: JSON.stringify({ type: "comp_request", request: row, message: museEmail(row).text }),
        signal: AbortSignal.timeout(5000),
      });
      ok = ok || r.ok;
    } catch { /* email is the main path */ }
  }
  return ok;
}

export async function createCompRequest(input: CompRequestInput) {
  if (!input.address?.trim()) return { error: "address is required" };
  const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const { data, error } = await getSupabaseAdmin().from("comp_requests").insert({
    address: input.address.trim(), city: input.city?.trim() || null,
    bedrooms: num(input.bedrooms), bathrooms: num(input.bathrooms),
    property_type: input.property_type?.trim() || null, asking_rent: num(input.asking_rent),
    notes: input.notes?.trim() || null, session_token: input.session_token || null,
    lat: num(input.lat), lng: num(input.lng), home_summary: input.home_summary?.trim() || null,
  }).select().single();
  if (error) return { error: error.message };
  const pinged = await pingMuse(data);
  return { request: data, pinged };
}

export async function getCompRequest(id: string) {
  const { data } = await getSupabaseAdmin().from("comp_requests").select("*").eq("id", id).maybeSingle();
  return data;
}

/** Requests Muse still has to do, oldest first. */
export async function openCompRequests() {
  const { data } = await getSupabaseAdmin().from("comp_requests")
    .select("id, created_at, status, address, city, lat, lng, bedrooms, bathrooms, property_type, asking_rent, notes, home_summary, claimed_at")
    .in("status", ["pending", "working"]).order("created_at", { ascending: true }).limit(20);
  return data ?? [];
}

const pct = (sorted: number[], p: number) => {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return Math.round((sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo)) / 5) * 5;
};

export interface CompResultInput {
  status?: "working";
  comps?: unknown[];
  rent_low?: number; rent_market?: number; rent_premium?: number;
  summary?: string;
}

/** Muse marks a request as being worked on, or posts the finished comps. */
export async function saveCompResults(id: string, input: CompResultInput) {
  const db = getSupabaseAdmin();
  const existing = await getCompRequest(id);
  if (!existing) return { error: "No comps request with that id", status: 404 };
  if (existing.status === "cancelled") return { error: "This request was cancelled", status: 409 };

  if (input.status === "working" && !input.comps) {
    const { data } = await db.from("comp_requests").update({ status: "working", claimed_at: new Date().toISOString() }).eq("id", id).select().single();
    return { request: data };
  }
  if (!Array.isArray(input.comps) || input.comps.length === 0) return { error: "comps must be a non-empty array (or send {\"status\":\"working\"})", status: 400 };

  const str = (v: unknown, max = 2000) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const n = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const comps: Comp[] = [];
  for (const raw of input.comps.slice(0, 25)) {
    const c = (raw ?? {}) as Record<string, unknown>;
    const rent = n(c.rent);
    const address = str(c.address, 300) ?? str(c.title, 300);
    if (!address || !rent || rent < 300 || rent > 20000) continue;
    comps.push({
      address, rent: Math.round(rent), bedrooms: n(c.bedrooms), bathrooms: n(c.bathrooms),
      property_type: str(c.property_type, 60), days_listed: n(c.days_listed),
      url: str(c.url, 500), description: str(c.description), notes: str(c.notes, 500),
      source: str(c.source, 60) ?? "Facebook Marketplace",
      lat: n(c.lat), lng: n(c.lng),
      title: str(c.title, 200), sqft: n(c.sqft),
      laundry: str(c.laundry, 30), parking: str(c.parking, 30), utilities: str(c.utilities, 60), pets: str(c.pets, 60),
      furnished: typeof c.furnished === "boolean" ? c.furnished : null,
      available: str(c.available, 60), listed_date: str(c.listed_date, 20), seller: str(c.seller, 30),
      photos: Array.isArray(c.photos) ? c.photos.filter((x): x is string => typeof x === "string" && /^https?:\/\//.test(x)).slice(0, 10) : null,
    });
  }
  if (!comps.length) return { error: "None of the comps had an address (or title) and a rent between $300 and $20,000", status: 400 };

  // Distance from the owner's home, and what each one has vs. the home (from its ad).
  const home = await placeComps({ lat: existing.lat, lng: existing.lng, address: existing.address, city: existing.city }, comps);
  if (home && (existing.lat == null || existing.lng == null)) await db.from("comp_requests").update({ lat: home[0], lng: home[1] }).eq("id", id);
  const homeFeatures = await compareToHome(existing.home_summary, comps);
  comps.sort((a, b) => (a.km ?? 999) - (b.km ?? 999));

  const rents = comps.map((c) => c.rent).sort((a, b) => a - b);
  // Cross-check against our own Marketplace scan before anyone relies on it.
  const check = await checkAgainstScan({ bedrooms: existing.bedrooms, property_type: existing.property_type }, comps).catch(() => null);
  const { data, error } = await db.from("comp_requests").update({
    check, home_features: homeFeatures,
    status: "done", comps, completed_at: new Date().toISOString(),
    rent_low: n(input.rent_low) ?? pct(rents, 0.25),
    rent_market: n(input.rent_market) ?? pct(rents, 0.5),
    rent_premium: n(input.rent_premium) ?? pct(rents, 0.75),
    summary: str(input.summary, 3000),
  }).eq("id", id).select().single();
  if (error) return { error: error.message, status: 500 };
  // Landlord already added while Muse was searching: put the comps on their analysis.
  if (existing.session_token) await attachToSession(existing.session_token, comps, homeFeatures);
  // Asked by the rental analysis engine: fold the comps into its price.
  if (existing.analysis_id) await import("@/lib/rent-engine/run").then((m) => m.repriceAnalysis(existing.analysis_id)).catch((e) => console.error("[comp-requests] reprice failed:", e?.message));
  return { request: data, skipped: input.comps.length - comps.length };
}

/** The comps as the owner's rental analysis stores them (onboarding_sessions.comparables). */
export function toComparables(comps: Comp[]) {
  return comps.map((c) => ({
    address: c.address, rent: c.rent, days_on_market: c.days_listed ?? null, ad_description: c.description ?? "",
    bedrooms: c.bedrooms ?? undefined, bathrooms: c.bathrooms ?? undefined,
    latitude: c.lat ?? undefined, longitude: c.lng ?? undefined, km: c.km ?? null,
    url: c.url ?? null, vs_home: c.vs_home ?? null, features: c.features ?? null, source: c.source ?? "Facebook Marketplace",
  }));
}

/** Adds Muse's comps to a landlord's analysis, replacing earlier Marketplace comps but keeping any typed in by hand. */
export async function attachToSession(token: string, comps: Comp[], homeFeatures?: Features | null) {
  const db = getSupabaseAdmin();
  const { data: s } = await db.from("onboarding_sessions").select("comparables").eq("token", token).maybeSingle();
  if (!s) return;
  const mine = ((s.comparables as { source?: string }[] | null) ?? []).filter((c) => c.source !== "Facebook Marketplace");
  await db.from("onboarding_sessions").update({
    comparables: [...mine, ...toComparables(comps)],
    ...(homeFeatures ? { home_features: homeFeatures } : {}),
  }).eq("token", token);
}

/** Called when a landlord is created from a form whose Muse request may still be running. */
export async function linkRequestToSession(requestId: string, token: string) {
  const db = getSupabaseAdmin();
  const { data } = await db.from("comp_requests").update({ session_token: token }).eq("id", requestId).select("status, comps, home_features").maybeSingle();
  // Finished before the landlord was saved: the form carried the comps over, but not the
  // feature grid.
  // Keep the comps Ebin chose on the form; just add the features by matching the ad link.
  if (data?.status === "done" && Array.isArray(data.comps) && data.comps.length) {
    const byUrl = new Map((data.comps as Comp[]).filter((c) => c.url).map((c) => [c.url!, c]));
    const { data: s } = await db.from("onboarding_sessions").select("comparables").eq("token", token).maybeSingle();
    const comparables = ((s?.comparables as { url?: string | null }[] | null) ?? []).map((c) => {
      const m = c.url ? byUrl.get(c.url) : undefined;
      return m ? { ...c, features: m.features ?? null } : c;
    });
    await db.from("onboarding_sessions").update({ comparables, ...(data.home_features ? { home_features: data.home_features } : {}) }).eq("token", token);
  }
  return data;
}
