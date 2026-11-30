import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ListingPage from "@/components/listings/detail/ListingPage";
import { resolveProperty, buildFaqs } from "@/lib/listing-detail";

// One home on the renter site. Same listing record and page as www /listings/[slug];
// the www page stays the canonical one for search engines.
export const revalidate = 600;

interface Props { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = await resolveProperty(slug);
  if (!r) return {};
  const p = r.property as Record<string, unknown>;
  const title = `${p.bedrooms ? `${p.bedrooms}-bedroom ` : ""}home for rent at ${p.address}, ${p.city}`;
  return {
    title: { absolute: `${title} | Prospera for Renters` },
    description: `$${Number(p.price).toLocaleString()}/mo base rent. See photos, what's included and request a viewing.`,
    alternates: { canonical: `https://www.prosperaproperties.co/listings/${(p.slug as string) || slug}` },
    openGraph: { images: (p.images as string[] | null)?.[0] ? [(p.images as string[])[0]] : undefined },
  };
}

export default async function RenterHomePage({ params }: Props) {
  const { slug } = await params;
  const r = await resolveProperty(slug);
  if (!r) notFound();
  return <ListingPage key={r.property.id as string} property={r.property} faqs={buildFaqs(r.property)} homesHref="/homes" />;
}
