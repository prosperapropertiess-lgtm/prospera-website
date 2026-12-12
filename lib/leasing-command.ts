// Leasing command centre: every live home as its own sales pipeline.
// One function builds it, so the admin page and the bot API (Muse) always
// show the same numbers.
//
// Counts run from when the home went live (published_at). Website views are
// all-time (that's how they're stored). Numbers typed in by hand each week
// (Facebook Marketplace, phone showings) are added on top and reported
// separately so you can see what came from where.

import { getSupabaseAdmin } from "@/lib/supabase";

export const OBJECTIONS = ["price", "size", "layout", "condition", "location", "parking", "laundry", "utilities", "pets", "move_in_date", "other"] as const;
export type Objection = (typeof OBJECTIONS)[number];
export const OBJECTION_LABEL: Record<Objection, string> = {
  price: "Price", size: "Size", layout: "Layout", condition: "Condition", location: "Location", parking: "Parking",
  laundry: "Laundry", utilities: "Utilities", pets: "Pet rules", move_in_date: "Move-in date", other: "Other",
};

export type Health = "good" | "watch" | "problem";

export const WEEKLY_FIELDS = ["views", "inquiries", "qualified_leads", "showings_booked", "showings_completed", "applications"] as const;
export type WeeklyField = (typeof WEEKLY_FIELDS)[number];
export type WeeklyNumbers = Record<WeeklyField, number>;
const zeroWeek = (): WeeklyNumbers => ({ views: 0, inquiries: 0, qualified_leads: 0, showings_booked: 0, showings_completed: 0, applications: 0 });

export interface Pipeline {
  property_id: string;
  title: string | null;
  address: string | null;
  city: string | null;
  slug: string | null;
  image: string | null;
  rent: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  live_since: string | null;
  days_on_market: number | null;
  potential_commission: number | null;   // one month's rent
  funnel: {
    listing_views: number;               // website (all-time) + logged by hand
    inquiries: number;
    qualified_leads: number;
    showings_booked: number;
    showings_completed: number;
    no_shows: number;
    applications: number;
    approved_applicants: number;
  };
  from_weekly_totals: WeeklyNumbers;
  weeks: (WeeklyNumbers & { week_start: string; notes: string | null; source: string | null; updated_at: string | null })[];   // entered by hand, newest first
  last_7_days: { inquiries: number; showings_completed: number; applications: number };
  unreviewed_inquiries: number;
  feedback: {
    reports: number;
    interested: number;
    maybe: number;
    not_interested: number;
    objections: { key: Objection; label: string; count: number }[];
    latest_notes: { at: string; note: string }[];
  };
  health: Health;
  investigate: string;                    // where to look, in one line
  snapshot: Snapshot;                     // hand edits on the owner's leasing update card
}

export type SnapshotTile = "days" | "views" | "inquiries" | "showings" | "applications" | "approved" | "saves";
/** The owner card shows these instead of the worked-out numbers when set. */
export interface Snapshot { overrides: Partial<Record<SnapshotTile, number>>; suggestions: string | null }

export interface CommandCentre {
  generated_at: string;
  totals: {
    live_homes: number;
    potential_commission: number;
    avg_days_on_market: number | null;
    inquiries: number;
    showings_completed: number;
    applications: number;
    approved_applicants: number;
    needs_attention: number;
  };
  homes: Pipeline[];
}

const DAY = 86_400_000;
const key = (email?: string | null, name?: string | null) => (email || name || "").trim().toLowerCase();
const cancelled = (s?: string | null) => /cancel/i.test(s ?? "");
const completedStatus = (s?: string | null) => /complete|done|attended|showed/i.test(s ?? "");
const noShowStatus = (s?: string | null) => /no.?show/i.test(s ?? "");

