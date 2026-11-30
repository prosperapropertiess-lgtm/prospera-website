import Image from "next/image";
import { CalendarCheck, MessageCircle, FileCheck2, Smartphone, Gift } from "lucide-react";
import { getSupabaseAdmin } from "@/lib/supabase";
import { availabilityLabel } from "@/lib/listing-format";

export const revalidate = 300;

const MAIN = "https://www.prosperaproperties.co";

// Ebin's own promises to renters. Only add one here once it's true every time.
const PROMISES = [
  { icon: CalendarCheck, title: "See the home within 24 hours", body: "Book online and we'll get you through the door within a day." },
  { icon: MessageCircle, title: "Hear back in 5 minutes", body: "Text, call or email. You won't wait days for an answer." },
  { icon: FileCheck2, title: "Applications processed in 24 hours", body: "No week of wondering. You'll know where you stand fast." },
  { icon: Smartphone, title: "Apply fully online", body: "No printing, scanning or office visits. Do it all from your phone." },
  { icon: Gift, title: "A move-in incentive with every lease", body: "Every new lease comes with one. Ask us what it is for the home you like." },
];

const STEPS = [
  { title: "Book a viewing", body: "Pick a home and answer a few quick questions. It takes about a minute." },
  { title: "See it", body: "We show you the home within 24 hours." },
  { title: "Apply online", body: "Upload everything from your phone." },
  { title: "Hear back", body: "Your application is processed within 24 hours." },
  { title: "Move in", body: "Sign, get your keys, and your move-in incentive." },
];

interface Home {
  id: string; slug: string | null; address: string; city: string; price: number;
  bedrooms: number; bathrooms: number; images: string[] | null;
  available_date: string | null; utilities_included: boolean | null;
}

async function availableHomes(): Promise<Home[]> {
  const { data } = await getSupabaseAdmin()
    .from("properties")
    .select("id, slug, address, city, price, bedrooms, bathrooms, images, available_date, utilities_included")
    .eq("status", "published").eq("is_managed", true).eq("available", true)
    .order("created_at", { ascending: false });
  return (data ?? []) as Home[];
}

