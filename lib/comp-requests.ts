import { getSupabaseAdmin } from "@/lib/supabase";
import { checkAgainstScan } from "@/lib/market/scan-check";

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
}

export interface CompRequestInput {
  address: string; city?: string | null; bedrooms?: number | null; bathrooms?: number | null;
  property_type?: string | null; asking_rent?: number | null; notes?: string | null; session_token?: string | null;
}

/** Optional instant ping. Set MUSE_WEBHOOK_URL (and MUSE_WEBHOOK_SECRET) if Muse can receive webhooks.
 *  Without it, Muse finds new requests by checking GET /api/bot/comps. */
async function pingMuse(row: Record<string, unknown>) {
  const url = process.env.MUSE_WEBHOOK_URL;
  if (!url) return false;
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(process.env.MUSE_WEBHOOK_SECRET ? { Authorization: `Bearer ${process.env.MUSE_WEBHOOK_SECRET}` } : {}) },
      body: JSON.stringify({
        type: "comp_request", request: row,
        message: `New comps request: search Facebook Marketplace for rentals like ${row.address}${row.city ? `, ${row.city}` : ""} (${row.bedrooms ?? "?"} bed, ${row.bathrooms ?? "?"} bath${row.property_type ? `, ${row.property_type}` : ""}). Post results to POST /api/bot/comps/${row.id}. See docs/AGENT_COMPS_API.md.`,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch { return false; }
}

export async function createCompRequest(input: CompRequestInput) {
  if (!input.address?.trim()) return { error: "address is required" };
  const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const { data, error } = await getSupabaseAdmin().from("comp_requests").insert({
    address: input.address.trim(), city: input.city?.trim() || null,
    bedrooms: num(input.bedrooms), bathrooms: num(input.bathrooms),
    property_type: input.property_type?.trim() || null, asking_rent: num(input.asking_rent),
    notes: input.notes?.trim() || null, session_token: input.session_token || null,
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
    .select("id, created_at, status, address, city, bedrooms, bathrooms, property_type, asking_rent, notes, claimed_at")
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
    });
  }
  if (!comps.length) return { error: "None of the comps had an address (or title) and a rent between $300 and $20,000", status: 400 };

  const rents = comps.map((c) => c.rent).sort((a, b) => a - b);
  // Cross-check against our own Marketplace scan before anyone relies on it.
  const check = await checkAgainstScan({ bedrooms: existing.bedrooms, property_type: existing.property_type }, comps).catch(() => null);
  const { data, error } = await db.from("comp_requests").update({
    check,
    status: "done", comps, completed_at: new Date().toISOString(),
    rent_low: n(input.rent_low) ?? pct(rents, 0.25),
    rent_market: n(input.rent_market) ?? pct(rents, 0.5),
    rent_premium: n(input.rent_premium) ?? pct(rents, 0.75),
    summary: str(input.summary, 3000),
  }).eq("id", id).select().single();
  if (error) return { error: error.message, status: 500 };
  return { request: data, skipped: input.comps.length - comps.length };
}