function diagnose(p: Omit<Pipeline, "health" | "investigate">): { health: Health; investigate: string } {
  const f = p.funnel, dom = p.days_on_market ?? 0;
  const top = p.feedback.objections[0];
  if (f.approved_applicants > 0) return { health: "good", investigate: "Approved applicant on file. Close the lease." };
  if (f.applications > 0 && f.approved_applicants === 0) return { health: "watch", investigate: `${f.applications} application${f.applications === 1 ? "" : "s"} in, none approved. Review them, or check who the listing is attracting.` };
  if (f.showings_completed >= 3) return { health: "problem", investigate: `${f.showings_completed} showings, no applications.${top ? ` Most common objection: ${top.label.toLowerCase()} (${top.count}).` : " Log feedback after showings to see why."}` };
  if (f.showings_booked >= 3 && f.showings_completed + f.no_shows > 0 && f.no_shows >= f.showings_completed) return { health: "problem", investigate: `More no-shows (${f.no_shows}) than completed showings. Confirm the day before and send reminders.` };
  if (f.qualified_leads >= 3 && f.showings_booked === 0) return { health: "problem", investigate: `${f.qualified_leads} qualified leads, no showings booked. Follow up faster.` };
  if (f.inquiries >= 5 && f.qualified_leads / f.inquiries < 0.3) return { health: "watch", investigate: `Only ${f.qualified_leads} of ${f.inquiries} inquiries qualify. The listing may be drawing renters it doesn't fit: check price and requirements.` };
  if (f.listing_views >= 100 && f.inquiries / f.listing_views < 0.02) return { health: "problem", investigate: `${f.listing_views} views but ${f.inquiries} inquir${f.inquiries === 1 ? "y" : "ies"}. People look and move on: check price, first photo and headline.` };
  if (dom >= 7 && f.listing_views < 50) return { health: "problem", investigate: `${dom} days live, only ${f.listing_views} views. Few people are seeing it: repost and widen marketing.` };
  if (dom >= 21) return { health: "watch", investigate: `${dom} days on market. Compare the rent with similar homes and refresh the listing.` };
  if (f.showings_completed > 0 && p.feedback.reports === 0) return { health: "watch", investigate: "Showings done but no feedback logged. Log it after each showing." };
  return { health: "good", investigate: dom < 7 ? "Early days. Keep an eye on views and inquiries." : "On track." };
}

