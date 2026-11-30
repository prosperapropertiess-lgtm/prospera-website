import type { Metadata } from "next";
import Link from "next/link";
import { Calculator, Scale, Wallet } from "lucide-react";
import { getRenterPosts } from "@/lib/blog";
import { C, HomeCard, SearchForm, SectionHead, SMS_HREF, PHONE, getHomes } from "./_components/shared";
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

export default async function ResidentsHome() {
  const [homes, posts] = await Promise.all([getHomes(), Promise.resolve(getRenterPosts().slice(0, 3))]);

  return (
    <>
      {/* Hero + search */}
      <section className="px-5 sm:px-8 pt-12 pb-12 sm:pt-20 sm:pb-16" style={{ backgroundColor: C.navy }}>
        <div className="max-w-6xl mx-auto">
          <p className="text-sm font-semibold mb-4" style={{ color: "rgba(250,248,245,0.65)" }}>A tenants-first property manager · London · St. Thomas · Strathroy</p>
          <h1 className="text-4xl sm:text-6xl font-bold leading-[1.05] mb-5 max-w-3xl" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>
            Renting, without the runaround.
          </h1>
          <p className="text-lg sm:text-xl mb-9 max-w-2xl" style={{ color: "rgba(250,248,245,0.8)" }}>
            Find a home, know the full cost, and deal with people who answer. See a home within 24 hours. Hear back from us in 5 minutes.
          </p>
          <div className="rounded-2xl p-4 sm:p-5" style={{ backgroundColor: "rgba(250,248,245,0.08)", border: "1px solid rgba(250,248,245,0.14)" }}>
            <SearchForm compact />
          </div>
        </div>
      </section>

      {/* Homes */}
      <section className="px-5 sm:px-8 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <SectionHead eyebrow="Available now" title={homes.length ? "Homes you can see this week" : "Every home is rented right now"} />
          {homes.length > 0 ? (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {homes.slice(0, 3).map((h) => <HomeCard key={h.id} h={h} />)}
              </div>
              {homes.length > 3 && (
                <div className="text-center mt-10">
                  <Link href="/homes" className="inline-block px-8 py-4 rounded-xl text-base font-semibold border-2" style={{ borderColor: C.navy, color: C.navy }}>
                    See all {homes.length} homes
                  </Link>
                </div>
              )}
            </>
          ) : (
            <p className="text-center text-lg" style={{ color: C.sec }}>
              Text <a href={SMS_HREF} className="font-semibold underline">{PHONE}</a> with what you&apos;re looking for. We&apos;ll reach out when something opens up.
            </p>
          )}
        </div>
      </section>

      {/* Tenants-first promises */}
      <section className="px-5 sm:px-8 py-16 sm:py-20 bg-white">
        <div className="max-w-6xl mx-auto">
          <SectionHead eyebrow="Tenants first" title="What you can count on with us." sub="You've probably dealt with a landlord who never called back. Here's how we do it instead." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PROMISES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-xl border p-7" style={{ borderColor: C.border, backgroundColor: C.bg }}>
                <Icon size={26} strokeWidth={1.75} className="mb-4" style={{ color: C.navy }} />
                <p className="text-lg font-bold mb-1.5" style={{ color: C.navy }}>{title}</p>
                <p className="text-base" style={{ color: C.sec }}>{body}</p>
              </div>
            ))}
            <Link href="/about" className="rounded-xl p-7 flex flex-col justify-center" style={{ backgroundColor: C.navy }}>
              <p className="text-lg font-bold mb-1.5" style={{ color: "#FAF8F5" }}>Why we work this way</p>
              <p className="text-base" style={{ color: "rgba(250,248,245,0.75)" }}>Read about us →</p>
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
