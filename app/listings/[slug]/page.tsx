import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSupabaseAdmin } from "@/lib/supabase";
import ListingPage from "@/components/listings/detail/ListingPage";
import JsonLd from "@/components/seo/JsonLd";
import { typeLabel } from "@/lib/listing-format";
import { resolveProperty, buildFaqs } from "@/lib/listing-detail";
export type { FaqItem } from "@/lib/listing-detail";

// ISR — revalidate every 10 minutes so edits propagate without per-request overhead
export const revalidate = 600;

interface Props {
  params: Promise<{ slug: string }>;
}

function buildMetaTitle(p: Record<string, unknown>): string {
  const beds = p.bedrooms ? `${p.bedrooms}-Bedroom ` : "";
  const t = typeLabel(p.property_type as string | null);
  const type = t ? `${t} ` : "Home ";
  const status = p.available === false ? "Recently Rented" : "for Rent";
  const city = (p.city as string) || "London";
  return `${beds}${type}${status} in ${city}, Ontario | Prospera Properties`;
}

function buildMetaDescription(p: Record<string, unknown>): string {
  const city = (p.city as string) || "London";
  const price = p.price as number | null;
  const beds = p.bedrooms as number | null;
  const baths = p.bathrooms as number | null;

  if (p.available === false) {
    return `This ${beds || ""}bd/${baths || ""}ba unit in ${city}, ON has been rented. Join our rental alerts to be first to know about similar properties from Prospera Properties.`;
  }

  // Prefer the real, hyperlocal description — it names the actual
  // neighbourhood, nearby landmarks, specific features. Every listing
  // was getting the exact same generic sentence here regardless of what
  // made it distinct, which wastes the one differentiating SEO signal a
  // property page actually has across a city with 10+ listings.
  const desc = (p.description as string | null)?.trim();
  if (desc) {
    const sentences = desc.split(/(?<=[.!?])\s+/).filter(Boolean);
    let snippet = "";
    for (const s of sentences) {
      const candidate = (snippet + " " + s).trim();
      if (candidate.length > 155) break;
      snippet = candidate;
    }
    if (snippet.length >= 60) return snippet.slice(0, 160);
  }

  const intro = (p.ai_life_intro as string | null)?.split(/[.\n]/)[0]?.trim();
  if (intro && intro.length >= 60 && intro.length <= 140) return intro + ".";

  const sqft = p.sqft ? ` · ${(p.sqft as number).toLocaleString()} sqft` : "";
  return `${beds || ""}bd/${baths || ""}ba rental${sqft} in ${city}, Ontario at $${price?.toLocaleString() || "—"}/mo. Professional management. Fast responses. Apply with Prospera Properties.`.slice(0, 160);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await resolveProperty(slug);
  if (!result) return {};

  const { property: p } = result;
  const title = buildMetaTitle(p);
  const description = buildMetaDescription(p);
  const canonicalSlug = (p.slug as string) || slug;
  const canonicalUrl = `https://www.prosperaproperties.co/listings/${canonicalSlug}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      type: "website",
      url: canonicalUrl,
      siteName: "Prospera Properties",
      images: (p.images as string[] | null)?.[0]
        ? [{ url: (p.images as string[])[0], width: 1200, height: 630, alt: title }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: (p.images as string[] | null)?.[0] ? [(p.images as string[])[0]] : undefined,
    },
  };
}

export default async function PropertyDetailPage({ params }: Props) {
  const { slug } = await params;
  const result = await resolveProperty(slug);
  if (!result) notFound();

  const { property, isLegacyId } = result;

  // 301 legacy UUID → canonical slug
  if (isLegacyId && property.slug) {
    redirect(`/listings/${property.slug as string}`);
  }

  const canonicalUrl = `https://www.prosperaproperties.co/listings/${(property.slug as string) || slug}`;
  const metaTitle = buildMetaTitle(property);
  const metaDesc = buildMetaDescription(property);

  // ── Structured data ────────────────────────────────────────────────────────
  const propertySchema = {
    "@context": "https://schema.org",
    "@type": property.property_type === "house" ? "House"
      : property.property_type === "townhouse" ? "Townhouse"
      : "Apartment",
    name: metaTitle,
    description: metaDesc,
    url: canonicalUrl,
    address: {
      "@type": "PostalAddress",
      streetAddress: property.address,
      addressLocality: property.city,
      addressRegion: "ON",
      addressCountry: "CA",
    },
    numberOfBedrooms: property.bedrooms,
    numberOfBathroomsTotal: property.bathrooms,
    petsAllowed: property.pet_friendly ?? false,
    floorSize: property.sqft
      ? { "@type": "QuantitativeValue", value: property.sqft, unitCode: "FTK" }
      : undefined,
    image: (property.images as string[] | null)?.[0]
      ? {
          "@type": "ImageObject",
          url: (property.images as string[])[0],
          caption: metaTitle,
        }
      : undefined,
    offers: {
      "@type": "Offer",
      price: property.price,
      priceCurrency: "CAD",
      availability: property.available !== false
        ? "https://schema.org/InStock"
        : "https://schema.org/SoldOut",
      availabilityStarts: property.available_date || undefined,
    },
    geo: property.latitude && property.longitude
      ? { "@type": "GeoCoordinates", latitude: property.latitude, longitude: property.longitude }
      : undefined,
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://www.prosperaproperties.co" },
      { "@type": "ListItem", position: 2, name: "Rentals in London, Ontario", item: "https://www.prosperaproperties.co/listings" },
      { "@type": "ListItem", position: 3, name: metaTitle, item: canonicalUrl },
    ],
  };

  const faqs = buildFaqs(property);
  const faqSchema = faqs.length > 0
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      }
    : null;

  return (
    <>
      <JsonLd data={propertySchema} />
      <JsonLd data={breadcrumbSchema} />
      {faqSchema && <JsonLd data={faqSchema} />}
      <ListingPage key={property.id as string} property={property} faqs={faqs} />
    </>
  );
}

