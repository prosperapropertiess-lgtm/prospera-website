import { NextRequest, NextResponse, after } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { runAnalysis, repriceAnalysis } from "@/lib/rent-engine/run";
import type { Home, Stages, StageKey } from "@/lib/rent-engine/types";

// Seconds each step takes before we have our own history to go on.
const DEFAULT_SECS: Partial<Record<StageKey, number>> = { locate: 5, lookup: 30, scan: 60, web: 60, muse: 600, price: 20 };

/** How long each step usually takes: the median of the last 20 runs, else the defaults. */
async function typicalSeconds() {
  const db = getSupabaseAdmin();
  const { data } = await db.from("rental_analyses").select("stages").order("created_at", { ascending: false }).limit(20);
  const out: Partial<Record<StageKey, number>> = { ...DEFAULT_SECS };
  for (const k of ["locate", "lookup", "scan", "web", "price"] as StageKey[]) {
    const xs = (data ?? []).map((r) => (r.stages as Stages)?.[k]).filter((s) => s?.status === "done" && s.started && s.at)
      .map((s) => (Date.parse(s!.at!) - Date.parse(s!.started!)) / 1000).filter((x) => x > 0 && x < 1800).sort((a, b) => a - b);
    if (xs.length >= 3) out[k] = Math.round(xs[Math.floor(xs.length / 2)]);
  }
  const { data: muse } = await db.from("comp_requests").select("created_at, completed_at").eq("status", "done").order("completed_at", { ascending: false }).limit(20);
  const ms = (muse ?? []).map((r) => (Date.parse(r.completed_at) - Date.parse(r.created_at)) / 1000).filter((x) => x > 0 && x < 7200).sort((a, b) => a - b);
  if (ms.length >= 3) out.muse = Math.round(ms[Math.floor(ms.length / 2)]);
  return out;
}

export const maxDuration = 300;

const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const pick = <T extends string>(v: unknown, ok: readonly T[]) => (ok.includes(v as T) ? (v as T) : null);
const yes = (v: unknown) => (v === true || v === "yes" ? true : v === false || v === "no" ? false : null);

// POST: start an analysis. GET ?id=: one analysis (poll while it runs). GET: the latest 30.
// PATCH {id, action: "reprice" | "rerun"}: redo the price, or run everything again.
export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  const address = typeof b?.address === "string" ? b.address.trim() : "";
  const beds = num(b?.beds);
  const txt = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const owner = { name: txt(b?.ownerName), phone: txt(b?.ownerPhone, 40), email: txt(b?.ownerEmail)?.toLowerCase() ?? null };
  if (owner.email && !/^\S+@\S+\.\S+$/.test(owner.email)) return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  const occupancy = pick(b?.occupancy, ["vacant", "occupied"] as const);
  const expected = num(b?.expectedRent);
  if (!address || beds == null || beds < 0 || beds > 8) return NextResponse.json({ error: "Address and bedrooms are required." }, { status: 400 });
  const home: Home = {
    beds, baths: num(b.baths), sqft: num(b.sqft),
    type: pick(b.type, ["apartment", "condo", "townhouse", "house", "basement", "duplex"] as const),
    parking: pick(b.parking, ["none", "street", "driveway", "garage"] as const),
    laundry: pick(b.laundry, ["in-unit", "shared", "none"] as const),
    utilities: pick(b.utilities, ["none", "some", "all"] as const),
    condition: pick(b.condition, ["updated", "average", "dated"] as const),
    ac: yes(b.ac), yard: yes(b.yard),
    notes: typeof b.notes === "string" && b.notes.trim() ? b.notes.trim().slice(0, 1000) : null,
  };
  const city = typeof b.city === "string" && b.city.trim() ? b.city.trim() : "London";
  const db = getSupabaseAdmin();
  // The call itself: the fit form, when it comes in, is matched back to this row by email.
  let callId: string | null = null;
  if (owner.email) {
    const { data: call } = await db.from("discovery_calls").insert({
      landlord_name: owner.name, landlord_email: owner.email, landlord_phone: owner.phone,
      property_address: address, property_city: city, property_type: home.type, bedrooms: Math.round(beds), bathrooms: home.baths,
      occupancy_status: occupancy === "vacant" ? "It's empty" : occupancy === "occupied" ? "Someone lives there now" : null,
      approx_monthly_rent: expected, source: "call", outcome: "pending_fit",
    }).select("id").single();
    callId = call?.id ?? null;
  }
  const { data, error } = await db.from("rental_analyses")
    .insert({ address, city, home, owner, occupancy, expected_rent: expected, discovery_call_id: callId }).select("id").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  after(() => runAnalysis(data.id).catch((e) => console.error("[rent-engine] run failed:", e)));
  return NextResponse.json({ id: data.id }, { status: 201 });
}

export async function GET(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("id");
  const db = getSupabaseAdmin();
  if (id) {
    const { data } = await db.from("rental_analyses").select("*").eq("id", id).maybeSingle();
    if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
    // Muse's live state (claimed / searching) without waiting for a reprice.
    const muse = data.comp_request_id ? (await db.from("comp_requests").select("status, claimed_at, created_at").eq("id", data.comp_request_id).maybeSingle()).data : null;
    return NextResponse.json({ analysis: data, muse, typical: await typicalSeconds() });
  }
  const { data } = await db.from("rental_analyses").select("id, created_at, status, address, city, home, owner, expected_rent, result->price->market, result->price->low, result->price->premium").order("created_at", { ascending: false }).limit(30);
  return NextResponse.json({ analyses: data ?? [] });
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b?.id) return NextResponse.json({ error: "id required" }, { status: 400 });
  if (b.action === "rerun") after(() => runAnalysis(b.id).catch((e) => console.error("[rent-engine] rerun failed:", e)));
  else after(() => repriceAnalysis(b.id).catch((e) => console.error("[rent-engine] reprice failed:", e)));
  return NextResponse.json({ ok: true });
}
