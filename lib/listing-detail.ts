// Loads one listing for a detail page, and builds its FAQ from real fields.
// Shared by www /listings/[slug] and the renter site's /homes/[slug].
import { getSupabaseAdmin } from "@/lib/supabase";
import { publicProperty } from "@/lib/listing-format";
import { typicalRent } from "@/lib/market/typical-rent";
import { priceStandout, type PriceStandout } from "@/lib/standouts";
import { after } from "next/server";
import { needsNearby, refreshNearby } from "@/lib/nearby-store";

function db() {
  return getSupabaseAdmin();
}

/** Resolve a slug or legacy UUID → property row */
// Adds the "less than a typical London home" comparison, when the market scan supports one.
async function withPrice<T extends Record<string, unknown>>(p: T): Promise<T & { price_standout: PriceStandout | null }> {
  // Homes without "what's nearby" fill it in on their own, in the background (at most once a day).
  if (needsNearby(p)) { try { after(() => refreshNearby(String(p.id)).catch(() => {})); } catch { /* not in a request */ } }
  const typical = await typicalRent(p.city as string, p.bedrooms as number).catch(() => null);
  return { ...p, price_standout: priceStandout(p, typical) };
}

export async function resolveProperty(param: string) {
  // Try slug first (canonical)
  const { data: bySlug } = await db()
    .from("properties")
    .select("*")
    .eq("slug", param)
    .eq("status", "published")
    .maybeSingle();
  if (bySlug) return { property: await withPrice(publicProperty(bySlug)), isLegacyId: false };

  // Fall back to UUID (legacy /listings/[id] links — we'll 301 to slug)
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(param)) {
    const { data: byId } = await db()
      .from("properties")
      .select("*")
      .eq("id", param)
      .eq("status", "published")
      .maybeSingle();
    if (byId) return { property: await withPrice(publicProperty(byId)), isLegacyId: true };
  }

  return null;
}

// ── FAQ generator ──────────────────────────────────────────────────────────────
// Built from real property fields — no AI hallucination at render time.
export interface FaqItem {
  q: string;
  a: string;
}

export function buildFaqs(p: Record<string, unknown>): FaqItem[] {
  const faqs: FaqItem[] = [];
  const city = (p.city as string) || "London";
  const price = p.price as number | null;
  const beds = p.bedrooms as number | null;
  const baths = p.bathrooms as number | null;
  const availDate = p.available_date as string | null;

  {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
    const future = availDate && availDate.slice(0, 10) > today;
    const formatted = future ? new Date(`${availDate!.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : null;
    faqs.push({
      q: "When is this property available?",
      a: future ? `This property is available starting ${formatted}. Book a viewing to see it before then.` : `This property is available now. Book a viewing to see it.`,
    });
  }

  if (p.utilities_included) {
    const list = (p.utilities_list as string[] | null)?.join(", ");
    faqs.push({
      q: "Are utilities included in the rent?",
      a: list
        ? `Yes. The following utilities are included in the monthly rent: ${list}. Any utilities not listed are the tenant's responsibility.`
        : `Yes, utilities are included in the monthly rent of $${price?.toLocaleString()}/mo.`,
    });
  } else {
    faqs.push({
      q: "Are utilities included in the rent?",
      a: `Utilities are not included in the rent. Ask us at your viewing which ones you'd set up and pay for.`,
    });
  }

  faqs.push({
    q: "Is parking available?",
    a: p.parking
      ? `Yes, parking is included with this property. Details are confirmed at the viewing; contact us if you have specific requirements.`
      : `Parking is not included with this unit. Street parking may be available nearby. Contact us to discuss options.`,
  });

  if (p.pet_friendly) {
    const policy = typeof p.pet_policy === "string" ? p.pet_policy : null;
    faqs.push({
      q: "Are pets allowed?",
      a: policy || `Pets are welcome at this property. Please tell us about your pet (type and size) when you request a viewing.`,
    });
  } else {
    faqs.push({
      q: "Are pets allowed?",
      a: `This property does not permit pets. If you have questions about your specific situation, contact us directly at (519) 697-1227.`,
    });
  }

  faqs.push({
    q: "How do I apply for this property?",
    a: `Book a viewing through this page or call (519) 697-1227. If you'd like the home after seeing it, apply online with photo ID and proof of income. A person reviews every application.`,
  });

  const leaseTerm = p.lease_term as string | null;
  faqs.push({
    q: "What is the lease term?",
    a: leaseTerm
      ? `This property is offered on a ${leaseTerm} lease. After the initial term, the tenancy converts to month-to-month under Ontario's Residential Tenancies Act.`
      : `Standard 12-month lease. After the initial term, it converts to month-to-month. We're open to discussing lease length during the application process.`,
  });

  if (beds && baths) {
    faqs.push({
      q: `How many bedrooms and bathrooms does this property have?`,
      a: `This property has ${beds} bedroom${beds > 1 ? "s" : ""} and ${baths} bathroom${baths > 1 ? "s" : ""}${p.sqft ? `, with approximately ${(p.sqft as number).toLocaleString()} square feet of living space` : ""}. It is located in ${city}, Ontario, managed by Prospera Properties.`,
    });
  }

  return faqs;
}