export default async function ResidentsHome() {
  const homes = await availableHomes();

  return (
    <>
      {/* Hero */}
      <section className="px-5 sm:px-8 pt-12 pb-14 sm:pt-20 sm:pb-20" style={{ backgroundColor: "#1F2F3A" }}>
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-sm mb-4" style={{ color: "rgba(250,248,245,0.6)" }}>London · St. Thomas · Strathroy</p>
          <h1 className="text-4xl sm:text-6xl font-bold leading-tight mb-5" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>
            Renting, without the runaround.
          </h1>
          <p className="text-lg sm:text-xl mb-8 max-w-2xl mx-auto" style={{ color: "rgba(250,248,245,0.8)" }}>
            You&apos;ve probably dealt with a landlord who never called back. We run things differently. Fast answers, a clear process, and a real person on the other end.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a href="#homes" className="w-full sm:w-auto px-8 py-4 text-base font-semibold rounded-xl transition-opacity hover:opacity-85"
              style={{ backgroundColor: "#8B2030", color: "#FAF8F5" }}>
              See available homes
            </a>
            <a href={`${MAIN}/view`} className="text-base font-medium border-b pb-px transition-opacity hover:opacity-70"
              style={{ color: "rgba(250,248,245,0.75)", borderColor: "rgba(250,248,245,0.3)" }}>
              or book a viewing →
            </a>
          </div>
        </div>
      </section>

      {/* Promises */}
      <section className="px-5 sm:px-8 py-16 sm:py-24">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-center mb-3" style={{ color: "#666666" }}>What you can count on</p>
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-12 leading-tight" style={{ color: "#1F2F3A", fontFamily: "var(--font-cormorant)" }}>
            Five things we do for every renter.
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PROMISES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="bg-white border rounded-xl p-7" style={{ borderColor: "#D8D2C8", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
                <Icon size={26} strokeWidth={1.75} className="mb-4" style={{ color: "#1F2F3A" }} />
                <p className="text-lg font-bold mb-1.5" style={{ color: "#1F2F3A" }}>{title}</p>
                <p className="text-base" style={{ color: "#333333" }}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Homes */}
      <section id="homes" className="px-5 sm:px-8 py-16 sm:py-24 bg-white scroll-mt-16">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-center mb-3" style={{ color: "#666666" }}>Available now</p>
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-12 leading-tight" style={{ color: "#1F2F3A", fontFamily: "var(--font-cormorant)" }}>
            {homes.length ? `${homes.length} home${homes.length === 1 ? "" : "s"} for rent` : "Every home is rented right now"}
          </h2>
          {homes.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {homes.map((h) => (
                <article key={h.id} className="relative rounded-xl overflow-hidden border flex flex-col" style={{ borderColor: "#D8D2C8", backgroundColor: "#F7F5F2" }}>
                  <div className="relative h-52 bg-[#E8E3DC]">
                    {h.images?.[0] && (
                      <Image src={h.images[0]} alt={`${h.bedrooms}-bedroom home for rent in ${h.city}, Ontario`} fill className="object-cover"
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                    )}
                    {h.utilities_included && (
                      <span className="absolute top-3 left-3 text-xs px-2.5 py-1 rounded-full font-semibold" style={{ backgroundColor: "rgba(255,255,255,0.94)", color: "#1F2F3A" }}>
                        Utilities included
                      </span>
                    )}
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <p className="text-2xl font-bold leading-none mb-1.5" style={{ color: "#1F2F3A" }}>
                      ${Number(h.price).toLocaleString()}<span className="text-sm font-normal" style={{ color: "#888888" }}>/mo</span>
                    </p>
                    <p className="text-base font-semibold" style={{ color: "#333333" }}>{h.bedrooms} bed · {h.bathrooms} bath</p>
                    <a href={`${MAIN}/listings/${h.slug || h.id}`} className="text-sm truncate after:absolute after:inset-0" style={{ color: "#666666" }}>
                      {h.address}, {h.city}
                    </a>
                    <p className="text-sm font-semibold mt-1 mb-4" style={{ color: "#2D7A4F" }}>{availabilityLabel(h.available_date)}</p>
                    <a href={`${MAIN}/view?home=${h.id}`} className="relative z-10 mt-auto block text-center px-5 py-3.5 text-base font-semibold rounded-xl transition-opacity hover:opacity-85"
                      style={{ backgroundColor: "#8B2030", color: "#FAF8F5" }}>
                      Book a viewing
                    </a>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-center text-base" style={{ color: "#333333" }}>
              Text us at <a href="tel:5196971227" className="font-semibold underline">(519) 697-1227</a> and tell us what you&apos;re looking for. We&apos;ll reach out when something opens up.
            </p>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="px-5 sm:px-8 py-16 sm:py-24">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-center mb-3" style={{ color: "#666666" }}>How it works</p>
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-12 leading-tight" style={{ color: "#1F2F3A", fontFamily: "var(--font-cormorant)" }}>
            From first look to keys.
          </h2>
          <ol className="space-y-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-5 items-start bg-white border rounded-xl p-6" style={{ borderColor: "#D8D2C8" }}>
                <span className="text-3xl font-light leading-none w-10 shrink-0" style={{ color: "#1F2F3A" }}>{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <span className="block text-lg font-bold" style={{ color: "#1F2F3A" }}>{s.title}</span>
                  <span className="block text-base" style={{ color: "#333333" }}>{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="px-5 sm:px-8 py-16 text-center" style={{ backgroundColor: "#1F2F3A" }}>
        <h2 className="text-3xl sm:text-4xl font-bold mb-3" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>Got a question first?</h2>
        <p className="text-lg mb-8" style={{ color: "rgba(250,248,245,0.75)" }}>Text us. You&apos;ll hear back in 5 minutes.</p>
        <a href="sms:5196971227" className="inline-block px-8 py-4 text-base font-semibold rounded-xl transition-opacity hover:opacity-85"
          style={{ backgroundColor: "#8B2030", color: "#FAF8F5" }}>
          Text (519) 697-1227
        </a>
      </section>
    </>
  );
}
