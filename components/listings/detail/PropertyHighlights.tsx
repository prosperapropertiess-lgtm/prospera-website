"use client";

import type { PropertyRecord } from "./ListingPage";
import { buildStandouts, type PriceStandout } from "@/lib/standouts";

// What sets this home apart. Every card comes from a saved fact about the home,
// and the price card from our London market scan. No AI text, nothing made up.
export default function PropertyHighlights({ property }: { property: PropertyRecord }) {
  const price = (property.price_standout ?? null) as PriceStandout | null;
  const cards = buildStandouts(property).slice(0, price ? 4 : 6);
  if (cards.length + (price ? 1 : 0) < 2) return null;

  const scanned = price ? new Date(`${price.scannedOn}T12:00:00`).toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" }) : "";
  const bedLabel = price ? (price.bedrooms === 0 ? "studio" : `${price.bedrooms}-bedroom`) : "";

  return (
    <section className="py-10 md:py-16 px-5 sm:px-8" style={{ backgroundColor: "#F7F5F2" }}>
      <div className="max-w-4xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-widest text-center mb-3" style={{ color: "#999999", fontFamily: "var(--font-dm-sans)" }}>
          Why this home
        </p>
        <h2 className="text-3xl sm:text-5xl font-bold text-center mb-8 md:mb-12 leading-tight" style={{ color: "#1F2F3A", fontFamily: "var(--font-dm-sans)" }}>
          What makes it stand out
        </h2>

        {price && (
          <div className="rounded-2xl p-6 sm:p-8 mb-4 sm:mb-5 flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-8" style={{ backgroundColor: "#1F2F3A" }}>
            <div className="shrink-0">
              <p className="text-5xl sm:text-6xl font-bold leading-none" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)", fontVariantNumeric: "tabular-nums" }}>
                ${price.saving.toLocaleString()} less
              </p>
              <p className="text-lg font-semibold mt-2" style={{ color: "#FAF8F5" }}>a month than a typical {bedLabel} in London</p>
            </div>
            <p className="text-sm sm:text-base sm:pb-1" style={{ color: "rgba(250,248,245,0.7)" }}>
              Typical asking rent is ${price.typical.toLocaleString()} a month. That&apos;s the middle price of {price.count} {bedLabel} homes for rent in London that we tracked on {scanned}.
            </p>
          </div>
        )}

        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5">
          {cards.map((c) => (
            <li key={c.key} className="bg-white rounded-2xl px-5 py-5 sm:p-7 flex gap-4 items-start" style={{ border: "1px solid #D8D2C8", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
              <span className="mt-1 w-6 h-6 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: "#1F2F3A" }} aria-hidden>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="#FAF8F5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              <div>
                <p className="text-xl font-bold leading-snug" style={{ color: "#1F2F3A", fontFamily: "var(--font-dm-sans)" }}>{c.headline}</p>
                <p className="text-base mt-1" style={{ color: "#333333", fontFamily: "var(--font-dm-sans)" }}>{c.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
