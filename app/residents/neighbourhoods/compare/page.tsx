import type { Metadata } from "next";
import Link from "next/link";
import { COMMUTES, DESTINATIONS, VIEW, districtBySlug, districts } from "@/lib/nx/data";
import { loadHomes, loadRent } from "@/lib/nx/view";
import { fmtDate, money, shown, statFor } from "@/lib/nx/format";
import { fmtM } from "@/lib/nx/match";
import { BEDS, BEDS_LABEL, HOME_TYPES, HOME_TYPE_LABEL, MODE_LABEL, type Beds, type HomeType, type Mode } from "@/lib/nx/types";
import { MapDefs, MiniMap } from "../_c/MapDefs";

export const metadata: Metadata = {
  title: { absolute: "Compare London neighbourhoods | Prospera for Renters" },
  robots: { index: false, follow: true },
};

const C = { navy: "#1F2F3A", border: "#D8D2C8", text: "#222222", sec: "#333333", muted: "#666666" };
type SP = Promise<{ ids?: string; beds?: string; type?: string; to?: string; mode?: string }>;

export default async function ComparePage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const list = (sp.ids ?? "").split(",").map((s) => districtBySlug(s)).filter((d): d is NonNullable<typeof d> => !!d).slice(0, 3);
  const beds = (BEDS.includes(sp.beds as Beds) ? sp.beds : "2") as Beds;
  const type = (HOME_TYPES.includes(sp.type as HomeType) ? sp.type : "all") as HomeType;
  const dest = DESTINATIONS.find((d) => d.key === sp.to) ?? DESTINATIONS[0];
  const mode = (["drive", "bike", "walk"].includes(sp.mode ?? "") ? sp.mode : "drive") as Mode;
  const [rent, homes] = await Promise.all([loadRent(), loadHomes()]);
  const unit = type === "room" ? "Private room" : `${BEDS_LABEL[beds]}, ${HOME_TYPE_LABEL[type].toLowerCase()}`;

  if (list.length < 2) {
    return (
      <section className="px-5 sm:px-8 py-20 text-center">
        <h1 className="text-3xl font-bold mb-3" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>Pick two or three areas to compare.</h1>
        <Link href="/neighbourhoods" className="font-semibold underline underline-offset-4" style={{ color: C.navy }}>Back to the map</Link>
      </section>
    );
  }

  const rents = list.map((d) => shown(statFor(rent?.aggregates, d.id, type, beds)));
  const times = list.map((d) => COMMUTES[d.id]?.[dest.key]?.[mode] ?? null);
  const lowest = Math.min(...rents.map((r) => (r.ok ? r.median : Infinity)));
  const fastest = Math.min(...times.map((t) => t?.min ?? Infinity));
  const homeCount = list.map((d) => homes.filter((h) => h.district === d.id).length);

  const rows: { label: string; cells: React.ReactNode[] }[] = [
    { label: "Typical asking rent", cells: rents.map((r) => (r.ok ? <span key="r"><b className="text-lg" style={{ color: C.navy }}>{money(r.median)}</b>{r.median === lowest && rents.filter((x) => x.ok).length > 1 ? <span className="block text-sm" style={{ color: C.sec }}>Lowest of these</span> : null}{r.limited ? <span className="block text-sm">Limited data</span> : null}</span> : <span key="r" style={{ color: C.muted }}>Not enough listings</span>)) },
    { label: "Most listings", cells: rents.map((r) => (r.ok ? `${money(r.p25)}–${money(r.p75)}` : "—")) },
    { label: "Listings counted", cells: rents.map((r) => String(r.n)) },
    { label: "Prospera homes now", cells: homeCount.map(String) },
    { label: `${MODE_LABEL[mode]} to ${dest.label}`, cells: times.map((t) => (t ? <span key="t">{t.min} min · {t.km} km{t.min === fastest ? <span className="block text-sm" style={{ color: C.sec }}>Shortest of these</span> : null}</span> : "Not available")) },
    { label: "Grocery stores", cells: list.map((d) => `${d.facts.grocery}${d.facts.nearest.grocery ? ` · nearest ${fmtM(d.facts.nearest.grocery.m)}` : ""}`) },
    { label: "Gyms", cells: list.map((d) => String(d.facts.gym)) },
    { label: "Cafés", cells: list.map((d) => String(d.facts.cafe)) },
    { label: "Bus stops", cells: list.map((d) => `${d.facts.transitStops} · ${d.facts.stopsPerKm2}/km²`) },
    { label: "Named trails", cells: list.map((d) => (d.facts.trails.length ? d.facts.trails.map((t) => t.name).join(", ") : "None mapped")) },
    { label: "Large parks and woods", cells: list.map((d) => (d.facts.majorGreen.length ? d.facts.majorGreen.slice(0, 3).join(", ") : "None 10 ha or larger")) },
    { label: "Size", cells: list.map((d) => `${d.areaKm2} km²`) },
  ];

  return (
    <>
      <MapDefs districts={districts()} w={VIEW.w} h={VIEW.h} />
      <section className="px-5 sm:px-8 pt-10 pb-8" style={{ backgroundColor: C.navy }}>
        <div className="max-w-5xl mx-auto">
          <Link href={`/neighbourhoods?cmp=${list.map((d) => d.slug).join(",")}&beds=${beds}&type=${type}`} className="text-sm hover:underline" style={{ color: "rgba(250,248,245,0.65)" }}>← Back to the map</Link>
          <h1 className="text-3xl sm:text-4xl font-bold mt-3" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>{list.map((d) => d.name).join(" vs ")}</h1>
          <p className="text-[15px] mt-2" style={{ color: "rgba(250,248,245,0.75)" }}>Same home type ({unit}), same dates{rent ? ` (${fmtDate(rent.windowStart)} to ${fmtDate(rent.windowEnd)})` : ""}, same method for every area.</p>
        </div>
      </section>
      <section className="px-5 sm:px-8 py-10">
        <div className="max-w-5xl mx-auto">
          <form className="flex flex-wrap gap-3 mb-6 items-end" method="get">
            <input type="hidden" name="ids" value={list.map((d) => d.slug).join(",")} />
            <Sel name="beds" label="Bedrooms" value={beds} opts={BEDS.map((b) => [b, BEDS_LABEL[b]])} />
            <Sel name="type" label="Home type" value={type} opts={HOME_TYPES.map((t) => [t, HOME_TYPE_LABEL[t]])} />
            <Sel name="to" label="Travel to" value={dest.key} opts={DESTINATIONS.map((d) => [d.key, d.label])} />
            <Sel name="mode" label="By" value={mode} opts={(["drive", "bike", "walk"] as Mode[]).map((m) => [m, MODE_LABEL[m]])} />
            <button className="px-5 py-2.5 rounded-lg border font-semibold min-h-[44px]" style={{ borderColor: C.navy, color: C.navy }}>Update</button>
          </form>
          <div className="overflow-x-auto rounded-2xl bg-white" style={{ boxShadow: "0 0 0 1px #D8D2C8" }}>
            <table className="w-full text-[15px] min-w-[600px]">
              <caption className="sr-only">Comparison of {list.map((d) => d.name).join(", ")}</caption>
              <thead>
                <tr>
                  <th className="sticky left-0 bg-white p-4 w-44" />
                  {list.map((d) => (
                    <th key={d.id} scope="col" className="p-4 text-left align-bottom">
                      <MiniMap id={d.id} w={VIEW.w} h={VIEW.h} size={56} />
                      <Link href={`/neighbourhoods/${d.slug}?beds=${beds}&type=${type}`} className="block mt-2 text-lg font-bold underline-offset-4 hover:underline" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{d.name}</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className="border-t align-top" style={{ borderColor: C.border, color: C.sec }}>
                    <th scope="row" className="sticky left-0 bg-white p-4 text-left text-sm font-semibold" style={{ color: C.muted }}>{r.label}</th>
                    {r.cells.map((c, i) => <td key={i} className="p-4" style={{ fontVariantNumeric: "tabular-nums" }}>{c}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm mt-4" style={{ color: C.muted }}>Rents are advertised asking rents. Travel times are typical, with no traffic, from a point inside each district. Counts are places mapped in OpenStreetMap. No area is “best”: it depends on what you need.</p>
        </div>
      </section>
    </>
  );
}

function Sel({ name, label, value, opts }: { name: string; label: string; value: string; opts: [string, string][] }) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold mb-1" style={{ color: "#333333" }}>{label}</span>
      <select name={name} defaultValue={value} className="rounded-lg border px-3 py-2.5 bg-white min-h-[44px]" style={{ borderColor: "#D8D2C8" }}>
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