export async function buildCommandCentre(opts: { propertyId?: string } = {}): Promise<CommandCentre> {
  const db = getSupabaseAdmin();
  let pq = db.from("properties").select("id, title, address, city, slug, images, price, bedrooms, bathrooms, published_at, created_at, status, leasing_snapshot").eq("status", "published").order("published_at", { ascending: true });
  if (opts.propertyId) pq = db.from("properties").select("id, title, address, city, slug, images, price, bedrooms, bathrooms, published_at, created_at, status, leasing_snapshot").eq("id", opts.propertyId);
  const { data: props } = await pq;
  const homes = props ?? [];
  const ids = homes.map((h) => h.id);
  if (!ids.length) return { generated_at: new Date().toISOString(), totals: { live_homes: 0, potential_commission: 0, avg_days_on_market: null, inquiries: 0, showings_completed: 0, applications: 0, approved_applicants: 0, needs_attention: 0 }, homes: [] };

  const [views, reqs, appts, viewings, apps, reports, weekly] = await Promise.all([
    db.from("listing_views").select("listing_id, views").in("listing_id", ids),
    db.from("viewing_requests").select("id, property_id, status, full_name, email, created_at").in("property_id", ids),
    db.from("fo_appointments").select("id, property_id, status, starts_at, tenant_name, tenant_email, viewing_request_id, created_at").in("property_id", ids),
    db.from("viewings").select("id, property_id, status, viewing_date, tenant_name, tenant_email, cancelled_at, created_at").in("property_id", ids),
    db.from("applications").select("id, property_id, status, tenant_email, tenant_name, created_at").in("property_id", ids).is("merged_into", null),
    db.from("showing_reports").select("property_id, showing_at, viewer_name, viewer_email, showed_up, interest, objections, notes, fo_appointment_id, created_at").in("property_id", ids).order("showing_at", { ascending: false }),
    db.from("leasing_weekly_totals").select("property_id, week_start, views, inquiries, qualified_leads, showings_booked, showings_completed, applications, notes, source, updated_at").in("property_id", ids).order("week_start", { ascending: false }),
  ]);

  const now = Date.now();
  const out: Pipeline[] = homes.map((h) => {
    const liveSince = h.published_at ?? h.created_at;
    const since = liveSince ? new Date(liveSince).getTime() : 0;
    const after = (t?: string | null) => !!t && new Date(t).getTime() >= since;
    const recent = (t?: string | null) => !!t && now - new Date(t).getTime() <= 7 * DAY;

    const myReqs = (reqs.data ?? []).filter((r) => r.property_id === h.id && after(r.created_at));
    const myAppts = (appts.data ?? []).filter((a) => a.property_id === h.id && after(a.created_at ?? a.starts_at));
    const myViewings = (viewings.data ?? []).filter((v) => v.property_id === h.id && after(v.created_at));
    const myApps = (apps.data ?? []).filter((a) => a.property_id === h.id && after(a.created_at));
    const myReports = (reports.data ?? []).filter((r) => r.property_id === h.id && after(r.showing_at));
    const myWeekly = (weekly.data ?? []).filter((w) => w.property_id === h.id && new Date(w.week_start).getTime() + 7 * DAY >= since);
    const wk = myWeekly.reduce((sum, w) => { for (const f of WEEKLY_FIELDS) sum[f] += Number(w[f]) || 0; return sum; }, zeroWeek());

    // Booked showings, counted once per person across every place they can be recorded.
    const booked = new Set<string>();
    let anon = 0;
    const addBooked = (k: string) => { if (k) booked.add(k); else anon++; };
    const apptReqIds = new Set(myAppts.map((a) => a.viewing_request_id).filter(Boolean));
    myAppts.filter((a) => !cancelled(a.status)).forEach((a) => addBooked(key(a.tenant_email, a.tenant_name)));
    myViewings.filter((v) => !cancelled(v.status) && !v.cancelled_at).forEach((v) => addBooked(key(v.tenant_email, v.tenant_name)));
    myReqs.filter((r) => r.status === "viewing_booked" && !apptReqIds.has(r.id)).forEach((r) => addBooked(key(r.email, r.full_name)));
    myReports.forEach((r) => addBooked(key(r.viewer_email, r.viewer_name)));

    // Completed: a feedback report wins; otherwise the appointment's own status.
    const reportedAppts = new Set(myReports.map((r) => r.fo_appointment_id).filter(Boolean));
    const reportedPeople = new Set(myReports.map((r) => key(r.viewer_email, r.viewer_name)).filter(Boolean));
    const completedReports = myReports.filter((r) => r.showed_up);
    const completedOther =
      myAppts.filter((a) => completedStatus(a.status) && !reportedAppts.has(a.id) && !reportedPeople.has(key(a.tenant_email, a.tenant_name))).length +
      myViewings.filter((v) => completedStatus(v.status) && !reportedPeople.has(key(v.tenant_email, v.tenant_name))).length;
    const noShows = myReports.filter((r) => !r.showed_up).length + myAppts.filter((a) => noShowStatus(a.status) && !reportedAppts.has(a.id)).length;

    const tally = new Map<Objection, number>();
    myReports.forEach((r) => (r.objections as string[] ?? []).forEach((o) => { if ((OBJECTIONS as readonly string[]).includes(o)) tally.set(o as Objection, (tally.get(o as Objection) ?? 0) + 1); }));

    const websiteViews = (views.data ?? []).find((v) => v.listing_id === h.id)?.views ?? 0;
    const snap = (h.leasing_snapshot ?? {}) as Partial<Snapshot>;
    const base: Omit<Pipeline, "health" | "investigate"> = {
      snapshot: { overrides: snap.overrides ?? {}, suggestions: snap.suggestions ?? null },
      property_id: h.id, title: h.title, address: h.address, city: h.city, slug: h.slug,
      image: (h.images as string[] | null)?.[0] ?? null,
      rent: h.price ?? null, bedrooms: h.bedrooms ?? null, bathrooms: h.bathrooms != null ? Number(h.bathrooms) : null,
      live_since: liveSince,
      days_on_market: liveSince ? Math.max(0, Math.floor((now - new Date(liveSince).getTime()) / DAY)) : null,
      potential_commission: h.price ?? null,
      funnel: {
        listing_views: websiteViews + wk.views,
        inquiries: myReqs.length + wk.inquiries,
        qualified_leads: myReqs.filter((r) => r.status !== "not_a_fit").length + wk.qualified_leads,
        showings_booked: booked.size + anon + wk.showings_booked,
        showings_completed: completedReports.length + completedOther + wk.showings_completed,
        no_shows: noShows,
        applications: myApps.length + wk.applications,
        approved_applicants: myApps.filter((a) => a.status === "approved").length,
      },
      from_weekly_totals: wk,
      weeks: (weekly.data ?? []).filter((w) => w.property_id === h.id).map((w) => ({
        week_start: w.week_start, notes: w.notes ?? null, source: w.source ?? null, updated_at: w.updated_at ?? null,
        ...Object.fromEntries(WEEKLY_FIELDS.map((f) => [f, Number(w[f]) || 0])) as WeeklyNumbers,
      })),
      last_7_days: {
        inquiries: myReqs.filter((r) => recent(r.created_at)).length,
        showings_completed: completedReports.filter((r) => recent(r.showing_at)).length,
        applications: myApps.filter((a) => recent(a.created_at)).length,
      },
      unreviewed_inquiries: myReqs.filter((r) => r.status === "new").length,
      feedback: {
        reports: myReports.length,
        interested: myReports.filter((r) => r.interest === "yes").length,
        maybe: myReports.filter((r) => r.interest === "maybe").length,
        not_interested: myReports.filter((r) => r.interest === "no").length,
        objections: [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([k, count]) => ({ key: k, label: OBJECTION_LABEL[k], count })),
        latest_notes: myReports.filter((r) => r.notes?.trim()).slice(0, 3).map((r) => ({ at: r.showing_at, note: r.notes!.trim() })),
      },
    };
    return { ...base, ...diagnose(base) };
  });

  // Problems first, then longest on market.
  const rank: Record<Health, number> = { problem: 0, watch: 1, good: 2 };
  out.sort((a, b) => rank[a.health] - rank[b.health] || (b.days_on_market ?? 0) - (a.days_on_market ?? 0));

  const doms = out.map((p) => p.days_on_market).filter((d): d is number => d != null);
  return {
    generated_at: new Date().toISOString(),
    totals: {
      live_homes: out.length,
      potential_commission: out.reduce((s, p) => s + (p.potential_commission ?? 0), 0),
      avg_days_on_market: doms.length ? Math.round(doms.reduce((a, b) => a + b, 0) / doms.length) : null,
      inquiries: out.reduce((s, p) => s + p.funnel.inquiries, 0),
      showings_completed: out.reduce((s, p) => s + p.funnel.showings_completed, 0),
      applications: out.reduce((s, p) => s + p.funnel.applications, 0),
      approved_applicants: out.reduce((s, p) => s + p.funnel.approved_applicants, 0),
      needs_attention: out.filter((p) => p.health !== "good").length,
    },
    homes: out,
  };
}

