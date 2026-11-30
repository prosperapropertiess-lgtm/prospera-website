"use client";

import { useEffect, useRef, useState } from "react";
import type { PropertyRecord } from "./ListingPage";
import BookViewingButton from "./BookViewingButton";
import ApplyButton from "./ApplyButton";

interface Props {
  property: PropertyRecord;
}

export default function StickyCTA({ property }: Props) {
  const [visible, setVisible] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(!entry.isIntersecting);
      },
      { threshold: 0, rootMargin: "0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      {/* Sentinel placed right after the hero */}
      <div ref={sentinelRef} className="absolute top-[90vh] left-0 w-px h-px pointer-events-none" aria-hidden />

      {/* Phones: always on screen, so booking is one tap from anywhere on the page */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 px-4 pt-3"
        style={{ backgroundColor: "#FFFFFF", borderTop: "1px solid #E8E4DE", boxShadow: "0 -4px 20px rgba(0,0,0,0.08)", paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)", fontFamily: "var(--font-dm-sans)" }}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="leading-none">
              <span className="text-xl font-bold" style={{ color: "#1F2F3A" }}>${property.price.toLocaleString()}</span>
              <span className="text-sm ml-0.5" style={{ color: "#888888" }}>/mo</span>
            </p>
            <ApplyButton property={property} variant="outline" label="or apply now"
              className="!p-0 !border-0 !normal-case !tracking-normal !text-sm !font-semibold underline underline-offset-2 mt-1" />
          </div>
          <BookViewingButton property={property} variant="primary" label="Book a viewing"
            className="!px-6 !py-3.5 !text-sm !normal-case !tracking-normal !font-bold !rounded-xl shrink-0" />
        </div>
      </div>

      <div
        className={[
          "hidden sm:block fixed bottom-0 left-0 right-0 z-40 px-8 py-4",
          "transition-all duration-300 ease-out",
          visible ? "translate-y-0 opacity-100" : "translate-y-full opacity-0 pointer-events-none",
        ].join(" ")}
        style={{ backgroundColor: "#1F2F3A", boxShadow: "0 -2px 16px rgba(0,0,0,0.18)" }}
      >
        <div className="max-w-5xl mx-auto">
          {/* Desktop layout */}
          <div className="hidden sm:flex items-center justify-between gap-4">
            <div>
              <span className="text-2xl font-bold" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>
                ${property.price.toLocaleString()}
              </span>
              <span className="text-sm ml-1" style={{ color: "rgba(250,248,245,0.5)" }}>/mo</span>
              <p className="text-xs mt-0.5" style={{ color: "rgba(250,248,245,0.45)" }}>
                {property.bedrooms} bed · {property.bathrooms} bath
                {property.city ? ` · ${property.city}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <BookViewingButton property={property} variant="primary" label="Book a Viewing" />
              <ApplyButton property={property} variant="outline-light" label="Apply Now" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
