import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Calculator, Scale, Wallet, Clock, Wrench, TrendingUp, BadgeCheck, FolderOpen, Home, Gift, Lightbulb, BookOpen } from "lucide-react";
import { getRenterPosts } from "@/lib/blog";
import { C, SectionHead, SMS_HREF, PHONE, getHomes } from "./_components/shared";
import NewsletterForm from "./_components/NewsletterForm";
import NeighbourhoodPreview from "./neighbourhoods/_c/Preview";
import { PROMISES } from "./_components/promises";
import { PostCard } from "./_components/PostCard";

export const metadata: Metadata = {
  title: { absolute: "Homes for rent in London, St. Thomas & Strathroy | Prospera for Renters" },
  description: "A tenants-first property manager in Southwestern Ontario. See a home within 24 hours, hear back in 5 minutes, and apply fully online.",
  alternates: { canonical: "https://residents.prosperaproperties.co" },
};

export const revalidate = 300;

const TOOLS = [
  { href: "/tools/rental-cost", icon: Calculator, title: "Real monthly cost", body: "Rent plus hydro, heat, water and the rest." },
  { href: "/tools/compare-homes", icon: Scale, title: "Compare homes", body: "Lower rent isn't always cheaper." },
  { href: "/tools/move-in-budget", icon: Wallet, title: "Move-in cash", body: "What you need before move-in day." },
];

// Ebin's own claims about living in a Prospera-managed home.
const PERKS = [
  { icon: Clock, title: "Every request acknowledged within 24 hours", body: "Report a problem and you'll hear from us within a day. No chasing." },
  { icon: Wrench, title: "Repairs actually get done", body: "We don't just log it. We follow it through until it's fixed." },
  { icon: TrendingUp, title: "Rebuild your credit", body: "Your on-time rent can help build your credit history." },
  { icon: BadgeCheck, title: "References that count", body: "When you move on, you get a reference from us that a landlord can verify." },
  { icon: FolderOpen, title: "Every document in one click", body: "Your lease, receipts and notices, all in one place." },
];


// What a RentMatch member gets. Ebin's own description of the publication.
const RENTMATCH = [
  { icon: Home, title: "Homes that fit you", body: "Only homes that match what you told us." },
  { icon: Gift, title: "Deals", body: "Discounts from movers, internet companies and more." },
  { icon: Scale, title: "Rule changes", body: "New renting rules in Ontario, made simple." },
  { icon: Lightbulb, title: "Tips", body: "Easy ways to save money and avoid problems." },
];