// ── Writes (shared by admin + bot API) ──────────────────────────────────

export interface ShowingReportInput {
  property_id: string;
  showing_at?: string;
  viewer_name?: string | null;
  viewer_email?: string | null;
  showed_up?: boolean;
  interest?: "yes" | "maybe" | "no" | null;
  objections?: string[];
  notes?: string | null;
  fo_appointment_id?: string | null;
}

export async function saveShowingReport(input: ShowingReportInput, source: "admin" | "muse" | "fieldops", reportedBy?: string) {
  if (!input.property_id) return { error: "property_id is required" };
  if (input.interest && !["yes", "maybe", "no"].includes(input.interest)) return { error: "interest must be yes, maybe or no" };
  const objections = (input.objections ?? []).map((o) => String(o).toLowerCase().trim()).filter((o) => (OBJECTIONS as readonly string[]).includes(o));
  const bad = (input.objections ?? []).filter((o) => !(OBJECTIONS as readonly string[]).includes(String(o).toLowerCase().trim()));
  if (bad.length) return { error: `Unknown objection(s): ${bad.join(", ")}. Use: ${OBJECTIONS.join(", ")}` };
  const db = getSupabaseAdmin();
  const row = {
    property_id: input.property_id,
    showing_at: input.showing_at ? new Date(input.showing_at).toISOString() : new Date().toISOString(),
    viewer_name: input.viewer_name?.trim() || null,
    viewer_email: input.viewer_email?.trim().toLowerCase() || null,
    showed_up: input.showed_up ?? true,
    interest: input.showed_up === false ? null : input.interest ?? null,
    objections: input.showed_up === false ? [] : objections,
    notes: input.notes?.trim() || null,
    fo_appointment_id: input.fo_appointment_id || null,
    source, reported_by: reportedBy ?? null,
  };
  const q = row.fo_appointment_id
    ? db.from("showing_reports").upsert(row, { onConflict: "fo_appointment_id" })
    : db.from("showing_reports").insert(row);
  const { data, error } = await q.select().single();
  if (error) return { error: error.message.includes("foreign key") ? "No home with that property_id" : error.message };
  return { report: data };
}

