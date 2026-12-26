import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COMMUTES, DESTINATIONS, GEO_SOURCES, VIEW, districtBySlug, districts, neighboursOf, districtById, placesIn, rawDistrict } from "@/lib/nx/data";
import { ALIASES } from "@/lib/nx/aliases";
import { loadRent } from "@/lib/nx/view";
import { homeDistricts } from "@/lib/nx/publish";
import { fmtDate, fmtMonth, money, shown, statFor } from "@/lib/nx/format";
import { fmtM } from "@/lib/nx/match";
import { BEDS, BEDS_LABEL, HOME_TYPES, HOME_TYPE_LABEL, MODE_LABEL, type Beds, type HomeType, type Mode } from "@/lib/nx/types";
import { HomeCard, getHomes } from "../../_components/shared";
import NewsletterForm from "../../_components/NewsletterForm";
import { MapDefs, MiniMap } from "../_c/MapDefs";
import ReportForm from "../_c/ReportForm";

export const revalidate = 900;
export const dynamicParams = false;
export function generateStaticParams() { return districts().map((d) => ({ slug: d.slug })); }

const C = { navy: "#1F2F3A", burgundy: "#8B2030", border: "#D8D2C8", text: "#222222", sec: "#333333", muted: "#666666", bg: "#F7F5F2" };
const BASE = "https://residents.prosperaproperties.co";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ beds?: string; type?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const d = districtBySlug(slug); if (!d) return {};
  return {
    title: { absolute: `Renting in ${d.name}, London Ontario | Rents, Parks & Homes | Prospera` },
    description: `Typical asking rent, parks and trails, groceries, bus stops and travel times for the ${d.name} district of London, Ontario${d.aliases.length ? ` (including ${d.aliases.join(", ")})` : ""}.`,
    alternates: { canonical: `${BASE}/neighbourhoods/${d.slug}` },
    openGraph: { title: `Renting in ${d.name}, London Ontario`, url: `${BASE}/neighbourhoods/${d.slug}` },
  };
}

const CAT_TITLE: Record<string, string> = {
  grocery: "Grocery stores", pharmacy: "Pharmacies", cafe: "Cafés", gym: "Gyms", library: "Libraries", community: "Community and recreation centres",
  health: "Hospitals and clinics", school: "Schools", nature: "Nature areas and woods", park: "Parks",
};

