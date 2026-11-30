import Image from "next/image";
import { availabilityLabel } from "@/lib/listing-format";
import { getSupabaseAdmin } from "@/lib/supabase";

export const MAIN_SITE = "https://www.prosperaproperties.co";
export const PHONE = "(519) 697-1227";
export const PHONE_HREF = "tel:5196971227";
export const SMS_HREF = "sms:5196971227";
export const EMAIL = "hello@prosperaproperties.co";

export const C = {
  navy: "#1F2F3A", burgundy: "#8B2030", bg: "#F7F5F2", border: "#D8D2C8",
  text: "#222222", sec: "#333333", muted: "#666666", green: "#2D7A4F",
};

export const CITIES = ["London", "St. Thomas", "Strathroy"] as const;

export interface Home {
  id: string; slug: string | null; address: string; city: string; price: number;
  bedrooms: number; bathrooms: number; images: string[] | null; property_type: string | null;
  available_date: string | null; utilities_included: boolean | null; utilities_list: string[] | null;
  parking: boolean | null; pet_friendly: boolean | null;
}

export interface HomeFilters { city?: string; beds?: string; max?: string }

/** Live homes from the same listings the main site shows. One source for both sites. */
export async function getHomes(f: HomeFilters = {}): Promise<Home[]> {
  let q = getSupabaseAdmin()
    .from("properties")
    .select("id, slug, address, city, price, bedrooms, bathrooms, images, property_type, available_date, utilities_included, utilities_list, parking, pet_friendly")
    .eq("status", "published").eq("is_managed", true).eq("available", true);
  if (f.city && (CITIES as readonly string[]).includes(f.city)) q = q.eq("city", f.city);
  if (f.beds === "3+") q = q.gte("bedrooms", 3);
  else if (f.beds && /^\d$/.test(f.beds)) q = q.eq("bedrooms", Number(f.beds));
  if (f.max && /^\d+$/.test(f.max)) q = q.lte("price", Number(f.max));
  const { data } = await q.order("price", { ascending: true });
  return (data ?? []) as Home[];
}

export const listingUrl = (h: Home) => `/homes/${h.slug || h.id}`;
export const viewingUrl = (h: Home) => `/view?home=${h.id}`;
/** Opens the cost calculator with this home's rent (and utilities, if included) already filled in. */
export const costUrl = (h: Home) => `/tools/rental-cost?rent=${h.price}${h.utilities_included ? "&utilities=included" : ""}`;

export function HomeCard({ h }: { h: Home }) {
  const photos = (h.images ?? []).slice(0, 5);
  return (
    <article className="rounded-xl overflow-hidden border flex flex-col bg-white" style={{ borderColor: C.border }}>
      {/* Swipe through a few photos right on the card */}
      <div className="relative h-56 bg-[#E8E3DC]">
        <div className="flex h-full overflow-x-auto snap-x snap-mandatory scrollbar-hide" style={{ scrollbarWidth: "none" }}>
          {photos.map((src, i) => (
            <a key={src + i} href={listingUrl(h)} className="relative shrink-0 w-full h-full snap-center" tabIndex={i === 0 ? 0 : -1}
              aria-label={i === 0 ? `${h.address}, ${h.city}` : undefined}>
              <Image src={src} alt={i === 0 ? `${h.bedrooms}-bedroom home for rent in ${h.city}, Ontario` : ""} fill className="object-cover"
                loading={i === 0 ? undefined : "lazy"} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
            </a>
          ))}
        </div>
        {h.utilities_included && (
          <span className="absolute top-3 left-3 text-xs px-2.5 py-1 rounded-full font-semibold pointer-events-none" style={{ backgroundColor: "rgba(255,255,255,0.94)", color: C.navy }}>
            Utilities included
          </span>
        )}
        {photos.length > 1 && (
          <span className="absolute bottom-3 right-3 text-xs px-2.5 py-1 rounded-full font-semibold pointer-events-none" style={{ backgroundColor: "rgba(31,47,58,0.75)", color: "#FAF8F5" }}>
            Swipe · {photos.length} photos
          </span>
        )}
      </div>
      <div className="relative p-5 flex flex-col flex-1">
        <p className="text-2xl font-bold leading-none mb-1.5" style={{ color: C.navy }}>
          ${Number(h.price).toLocaleString()}<span className="text-sm font-normal" style={{ color: "#777777" }}>/mo base rent</span>
        </p>
        <p className="text-base font-semibold" style={{ color: C.sec }}>
          {h.bedrooms} bed · {h.bathrooms} bath{h.parking ? " · Parking" : ""}{h.pet_friendly ? " · Pets OK" : ""}
        </p>
        <a href={listingUrl(h)} className="text-sm truncate after:absolute after:inset-0" style={{ color: C.muted }}>
          {h.address}, {h.city}
        </a>
        <p className="text-sm font-semibold mt-1" style={{ color: C.green }}>{availabilityLabel(h.available_date)}</p>
        <p className="text-sm mt-1 mb-4" style={{ color: C.muted }}>
          {h.utilities_included ? `Includes ${(h.utilities_list ?? []).join(", ").toLowerCase() || "utilities"}` : "Utilities are extra"}
        </p>
        <div className="relative z-10 mt-auto flex items-center justify-between gap-3">
          <a href={viewingUrl(h)} className="flex-1 text-center px-4 py-3 text-base font-semibold rounded-xl transition-opacity hover:opacity-85"
            style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>
            Request a viewing
          </a>
          <a href={costUrl(h)} className="text-sm font-semibold underline underline-offset-4 py-3" style={{ color: C.navy }}>
            Monthly cost
          </a>
        </div>
      </div>
    </article>
  );
}

