"use client";

import { BedDouble, Bath, Maximize, Home } from "lucide-react";
import BookViewingButton from "./BookViewingButton";
import ApplyButton from "./ApplyButton";
import type { PropertyRecord } from "./ListingPage";
import { availabilityLabel } from "@/lib/listing-format";
import { typeLabel } from "@/lib/listing-format";

interface Props {
  property: PropertyRecord;
}

// One honest line next to the rent number — never invent a claim the data
// doesn't support. Only speak when we actually know the utilities situation.
function rentClarityLine(property: PropertyRecord): string | null {
  if (property.utilities_included) return "Utilities included";
  const tenantUtils = property.utilities_tenant_paid ?? [];
  if (tenantUtils.length > 0) return "+ utilities";
  return null;
}

interface Chip {
  label: string;
  icon: string;
  style: "green" | "neutral" | "muted";
}

function buildChips(property: PropertyRecord): Chip[] {
  const chips: Chip[] = [];

  // Utilities — only show when included (don't lead with a negative)
  if (property.utilities_included) {
    const list = property.utilities_list;
    chips.push({
      label: list?.length ? `${list.join(", ")} Included` : "Utilities Included",
      icon: "✓",
      style: "green",
    });
  }

  if (property.parking)        chips.push({ label: "Parking Included",  icon: "✓", style: "green"   });
  if (property.pet_friendly)   chips.push({ label: "Pet Friendly",       icon: "✓", style: "green"   });

  const raw = property as Record<string, unknown>;
  if (raw.furnished)           chips.push({ label: "Furnished",          icon: "✓", style: "green"   });
  if (raw.storage)             chips.push({ label: "Storage Included",   icon: "✓", style: "green"   });
  if (raw.wheelchair_accessible) chips.push({ label: "Accessible",       icon: "✓", style: "neutral" });

  return chips;
}

const CHIP_STYLES: Record<Chip["style"], React.CSSProperties> = {
  green: {
    backgroundColor: "rgba(45,122,79,0.08)",
    border: "1px solid rgba(45,122,79,0.20)",
    color: "#2D7A4F",
  },
  neutral: {
    backgroundColor: "#F7F5F2",
    border: "1px solid #D8D2C8",
    color: "#444444",
  },
  muted: {
    backgroundColor: "#F7F5F2",
    border: "1px solid #D8D2C8",
    color: "#888888",
  },
};

interface StatItem {
  icon: typeof BedDouble;
  value: string;
  label: string;
}

export default function QuickSummary({ property }: Props) {
  const stats: StatItem[] = [
    property.bedrooms != null && {
      icon: BedDouble,
      value: String(property.bedrooms),
      label: property.bedrooms === 1 ? "Bed" : "Beds",
    },
    property.bathrooms != null && {
      icon: Bath,
      value: String(property.bathrooms),
      label: property.bathrooms === 1 ? "Bath" : "Baths",
    },
    property.sqft && {
      icon: Maximize,
      value: property.sqft.toLocaleString(),
      label: "sqft",
    },
    typeLabel(property.property_type) && {
      icon: Home,
      value: typeLabel(property.property_type)!,
      label: "",
    },
  ].filter(Boolean) as StatItem[];

  const chips = buildChips(property);
  const clarity = rentClarityLine(property);

  return (
    <section
      className="px-5 sm:px-8 pt-5 pb-6 sm:py-8"
      style={{ backgroundColor: "#FFFFFF", borderBottom: "1px solid #E8E4DE" }}
    >
      <div className="max-w-5xl mx-auto" style={{ fontFamily: "var(--font-dm-sans)" }}>

        {/* Available + type */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {property.available !== false && (
            <span className="px-3 py-1 rounded-full text-xs font-semibold"
              style={{ backgroundColor: "rgba(45,122,79,0.08)", color: "#2D7A4F", border: "1px solid rgba(45,122,79,0.2)" }}>
              {availabilityLabel(property.available_date, { year: true })}
            </span>
          )}
          <span className="text-xs font-medium" style={{ color: "#666666" }}>
            {[typeLabel(property.property_type), property.city].filter(Boolean).join(" · ")}
          </span>
        </div>

        <div className="sm:flex sm:items-end sm:justify-between sm:gap-8">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-4xl font-bold leading-tight mb-1" style={{ color: "#1F2F3A", fontFamily: "var(--font-cormorant)" }}>
              {property.title}
            </h1>
            <p className="text-sm mb-4" style={{ color: "#666666" }}>{property.address}, {property.city}, ON</p>

            {/* Rent */}
            <div className="flex items-baseline flex-wrap gap-x-2 mb-5 sm:mb-0">
              <p className="text-4xl sm:text-5xl font-bold leading-none" style={{ color: "#1F2F3A", fontFamily: "var(--font-cormorant)" }}>
                ${property.price.toLocaleString()}
              </p>
              <span className="text-base" style={{ color: "#888888" }}>/mo</span>
              {clarity && <span className="text-sm font-semibold" style={{ color: "#444444" }}>· {clarity}</span>}
            </div>
          </div>

          {/* Phones use the bar pinned to the bottom of the screen instead */}
          {property.available !== false && (
            <div className="hidden sm:flex gap-3 shrink-0">
              <BookViewingButton property={property} variant="primary" label="Book a Viewing" />
              <ApplyButton property={property} variant="outline" label="Apply Now" />
            </div>
          )}
        </div>

        {/* Beds, baths, size: big tiles, easy to read at a glance */}
        {stats.length > 0 && (
          <div className="grid gap-2 sm:gap-3 mt-1 sm:mt-6 mb-4" style={{ gridTemplateColumns: `repeat(${Math.min(stats.length, 4)}, minmax(0, 1fr))` }}>
            {stats.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={i} className="rounded-xl px-2 py-3 text-center" style={{ backgroundColor: "#F7F5F2", border: "1px solid #EEEAE4" }}>
                  <Icon size={18} strokeWidth={1.75} className="mx-auto mb-1" style={{ color: "#888888" }} />
                  <p className="text-base font-bold leading-tight truncate" style={{ color: "#1F2F3A" }}>{s.value}</p>
                  {s.label && <p className="text-xs" style={{ color: "#666666" }}>{s.label}</p>}
                </div>
              );
            })}
          </div>
        )}

        {chips.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <span key={chip.label} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold"
                style={CHIP_STYLES[chip.style]}>
                <span className="text-xs font-bold">{chip.icon}</span>
                {chip.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