export default async function DistrictPage({ params, searchParams }: Props) {
  const { slug } = await params; const sp = await searchParams;
  const d = districtBySlug(slug); if (!d) notFound();
  const beds = (BEDS.includes(sp.beds as Beds) ? sp.beds : "2") as Beds;
  const type = (HOME_TYPES.includes(sp.type as HomeType) ? sp.type : "all") as HomeType;
  const raw = rawDistrict(d.id);
  const f = d.facts;

  const [rent, allHomes] = await Promise.all([loadRent(), getHomes({}).catch(() => [])]);
  const where = await homeDistricts(allHomes).catch(() => new Map());
  const homes = allHomes.filter((h) => where.get(h.id)?.district === d.id);
  const agg = rent?.aggregates;
  const s = shown(statFor(agg, d.id, type, beds));
  const city = shown(statFor(agg, "city", type, beds));
  const unit = type === "room" ? "Private room" : `${BEDS_LABEL[beds]}${type === "all" ? ", any whole home" : `, ${HOME_TYPE_LABEL[type].toLowerCase()}`}`;
  const trend = (rent?.history ?? []).map((h) => ({ month: h.month, v: shown(statFor(h.aggregates, d.id, type, beds)) }));
  const places = placesIn(d.id);
  const near = neighboursOf(d.id).map((id) => districtById(id)!).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  const aliasInfo = ALIASES.filter((a) => a.districtSlug === d.slug);
  const q = (b: Beds, t: HomeType) => `?beds=${b}&type=${t}`;

  const crumbs = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Prospera for Renters", item: BASE },
      { "@type": "ListItem", position: 2, name: "Neighbourhoods", item: `${BASE}/neighbourhoods` },
      { "@type": "ListItem", position: 3, name: d.name, item: `${BASE}/neighbourhoods/${d.slug}` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }} />
      <MapDefs districts={districts()} w={VIEW.w} h={VIEW.h} />

      {/* A. At a glance */}
      <section className="px-5 sm:px-8 pt-8 pb-10 sm:pt-12" style={{ backgroundColor: C.navy }}>
        <div className="max-w-5xl mx-auto">
          <nav aria-label="Breadcrumb" className="text-sm mb-5" style={{ color: "rgba(250,248,245,0.65)" }}>
            <Link href="/neighbourhoods" className="hover:underline">Neighbourhoods</Link> <span aria-hidden="true">/</span> <span aria-current="page">{d.name}</span>
          </nav>
          <div className="flex items-start gap-6">
            <div className="hidden sm:block rounded-xl p-2" style={{ backgroundColor: "rgba(250,248,245,0.08)" }}>
              <MiniMap id={d.id} w={VIEW.w} h={VIEW.h} size={110} label={`Map of London with ${d.name} highlighted`} />
            </div>
            <div className="min-w-0">
              <h1 className="text-3xl sm:text-5xl font-bold leading-tight" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>Renting in {d.name}</h1>
              <p className="text-base sm:text-lg mt-2" style={{ color: "rgba(250,248,245,0.8)" }}>
                {d.aliases.length ? `Includes ${d.aliases.join(", ")}. ` : ""}One of London&apos;s 42 official planning districts, about {d.areaKm2} km².
              </p>
              <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: "rgba(250,248,245,0.6)" }}>Typical asking rent · {unit}</p>
                  {s.ok ? (
                    <p className="text-4xl font-bold" style={{ color: "#FAF8F5", fontVariantNumeric: "tabular-nums" }}>{money(s.median)}<span className="text-base font-medium" style={{ color: "rgba(250,248,245,0.65)" }}> /month</span></p>
                  ) : (
                    <p className="text-xl font-semibold" style={{ color: "#FAF8F5" }}>Not enough recent listings{s.n ? ` (${s.n})` : ""}</p>
                  )}
                </div>
                <p className="text-[15px]" style={{ color: "rgba(250,248,245,0.8)" }}>
                  {homes.length ? `${homes.length} Prospera ${homes.length === 1 ? "home" : "homes"} available now` : "No Prospera homes here right now"}
                </p>
              </div>
              {rent && <p className="text-sm mt-3" style={{ color: "rgba(250,248,245,0.55)" }}>Rents from listings seen {fmtDate(rent.windowStart)} to {fmtDate(rent.windowEnd)}.{rent.stale ? " These numbers are more than two weeks old." : ""}</p>}
            </div>
          </div>
        </div>
      </section>

      {/* home type / bedroom switch (plain links: work without JavaScript) */}
      <section className="px-5 sm:px-8 py-4 bg-white border-b" style={{ borderColor: C.border }}>
        <div className="max-w-5xl mx-auto flex flex-col gap-3">
          <Switch label="Bedrooms" items={BEDS.map((b) => ({ key: b, label: BEDS_LABEL[b], href: q(b, type === "room" ? "all" : type), on: b === beds && type !== "room" }))} />
          <Switch label="Home type" items={HOME_TYPES.map((t) => ({ key: t, label: HOME_TYPE_LABEL[t], href: q(beds, t), on: t === type }))} />
        </div>
      </section>

      {/* B. Cost */}
      <Section title="What it costs to live here" eyebrow="Rent">
        {s.ok ? (
          <div className="grid gap-4 sm:grid-cols-4">
            <Stat label="Typical (median)" value={money(s.median)} strong />
            <Stat label="Average" value={money(s.mean)} />
            <Stat label="Most listings" value={`${money(s.p25)}–${money(s.p75)}`} />
            <Stat label="Listings counted" value={String(s.n)} note={s.limited ? "Limited data" : undefined} />
          </div>
        ) : (
          <p className="text-base" style={{ color: C.sec }}>Fewer than 5 recent listings for {unit.toLowerCase()} in {d.name}, so we don&apos;t show a number. Try another bedroom count or “Any whole home”.</p>
        )}
        {city.ok && <p className="text-[15px] mt-4" style={{ color: C.sec }}>All of London, same home type and dates: <b>{money(city.median)}</b> typical across {city.n} listings.</p>}

        <div className="mt-8">
          <h3 className="text-lg font-bold mb-2" style={{ color: C.navy }}>Over time</h3>
          <Trend points={trend} />
        </div>

        <div className="mt-8 rounded-xl p-5 text-[15px] space-y-2" style={{ backgroundColor: C.bg, color: C.sec }}>
          <p>These are <b>advertised asking rents</b>, not what current tenants pay or what a lease is finally signed for. Each listing counts once, and private rooms are never mixed with whole homes.</p>
          <p>We don&apos;t know which utilities each listing includes, so don&apos;t assume rent covers them. {s.ok && <Link href={`/tools/rental-cost?rent=${s.median}`} className="font-semibold underline underline-offset-4" style={{ color: C.navy }}>Work out the full monthly cost</Link>}</p>
        </div>
      </Section>

      {/* C. Everyday life */}
      <Section title="What everyday life looks like" eyebrow="Nearby" white>
        <p className="text-[15px] mb-6" style={{ color: C.muted }}>
          Distances are straight-line from a point inside the district ({raw.refLabel}), not walking routes. Your street could be closer or farther.
        </p>
        <div className="grid gap-4 sm:grid-cols-3 mb-8">
          <Stat label="Bus stops" value={String(f.transitStops)} note={`${f.stopsPerKm2} per km²`} />
          <Stat label="Grocery stores" value={String(f.grocery)} note={f.nearest.grocery ? `Nearest ${fmtM(f.nearest.grocery.m)} from the point` : undefined} />
          <Stat label="Named parks" value={String(f.parks)} note={f.parksHa ? `About ${f.parksHa} hectares` : undefined} />
        </div>

        {(f.trails.length > 0 || f.majorGreen.length > 0) && (
          <div className="mb-8">
            <h3 className="text-lg font-bold mb-2" style={{ color: C.navy }}>Trails and large green spaces</h3>
            <ul className="space-y-1.5 text-[15px]" style={{ color: C.sec }}>
              {f.trails.map((t) => <li key={t.name}><b style={{ color: C.text }}>{t.name}</b>: passes through this district ({t.km} km mapped inside London in total)</li>)}
              {f.majorGreen.map((g) => <li key={g}><b style={{ color: C.text }}>{g}</b></li>)}
            </ul>
            <p className="text-sm mt-2" style={{ color: C.muted }}>Rules for city nature areas (trails, dogs, leashes) are set by the city and the conservation authority. <a href="https://thamesriver.on.ca/parks-recreation-natural-areas/londons-esas/" className="underline underline-offset-4" rel="noopener">Check the current rules</a>.</p>
          </div>
        )}

        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {["grocery", "pharmacy", "cafe", "gym", "nature", "park", "library", "community", "health", "school"].filter((k) => places[k]?.length).map((k) => (
            <div key={k}>
              <h3 className="text-base font-bold mb-1.5" style={{ color: C.navy }}>{CAT_TITLE[k]} <span className="font-normal" style={{ color: C.muted }}>({places[k].length})</span></h3>
              <ul className="text-[15px] space-y-1" style={{ color: C.sec }}>
                {places[k].slice(0, 6).map((p, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span>{p.name}{p.ha ? <span style={{ color: C.muted }}> · {p.ha} ha</span> : null}{p.note && k === "school" ? <span style={{ color: C.muted }}> · {p.note}</span> : null}</span>
                    <span className="shrink-0" style={{ color: C.muted, fontVariantNumeric: "tabular-nums" }}>{fmtM(p.m)}</span>
                  </li>
                ))}
              </ul>
              {k === "school" && <p className="text-sm mt-1.5" style={{ color: C.muted }}>Living nearby doesn&apos;t guarantee a spot. Check the school board for which school serves an address.</p>}
            </div>
          ))}
        </div>
      </Section>

      {/* Commute */}
      <Section title="Getting around" eyebrow="Travel times">
        <p className="text-[15px] mb-4" style={{ color: C.muted }}>Typical times on the road network from {raw.refLabel}, with no traffic. Bus times aren&apos;t included yet: <a href="https://www.londontransit.ca/plan-a-trip/schedules/" className="underline underline-offset-4" rel="noopener">check LTC schedules</a>.</p>
        <div className="overflow-x-auto rounded-xl bg-white" style={{ boxShadow: "0 0 0 1px #D8D2C8" }}>
          <table className="w-full text-[15px] min-w-[520px]">
            <caption className="sr-only">Travel times from {d.name}</caption>
            <thead><tr style={{ color: C.muted }} className="text-left text-sm"><th className="p-3 font-semibold">To</th>{(["drive", "bike", "walk"] as Mode[]).map((m) => <th key={m} className="p-3 font-semibold">{MODE_LABEL[m]}</th>)}</tr></thead>
            <tbody>
              {DESTINATIONS.map((dest) => (
                <tr key={dest.key} className="border-t" style={{ borderColor: C.border, color: C.sec }}>
                  <th scope="row" className="p-3 text-left font-semibold" style={{ color: C.text }}>{dest.label}</th>
                  {(["drive", "bike", "walk"] as Mode[]).map((m) => {
                    const t = COMMUTES[d.id]?.[dest.key]?.[m];
                    return <td key={m} className="p-3" style={{ fontVariantNumeric: "tabular-nums" }}>{t ? (m === "walk" && t.min > 90 ? <span style={{ color: C.muted }}>Over 90 min</span> : <>{t.min} min <span style={{ color: C.muted }}>· {t.km} km</span></>) : <span style={{ color: C.muted }}>Not available</span>}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {/* E. Homes */}
      <Section title={`Prospera homes in ${d.name}`} eyebrow="Available now" white>
        {homes.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{homes.map((h) => <HomeCard key={h.id} h={h} />)}</div>
        ) : (
          <div className="rounded-2xl border p-7 sm:p-9" style={{ borderColor: C.border, backgroundColor: C.bg }}>
            <p className="text-xl font-bold mb-1" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>No Prospera homes match right now.</p>
            <p className="text-[15px] mb-5" style={{ color: C.sec }}>Other landlords may have homes here. If you&apos;d like, we can email you when we have a home that fits. You can stop any time.</p>
            <div className="max-w-lg"><NewsletterForm source={`nx-${d.slug}`} cta="Email me" /></div>
            <p className="text-sm mt-3" style={{ color: C.muted }}>We only email if you ask. See our <a href="https://www.prosperaproperties.co/privacy" className="underline underline-offset-4">privacy policy</a>.</p>
            <Link href="/homes" className="inline-block mt-4 text-[15px] font-semibold underline underline-offset-4" style={{ color: C.navy }}>See every Prospera home</Link>
          </div>
        )}
      </Section>

      {/* Nearby + sources */}
      <Section title="Nearby districts" eyebrow="Keep exploring">
        <ul className="flex flex-wrap gap-2">
          {near.map((n) => (
            <li key={n.id}><Link href={`/neighbourhoods/${n.slug}`} className="inline-flex items-center gap-2 rounded-full border bg-white px-4 py-2 text-[15px]" style={{ borderColor: C.border, color: C.navy }}>{n.name}</Link></li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
          <Link href={`/neighbourhoods?d=${d.slug}`} className="font-semibold underline underline-offset-4" style={{ color: C.navy }}>See {d.name} on the map</Link>
          <Link href={`/neighbourhoods/compare?ids=${[d.slug, ...near.slice(0, 2).map((n) => n.slug)].join(",")}&beds=${beds}&type=${type}`} className="font-semibold underline underline-offset-4" style={{ color: C.navy }}>Compare with nearby districts</Link>
        </div>

        <div className="mt-12 border-t pt-6 text-sm space-y-1.5" style={{ borderColor: C.border, color: C.muted }}>
          <p className="font-semibold" style={{ color: C.sec }}>Sources</p>
          <p>District boundary: City of London planning districts{raw.lastEdited ? `, boundary last edited ${fmtDate(raw.lastEdited)}` : ""}. {raw.infoUrl && <a href={raw.infoUrl} className="underline underline-offset-4" rel="noopener">City of London profile of {d.name}</a>}</p>
          {aliasInfo.map((a) => <p key={a.name}>{a.name}: {a.basis}</p>)}
          <p>Places, parks and trails: © OpenStreetMap contributors, retrieved {fmtDate(GEO_SOURCES.places.retrievedAt)}. Travel times: OSRM routing on OpenStreetMap data, calculated {fmtDate(GEO_SOURCES.commutes.retrievedAt)}.</p>
          <p>Rents: local rental listings collected each week by Prospera{rent ? `, seen ${fmtDate(rent.windowStart)} to ${fmtDate(rent.windowEnd)}` : ""}. <Link href="/neighbourhoods/about-the-data" className="underline underline-offset-4">How we get these numbers</Link></p>
          <ReportForm slug={d.slug} />
        </div>
      </Section>
    </>
  );
}

function Section({ title, eyebrow, white, children }: { title: string; eyebrow: string; white?: boolean; children: React.ReactNode }) {
  return (
    <section className={`px-5 sm:px-8 py-14 sm:py-16 ${white ? "bg-white" : ""}`}>
      <div className="max-w-5xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: C.muted }}>{eyebrow}</p>
        <h2 className="text-2xl sm:text-3xl font-bold mb-6" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{title}</h2>
        {children}
      </div>
    </section>
  );
}

function Stat({ label, value, note, strong }: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <div className="rounded-xl bg-white p-5" style={{ boxShadow: "0 0 0 1px #D8D2C8" }}>
      <p className="text-sm" style={{ color: C.muted }}>{label}</p>
      <p className={`${strong ? "text-3xl" : "text-2xl"} font-bold mt-1`} style={{ color: C.navy, fontVariantNumeric: "tabular-nums" }}>{value}</p>
      {note && <p className="text-sm mt-1" style={{ color: C.sec }}>{note}</p>}
    </div>
  );
}

function Switch({ label, items }: { label: string; items: { key: string; label: string; href: string; on: boolean }[] }) {
  return (
    <div className="flex items-center gap-3 overflow-x-auto">
      <span className="text-sm font-semibold shrink-0" style={{ color: C.muted }}>{label}</span>
      <div className="flex gap-1.5">
        {items.map((i) => (
          <Link key={i.key} href={i.href} scroll={false} rel="nofollow" aria-current={i.on ? "true" : undefined}
            className="shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold border transition-colors"
            style={i.on ? { backgroundColor: C.navy, color: "#FAF8F5", borderColor: C.navy } : { backgroundColor: "#FFFFFF", color: C.navy, borderColor: C.border }}>
            {i.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

function Trend({ points }: { points: { month: string; v: ReturnType<typeof shown> }[] }) {
  const ok = points.filter((p) => p.v.ok) as { month: string; v: Extract<ReturnType<typeof shown>, { ok: true }> }[];
  if (ok.length < 2) {
    return <p className="text-[15px]" style={{ color: C.sec }}>We save one reading a month. {ok.length === 1 ? `So far: ${fmtMonth(ok[0].month)}, ${money(ok[0].v.median)}. ` : ""}A trend shows once there are two months with enough listings.</p>;
  }
  const W = 560, H = 160, pad = 36;
  const vals = ok.map((p) => p.v.median);
  const lo = Math.min(...vals) * 0.95, hi = Math.max(...vals) * 1.05;
  const x = (i: number) => pad + (i * (W - pad * 2)) / Math.max(1, points.length - 1);
  const y = (v: number) => H - 24 - ((v - lo) / (hi - lo || 1)) * (H - 48);
  // Only connect consecutive months that both have data; gaps stay gaps.
  const segs: string[] = []; let cur = "";
  points.forEach((p, i) => { if (p.v.ok) cur += `${cur ? "L" : "M"}${x(i)},${y(p.v.median)}`; else if (cur) { segs.push(cur); cur = ""; } });
  if (cur) segs.push(cur);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-xl" role="img" aria-label={`Typical asking rent by month: ${ok.map((p) => `${fmtMonth(p.month)} ${money(p.v.median)}`).join(", ")}`}>
      {segs.map((sg, i) => <path key={i} d={sg} fill="none" stroke="#1F2F3A" strokeWidth="2.5" />)}
      {points.map((p, i) => (
        <g key={p.month}>
          {p.v.ok ? <circle cx={x(i)} cy={y(p.v.median)} r="4" fill="#1F2F3A" /> : <text x={x(i)} y={H / 2} textAnchor="middle" fontSize="11" fill="#666666">no data</text>}
          {p.v.ok && <text x={x(i)} y={y(p.v.median) - 10} textAnchor="middle" fontSize="12" fill="#222222">{money(p.v.median)}</text>}
          <text x={x(i)} y={H - 4} textAnchor="middle" fontSize="12" fill="#666666">{fmtMonth(p.month)}</text>
        </g>
      ))}
    </svg>
  );
}