export function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="text-center mb-10">
      <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: C.muted }}>{eyebrow}</p>
      <h2 className="text-3xl sm:text-4xl font-bold leading-tight" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{title}</h2>
      {sub && <p className="text-base sm:text-lg mt-3 max-w-2xl mx-auto" style={{ color: C.sec }}>{sub}</p>}
    </div>
  );
}

export function PageHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <section className="px-5 sm:px-8 pt-10 pb-10 sm:pt-14" style={{ backgroundColor: C.navy }}>
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl sm:text-5xl font-bold leading-tight" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>{title}</h1>
        {sub && <p className="text-base sm:text-lg mt-3 max-w-2xl" style={{ color: "rgba(250,248,245,0.78)" }}>{sub}</p>}
      </div>
    </section>
  );
}

/** Area / bedrooms / max base rent. A plain GET form, so searches can be bookmarked and shared. */
export function SearchForm({ f = {}, compact = false }: { f?: HomeFilters; compact?: boolean }) {
  const field = "w-full rounded-lg border px-3.5 py-3 text-base bg-white";
  return (
    <form action="/homes" method="get" className={`grid gap-3 ${compact ? "sm:grid-cols-4" : "sm:grid-cols-4"} items-end`}>
      <label className="block">
        <span className="block text-sm font-semibold mb-1.5" style={{ color: compact ? "rgba(250,248,245,0.85)" : C.sec }}>Area</span>
        <select name="city" defaultValue={f.city ?? ""} className={field} style={{ borderColor: C.border, color: C.text }}>
          <option value="">All areas</option>
          {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="block text-sm font-semibold mb-1.5" style={{ color: compact ? "rgba(250,248,245,0.85)" : C.sec }}>Bedrooms</span>
        <select name="beds" defaultValue={f.beds ?? ""} className={field} style={{ borderColor: C.border, color: C.text }}>
          <option value="">Any</option>
          <option value="1">1</option>
          <option value="2">2</option>
          <option value="3+">3 or more</option>
        </select>
      </label>
      <label className="block">
        <span className="block text-sm font-semibold mb-1.5" style={{ color: compact ? "rgba(250,248,245,0.85)" : C.sec }}>Max base rent</span>
        <select name="max" defaultValue={f.max ?? ""} className={field} style={{ borderColor: C.border, color: C.text }}>
          <option value="">No limit</option>
          {[1200, 1500, 1800, 2100, 2400, 2700, 3000].map((n) => <option key={n} value={n}>${n.toLocaleString()}/mo</option>)}
        </select>
      </label>
      <button type="submit" className="w-full px-6 py-3.5 text-base font-semibold rounded-lg transition-opacity hover:opacity-85"
        style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>
        Find a home
      </button>
    </form>
  );
}
