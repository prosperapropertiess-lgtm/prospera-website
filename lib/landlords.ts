// Landlords: one folder per owner, each home with a checklist that ticks
// itself from what's recorded (onboarding, the owner dashboard, the listing,
// weekly updates, applicants, move-in). Shared by Admin → Landlords and the
// bot API (Muse), so both see the same thing.

import { getSupabaseAdmin } from "@/lib/supabase";
import { dashboardUrl, SITE } from "@/lib/placements/core";
import { createPlacement, sendWelcome } from "@/lib/placements/onboarding";
import { emailOwnerListed } from "@/lib/placements/sync";

const db = () => getSupabaseAdmin();

export type StepKey = "analysis" | "agreement" | "dashboard" | "photos" | "listed" | "weekly" | "applicants" | "moved_in";
export type StepAction = "create_dashboard" | "send_welcome" | "send_listed" | null;
export interface Step {
  key: StepKey;
  label: string;
  done: boolean;
  date: string | null;
  detail: string | null;
  action: StepAction;              // what the admin can do about it right now
}
export interface Home {
  key: string;
  address: string;
  city: string | null;
  property_id: string | null;
  placement_id: string | null;
  onboarding_id: string | null;
  listing_status: "draft" | "published" | "rented" | "not_listed";
  listing_url: string | null;
  admin_url: string | null;        // /admin/placements/:id when there's a dashboard
  dashboard_url: string | null;    // the owner's private link
  steps: Step[];
  next: string;                    // the first step not done, in plain words
}
export interface Landlord {
  key: string;
  name: string;
  email: string | null;
  phone: string | null;
  account_id: string | null;
  dashboard_url: string | null;
  homes: Home[];
}

