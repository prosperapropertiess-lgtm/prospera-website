"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import type { OwnerFacts } from "@/lib/market/scan-check";
import type { PersonalNote } from "@/lib/owner-note";
import type { MapComp } from "./OwnerMap";

const OwnerMap = dynamic(() => import("./OwnerMap"), { ssr: false });

// The owner's rental analysis, short and simple. Big numbers, short words.
// Every number is real: our own scans of London listings, the ads Muse found,
// and what the owner told Ebin. If a number isn't there, its part is skipped.

type FeatureKey = "parking" | "laundry_in_unit" | "ac" | "yard" | "utilities_included" | "pets_ok";
type Features = Partial<Record<FeatureKey, boolean | null>>;
const FEATURE_ROWS: [FeatureKey, string][] = [
  ["parking", "Parking"], ["laundry_in_unit", "Laundry inside"], ["ac", "Air conditioning"],
  ["yard", "Yard"], ["utilities_included", "Utilities included"], ["pets_ok", "Pets OK"],
];

export interface SimpleReportData {
  token: string;
  owner_name: string | null;
  address: string | null;
  city: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  property_type: string | null;
  rent: number | null;
  rent_low: number | null;
  rent_high: number | null;
  lat: number | null;
  lng: number | null;
  comps: {
    address: string; rent: number; bedrooms?: number; bathrooms?: number;
    latitude?: number; longitude?: number; km?: number | null;
    url?: string | null; vs_home?: string | null; features?: Features | null;
  }[];
  home_features: Features | null;
  facts: OwnerFacts | null;
  note: PersonalNote | null;
}

const NAVY = "#1F2F3A", BURGUNDY = "#8B2030", BORDER = "#D8D2C8", WARM = "#F7F5F2", MUTED = "#666666", TEXT = "#222222";
const money = (n: number) => `$${Math.round(n).toLocaleString("en-CA")}`;
const titleCase = (s: string) => s.replace(/\b([a-z])([a-z]*)/g, (_, a: string, b: string) => a.toUpperCase() + b);
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });
const shortDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });

function haversine(a: [number, number], b: [number, number]) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function Section({ title, sub, children, white }: { title: string; sub?: string; children: React.ReactNode; white?: boolean }) {
  return (
    <section className="px-5 sm:px-8 py-14 sm:py-16" style={{ background: white ? "#FFFFFF" : WARM }}>
      <div className="max-w-3xl mx-auto">
        <h2 className="text-2xl sm:text-3xl font-bold mb-2" style={{ color: NAVY, fontFamily: "var(--font-cormorant)" }}>{title}</h2>
        {sub && <p className="text-base mb-8" style={{ color: MUTED }}>{sub}</p>}
        {!sub && <div className="mb-6" />}
        {children}
      </div>
    </section>
  );
}

function Mark({ v }: { v: boolean | null | undefined }) {
  if (v === true) return <span style={{ color: NAVY, fontWeight: 700 }}>Yes</span>;
  if (v === false) return <span style={{ color: MUTED }}>No</span>;
  return <span style={{ color: BORDER }}>–</span>;
}

