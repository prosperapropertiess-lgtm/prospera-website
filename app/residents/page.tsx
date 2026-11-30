import type { Metadata } from "next";
import Link from "next/link";
import { Calculator, Scale, Wallet, Clock, Wrench, TrendingUp, BadgeCheck, FolderOpen, Check } from "lucide-react";
import { getRenterPosts } from "@/lib/blog";
import { C, SectionHead, SMS_HREF, PHONE, getHomes } from "./_components/shared";
import NewsletterForm from "./_components/NewsletterForm";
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

const RENTMATCH = [
  "Hear about homes that fit you as soon as they open up",
  "No more refreshing listing sites",
  "Free for renters",
  "Takes about 90 seconds",
  "Stop any time",
];

export default async function ResidentsHome() {
  const [homes, posts] = await Promise.all([getHomes(), Promise.resolve(getRenterPosts().slice(0, 3))]);

  return (
    <>
      {/* Hero: join the newsletter */}
      <section className="px-5 sm:px-8 pt-10 pb-12 sm:pt-20 sm:pb-16" style={{ backgroundColor: C.navy }}>
        <div className="max-w-3xl mx-auto">
          <p className="text-sm font-semibold mb-4" style={{ color: "rgba(250,248,245,0.65)" }}>A tenants-first property manager · London · St. Thomas · Strathroy</p>
          <h1 className="text-4xl sm:text-6xl font-bold leading-[1.05] mb-4" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>
            Renting, without the runaround.
          </h1>
          <p className="text-lg sm:text-xl mb-7" style={{ color: "rgba(250,248,245,0.8)" }}>
            Join the Prospera renter newsletter. New homes and straight renter advice, straight to your inbox.
          </p>
          <NewsletterForm source="residents-home-hero" dark />
          <p className="mt-6 text-base" style={{ color: "rgba(250,248,245,0.7)" }}>
            Looking right now? <Link href="/homes" className="font-semibold underline underline-offset-4" style={{ color: "#FAF8F5" }}>See {homes.length ? `all ${homes.length} homes` : "available homes"} →</Link>
          </p>
        </div>
      </section>

      {/* Introducing RentMatch */}
      <section className="px-5 sm:px-8 py-14 sm:py-20">
        <div className="max-w-5xl mx-auto grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: C.muted }}>Introducing RentMatch</p>
            <h2 className="text-3xl sm:text-5xl font-bold leading-tight mb-4" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>
              Tell us once. We&apos;ll find you the home.
            </h2>
            <p className="text-lg" style={{ color: C.sec }}>
              Answer a few questions about what you need: where, how many bedrooms, your budget, pets. When a home that fits opens up, we send it to you.
            </p>
          </div>
          <div className="rounded-2xl bg-white border p-6 sm:p-8" style={{ borderColor: C.border, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
            <p className="text-lg font-bold mb-4" style={{ color: C.navy }}>Why join</p>
            <ul className="space-y-3 mb-7">
              {RENTMATCH.map((t) => (
                <li key={t} className="flex gap-3 items-start text-base" style={{ color: C.text }}>
                  <Check size={20} strokeWidth={2.5} className="shrink-0 mt-0.5" style={{ color: C.navy }} />{t}
                </li>
              ))}
            </ul>
            <Link href="/rent" className="block text-center rounded-xl px-8 py-4 text-base font-semibold transition-opacity hover:opacity-90" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>
              Join RentMatch
            </Link>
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
