import type { Metadata } from "next";
import Link from "next/link";
import { GEO_SOURCES } from "@/lib/nx/data";
import { loadRent } from "@/lib/nx/view";
import { fmtDate } from "@/lib/nx/format";
import { LIMITED_N, STANDARD_N } from "@/lib/nx/types";
import { WINDOW_DAYS } from "@/lib/nx/rent";

export const revalidate = 900;
export const metadata: Metadata = {
  title: { absolute: "How the neighbourhood numbers work | Prospera for Renters" },
  description: "Where the rent, map, places and travel-time numbers in the Neighbourhood Explorer come from, and their limits.",
  alternates: { canonical: "https://residents.prosperaproperties.co/neighbourhoods/about-the-data" },
};

const C = { navy: "#1F2F3A", sec: "#333333", muted: "#666666" };

export default async function AboutData() {
  const rent = await loadRent();
  const s = rent?.stats ?? {};
  return (
    <>
      <section className="px-5 sm:px-8 pt-10 pb-8 sm:pt-14" style={{ backgroundColor: C.navy }}>
        <div className="max-w-3xl mx-auto">
          <Link href="/neighbourhoods" className="text-sm hover:underline" style={{ color: "rgba(250,248,245,0.65)" }}>← Neighbourhoods</Link>
          <h1 className="text-3xl sm:text-5xl font-bold leading-tight mt-3" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>How the numbers work</h1>
          <p className="text-base sm:text-lg mt-3" style={{ color: "rgba(250,248,245,0.8)" }}>What we use, how we count it, and what it can&apos;t tell you.</p>
        </div>
      </section>
      <article className="px-5 sm:px-8 py-14">
        <div className="max-w-3xl mx-auto space-y-10 text-base leading-relaxed" style={{ color: C.sec }}>
          <Part title="Rent">
            <ul className="list-disc pl-5 space-y-2">
              <li>We collect local rental listings every week. These are <b>asking rents</b> from ads, not what current tenants pay.</li>
              <li>We use listings seen in the last {WINDOW_DAYS} days before each weekly scan. Each listing counts once, even if it was up for weeks. Reposts of the same unit at the same rent count once.</li>
              <li>Private rooms are never mixed with whole homes. “Any whole home” means apartments, houses, basement units and townhouses together. Pick a home type to see one kind.</li>
              <li>A listing is placed in a district only if we can find its address down to the house number. Listings with only a street name count toward “All of London” but not toward any district.</li>
              <li>The big number is the <b>median</b>: half of listings ask more, half ask less. We also show the average and the range where the middle half of listings fall.</li>
              <li>{STANDARD_N} or more listings: shown. {LIMITED_N} to {STANDARD_N - 1}: shown with “Limited data”. Fewer than {LIMITED_N}: no number at all.</li>
              <li>We save one reading a month for the trend. Months without enough listings stay blank; we never fill them in.</li>
            </ul>
            {rent && (
              <p className="mt-4 text-[15px]" style={{ color: C.muted }}>
                Latest update: listings seen {fmtDate(rent.windowStart)} to {fmtDate(rent.windowEnd)}. {s.inWindow ?? 0} listings counted, {s.placedInDistrict ?? 0} placed in a district, {s.dupes ?? 0} repeats removed.
              </p>
            )}
          </Part>
          <Part title="District borders">
            <p>We use the City of London&apos;s official planning districts (all 42). Local names like Wortley Village or Old East Village don&apos;t have official borders, and different maps draw them differently. So we tell you which district they sit in rather than drawing a shape we made up. Source: City of London, retrieved {fmtDate(GEO_SOURCES.districts.retrievedAt)}.</p>
          </Part>
          <Part title="Places, parks and trails">
            <p>Grocery stores, gyms, cafés, pharmacies, libraries, schools, clinics, bus stops, parks and trails come from OpenStreetMap, a public map anyone can edit (© OpenStreetMap contributors, ODbL licence). Retrieved {fmtDate(GEO_SOURCES.places.retrievedAt)}. It&apos;s good but not perfect: a new store may be missing, or a closed one may still show.</p>
            <p className="mt-3">Distances are straight lines from a point inside each district. That point is never the empty middle of a field: we pick a spot well inside the district and move it to the nearest street. Real walking routes are longer.</p>
            <p className="mt-3">Schools are listed as facts only. Living near a school doesn&apos;t guarantee a spot; check with the school board.</p>
          </Part>
          <Part title="Travel times">
            <p>Times are calculated on the real road and path network with the free OSRM routing service, using OpenStreetMap data. They&apos;re typical times with no traffic, from each district&apos;s point to six common destinations. Calculated {fmtDate(GEO_SOURCES.commutes.retrievedAt)}. Bus times aren&apos;t included, and we don&apos;t guess them.</p>
          </Part>
          <Part title="What we never do">
            <ul className="list-disc pl-5 space-y-2">
              <li>Rate areas as good, bad or safe, or say who an area is “for”.</li>
              <li>Move an area up the list because Prospera has homes there.</li>
              <li>Show a number when there isn&apos;t enough data behind it.</li>
              <li>Save your answers in the finder. They stay in your browser.</li>
            </ul>
          </Part>
          <p>Something wrong? Use “Report incorrect information” at the bottom of any neighbourhood page, or email <a href="mailto:hello@prosperaproperties.co" className="underline underline-offset-4">hello@prosperaproperties.co</a>.</p>
        </div>
      </article>
    </>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><h2 className="text-2xl font-bold mb-3" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{title}</h2>{children}</section>;
}
