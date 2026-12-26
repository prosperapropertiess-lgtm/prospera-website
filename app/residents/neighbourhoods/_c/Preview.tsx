// Homepage: four districts with the most recent listings, each with a mini-map and typical rent, linking to the explorer.
import Link from "next/link";
import { VIEW, districts } from "@/lib/nx/data";
import { loadRent } from "@/lib/nx/view";
import { money, shown, statFor } from "@/lib/nx/format";
import { MapDefs, MiniMap } from "./MapDefs";

const C = { navy: "#1F2F3A", border: "#D8D2C8", sec: "#333333", muted: "#666666" };

export default async function NeighbourhoodPreview() {
  const rent = await loadRent();
  const all = districts();
  const count = (id: string) => Object.values(rent?.aggregates[id]?.all ?? {}).reduce((n, s) => n + s.n, 0);
  const pick = rent ? [...all].sort((a, b) => count(b.id) - count(a.id)).slice(0, 4) : all.filter((d) => ["byron", "central-london", "north-london", "south-london"].includes(d.slug));
  return (
    <section className="px-5 sm:px-8 py-14 sm:py-20 bg-white">
      <MapDefs districts={all} w={VIEW.w} h={VIEW.h} />
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: C.muted }}>Neighbourhood Explorer</p>
          <h2 className="text-3xl sm:text-4xl font-bold leading-tight" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>Find your corner of London.</h2>
          <p className="text-base sm:text-lg mt-3 max-w-2xl mx-auto" style={{ color: C.sec }}>Compare rent, parks, shops and your commute across all 42 districts before you choose a home.</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pick.map((d) => {
            const s = shown(statFor(rent?.aggregates, d.id, "all", "2"));
            return (
              <li key={d.id}>
                <Link href={`/neighbourhoods/${d.slug}`} className="flex gap-4 items-center rounded-xl p-4 h-full transition-shadow hover:shadow-md" style={{ boxShadow: "0 0 0 1px #D8D2C8", backgroundColor: "#F7F5F2" }}>
                  <MiniMap id={d.id} w={VIEW.w} h={VIEW.h} size={60} />
                  <span>
                    <span className="block text-lg font-bold" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{d.name}</span>
                    <span className="block text-sm" style={{ color: C.sec }}>{s.ok ? `${money(s.median)} typical 2-bedroom` : `${d.facts.parks} parks · ${d.facts.transitStops} bus stops`}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="text-center mt-8">
          <Link href="/neighbourhoods" className="inline-block px-8 py-4 rounded text-xs font-semibold uppercase tracking-widest hover:opacity-85 transition-opacity" style={{ backgroundColor: "#8B2030", color: "#FAF8F5" }}>Explore the map</Link>
        </div>
      </div>
    </section>
  );
}
