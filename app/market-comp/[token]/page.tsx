import { Metadata } from "next";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import Anthropic from "@anthropic-ai/sdk";
import { getSupabaseAdmin } from "@/lib/supabase";
import MarketCompReport, {
  type MarketCompData,
} from "@/components/market-comp/MarketCompReport";
import SimpleReport, { type SimpleReportData } from "@/components/market-comp/SimpleReport";
import MoreDetails from "@/components/market-comp/MoreDetails";
import { ownerFacts } from "@/lib/market/scan-check";
import { personalNote, type PersonalNote } from "@/lib/owner-note";
import { geocode } from "@/lib/nearby";
import { placeComps, fuzzyPlace } from "@/lib/comp-enrich";

// ── Types ─────────────────────────────────────────────────────────────────────

interface PageProps {
  params: Promise<{ token: string }>;
}

// ── Claude insight parser ─────────────────────────────────────────────────────

interface PropertyContext {
  ownerActionItems: string | null;
  bedrooms: number | null;
  city: string | null;
  condition: string | null;
  propertyType: string | null;
  rentMarket: number | null;
  rentPremium: number | null;
}

async function parseInsights(ctx: PropertyContext): Promise<string[]> {
  try {
    const client = new Anthropic();

    const conditionLabel: Record<string, string> = {
      needs_work: "needs work",
      fair: "fair condition",
      good: "good condition",
      great: "great condition",
      move_in_ready: "move-in ready / pristine",
    };

    const propertyDesc = [
      ctx.bedrooms ? `${ctx.bedrooms}-bedroom` : null,
      ctx.propertyType ?? null,
      ctx.city ? `in ${ctx.city}` : "in Ontario",
    ].filter(Boolean).join(" ");

    const conditionNote = ctx.condition
      ? `Condition: ${conditionLabel[ctx.condition] ?? ctx.condition}.`
      : "";

    const actionNote = ctx.ownerActionItems?.trim()
      ? `Agent notes / suggested improvements:\n${ctx.ownerActionItems}`
      : "The property is pristine and move-in ready. No owner action items were flagged.";

    const msg = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: `You are a leasing strategist at Prospera Properties.

Write exactly 4 insight cards for the "How to command top rent" section of a market analysis report for the property owner.

Property: ${propertyDesc}
${conditionNote}
${ctx.rentMarket ? `Market rent: $${ctx.rentMarket}/mo` : ""}
${ctx.rentPremium ? `Premium rent: $${ctx.rentPremium}/mo` : ""}

${actionNote}

Structure the 4 cards like this — in this order:
1. ONE card about the owner action item if there is one (e.g. including utilities). If no action items, skip this and write 4 cards from the remaining topics.
2. ONE card about the property condition and how it makes marketing easier (e.g. pristine = strong photos, faster fill, less objections from tenants)
3. ONE card about responding to leads fast — the speed of the first response wins the best tenants. Mention in-person showings.
4. ONE card about pricing strategy — price at market from day one to attract the strongest applicant pool and avoid vacancy weeks

Rules:
- Each card = bold tactic title + 1–2 sentences explaining the benefit to the owner
- Do NOT repeat the same topic twice
- Do NOT write 4 cards all about utilities or any single theme
- Direct, confident, no hype words

Return ONLY a JSON array of 4 strings. Each string: "**Tactic title** — explanation."
Return only the JSON array, no other text.`,
        },
      ],
    });

    const raw = (msg.content[0] as { type: string; text: string }).text.trim();
    const match = raw.match(/\[[\s\S]*\]/);
    if (!match) return [];
    const parsed = JSON.parse(match[0]);
    return Array.isArray(parsed) ? parsed.filter((s: unknown) => typeof s === "string") : [];
  } catch {
    return [];
  }
}

// ── Data fetch ────────────────────────────────────────────────────────────────

