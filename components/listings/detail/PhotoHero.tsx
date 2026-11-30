"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X, Grid2x2 } from "lucide-react";
import type { PropertyRecord } from "./ListingPage";
import { typeLabel } from "@/lib/listing-format";

interface Photo { url: string; label?: string }

function photosOf(p: PropertyRecord): Photo[] {
  if (p.photo_labels?.length) return p.photo_labels.map((x) => ({ url: x.url, label: x.label }));
  return (p.images ?? []).map((url) => ({ url }));
}

function altFor(p: PropertyRecord, i: number, label?: string) {
  const beds = p.bedrooms ? `${p.bedrooms}-bedroom ` : "";
  const type = (typeLabel(p.property_type) ?? "rental").toLowerCase();
  return `${label ? `${label}, ` : ""}${beds}${type} for rent in ${p.city || "London"}, Ontario, photo ${i + 1}`;
}

// Swipe through photos right at the top. Tap "All photos" for a full-screen scroll of every photo.
export default function PhotoHero({ property, backHref = "/listings" }: { property: PropertyRecord; backHref?: string }) {
  const photos = photosOf(property);
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [all, setAll] = useState(false);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = all ? "hidden" : "";
    if (!all) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setAll(false); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [all]);

  const go = (i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const n = (i + photos.length) % photos.length;
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };

  const roundBtn = "flex items-center justify-center rounded-full";
  const glass: React.CSSProperties = { backgroundColor: "rgba(255,255,255,0.92)", boxShadow: "0 1px 4px rgba(0,0,0,0.18)" };

  return (
    <section className="pt-16 sm:pt-20 sm:px-8" style={{ backgroundColor: "#F7F5F2" }}>
      <div className="relative max-w-5xl mx-auto sm:mt-4">
        {photos.length > 0 ? (
          <div ref={trackRef}
            className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide sm:rounded-2xl"
            style={{ scrollbarWidth: "none" }}>
            {photos.map((ph, i) => (
              <button key={ph.url + i} type="button" onClick={() => setAll(true)}
                className="relative shrink-0 w-full snap-center h-[72vw] max-h-[560px] sm:h-[520px] bg-[#E8E3DC]"
                aria-label={`Open all photos (photo ${i + 1})`}>
                <Image src={ph.url} alt={altFor(property, i, ph.label)} fill priority={i === 0}
                  loading={i === 0 ? undefined : "lazy"} sizes="(max-width: 1024px) 100vw, 1024px" className="object-cover" />
              </button>
            ))}
          </div>
        ) : (
          <div className="h-[48vw] max-h-[360px] flex items-center justify-center sm:rounded-2xl" style={{ backgroundColor: "#1F2F3A" }}>
            <p className="text-sm" style={{ color: "rgba(250,248,245,0.6)" }}>Photos coming soon</p>
          </div>
        )}

        {/* Back */}
        <Link href={backHref} aria-label="Back to all homes" className={`${roundBtn} absolute top-3 left-3 w-10 h-10`} style={glass}>
          <ChevronLeft size={20} color="#1F2F3A" />
        </Link>

        {photos.length > 1 && (
          <>
            {/* Desktop arrows */}
            <button type="button" onClick={() => go(index - 1)} aria-label="Previous photo"
              className={`${roundBtn} hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11`} style={glass}>
              <ChevronLeft size={20} color="#1F2F3A" />
            </button>
            <button type="button" onClick={() => go(index + 1)} aria-label="Next photo"
              className={`${roundBtn} hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11`} style={glass}>
              <ChevronRight size={20} color="#1F2F3A" />
            </button>

            <button type="button" onClick={() => setAll(true)}
              className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold"
              style={{ ...glass, color: "#1F2F3A" }}>
              <Grid2x2 size={15} /> All {photos.length} photos
            </button>
            <span className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full text-sm font-semibold"
              style={{ backgroundColor: "rgba(31,47,58,0.75)", color: "#FAF8F5" }}>
              {Math.min(index + 1, photos.length)} / {photos.length}
            </span>
          </>
        )}
      </div>

      {/* All photos: one long scroll, easiest way to look through a home on a phone */}
      {all && (
        <div className="fixed inset-0 z-[200] overflow-y-auto" style={{ backgroundColor: "#111" }} role="dialog" aria-modal="true" aria-label="All photos">
          <div className="sticky top-0 z-10 flex items-center justify-between px-4 h-14" style={{ backgroundColor: "rgba(17,17,17,0.92)" }}>
            <span className="text-sm font-semibold" style={{ color: "#FAF8F5" }}>{photos.length} photos</span>
            <button type="button" onClick={() => setAll(false)} aria-label="Close photos"
              className={`${roundBtn} w-10 h-10`} style={{ backgroundColor: "rgba(255,255,255,0.14)" }}>
              <X size={20} color="#FAF8F5" />
            </button>
          </div>
          <div className="max-w-4xl mx-auto pb-10 space-y-2 sm:space-y-4 sm:px-6">
            {photos.map((ph, i) => (
              <figure key={ph.url + i}>
                <Image src={ph.url} alt={altFor(property, i, ph.label)} width={1600} height={1200}
                  sizes="(max-width: 896px) 100vw, 896px" className="w-full h-auto" loading="lazy" />
                {ph.label && <figcaption className="px-4 sm:px-0 pt-2 text-sm" style={{ color: "rgba(250,248,245,0.7)" }}>{ph.label}</figcaption>}
              </figure>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
