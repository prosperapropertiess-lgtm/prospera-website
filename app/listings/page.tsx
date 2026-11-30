"use client";
import { useState, useEffect } from "react";
import { availabilityLabel } from "@/lib/listing-format";
import Image from "next/image";
import Link from "next/link";
import FadeIn from "@/components/animations/FadeIn";
import { CalendarCheck, MessageCircle, FileCheck2, Gift, Smartphone } from "lucide-react";

interface Property {
  id: string;
  slug?: string | null;
  title: string;
  address: string;
  city: string;
  price: number;
  bedrooms: number;
  bathrooms: number;
  sqft: number | null;
  description: string;
  pet_friendly: boolean;
  parking: boolean;
  available: boolean;
  utilities_included: boolean;
  utilities_list: string[] | null;
  images: string[] | null;
  property_type: string | null;
  available_date: string | null;
  status: string;
  _rented?: boolean;
}

// What renters get with us. Ebin's own promises, keep them true.
const PERKS = [
  { icon: CalendarCheck, text: "See the home within 24 hours" },
  { icon: MessageCircle, text: "Hear back from us in 5 minutes" },
  { icon: FileCheck2,    text: "Applications processed in 24 hours" },
  { icon: Smartphone,    text: "Apply fully online" },
  { icon: Gift,          text: "A move-in incentive with every lease" },
];

function propertyHref(p: Property) {
  return `/listings/${p.slug || p.id}`;
}

function getImage(p: Property) {
  return p.images?.[0] ?? null;
}