export default function SimpleReport({ data }: { data: SimpleReportData }) {
  const first = data.owner_name?.trim().split(/\s+/)[0] || "there";
  const home = useMemo<[number, number] | null>(() => (data.lat != null && data.lng != null ? [data.lat, data.lng] : null), [data.lat, data.lng]);

  // Comps, nearest first, with a distance even when an older comp only has coordinates.
  const comps = useMemo(() => data.comps
    .filter((c) => c.address && c.rent)
    .map((c) => ({
      ...c,
      km: c.km ?? (home && c.latitude != null && c.longitude != null ? Math.round(haversine(home, [c.latitude, c.longitude]) * 10) / 10 : null),
    }))
    .sort((a, b) => (a.km ?? 999) - (b.km ?? 999))
    .slice(0, 10)
    .map((c, i) => ({ ...c, n: i + 1 })), [data.comps, home]);

  const pins: MapComp[] = useMemo(() => comps
    .filter((c) => c.latitude != null && c.longitude != null)
    .map((c) => ({ lat: c.latitude!, lng: c.longitude!, rent: c.rent, address: c.address, url: c.url, n: c.n })), [comps]);

  const groups = [
    { label: "Within 1 km", items: comps.filter((c) => c.km != null && c.km <= 1) },
    { label: "Within 5 km", items: comps.filter((c) => c.km != null && c.km > 1 && c.km <= 5) },
    { label: comps.some((c) => c.km != null) ? "Farther away" : "", items: comps.filter((c) => c.km == null || c.km > 5) },
  ].filter((g) => g.items.length);

  const gridComps = comps.filter((c) => c.features).slice(0, 4);
  const showGrid = !!data.home_features && gridComps.length >= 2;

  const f = data.facts;
  const rent = data.rent;
  const what = [data.bedrooms ? `${data.bedrooms}-bedroom` : null, data.property_type?.toLowerCase() || "home"].filter(Boolean).join(" ");
  const trendFirst = f?.trend[0], trendLast = f?.trend[f.trend.length - 1];

  return (
    <div style={{ fontFamily: "var(--font-dm-sans)", color: TEXT }}>
      {/* 1. The answer, first */}
      <section className="px-5 sm:px-8 pt-14 pb-16 sm:pt-20 sm:pb-20" style={{ background: NAVY }}>
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest mb-6" style={{ color: "rgba(250,248,245,0.55)" }}>Prospera Properties · Rental analysis</p>
          <p className="text-lg mb-3" style={{ color: "rgba(250,248,245,0.8)" }}>Hi {first},</p>
          <h1 className="text-3xl sm:text-5xl font-bold leading-tight mb-6" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>
            {rent
              ? <>We think your home should list at <span style={{ whiteSpace: "nowrap" }}>{money(rent)}</span> a month.</>
              : <>Here is what homes like yours rent for.</>}
          </h1>
          {data.address && <p className="text-base mb-2" style={{ color: "rgba(250,248,245,0.8)" }}>{titleCase(data.address)}{data.city && !data.address.toLowerCase().includes(data.city.toLowerCase()) ? `, ${data.city}` : ""} · {what}</p>}
          {data.rent_low && data.rent_high && (
            <p className="text-base" style={{ color: "rgba(250,248,245,0.8)" }}>Homes like yours list for {money(data.rent_low)} to {money(data.rent_high)}.</p>
          )}
          {f && (
            <p className="text-sm mt-8" style={{ color: "rgba(250,248,245,0.55)" }}>
              Made by Ebin from {f.count} real {f.group} for rent in London. Market numbers updated {day(f.scanned_on)}. They update every week.
            </p>
          )}
        </div>
      </section>

      {/* 2. What you told us + our plan */}
      {data.note && (data.note.told_us.length > 0 || data.note.plan.length > 0) && (
        <Section title="You told us. Here is our plan." white>
          <div className="grid sm:grid-cols-2 gap-5">
            {data.note.told_us.length > 0 && (
              <div className="rounded-xl border p-7" style={{ borderColor: BORDER, background: WARM }}>
                <p className="text-xs font-semibold uppercase tracking-widest mb-4" style={{ color: MUTED }}>What you told us</p>
                <ul className="flex flex-col gap-3">
                  {data.note.told_us.map((t) => <li key={t} className="text-base leading-snug flex gap-3"><span style={{ color: BORDER }}>•</span><span>{t}</span></li>)}
                </ul>
              </div>
            )}
            {data.note.plan.length > 0 && (
              <div className="rounded-xl border p-7" style={{ borderColor: BORDER, background: "#FFFFFF", borderLeft: `3px solid ${BURGUNDY}` }}>
                <p className="text-xs font-semibold uppercase tracking-widest mb-4" style={{ color: MUTED }}>Our plan</p>
                <ol className="flex flex-col gap-3">
                  {data.note.plan.map((t, i) => <li key={t} className="text-base leading-snug flex gap-3"><span className="font-semibold" style={{ color: MUTED }}>{i + 1}</span><span>{t}</span></li>)}
                </ol>
              </div>
            )}
          </div>
        </Section>
      )}

      {/* 3. Map + the homes */}
      {comps.length > 0 && (
        <Section title="Homes for rent near you" sub={`${comps.length} real homes for rent right now. Tap one to see the ad.`}>
          {home && pins.length > 0 && <div className="mb-8"><OwnerMap home={home} comps={pins} /></div>}
          {groups.map((g) => (
            <div key={g.label || "all"} className="mb-8 last:mb-0">
              {g.label && <p className="text-sm font-semibold mb-3" style={{ color: TEXT }}>{g.label} <span className="font-normal" style={{ color: MUTED }}>· {g.items.length}</span></p>}
              <div className="flex flex-col gap-3">
                {g.items.map((c) => (
                  <div key={c.n} className="rounded-xl border bg-white p-5" style={{ borderColor: BORDER }}>
                    <div className="flex items-baseline justify-between gap-4 flex-wrap">
                      <p className="text-base font-semibold"><span style={{ color: MUTED, fontWeight: 500 }}>{c.n}.</span> {c.address.replace(/,\s*Canada$/i, "")}</p>
                      <p className="text-xl font-bold" style={{ color: NAVY }}>{money(c.rent)}<span className="text-sm font-normal" style={{ color: MUTED }}>/mo</span></p>
                    </div>
                    <p className="text-sm mt-1" style={{ color: MUTED }}>
                      {[c.km != null ? (c.km < 0.2 ? "Very close" : c.km < 1 ? `${Math.round(c.km * 10) * 100} m away` : `${c.km} km away`) : null, c.bedrooms ? `${c.bedrooms} bed` : null, c.bathrooms ? `${c.bathrooms} bath` : null].filter(Boolean).join(" · ")}
                    </p>
                    {c.vs_home && <p className="text-sm mt-3" style={{ color: "#333333" }}>{c.vs_home}</p>}
                    {c.url && (
                      <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold border-b pb-px mt-3 transition-opacity hover:opacity-60" style={{ color: NAVY, borderColor: BORDER }}>See the ad ↗</a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </Section>
      )}

      {/* 4. Side by side */}
      {showGrid && (
        <Section title="Your home vs. homes near you" sub="What each ad says it has." white>
          <div className="overflow-x-auto rounded-xl border" style={{ borderColor: BORDER }}>
            <table className="w-full text-sm" style={{ borderCollapse: "collapse", minWidth: 480 }}>
              <thead>
                <tr style={{ background: WARM }}>
                  <th className="text-left p-3 font-semibold" style={{ color: MUTED }}></th>
                  <th className="p-3 font-bold" style={{ color: NAVY }}>Yours</th>
                  {gridComps.map((c) => <th key={c.n} className="p-3 font-semibold" style={{ color: TEXT }}>#{c.n}<br /><span className="font-normal" style={{ color: MUTED }}>{money(c.rent)}</span></th>)}
                </tr>
              </thead>
              <tbody>
                {FEATURE_ROWS.map(([k, label]) => (
                  <tr key={k} style={{ borderTop: `1px solid ${BORDER}` }}>
                    <td className="p-3 font-medium">{label}</td>
                    <td className="p-3 text-center" style={{ background: "rgba(31,47,58,0.04)" }}><Mark v={data.home_features?.[k]} /></td>
                    {gridComps.map((c) => <td key={c.n} className="p-3 text-center"><Mark v={c.features?.[k]} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm mt-3" style={{ color: MUTED }}>– means the ad doesn&apos;t say.</p>
        </Section>
      )}

      {/* 5. The cost of the wrong price */}
      {rent && (
        <Section title="Why the right price matters" sub="An empty month costs more than you think.">
          <div className="grid sm:grid-cols-2 gap-5 mb-6">
            <div className="rounded-xl border bg-white p-7" style={{ borderColor: BORDER }}>
              <p className="text-base mb-2" style={{ color: MUTED }}>Ask $100 more a month</p>
              <p className="text-3xl font-bold" style={{ color: NAVY }}>+$1,200</p>
              <p className="text-base mt-1" style={{ color: MUTED }}>more in a whole year</p>
            </div>
            <div className="rounded-xl border bg-white p-7" style={{ borderColor: BORDER }}>
              <p className="text-base mb-2" style={{ color: MUTED }}>Sit empty for 1 month</p>
              <p className="text-3xl font-bold" style={{ color: NAVY }}>−{money(rent)}</p>
              <p className="text-base mt-1" style={{ color: MUTED }}>gone, and you can&apos;t get it back</p>
            </div>
          </div>
          <p className="text-base leading-relaxed">
            {rent >= 1200
              ? <>One empty month costs you more than a full year of asking $100 extra. That&apos;s why we price it right from day one.</>
              : <>One empty month wipes out most of a year of asking $100 extra. That&apos;s why we price it right from day one.</>}
          </p>
          {f?.drops && f.drops.dropped > 0 && (
            <p className="text-base leading-relaxed mt-4">
              We watched {f.drops.watched} {f.group} that stayed on the market for a while. <strong>{f.drops.dropped} of them had to lower their price</strong>
              {f.drops.typical_drop ? <>, most by about {money(f.drops.typical_drop)}</> : null}.
            </p>
          )}
        </Section>
      )}

      {/* 6. What helps */}
      {f && (f.laundry || (f.pets && f.pets.allow_pct < 50)) && (
        <Section title="What helps your rent" sub={`From ${f.count} ${f.group} for rent in London right now.`} white>
          <div className="flex flex-col gap-4">
            {f.laundry && (
              <div className="rounded-xl border p-6" style={{ borderColor: BORDER, background: WARM }}>
                <p className="text-lg font-semibold mb-1">Laundry inside the home</p>
                <p className="text-base" style={{ color: "#333333" }}>Homes like yours with laundry inside list for about <strong>{money(f.laundry.diff)} more a month</strong> ({money(f.laundry.in_unit)} vs. {money(f.laundry.other)}).</p>
              </div>
            )}
            {f.pets && f.pets.allow_pct < 50 && (
              <div className="rounded-xl border p-6" style={{ borderColor: BORDER, background: WARM }}>
                <p className="text-lg font-semibold mb-1">Saying yes to pets</p>
                <p className="text-base" style={{ color: "#333333" }}>Only <strong>{f.pets.allow_pct}% of homes like yours</strong> say yes to pets. Saying yes means more people can pick your home.</p>
              </div>
            )}
          </div>
        </Section>
      )}

      {/* 7. Where prices are going */}
      {f && f.trend.length >= 3 && trendFirst && trendLast && (
        <Section title="Where prices are going" sub={`The middle price for ${f.group} in London, week by week.`}>
          <Trend points={f.trend} />
          <p className="text-base mt-5">
            On {day(trendFirst.date)}, it was about <strong>{money(trendFirst.median)}</strong>. Now it&apos;s about <strong>{money(trendLast.median)}</strong>.{" "}
            {Math.abs(trendLast.median - trendFirst.median) / trendFirst.median < 0.01 ? "Prices are holding steady." : trendLast.median > trendFirst.median ? "Prices are going up a little." : "Prices are going down a little."}
          </p>
        </Section>
      )}

      {/* 8. One next step */}
      <section className="px-5 sm:px-8 py-16 sm:py-20 text-center" style={{ background: NAVY }}>
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>Ready to get started?</h2>
          <p className="text-base mb-8" style={{ color: "rgba(250,248,245,0.75)" }}>Sign the agreement and we get to work. You make every final call.</p>
          <a href={`/onboard/${data.token}/agreement`} className="inline-block px-8 py-4 text-xs font-semibold uppercase tracking-widest rounded transition-opacity hover:opacity-80" style={{ backgroundColor: BURGUNDY, color: "#FAF8F5" }}>
            I&apos;m in. Let&apos;s sign.
          </a>
        </div>
      </section>
    </div>
  );
}

function Trend({ points }: { points: { date: string; median: number }[] }) {
  const w = 600, h = 160, pad = 28;
  const vals = points.map((p) => p.median);
  const lo = Math.min(...vals) - 50, hi = Math.max(...vals) + 50;
  const x = (i: number) => pad + (i * (w - pad * 2)) / Math.max(1, points.length - 1);
  const y = (v: number) => h - pad - ((v - lo) / (hi - lo || 1)) * (h - pad * 2);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.median).toFixed(1)}`).join(" ");
  return (
    <div className="rounded-xl border bg-white p-4" style={{ borderColor: BORDER }}>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Middle rent over time">
        <path d={d} fill="none" stroke={NAVY} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={p.date}>
            <circle cx={x(i)} cy={y(p.median)} r={4} fill="#FFFFFF" stroke={NAVY} strokeWidth={2} />
            {(i === 0 || i === points.length - 1) && (
              <text x={x(i)} y={y(p.median) - 12} textAnchor={i === 0 ? "start" : "end"} fontSize={14} fontWeight={600} fill={TEXT}>{money(p.median)}</text>
            )}
            <text x={x(i)} y={h - 6} textAnchor="middle" fontSize={12} fill={MUTED}>{shortDay(p.date)}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
