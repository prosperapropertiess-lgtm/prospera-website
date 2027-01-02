import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { reviewViewingRequests } from "@/lib/viewing-review";
import { leadHeat, personKey } from "@/lib/lead-heat";
import { torontoToday } from "@/lib/viewing-requests";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// GET: every viewing request, newest first, plus the homes taking requests (for the share links).
export async function GET(req: NextRequest) {
  if (!await isAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sb = getSupabaseAdmin();
  const [{ data: requests }, { data: homes }] = await Promise.all([
    sb.from("viewing_requests").select("*").order("created_at", { ascending: false }).limit(300),
    sb.from("properties").select("id, address, city, price").eq("status", "published").eq("is_managed", true).eq("available", true).order("price"),
  ]);
  await tidy(sb, requests ?? []);
  // The showing booked from each request: when, and who's doing it.
  const ids = (requests ?? []).map((r) => r.id);
  const { data: appts } = ids.length
    ? await sb.from("fo_appointments").select("viewing_request_id, starts_at, status, agents(name)").in("viewing_request_id", ids).neq("status", "cancelled").order("starts_at", { ascending: false })
    : { data: [] };
  const showing = new Map<string, { starts_at: string; status: string; specialist: string | null }>();
  for (const a of appts ?? []) if (a.viewing_request_id && !showing.has(a.viewing_request_id)) showing.set(a.viewing_request_id, { starts_at: a.starts_at, status: a.status, specialist: (a.agents as unknown as { name: string } | null)?.name ?? null });
  const today = torontoToday();
  return NextResponse.json({
    requests: (requests ?? []).map((r) => ({ ...r, person: personKey(r), ...leadHeat(r, today), showing: showing.get(r.id) ?? null })),
    homes: homes ?? [],
  });
}

type Sb = ReturnType<typeof getSupabaseAdmin>;
type Row = { id: string; status: string; property_id: string | null; created_at: string; phone: string; email: string | null; full_name: string; staff_note: string | null };

/**
 * Keeps the open pile honest before anyone looks at it (changes the rows in place):
 * - the home was rented or taken off the market → closed, with the reason in the note
 * - the same person asked about the same home twice → only the newest (or the booked one) stays
 * Anything closed here can be moved back from the Closed tab.
 */
async function tidy(sb: Sb, rows: Row[]) {
  const open = rows.filter((r) => r.status === "new" || r.status === "contacted");
  if (!open.length) return;
  const close = new Map<string, string>();

  const pids = [...new Set(open.map((r) => r.property_id).filter(Boolean))] as string[];
  const { data: props } = pids.length ? await sb.from("properties").select("id, status, available").in("id", pids) : { data: [] };
  const gone = new Set((props ?? []).filter((p) => p.available === false || p.status === "rented").map((p) => p.id));
  for (const r of open) if (r.property_id && gone.has(r.property_id)) close.set(r.id, "Closed automatically: the home was rented.");

  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    if (!r.property_id || r.status === "not_a_fit" || r.status === "closed") continue;
    const k = `${personKey(r)}|${r.property_id}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const keep = g.find((r) => r.status === "viewing_booked") ?? [...g].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    for (const r of g) if (r !== keep && (r.status === "new" || r.status === "contacted") && !close.has(r.id)) close.set(r.id, "Closed automatically: they sent another request for the same home.");
  }
  if (!close.size) return;

  const now = new Date().toISOString();
  await Promise.all([...close].map(([id, note]) => {
    const r = rows.find((x) => x.id === id)!;
    r.status = "closed";
    r.staff_note = r.staff_note ? `${r.staff_note}\n${note}` : note;
    return sb.from("viewing_requests").update({ status: "closed", staff_note: r.staff_note, updated_at: now }).eq("id", id);
  }));
}

// POST { action: "review" }: run the sort now instead of waiting for the morning.
export async function POST(req: NextRequest) {
  if (!await isAdminAuthenticated(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { action } = await req.json().catch(() => ({}));
  if (action !== "review") return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, ...(await reviewViewingRequests({ email: false })) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