export interface WeeklyInput extends Partial<WeeklyNumbers> {
  property_id: string; week_start?: string | null; notes?: string | null;
  /** true: add the numbers on top of what's saved (log one lead at a time) instead of replacing them. */
  add?: boolean;
}

/** Monday of the week containing `d` (YYYY-MM-DD). */
export function mondayOf(d: string | Date = new Date()): string {
  const x = new Date(typeof d === "string" ? `${d.slice(0, 10)}T12:00:00Z` : d);
  const day = (x.getUTCDay() + 6) % 7;
  x.setUTCDate(x.getUTCDate() - day);
  return x.toISOString().slice(0, 10);
}

export async function saveWeeklyTotals(input: WeeklyInput, source: "admin" | "muse") {
  if (!input.property_id) return { error: "property_id is required" };
  const n = (v: unknown) => { const x = Math.round(Number(v)); return Number.isFinite(x) && x >= 0 ? x : 0; };
  const db = getSupabaseAdmin();
  const week_start = mondayOf(input.week_start ?? new Date());
  // Fields left out keep what's already saved for that week.
  const { data: existing } = await db.from("leasing_weekly_totals").select("*").eq("property_id", input.property_id).eq("week_start", week_start).maybeSingle();
  const { data, error } = await db.from("leasing_weekly_totals").upsert({
    property_id: input.property_id, week_start,
    ...Object.fromEntries(WEEKLY_FIELDS.map((f) => {
      const was = Number(existing?.[f]) || 0;
      if (input[f] === undefined || input[f] === null) return [f, was];
      return [f, input.add ? was + n(input[f]) : n(input[f])];
    })),
    notes: input.notes === undefined || input.notes === null ? existing?.notes ?? null
      : input.add ? [existing?.notes?.trim(), input.notes.trim()].filter(Boolean).join(" · ") || null
      : input.notes.trim() || null,
    source, updated_at: new Date().toISOString(),
  }, { onConflict: "property_id,week_start" }).select().single();
  if (error) return { error: error.message.includes("foreign key") ? "No home with that property_id" : error.message };
  return { week: data };
}