export default async function ResidentsHome() {
  const [homes, posts] = await Promise.all([getHomes(), Promise.resolve(getRenterPosts().slice(0, 3))]);
  const thumbs = homes.filter((h) => h.images?.[0]).slice(0, 3).map((h) => ({ src: h.images![0], price: Number(h.price) }));
  const minPrice = homes.length ? Math.min(...homes.map((h) => Number(h.price))) : 0;
  const cityList = [...new Set(homes.map((h) => h.city))];
  const cities = cityList.length > 1 ? `${cityList.slice(0, -1).join(", ")} and ${cityList.at(-1)}` : cityList[0] ?? "";

  return (
    <>
      {/* Hero: two doors. RentMatch is the main one. */}
      <section className="px-5 sm:px-8 pt-8 pb-10 sm:pt-16 sm:pb-16" style={{ backgroundColor: C.navy }}>
        <div className="max-w-6xl mx-auto grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-stretch">
          <div className="rounded-2xl p-6 sm:p-9" style={{ backgroundColor: "rgba(250,248,245,0.06)", border: "1px solid rgba(250,248,245,0.14)" }}>
            <p className="flex items-center gap-2 mb-4">
              <span className="text-lg font-bold" style={{ color: "#FAF8F5" }}>RentMatch</span>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ backgroundColor: "#FAF8F5", color: C.navy }}>Free</span>
            </p>
            <h1 className="text-[2.4rem] sm:text-6xl font-bold leading-[1.04] mb-3" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>
              We find homes for you.
            </h1>
            <p className="text-lg sm:text-xl mb-6" style={{ color: "rgba(250,248,245,0.85)" }}>
              Tell us what you want. We email you homes that fit. Once a week.
            </p>
            <NewsletterForm source="residents-home-hero" dark />
            <p className="mt-4 flex gap-2.5 items-center text-base" style={{ color: "#FAF8F5" }}>
              <BookOpen size={20} className="shrink-0" />
              <span>Bonus: a free guide to the <b>9 biggest renting mistakes</b>.</span>
            </p>
          </div>

          <Link href="/homes" className="group rounded-2xl overflow-hidden bg-white flex flex-col">
            {/* Real photos of what's available right now */}
            {thumbs.length > 0 && (
              <div className="grid grid-cols-3 gap-1 h-28 sm:h-36 lg:h-auto lg:flex-1 lg:min-h-[180px]">
                {thumbs.map((t, i) => (
                  <div key={t.src} className={`relative overflow-hidden ${thumbs.length === 1 ? "col-span-3" : i === 0 && thumbs.length === 2 ? "col-span-2" : ""}`}>
                    <Image src={t.src} alt="" fill sizes="(max-width: 1024px) 33vw, 15vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                    <span className="absolute bottom-1.5 left-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.94)", color: C.navy }}>
                      ${t.price.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="p-5 sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-widest mb-1.5" style={{ color: C.muted }}>Need a home now?</p>
              <p className="text-2xl sm:text-3xl font-bold leading-tight" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>
                {homes.length ? `${homes.length} homes ready now` : "See our homes"}
              </p>
              {homes.length > 0 && (
                <p className="text-base mt-1" style={{ color: C.sec }}>
                  From <b>${minPrice.toLocaleString()} a month</b> in {cities}
                </p>
              )}
              <ul className="mt-3 space-y-1 text-sm" style={{ color: C.sec }}>
                <li>✓ See the full cost up front</li>
                <li>✓ Visit within 24 hours</li>
              </ul>
              <span className="mt-5 flex items-center justify-between rounded-xl px-5 py-3.5 text-base font-semibold transition-colors" style={{ backgroundColor: C.navy, color: "#FAF8F5" }}>
                See the homes <span className="transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
              </span>
            </div>
          </Link>
        </div>
      </section>

      {/* Neighbourhood Explorer preview */}
      <NeighbourhoodPreview />

      {/* What RentMatch is */}
      <section className="px-5 sm:px-8 py-14 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <SectionHead eyebrow="Introducing RentMatch" title="What you get in RentMatch." sub="One free email a week. Made only for renters." />
          <div className="grid gap-2.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {RENTMATCH.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-xl bg-white border px-4 py-3.5 sm:p-7 flex sm:block gap-3.5 items-start" style={{ borderColor: C.border }}>
                <Icon size={22} strokeWidth={1.75} className="shrink-0 mt-0.5 sm:mb-4 sm:w-[26px] sm:h-[26px]" style={{ color: C.navy }} />
                <span className="block">
                  <span className="block text-base sm:text-lg font-bold" style={{ color: C.navy }}>{title}</span>
                  <span className="block text-sm sm:text-base sm:mt-1.5" style={{ color: C.sec }}>{body}</span>
                </span>
              </div>
            ))}
            <a href="#nl-residents-home-hero" className="rounded-xl px-4 py-3.5 sm:p-7 flex flex-col justify-center" style={{ backgroundColor: C.burgundy }}>
              <span className="text-base sm:text-lg font-bold" style={{ color: "#FAF8F5" }}>Join free ↑</span>
            </a>
          </div>
        </div>
      </section>

      {/* Tenants-first promises: finding a home */}
      <section className="px-5 sm:px-8 py-14 sm:py-20 bg-white">
        <div className="max-w-6xl mx-auto">
          <SectionHead eyebrow="Tenants first" title="What you can count on with us." />
          <div className="grid gap-2.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PROMISES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-xl border px-4 py-3.5 sm:p-7 flex sm:block gap-3.5 items-start" style={{ borderColor: C.border, backgroundColor: C.bg }}>
                <Icon size={22} strokeWidth={1.75} className="shrink-0 mt-0.5 sm:mb-4 sm:w-[26px] sm:h-[26px]" style={{ color: C.navy }} />
                <span className="block">
                  <span className="block text-base sm:text-lg font-bold" style={{ color: C.navy }}>{title}</span>
                  <span className="block text-sm sm:text-base sm:mt-1.5" style={{ color: C.sec }}>{body}</span>
                </span>
              </div>
            ))}
            <Link href="/about" className="rounded-xl px-4 py-3.5 sm:p-7 flex flex-col justify-center" style={{ backgroundColor: C.navy }}>
              <span className="text-base sm:text-lg font-bold" style={{ color: "#FAF8F5" }}>Why we work this way →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Perks of living in a Prospera home */}
      <section className="px-5 sm:px-8 py-14 sm:py-20" style={{ backgroundColor: C.navy }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8 sm:mb-10">
            <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "rgba(250,248,245,0.6)" }}>Once you move in</p>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>Perks of renting a home managed by Prospera.</h2>
          </div>
          <div className="grid gap-2.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PERKS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-xl px-4 py-3.5 sm:p-7 flex sm:block gap-3.5 items-start" style={{ backgroundColor: "rgba(250,248,245,0.07)", border: "1px solid rgba(250,248,245,0.12)" }}>
                <Icon size={22} strokeWidth={1.75} className="shrink-0 mt-0.5 sm:mb-4 sm:w-[26px] sm:h-[26px]" style={{ color: "#FAF8F5" }} />
                <span className="block">
                  <span className="block text-base sm:text-lg font-bold" style={{ color: "#FAF8F5" }}>{title}</span>
                  <span className="block text-sm sm:text-base sm:mt-1.5" style={{ color: "rgba(250,248,245,0.75)" }}>{body}</span>
                </span>
              </div>
            ))}
            <Link href="/homes" className="rounded-xl px-4 py-3.5 sm:p-7 flex flex-col justify-center" style={{ backgroundColor: C.burgundy }}>
              <span className="text-base sm:text-lg font-bold" style={{ color: "#FAF8F5" }}>See the homes →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Tools */}
      <section className="px-5 sm:px-8 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <SectionHead eyebrow="Free tools" title="Know the full cost before you sign." sub="No sign-up, no email. Your numbers stay on your device." />
          <div className="grid gap-4 md:grid-cols-3">
            {TOOLS.map(({ href, icon: Icon, title, body }) => (
              <Link key={href} href={href} className="group rounded-xl border bg-white p-6 flex gap-4 items-start" style={{ borderColor: C.border }}>
                <Icon size={26} strokeWidth={1.75} style={{ color: C.navy }} className="shrink-0" />
                <span>
                  <span className="block text-lg font-bold group-hover:underline underline-offset-4" style={{ color: C.navy }}>{title}</span>
                  <span className="block text-base" style={{ color: C.sec }}>{body}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Blog */}
      {posts.length > 0 && (
        <section className="px-5 sm:px-8 py-16 sm:py-20 bg-white">
          <div className="max-w-6xl mx-auto">
            <SectionHead eyebrow="The renter blog" title="Straight answers for Ontario renters." />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((p) => <PostCard key={p.slug} p={p} />)}
            </div>
            <div className="text-center mt-10">
              <Link href="/blog" className="text-base font-semibold underline underline-offset-4" style={{ color: C.navy }}>Read the blog →</Link>
            </div>
          </div>
        </section>
      )}

      {/* Closing */}
      <section className="px-5 sm:px-8 py-16 text-center" style={{ backgroundColor: C.navy }}>
        <h2 className="text-3xl sm:text-4xl font-bold mb-3" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>Got a question first?</h2>
        <p className="text-lg mb-8" style={{ color: "rgba(250,248,245,0.75)" }}>Text us. You&apos;ll hear back in 5 minutes.</p>
        <a href={SMS_HREF} className="inline-block px-8 py-4 text-base font-semibold rounded-xl" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>
          Text {PHONE}
        </a>
      </section>
    </>
  );
}