// Same street-matching as the owner lookup: "241 homestead cresent" = "241 homestead crescent".
function streetKey(address: string | null | undefined): string | null {
  const m = (address ?? "").toLowerCase().replace(/[.,#]/g, " ").match(/^\s*(?:\d+\s*-\s*)?(\d+)\s+([a-z]+)/);
  return m ? `${m[1]} ${m[2].slice(0, 4)}` : null;
}
const titleCase = (v: string | null) => (v ?? "").replace(/\s+,/g, ",").replace(/\b([a-z])/g, (m) => m.toUpperCase()).trim();
const ownerKey = (email?: string | null, name?: string | null) => (email || name || "").trim().toLowerCase();

export async function buildLandlords(): Promise<{ landlords: Landlord[]; unowned: Home[] }> {
  const [{ data: accounts }, { data: placements }, { data: sessions }, { data: props }, { data: prep }, { data: updates }, { data: reviews }, { data: emails }, { data: moveIns }] = await Promise.all([
    db().from("client_accounts").select("id, token, name, email, phone, is_demo, revoked_at").eq("is_demo", false),
    db().from("placements").select("id, account_id, property_id, onboarding_session_id, address, city, agreement_signed_at, welcome_sent_at, status, completed_at, created_at").eq("is_demo", false),
    db().from("onboarding_sessions").select("id, token, owner_name, owner_email, owner_phone, property_address, property_city, property_id, service_type, created_at, agreement_signed_at, current_step, rent_market, market_research").not("owner_name", "is", null).order("created_at", { ascending: false }),
    db().from("properties").select("id, slug, address, city, status, published_at, images").neq("status", "archived"),
    db().from("placement_prep").select("placement_id, item, status, completed_on"),
    db().from("placement_updates").select("placement_id, status, week_start, published_at"),
    db().from("placement_reviews").select("placement_id, status, released_at"),
    db().from("placement_emails").select("placement_id, kind, status, sent_at"),
    db().from("move_in_sessions").select("property_id, status, finished_at"),
  ]);

  const propById = new Map((props ?? []).map((p) => [p.id, p]));
  const propByStreet = new Map((props ?? []).map((p) => [streetKey(p.address), p]).filter(([k]) => k) as [string, NonNullable<typeof props>[number]][]);
  const acctById = new Map((accounts ?? []).map((a) => [a.id, a]));
  const usedProps = new Set<string>();
  const usedSessions = new Set<string>();

  const folders = new Map<string, Landlord>();
  const folderFor = (name: string, email: string | null, phone: string | null, acct?: { id: string; token: string } | null) => {
    const k = ownerKey(email, name);
    let f = folders.get(k);
    if (!f) { f = { key: k, name, email, phone, account_id: null, dashboard_url: null, homes: [] }; folders.set(k, f); }
    if (acct) { f.account_id = acct.id; f.dashboard_url = dashboardUrl(acct.token); }
    if (!f.phone && phone) f.phone = phone;
    return f;
  };

  const buildHome = (o: {
    address: string; city: string | null; propertyId: string | null; placement?: NonNullable<typeof placements>[number] | null;
    session?: NonNullable<typeof sessions>[number] | null; token?: string | null;
  }): Home => {
    const prop = o.propertyId ? propById.get(o.propertyId) ?? null : null;
    const pl = o.placement ?? null, s = o.session ?? null;
    const myPrep = (prep ?? []).filter((x) => pl && x.placement_id === pl.id);
    const myUpdates = (updates ?? []).filter((u) => pl && u.placement_id === pl.id);
    const published = myUpdates.filter((u) => u.status === "published").sort((a, b) => (b.week_start ?? "").localeCompare(a.week_start ?? ""));
    const drafts = myUpdates.filter((u) => u.status !== "published");
    const myReviews = (reviews ?? []).filter((r) => pl && r.placement_id === pl.id);
    const sent = (kind: string) => (emails ?? []).find((e) => pl && e.placement_id === pl.id && e.kind === kind && e.status === "sent");
    const mi = (moveIns ?? []).find((m) => prop && m.property_id === prop.id && m.status === "completed");
    const listingStatus: Home["listing_status"] = prop ? (prop.status === "published" ? "published" : prop.status === "rented" ? "rented" : "draft") : "not_listed";
    const agreementAt = pl?.agreement_signed_at ?? s?.agreement_signed_at ?? null;
    const photosDone = myPrep.some((x) => x.item === "photos" && x.status === "completed") || ((prop?.images as string[] | null)?.length ?? 0) > 0;
    const listedAt = prop?.published_at ?? null;
    const isLive = listingStatus === "published" || listingStatus === "rented";
    const welcome = sent("welcome");
    const listedMail = sent("listed");

    const steps: Step[] = [
      { key: "analysis", label: "Rental analysis sent", done: !!s, date: s?.created_at ?? null, detail: s ? null : "Not added through Add a Landlord", action: null },
      { key: "agreement", label: "Agreement signed", done: !!agreementAt, date: agreementAt, detail: !agreementAt && s ? `Waiting on the owner (step ${s.current_step ?? 1} of the form)` : null, action: null },
      { key: "dashboard", label: "Owner dashboard + welcome email", done: !!pl && !!(pl.welcome_sent_at || welcome), date: pl?.welcome_sent_at ?? welcome?.sent_at ?? null,
        detail: !pl ? "No dashboard yet" : !(pl.welcome_sent_at || welcome) ? "Dashboard made, link not sent" : null,
        action: !pl ? (agreementAt && listingStatus !== "rented" ? "create_dashboard" : null) : !(pl.welcome_sent_at || welcome) ? "send_welcome" : null },
      { key: "photos", label: "Photos", done: photosDone, date: myPrep.find((x) => x.item === "photos")?.completed_on ?? null, detail: null, action: null },
      { key: "listed", label: "Listed + owner told", done: isLive && (!pl || !!listedMail), date: listedAt,
        detail: !isLive ? (prop ? "Listing is a draft" : "Not listed yet") : pl && !listedMail ? "Live, but the owner wasn't emailed" : !pl ? "Live (no dashboard to tell)" : null,
        action: isLive && pl && !listedMail && listingStatus === "published" ? "send_listed" : null },
      { key: "weekly", label: "Weekly updates", done: published.length > 0, date: published[0]?.published_at ?? null,
        detail: drafts.length ? `${drafts.length} draft${drafts.length === 1 ? "" : "s"} to check and send` : published.length ? `${published.length} sent` : isLive ? "None sent yet" : null, action: null },
      { key: "applicants", label: "Applicant sent to owner", done: myReviews.length > 0, date: myReviews.map((r) => r.released_at).filter(Boolean).sort().pop() ?? null, detail: myReviews.length ? `${myReviews.length} sent` : null, action: null },
      { key: "moved_in", label: "Lease + move-in", done: !!mi || listingStatus === "rented" || !!pl?.completed_at, date: mi?.finished_at ?? pl?.completed_at ?? null, detail: null, action: null },
    ];
    const first = steps.find((x) => !x.done);
    return {
      key: pl?.id ?? s?.id ?? o.propertyId ?? o.address,
      address: titleCase(o.address), city: o.city,
      property_id: prop?.id ?? null, placement_id: pl?.id ?? null, onboarding_id: s?.id ?? null,
      listing_status: listingStatus,
      listing_url: prop && isLive ? `${SITE}/listings/${prop.slug ?? prop.id}` : null,
      admin_url: pl ? `/admin/placements/${pl.id}` : null,
      dashboard_url: pl && o.token ? dashboardUrl(o.token, pl.id) : null,
      steps,
      next: listingStatus === "rented" && !pl ? "Rented" : first ? (first.detail ? `${first.label}: ${first.detail.toLowerCase()}` : first.label) : "All done",
    };
  };

  // 1. Owners with a dashboard.
  for (const pl of placements ?? []) {
    const acct = acctById.get(pl.account_id);
    if (!acct) continue;
    const s = (sessions ?? []).find((x) => x.id === pl.onboarding_session_id)
      ?? (sessions ?? []).find((x) => !usedSessions.has(x.id) && ((pl.property_id && x.property_id === pl.property_id) || streetKey(x.property_address) === streetKey(pl.address)));
    if (s) usedSessions.add(s.id);
    const propId = pl.property_id ?? (s?.property_id || propByStreet.get(streetKey(pl.address) ?? "")?.id) ?? null;
    if (propId) usedProps.add(propId);
    folderFor(acct.name, acct.email, acct.phone, acct).homes.push(buildHome({ address: pl.address, city: pl.city, propertyId: propId, placement: pl, session: s ?? null, token: acct.token }));
  }

  // 2. Owners who came through Add a Landlord but have no dashboard yet. One home per address (newest form wins).
  const seenStreet = new Set<string>();
  for (const s of sessions ?? []) {
    if (usedSessions.has(s.id)) continue;
    const sk = streetKey(s.property_address);
    const dupKey = `${ownerKey(s.owner_email, s.owner_name)}|${sk}`;
    if (seenStreet.has(dupKey)) continue;
    seenStreet.add(dupKey);
    const propId = s.property_id ?? (sk ? propByStreet.get(sk)?.id : undefined) ?? null;
    if (propId) usedProps.add(propId);
    folderFor(s.owner_name ?? "Owner", s.owner_email, s.owner_phone, null).homes.push(buildHome({ address: s.property_address ?? "Address not given", city: s.property_city, propertyId: propId, session: s }));
  }

  // 3. Listings with no owner connected.
  const unowned = (props ?? []).filter((p) => !usedProps.has(p.id) && p.status === "published")
    .map((p) => buildHome({ address: p.address, city: p.city, propertyId: p.id }));

  const landlords = [...folders.values()].map((f) => ({ ...f, homes: f.homes.sort((a, b) => a.address.localeCompare(b.address)) }))
    .sort((a, b) => {
      const open = (l: Landlord) => l.homes.filter((h) => h.next !== "All done" && h.next !== "Rented").length;
      return open(b) - open(a) || a.name.localeCompare(b.name);
    });
  return { landlords, unowned };
}

// ── Actions ─────────────────────────────────────────────────────────────

/** Make the owner dashboard for a home (from their onboarding form, or typed-in owner details). */
export async function createDashboard(o: { onboarding_id?: string | null; property_id?: string | null; name?: string; email?: string; phone?: string; send_welcome?: boolean }, actor: string) {
  let n: Parameters<typeof createPlacement>[0];
  if (o.onboarding_id) {
    const { data: s } = await db().from("onboarding_sessions").select("*").eq("id", o.onboarding_id).maybeSingle();
    if (!s) return { error: "Onboarding form not found" };
    if (!s.owner_email && !o.email) return { error: "The owner has no email on file. Add one." };
    let propertyId = s.property_id ?? o.property_id ?? null;
    if (!propertyId) {
      const { data: props } = await db().from("properties").select("id, address").neq("status", "archived");
      propertyId = (props ?? []).find((p) => streetKey(p.address) && streetKey(p.address) === streetKey(s.property_address))?.id ?? null;
    }
    n = { name: s.owner_name || o.name || "Owner", email: s.owner_email || o.email || null, phone: s.owner_phone ?? o.phone ?? null, address: s.property_address || "Property", city: s.property_city ?? null,
      propertyId, onboardingSessionId: s.id, askingRent: s.approx_monthly_rent ? Number(s.approx_monthly_rent) : null, agreementSignedAt: s.agreement_signed_at ?? null, actor };
  } else if (o.property_id) {
    if (!o.name?.trim() || !o.email?.trim()) return { error: "Owner name and email are required" };
    const { data: p } = await db().from("properties").select("id, address, city").eq("id", o.property_id).maybeSingle();
    if (!p) return { error: "Home not found" };
    n = { name: o.name.trim(), email: o.email.trim(), phone: o.phone?.trim() || null, address: p.address, city: p.city, propertyId: p.id, actor };
  } else return { error: "onboarding_id or property_id is required" };

  try {
    const { placementId, created } = await createPlacement(n);
    let welcome: string = "not_sent";
    if (o.send_welcome) {
      try { welcome = await sendWelcome(placementId, actor); } catch (e) { welcome = `failed: ${e instanceof Error ? e.message : String(e)}`; }
    }
    return { placement_id: placementId, created, welcome };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

export async function sendWelcomeFor(placementId: string, actor: string) {
  try { return { status: await sendWelcome(placementId, actor) }; } catch (e) { return { error: e instanceof Error ? e.message : String(e) }; }
}

export async function sendListedFor(placementId: string) {
  return { status: await emailOwnerListed(placementId) };
}