async function getReportData(token: string): Promise<(MarketCompData & { _raw: Record<string, unknown> }) | null> {
  try {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("onboarding_sessions")
      .select(
        "token, owner_name, property_address, property_city, property_type, service_type, approx_monthly_rent, bedrooms, bathrooms, parking_spots, parking_type, property_condition, owner_action_items, rent_insights, rent_low, rent_market, rent_premium, comparables, created_at, call_notes, personal_note, home_features, property_lat, property_lng"
      )
      .eq("token", token)
      .single();

    if (error || !data) return null;

    const ownerActionItems = (data.owner_action_items as string | null) ?? null;

    // Generate insight cards via Claude — always, for every property (compute once, cache)
    let rentInsights = Array.isArray(data.rent_insights)
      ? (data.rent_insights as string[])
      : null;

    if (!rentInsights) {
      rentInsights = await parseInsights({
        ownerActionItems,
        bedrooms: (data.bedrooms as number | null) ?? null,
        city: (data.property_city as string | null) ?? null,
        condition: (data.property_condition as string | null) ?? null,
        propertyType: (data.property_type as string | null) ?? null,
        rentMarket: (data.rent_market as number | null) ?? null,
        rentPremium: (data.rent_premium as number | null) ?? null,
      });
      if (rentInsights.length > 0) {
        await sb
          .from("onboarding_sessions")
          .update({ rent_insights: rentInsights })
          .eq("token", token);
      }
    }

    return {
      token: data.token as string,
      owner_name: (data.owner_name as string | null) ?? null,
      property_address: (data.property_address as string | null) ?? null,
      property_city: (data.property_city as string | null) ?? null,
      property_type: (data.property_type as string | null) ?? null,
      service_type: (data.service_type as string | null) ?? null,
      approx_monthly_rent: (data.approx_monthly_rent as number | null) ?? null,
      bedrooms: (data.bedrooms as number | null) ?? null,
      bathrooms: (data.bathrooms as number | null) ?? null,
      parking_spots: (data.parking_spots as number | null) ?? null,
      parking_type: (data.parking_type as string | null) ?? null,
      property_condition: (data.property_condition as string | null) ?? null,
      owner_action_items: ownerActionItems,
      rent_insights: rentInsights ?? [],
      rent_low: (data.rent_low as number | null) ?? null,
      rent_market: (data.rent_market as number | null) ?? null,
      rent_premium: (data.rent_premium as number | null) ?? null,
      comparables: Array.isArray(data.comparables) ? data.comparables : [],
      created_at: data.created_at as string,
      _raw: data,
    } as MarketCompData & { _raw: Record<string, unknown> };
  } catch {
    return null;
  }
}

// ── generateMetadata ──────────────────────────────────────────────────────────

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { token } = await params;
  const data = await getReportData(token);

  if (!data) {
    return { title: "Market Analysis Report | Prospera Properties" };
  }

  const address = [data.property_address, data.property_city]
    .filter(Boolean)
    .join(", ");

  return {
    title: `Market Analysis: ${address} | Prospera Properties`,
    description: `Rent comparable analysis for ${address}. Prepared by Prospera Properties.`,
    robots: { index: false, follow: false },
  };
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function MarketCompPage({ params }: PageProps) {
  const { token } = await params;
  const data = await getReportData(token);

  if (!data) notFound();
  const raw = data._raw;

  // Remember when the owner opens their report (not when we do), so the Landlords list can show it.
  if (!(await cookies()).get("admin_session")) {
    getSupabaseAdmin().from("onboarding_sessions").update({ report_viewed_at: new Date().toISOString() }).eq("token", token).then(() => {}, () => {});
  }

  // The simple page on top: everything built from real data, nothing guessed.
  let lat = raw.property_lat as number | null, lng = raw.property_lng as number | null;
  if ((lat == null || lng == null) && data.property_address) {
    const g = await geocode(data.property_address, data.property_city ?? "London").catch(() => null)
      ?? await fuzzyPlace(data.property_address, data.property_city).catch(() => null);
    if (g) {
      [lat, lng] = g;
      await getSupabaseAdmin().from("onboarding_sessions").update({ property_lat: lat, property_lng: lng }).eq("token", token);
    }
  }
  // Older analyses saved comps without a location: look them up once (for the map) and save.
  const comps = data.comparables as { address: string; latitude?: number; longitude?: number; km?: number | null; lat?: number | null; lng?: number | null }[];
  if (lat != null && lng != null && comps.length && comps.some((c) => c.latitude == null && c.km === undefined)) {
    const work = comps.map((c) => ({ ...c, lat: c.latitude ?? null, lng: c.longitude ?? null }));
    await placeComps({ lat, lng, address: data.property_address ?? "", city: data.property_city }, work).catch(() => null);
    const placed = work.map(({ lat: la, lng: ln, ...c }) => ({ ...c, latitude: la ?? undefined, longitude: ln ?? undefined, km: c.km ?? null }));
    data.comparables = placed as typeof data.comparables;
    await getSupabaseAdmin().from("onboarding_sessions").update({ comparables: placed }).eq("token", token);
  }

  const [facts, note] = await Promise.all([
    ownerFacts({ bedrooms: data.bedrooms, property_type: data.property_type }).catch(() => null),
    personalNote({
      token, owner_name: data.owner_name, property_address: data.property_address,
      call_notes: (raw.call_notes as string | null) ?? null, personal_note: (raw.personal_note as PersonalNote | null) ?? null,
      rent_market: data.rent_market, rent_low: data.rent_low, rent_premium: data.rent_premium,
      bedrooms: data.bedrooms, property_type: data.property_type,
    }).catch(() => null),
  ]);
  const simple: SimpleReportData = {
    token, owner_name: data.owner_name, address: data.property_address, city: data.property_city,
    bedrooms: data.bedrooms, bathrooms: data.bathrooms, property_type: data.property_type,
    rent: data.rent_market, rent_low: data.rent_low, rent_high: data.rent_premium,
    lat, lng, comps: data.comparables as SimpleReportData["comps"],
    home_features: (raw.home_features as SimpleReportData["home_features"]) ?? null,
    facts, note,
  };
  const { _raw, ...full } = data;
  void _raw;

  return (
    <>
      <SimpleReport data={simple} />
      <MoreDetails>
        <MarketCompReport data={full} />
      </MoreDetails>
    </>
  );
}
