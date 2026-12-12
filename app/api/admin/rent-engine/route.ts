import { NextRequest, NextResponse, after } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { runAnalysis, repriceAnalysis } from "@/lib/rent-engine/run";
import type { Home } from "@/lib/rent-engine/types";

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
  const { data, error } = await getSupabaseAdmin().from("rental_analyses")
    .insert({ address, city: typeof b.city === "string" && b.city.trim() ? b.city.trim() : "London", home }).select("id").single();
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
    return data ? NextResponse.json({ analysis: data }) : NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const { data } = await db.from("rental_analyses").select("id, created_at, status, address, city, home, result->price->market, result->price->low, result->price->premium").order("created_at", { ascending: false }).limit(30);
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
