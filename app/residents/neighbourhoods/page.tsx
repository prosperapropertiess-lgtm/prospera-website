import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { explorerData } from "@/lib/nx/view";
import { fmtDate } from "@/lib/nx/format";
import Explorer from "./_c/Explorer";
import { MapDefs } from "./_c/MapDefs";

export const revalidate = 900;

export const metadata: Metadata = {
  title: { absolute: "London, Ontario neighbourhoods for renters: rent, parks & commute | Prospera" },
  description: "Compare typical asking rent, parks, groceries, bus stops and travel times across all 42 of London, Ontario's planning districts. Free, no sign-up.",
  alternates: { canonical: "https://residents.prosperaproperties.co/neighbourhoods" },
  openGraph: { title: "Find your corner of London", description: "Compare rent, parks, shops and your commute before you choose a home.", url: "https://residents.prosperaproperties.co/neighbourhoods" },
};

const C = { navy: "#1F2F3A", border: "#D8D2C8", muted: "#666666" };

export default async function NeighbourhoodsPage() {
  const data = await explorerData();
  return (
    <>
      <MapDefs districts={data.districts} w={data.view.w} h={data.view.h} />
      <section className="px-5 sm:px-8 pt-10 pb-10 sm:pt-14" style={{ backgroundColor: C.navy }}>
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl sm:text-5xl font-bold leading-tight" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)", textWrap: "balance" }}>Find your corner of London.</h1>
          <p className="text-base sm:text-lg mt-3 max-w-2xl" style={{ color: "rgba(250,248,245,0.8)" }}>Compare rent, parks, shops and your commute before you choose a home.</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-6">
            <a href="#explorer" className="px-8 py-4 rounded text-xs font-semibold uppercase tracking-widest hover:opacity-85 transition-opacity" style={{ backgroundColor: "#8B2030", color: "#FAF8F5" }}>Explore the map</a>
            <Link href="/neighbourhoods/finder" className="text-xs font-medium uppercase tracking-widest border-b pb-px hover:opacity-70" style={{ color: "rgba(250,248,245,0.75)", borderColor: "rgba(250,248,245,0.3)" }}>or find my neighbourhood →</Link>
          </div>
          {data.rent && (
            <p className="text-sm mt-6" style={{ color: "rgba(250,248,245,0.6)" }}>
              Based on local rental listings and public map data. Rents updated {fmtDate(data.rent.windowEnd)}.
            </p>
          )}
        </div>
      </section>

      <div id="explorer" className="scroll-mt-0">
        <Suspense>
          <Explorer data={data} />
        </Suspense>
      </div>

      {/* Plain list of every district for search engines and anyone without the map. */}
      <section className="px-5 sm:px-8 py-14 bg-white border-t" style={{ borderColor: C.border }}>
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-bold mb-2" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>All 42 districts</h2>
          <p className="text-[15px] mb-6" style={{ color: C.muted }}>These are the City of London&apos;s official planning districts. Local names like Wortley Village don&apos;t have official borders, so we show the district they sit in.</p>
          <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-3 text-[15px]">
            {data.districts.map((d) => (
              <li key={d.id}>
                <Link href={`/neighbourhoods/${d.slug}`} className="underline underline-offset-4" style={{ color: C.navy }}>Renting in {d.name}</Link>
                {d.aliases.length > 0 && <span style={{ color: C.muted }}> ({d.aliases.join(", ")})</span>}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
