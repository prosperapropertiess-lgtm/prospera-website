import type { Metadata } from "next";
import Link from "next/link";
import { C, HomeCard, PageHead, SearchForm, SMS_HREF, PHONE, getHomes, type HomeFilters } from "../_components/shared";

export const metadata: Metadata = {
  title: { absolute: "Homes for rent in London, St. Thomas & Strathroy | Prospera for Renters" },
  description: "Every home we have for rent right now, with base rent, what's included and when you can move in.",
  alternates: { canonical: "https://residents.prosperaproperties.co/homes" },
};

export const revalidate = 300;

export default async function HomesPage({ searchParams }: { searchParams: Promise<HomeFilters> }) {
  const f = await searchParams;
  const homes = await getHomes(f);
  const filtered = !!(f.city || f.beds || f.max);

  return (
    <>
      <PageHead title="Homes for rent" sub="Every home we have right now. Base rent, what's included, and when you can move in, on every card." />

      <section className="px-5 sm:px-8 py-6 border-b bg-white" style={{ borderColor: C.border }}>
        <div className="max-w-6xl mx-auto"><SearchForm f={f} /></div>
      </section>

      <section className="px-5 sm:px-8 py-10 sm:py-12">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-baseline justify-between gap-4 mb-6">
            <p className="text-base font-semibold" style={{ color: C.sec }} aria-live="polite">
              {homes.length} {homes.length === 1 ? "home" : "homes"}{filtered ? " match" : " available"}
            </p>
            {filtered && <Link href="/homes" className="text-sm font-semibold underline underline-offset-4" style={{ color: C.navy }}>Clear search</Link>}
          </div>

          {homes.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {homes.map((h) => <HomeCard key={h.id} h={h} />)}
            </div>
          ) : (
            <div className="rounded-2xl border bg-white p-8 sm:p-12 text-center" style={{ borderColor: C.border }}>
              <p className="text-2xl font-bold mb-2" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>
                {filtered ? "Nothing matches right now." : "Every home is rented right now."}
              </p>
              <p className="text-base mb-6 max-w-md mx-auto" style={{ color: C.sec }}>
                Text us what you&apos;re looking for (area, bedrooms, budget, move date) and we&apos;ll reach out when a home like that comes up.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <a href={SMS_HREF} className="px-7 py-3.5 rounded-xl text-base font-semibold" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>Text {PHONE}</a>
                {filtered && <Link href="/homes" className="text-base font-semibold underline underline-offset-4" style={{ color: C.navy }}>See every home</Link>}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
