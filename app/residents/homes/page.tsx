import type { Metadata } from "next";
import Link from "next/link";
import { C, HomeCard, PageHead, SearchForm, SectionHead, getHomes, type HomeFilters } from "../_components/shared";
import NewsletterForm from "../_components/NewsletterForm";

export const metadata: Metadata = {
  title: { absolute: "Homes for rent in London, St. Thomas & Strathroy | Prospera for Renters" },
  description: "Every home we have for rent right now, with base rent, what's included and when you can move in.",
  alternates: { canonical: "https://residents.prosperaproperties.co/homes" },
};

export const revalidate = 300;

const STEPS = [
  { t: "Request a viewing", b: "About a minute on your phone. Pick the home and a few times that work." },
  { t: "See the home within 24 hours", b: "We'll confirm a time and meet you there." },
  { t: "Apply fully online", b: "No printing, no office visit. Do it from your phone." },
  { t: "Hear back within 24 hours", b: "A real person reads every application and gets back to you within a day." },
  { t: "Sign your lease", b: "Every new lease comes with a move-in incentive." },
  { t: "Move-in walk-through", b: "We go through the home with you on move-in day and photograph its condition." },
];

export default async function HomesPage({ searchParams }: { searchParams: Promise<HomeFilters> }) {
  const f = await searchParams;
  const homes = await getHomes(f);
  const filtered = !!(f.city || f.beds || f.max);

  return (
    <>
      <PageHead title="Homes for rent" sub="Every home we have right now. Monthly costs line by line, what's included, and when you can move in, on every card." />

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
                Join RentMatch and tell us what you need. When a home like that opens up, you&apos;ll hear about it first in your inbox.
              </p>
              <div className="max-w-lg mx-auto text-left"><NewsletterForm source="residents-homes-empty" cta="Notify me" /></div>
              {filtered && <Link href="/homes" className="inline-block mt-5 text-base font-semibold underline underline-offset-4" style={{ color: C.navy }}>See every home</Link>}
            </div>
          )}
        </div>
      </section>
      {/* What happens after you apply */}
      <section className="px-5 sm:px-8 py-14 sm:py-20 bg-white">
        <div className="max-w-3xl mx-auto">
          <SectionHead eyebrow="No guessing" title="What happens next, step by step." />
          <ol className="relative">
            {STEPS.map((st, i) => (
              <li key={st.t} className="relative flex gap-4 pb-7 last:pb-0">
                {i < STEPS.length - 1 && <span className="absolute left-[19px] top-10 bottom-0 w-px" style={{ backgroundColor: C.border }} aria-hidden="true" />}
                <span className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-base font-bold" style={{ backgroundColor: C.navy, color: "#FAF8F5" }}>{i + 1}</span>
                <span className="pt-1.5">
                  <span className="block text-lg font-bold" style={{ color: C.navy }}>{st.t}</span>
                  <span className="block text-base" style={{ color: C.sec }}>{st.b}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