export default function ListingsPage() {
  const [available, setAvailable] = useState<Property[]>([]);
  const [rented,    setRented]    = useState<Property[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/listings", { signal: ctrl.signal })
      .then(r => r.json())
      .then(data => {
        setAvailable(data.available || []);
        setRented(data.rented || []);
        setLoading(false);
      })
      .catch(err => {
        if (err.name === "AbortError") return;
        setError(true);
        setLoading(false);
      });
    return () => ctrl.abort();
  }, []);

  return (
    <div style={{ backgroundColor: "#F7F5F2" }}>

      {/* Hero: why rent with us */}
      <section className="pt-20 sm:pt-28 pb-6 sm:pb-12 px-4 sm:px-8" style={{ backgroundColor: "#1F2F3A" }}>
        <div className="max-w-5xl mx-auto">
          <h1 className="text-2xl sm:text-4xl font-bold leading-tight mb-1" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>
            Homes for rent
          </h1>
          <p className="text-sm sm:text-base mb-5" style={{ color: "rgba(250,248,245,0.7)", fontFamily: "var(--font-dm-sans)" }}>
            London · St. Thomas · Strathroy{!loading && available.length > 0 ? ` · ${available.length} available now` : ""}
          </p>
          <ul className="grid grid-cols-2 lg:grid-cols-5 gap-2" style={{ fontFamily: "var(--font-dm-sans)" }}>
            {PERKS.map(({ icon: Icon, text }, i) => (
              <li key={text}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 ${i === PERKS.length - 1 ? "col-span-2 lg:col-span-1" : ""}`}
                style={{ backgroundColor: "rgba(250,248,245,0.07)", border: "1px solid rgba(250,248,245,0.12)" }}>
                <Icon size={18} strokeWidth={2} className="shrink-0" style={{ color: "#FAF8F5" }} />
                <span className="text-[13px] sm:text-sm font-semibold leading-snug" style={{ color: "#FAF8F5" }}>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Homes */}
      <section className="py-5 sm:py-12 px-4 sm:px-8 min-h-[40vh]" style={{ backgroundColor: "#F7F5F2" }}>
        <div className="max-w-5xl mx-auto">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-36 sm:h-80 bg-white rounded-xl animate-pulse" style={{ border: "1px solid #D8D2C8" }} />
              ))}
            </div>
          ) : error || available.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-2xl font-bold mb-3" style={{ color: "#1F2F3A", fontFamily: "var(--font-cormorant)" }}>
                Every home is rented right now.
              </p>
              <p className="text-base max-w-sm mx-auto mb-7" style={{ color: "#666666", fontFamily: "var(--font-dm-sans)" }}>
                Tell us what you&apos;re looking for and you&apos;ll hear from us first when something opens up.
              </p>
              <Link href="/tenants#find-your-place"
                className="inline-block px-8 py-4 text-sm font-semibold rounded-xl hover:opacity-80 transition-opacity"
                style={{ backgroundColor: "#8B2030", color: "#FAF8F5", fontFamily: "var(--font-dm-sans)" }}>
                Get notified
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {available.map((p) => (
                <article key={p.id} className="relative bg-white rounded-xl overflow-hidden flex sm:flex-col transition-shadow hover:shadow-lg"
                  style={{ border: "1px solid #E3DED6", boxShadow: "0 1px 4px rgba(0,0,0,0.04)", fontFamily: "var(--font-dm-sans)" }}>
                  {/* Photo */}
                  <div className="relative w-[40%] sm:w-full shrink-0 min-h-[9rem] sm:h-52 bg-[#E8E3DC]">
                    {getImage(p) ? (
                      <Image src={getImage(p)!} alt={`${p.bedrooms}-bedroom ${p.property_type ?? "rental"} in ${p.city}, Ontario`}
                        fill className="object-cover" sizes="(max-width: 640px) 40vw, (max-width: 1024px) 50vw, 33vw" />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center px-2 text-center">
                        <p className="text-xs" style={{ color: "#999999" }}>Photos soon</p>
                      </div>
                    )}
                    {p.utilities_included && (
                      <span className="absolute top-2 left-2 text-[11px] px-2 py-0.5 rounded-full font-semibold"
                        style={{ backgroundColor: "rgba(255,255,255,0.94)", color: "#1F2F3A" }}>
                        Utilities incl.
                      </span>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 p-3 sm:p-5 flex flex-col">
                    <p className="text-xl sm:text-2xl font-bold leading-none mb-1" style={{ color: "#1F2F3A" }}>
                      ${p.price.toLocaleString()}<span className="text-sm font-normal" style={{ color: "#888888" }}>/mo</span>
                    </p>
                    <p className="text-sm font-semibold" style={{ color: "#333333" }}>
                      {p.bedrooms} bed · {p.bathrooms} bath{p.parking ? " · Parking" : ""}
                    </p>
                    {/* The address is the link, stretched over the whole card */}
                    <Link href={propertyHref(p)} className="text-sm truncate after:absolute after:inset-0" style={{ color: "#666666" }}>
                      {p.address}, {p.city}
                    </Link>
                    <p className="text-xs font-semibold mt-1" style={{ color: "#2D7A4F" }}>{availabilityLabel(p.available_date)}</p>
                    <a href={`/view?home=${p.id}`}
                      className="relative z-10 mt-auto pt-2 sm:pt-4 self-start text-sm font-bold underline underline-offset-4"
                      style={{ color: "#8B2030" }}>
                      Book a viewing →
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recently Rented */}
      {!loading && rented.length > 0 && (
        <section className="py-16 px-6 border-t" style={{ backgroundColor: "#FFFFFF", borderColor: "#D8D2C8" }}>
          <div className="max-w-6xl mx-auto">
            <FadeIn>
              <p className="text-xs font-semibold uppercase tracking-widest text-center mb-3" style={{ color: "#999999", fontFamily: "var(--font-dm-sans)" }}>
                Recently Rented
              </p>
              <h2 className="text-3xl font-light text-center mb-2" style={{ color: "#1F2F3A", fontFamily: "var(--font-cormorant)" }}>
                These homes found tenants quickly.
              </h2>
              <p className="text-sm text-center mb-10" style={{ color: "#666666", fontFamily: "var(--font-dm-sans)" }}>
                High-demand properties in your area. New listings added regularly.
              </p>
            </FadeIn>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
              {rented.map((p) => (
                <div key={p.id} className="relative rounded-2xl overflow-hidden" style={{ border: "1px solid #D8D2C8" }}>
                  <div className="relative h-48 overflow-hidden bg-[#E8E3DC]">
                    {getImage(p) && (
                      <Image
                        src={getImage(p)!}
                        alt={`${p.bedrooms}-bed rental in ${p.city}`}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 33vw"
                      />
                    )}
                    <div className="absolute inset-0" style={{ backgroundColor: "rgba(31,47,58,0.5)" }} />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full" style={{ backgroundColor: "#FAF8F5", color: "#1F2F3A", fontFamily: "var(--font-dm-sans)" }}>
                        Rented
                      </span>
                    </div>
                  </div>
                  <div className="p-5 bg-white">
                    <p className="text-sm font-semibold mb-0.5 truncate" style={{ color: "#1F2F3A", fontFamily: "var(--font-dm-sans)" }}>
                      {p.address}, {p.city}
                    </p>
                    <p className="text-xs" style={{ color: "#888888", fontFamily: "var(--font-dm-sans)" }}>
                      {p.bedrooms} Bed · {p.bathrooms} Bath{p.sqft ? ` · ${p.sqft.toLocaleString()} sqft` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Bottom CTA */}
      <section className="py-16 px-6 text-center" style={{ backgroundColor: "#1F2F3A" }}>
        <FadeIn>
          <p className="text-3xl font-light mb-3" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>
            Don&apos;t see what you&apos;re looking for?
          </p>
          <p className="text-sm mb-8" style={{ color: "rgba(250,248,245,0.75)", fontFamily: "var(--font-dm-sans)" }}>
            New listings are added regularly. Tell us what you need and we&apos;ll reach out when something matches.
          </p>
          <Link
            href="/tenants#find-your-place"
            className="inline-block px-8 py-3 text-xs font-semibold uppercase tracking-widest rounded hover:opacity-80 transition-opacity"
            style={{ backgroundColor: "#8B2030", color: "#FAF8F5", fontFamily: "var(--font-dm-sans)" }}
          >
            Get Notified
          </Link>
        </FadeIn>
      </section>

    </div>
  );
}
