"use client";

import QuickSummary from "./QuickSummary";
import PropertyHighlights from "./PropertyHighlights";
import DetailedFeatures from "./DetailedFeatures";
import CostsBreakdown from "./CostsBreakdown";
import SocialProof from "./SocialProof";
import PoliciesSection from "./PoliciesSection";
import ApplicationProcess from "./ApplicationProcess";
import LocationMap from "./LocationMap";
import StickyCTA from "./StickyCTA";
import BookViewingButton from "./BookViewingButton";
import ApplyButton from "./ApplyButton";
import ViewTracker from "./ViewTracker";
import FaqSection from "./FaqSection";
import RentedBanner from "./RentedBanner";
import PhotoHero from "./PhotoHero";
import type { FaqItem } from "@/lib/listing-detail";

export interface PropertyRecord extends Record<string, unknown> {
  id: string;
  title: string;
  address: string;
  city: string;
  price: number;
  bedrooms: number;
  bathrooms: number;
  sqft?: number | null;
  property_type?: string | null;
  available_date?: string | null;
  available?: boolean;
  pet_friendly?: boolean;
  buildium_link?: string | null;
  images?: string[] | null;
  photo_labels?: Array<{ label: string; url: string }> | null;
  ai_life_intro?: string | null;
  ai_highlights?: string[] | null;
  price_standout?: import("@/lib/standouts").PriceStandout | null;
  life_simulation?: Record<string, string> | null;
  neighbourhood_data?: Record<string, unknown> | null;
  neighbourhood_vibe?: string | null;
  bus_routes?: Array<Record<string, unknown>> | null;
  transparency?: Record<string, string> | null;
  deposit?: number | null;
  utilities_included?: boolean;
  utilities_list?: string[] | null;
  utilities_tenant_paid?: Array<{ name: string; avg_cost?: number }> | null;
  pet_policy?: string | Record<string, unknown> | null;
  smoking_allowed?: boolean | null;
  quiet_hours?: string | null;
  max_occupants?: number | null;
  guest_policy?: string | null;
  lease_term?: string | null;
  walk_score?: number | null;
  transit_score?: number | null;
  bike_score?: number | null;
  parking?: boolean;
  inquiry_count?: number | null;
  virtual_tour_url?: string | null;
  agent_id?: string | null;
}

interface ListingPageProps {
  property: PropertyRecord;
  faqs?: FaqItem[];
  /** Where "back" and "see other homes" go. The renter site passes "/homes". */
  homesHref?: string;
  /** Renter site: the official district this home is in, linked to its neighbourhood page. */
  neighbourhood?: { name: string; href: string } | null;
}

export default function ListingPage({ property, faqs, homesHref = "/listings", neighbourhood = null }: ListingPageProps) {
  const isRented = property.available === false;

  return (
    <div style={{ backgroundColor: "#F7F5F2" }} className={`min-h-screen ${isRented ? "" : "pb-24 sm:pb-0"}`}>
      <ViewTracker propertyId={property.id} />

      {/* 1. Photos first: swipe through them right away */}
      <PhotoHero property={property} backHref={homesHref} />

      {/* 2. Rented banner — captures rental alert leads on rented properties */}
      {isRented && <RentedBanner property={property} />}

      {/* 3. Price, CTA, quick stats — straight after the hero so it's on the first screen */}
      <QuickSummary property={property} />

      {/* 5. Inquiry count + virtual tour if available */}
      <SocialProof property={property} />

      {/* 6. What makes it stand out: real facts + price vs the London market (hides itself if too few) */}
      <PropertyHighlights property={property} />

      {/* Where it is: what's nearby + map. A selling point, so it sits high on the page. */}
      <LocationMap property={property} />
      {neighbourhood && (
        <div className="px-5 sm:px-8 pb-10" style={{ backgroundColor: "#F7F5F2" }}>
          <a href={neighbourhood.href} className="max-w-4xl mx-auto flex items-center justify-between gap-4 rounded-xl bg-white px-5 py-4" style={{ boxShadow: "0 0 0 1px #D8D2C8" }}>
            <span>
              <span className="block text-xs font-semibold uppercase tracking-widest" style={{ color: "#666666" }}>Explore this neighbourhood</span>
              <span className="block text-lg font-bold" style={{ color: "#1F2F3A" }}>{neighbourhood.name}: typical rent, parks, groceries and travel times</span>
            </span>
            <span aria-hidden="true" style={{ color: "#1F2F3A" }}>→</span>
          </a>
        </div>
      )}

      {/* 7. What's included checklist */}
      <DetailedFeatures property={property} />

      {/* 8. Cost breakdown — rent, deposit, utilities */}
      <CostsBreakdown property={property} />

      {/* 9. Pet, smoking, guest policies */}
      <PoliciesSection property={property} />


      {/* 10. Application process — only for available properties */}
      {!isRented && <ApplicationProcess />}

      {/* 11. FAQ — SEO value + renter confidence */}
      {faqs && faqs.length > 0 && <FaqSection faqs={faqs} />}

      {/* 13. Bottom CTA */}
      <div className="py-10 sm:py-14 px-5 sm:px-8 text-center" style={{ backgroundColor: "#F7F5F2", borderTop: "1px solid #D8D2C8" }}>
        <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#999999", fontFamily: "var(--font-dm-sans)" }}>
          {isRented ? "Similar Properties Available" : "Ready to Move Forward?"}
        </p>
        <h2 className="text-2xl sm:text-3xl font-bold mb-2" style={{ color: "#1F2F3A", fontFamily: "var(--font-dm-sans)" }}>
          {property.address}, {property.city}
        </h2>
        <p className="text-sm mb-7" style={{ color: "#666666", fontFamily: "var(--font-dm-sans)" }}>
          {isRented
            ? "This property has been rented. New listings are added regularly."
            : `$${property.price.toLocaleString()}/mo`}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          {isRented ? (
            <a
              href={homesHref}
              className="px-8 py-4 text-xs font-semibold uppercase tracking-widest rounded transition-opacity hover:opacity-80"
              style={{ backgroundColor: "#8B2030", color: "#FAF8F5", fontFamily: "var(--font-dm-sans)" }}
            >
              See Available Properties
            </a>
          ) : (
            <>
              <BookViewingButton property={property} variant="primary" label="Book a Viewing" />
              <ApplyButton property={property} variant="outline" label="Apply Now" />
              <a
                href="tel:5196971227"
                className="px-7 py-4 text-xs font-semibold uppercase tracking-widest rounded transition-opacity hover:opacity-70"
                style={{ border: "1px solid #D8D2C8", color: "#666666", fontFamily: "var(--font-dm-sans)" }}
              >
                (519) 697-1227
              </a>
            </>
          )}
        </div>
      </div>

      {/* Sticky bar */}
      {!isRented && <StickyCTA property={property} />}
    </div>
  );
}
