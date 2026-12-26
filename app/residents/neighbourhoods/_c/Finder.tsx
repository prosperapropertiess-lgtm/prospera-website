"use client";

// Four optional steps, then a ranked, explained list. Scores come from lib/nx/match.ts (rules, not AI).
// Everything stays in the browser: no address, email or preference leaves this page.

import { useMemo, useState } from "react";
import Link from "next/link";
import { rank, WANT_LABEL, WEIGHTS, type Prefs, type Want } from "@/lib/nx/match";
import { money, shown, statFor, track } from "@/lib/nx/format";
import { BEDS, BEDS_LABEL, HOME_TYPES, HOME_TYPE_LABEL, MODE_LABEL, type Aggregates, type Beds, type Commutes, type Destination, type DistrictLite, type HomeType, type Mode } from "@/lib/nx/types";
import { MiniMap } from "./MapDefs";
import NewsletterForm from "../../_components/NewsletterForm";

const C = { navy: "#1F2F3A", burgundy: "#8B2030", border: "#D8D2C8", text: "#222222", sec: "#333333", muted: "#666666", bg: "#F7F5F2" };
const STEPS = ["Budget", "Where you go", "What matters", "Your matches"];

export default function Finder(props: { districts: DistrictLite[]; rent: Aggregates | null; destinations: Destination[]; commutes: Commutes; view: { w: number; h: number }; homes: (string | null)[] }) {
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Prefs>({ budget: null, strictBudget: false, beds: "2", homeType: "all", dest: null, mode: "drive", maxMinutes: 20, wants: [], walkMetres: 800, includeUnknown: false });
  const [budgetText, setBudgetText] = useState("");
  const up = (patch: Partial<Prefs>) => setP((x) => ({ ...x, ...patch }));
  const destLabel = props.destinations.find((d) => d.key === p.dest)?.label;
  const results = useMemo(() => rank(props.districts, p, props.rent ?? {}, props.commutes, destLabel), [props.districts, p, props.rent, props.commutes, destLabel]);
  const visible = results.filter((r) => !r.hidden);
  const hidden = results.filter((r) => r.hidden);
  const byId = (id: string) => props.districts.find((d) => d.id === id)!;
  const homesIn = (id: string) => props.homes.filter((h) => h === id).length;
  const go = (n: number) => { setStep(n); if (n === 3) track("finder_completed", { wants: p.wants.length, dest: !!p.dest, budget: !!p.budget }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const field = "rounded-lg border px-3.5 py-3 text-base bg-white w-full min-h-[48px]";
  const chip = (on: boolean) => ({ backgroundColor: on ? C.navy : "#FFFFFF", color: on ? "#FAF8F5" : C.navy, borderColor: on ? C.navy : C.border });

  return (
    <div className="px-5 sm:px-8 py-10">
      <div className="max-w-3xl mx-auto">
        <ol className="flex gap-2 mb-8" aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s} className="flex-1">
              <button onClick={() => go(i)} className="w-full text-left" aria-current={i === step ? "step" : undefined}>
                <span className="block h-1.5 rounded-full mb-2" style={{ backgroundColor: i <= step ? C.navy : C.border }} />
                <span className="text-sm font-semibold" style={{ color: i === step ? C.navy : C.muted }}>{s}</span>
              </button>
            </li>
          ))}
        </ol>

        {step === 0 && (
          <Card title="What can you spend on rent each month?" sub="We compare it with the typical asking rent in each area.">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block sm:col-span-1">
                <span className="block text-sm font-semibold mb-1.5" style={{ color: C.sec }}>Monthly rent</span>
                <div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: C.muted }}>$</span>
                  <input inputMode="numeric" value={budgetText} onChange={(e) => { const t = e.target.value.replace(/[^\d]/g, ""); setBudgetText(t); up({ budget: t ? Number(t) : null }); }} className={`${field} pl-7`} style={{ borderColor: C.border }} placeholder="2000" />
                </div>
              </label>
              <label className="block">
                <span className="block text-sm font-semibold mb-1.5" style={{ color: C.sec }}>Bedrooms</span>
                <select value={p.beds} onChange={(e) => up({ beds: e.target.value as Beds })} disabled={p.homeType === "room"} className={field} style={{ borderColor: C.border }}>{BEDS.map((b) => <option key={b} value={b}>{BEDS_LABEL[b]}</option>)}</select>
              </label>
              <label className="block">
                <span className="block text-sm font-semibold mb-1.5" style={{ color: C.sec }}>Home type</span>
                <select value={p.homeType} onChange={(e) => up({ homeType: e.target.value as HomeType })} className={field} style={{ borderColor: C.border }}>{HOME_TYPES.map((t) => <option key={t} value={t}>{HOME_TYPE_LABEL[t]}</option>)}</select>
              </label>
            </div>
            <label className="flex items-start gap-3 mt-5 text-[15px] cursor-pointer" style={{ color: C.sec }}>
              <input type="checkbox" className="w-4 h-4 mt-1" checked={p.strictBudget} onChange={(e) => up({ strictBudget: e.target.checked })} />
              <span>Hide areas where typical rent is well over my budget <span style={{ color: C.muted }}>(only where there are enough listings to tell)</span></span>
            </label>
            <Nav next={() => go(1)} skip={() => { up({ budget: null }); setBudgetText(""); go(1); }} />
          </Card>
        )}

        {step === 1 && (
          <Card title="Where do you need to go most days?" sub="Work, school or anywhere you go often. We use typical travel times on the road network, without traffic.">
            <div className="grid gap-2 sm:grid-cols-2">
              {props.destinations.map((d) => (
                <button key={d.key} onClick={() => up({ dest: p.dest === d.key ? null : d.key })} aria-pressed={p.dest === d.key} className="text-left rounded-lg border px-4 py-3 text-[15px] font-semibold min-h-[48px]" style={chip(p.dest === d.key)}>{d.label}</button>
              ))}
            </div>
            <p className="text-sm mt-3" style={{ color: C.muted }}>Your own address and bus times aren&apos;t available yet. For buses, check <a href="https://www.londontransit.ca/plan-a-trip/" className="underline underline-offset-4" rel="noopener">LTC trip planning</a>.</p>
            {p.dest && (
              <div className="grid gap-4 sm:grid-cols-2 mt-5">
                <label className="block">
                  <span className="block text-sm font-semibold mb-1.5" style={{ color: C.sec }}>How you&apos;d get there</span>
                  <select value={p.mode} onChange={(e) => up({ mode: e.target.value as Mode })} className={field} style={{ borderColor: C.border }}>{(["drive", "bike", "walk"] as Mode[]).map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}</select>
                </label>
                <label className="block">
                  <span className="block text-sm font-semibold mb-1.5" style={{ color: C.sec }}>Longest trip you&apos;re OK with (one way)</span>
                  <select value={p.maxMinutes} onChange={(e) => up({ maxMinutes: Number(e.target.value) })} className={field} style={{ borderColor: C.border }}>{[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select>
                </label>
              </div>
            )}
            <Nav back={() => go(0)} next={() => go(2)} skip={() => { up({ dest: null }); go(2); }} />
          </Card>
        )}

        {step === 2 && (
          <Card title="What matters to you?" sub="Pick any. We only score what you pick.">
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(WANT_LABEL) as Want[]).map((w) => {
                const on = p.wants.includes(w);
                return <button key={w} onClick={() => up({ wants: on ? p.wants.filter((x) => x !== w) : [...p.wants, w] })} aria-pressed={on} className="text-left rounded-lg border px-4 py-3 text-[15px] font-semibold min-h-[48px]" style={chip(on)}>{WANT_LABEL[w]}</button>;
              })}
            </div>
            <label className="block mt-5 max-w-xs">
              <span className="block text-sm font-semibold mb-1.5" style={{ color: C.sec }}>“Nearby” means within</span>
              <select value={p.walkMetres} onChange={(e) => up({ walkMetres: Number(e.target.value) as Prefs["walkMetres"] })} className={field} style={{ borderColor: C.border }}>
                <option value={400}>400 m (about a 5-minute walk)</option>
                <option value={800}>800 m (about 10 minutes)</option>
                <option value={1200}>1.2 km (about 15 minutes)</option>
              </select>
            </label>
            <p className="text-sm mt-2" style={{ color: C.muted }}>Measured in a straight line from a point inside each district, so real walks are usually longer.</p>
            <Nav back={() => go(1)} next={() => go(3)} nextLabel="See my matches" />
          </Card>
        )}

        {step === 3 && (
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
              <h2 className="text-2xl font-bold" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>Areas that fit what you told us</h2>
              <button onClick={() => go(0)} className="text-[15px] font-semibold underline underline-offset-4" style={{ color: C.navy }}>Adjust preferences</button>
            </div>
            {!p.budget && !p.dest && !p.wants.length && <p className="text-[15px] mb-4" style={{ color: C.sec }}>You skipped every question, so there&apos;s nothing to rank by. <button onClick={() => go(0)} className="underline underline-offset-4 font-semibold" style={{ color: C.navy }}>Add a budget or what matters</button>, or <Link href="/neighbourhoods" className="underline underline-offset-4 font-semibold" style={{ color: C.navy }}>browse the map</Link>.</p>}
            <p className="text-sm mb-5" style={{ color: C.muted }}>
              How we score: {[p.budget && `budget ${WEIGHTS.affordability}`, p.dest && `travel time ${WEIGHTS.commute}`, p.wants.includes("nature") && `nature ${WEIGHTS.nature}`, (p.wants.includes("groceries") || p.wants.includes("cafes") || p.wants.includes("gyms")) && `everyday places ${WEIGHTS.essentials}`, p.wants.includes("transit") && `bus stops ${WEIGHTS.transit}`].filter(Boolean).join(", ") || "nothing picked yet"} (points each, rebalanced to 100). Prospera homes never move an area up. This is a starting point, not a verdict.
            </p>
            <label className="flex items-center gap-3 mb-5 text-[15px] cursor-pointer" style={{ color: C.sec }}>
              <input type="checkbox" className="w-4 h-4" checked={p.includeUnknown} onChange={(e) => up({ includeUnknown: e.target.checked })} /> Include areas where we can&apos;t check everything you asked for
            </label>

            <ol className="grid gap-3">
              {visible.slice(0, 8).map((r, i) => {
                const d = byId(r.id); const s = shown(statFor(props.rent, d.id, p.homeType, p.beds)); const n = homesIn(d.id);
                return (
                  <li key={r.id} className="rounded-xl bg-white p-5" style={{ boxShadow: "0 0 0 1px #D8D2C8" }}>
                    <div className="flex gap-4">
                      <MiniMap id={d.id} w={props.view.w} h={props.view.h} size={60} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-3">
                          <h3 className="text-xl font-bold" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{i + 1}. {d.name}</h3>
                          {r.score != null && <span className="text-sm font-semibold shrink-0" style={{ color: C.sec, fontVariantNumeric: "tabular-nums" }}>{r.score}/100 fit</span>}
                        </div>
                        <p className="text-[15px]" style={{ color: C.sec }}>{s.ok ? `${money(s.median)} typical asking rent` : "Not enough rent data"}{n ? ` · ${n} Prospera ${n === 1 ? "home" : "homes"} now` : ""}</p>
                        {r.partial && <p className="text-sm mt-1" style={{ color: C.text }}>We could check {r.coverage}% of what you asked for.</p>}
                        {r.good.length > 0 && <p className="text-[15px] mt-2" style={{ color: C.sec }}><b style={{ color: C.text }}>Fits:</b> {r.good.join(" · ")}</p>}
                        {r.short.length > 0 && <p className="text-[15px] mt-1" style={{ color: C.sec }}><b style={{ color: C.text }}>Falls short:</b> {r.short.join(" · ")}</p>}
                        {r.unknown.length > 0 && <p className="text-sm mt-1" style={{ color: C.muted }}>Unknown: {r.unknown.join(" · ")}</p>}
                        <div className="flex flex-wrap gap-x-5 gap-y-2 mt-3">
                          <Link href={`/neighbourhoods/${d.slug}?beds=${p.beds}&type=${p.homeType}`} className="text-[15px] font-semibold underline underline-offset-4" style={{ color: C.navy }}>Explore {d.name}</Link>
                          <Link href={`/neighbourhoods?d=${d.slug}&beds=${p.beds}&type=${p.homeType}${p.dest ? `&to=${p.dest}&mode=${p.mode}` : ""}`} className="text-[15px] font-semibold" style={{ color: C.navy }}>Show on map</Link>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            {visible.length >= 2 && (
              <Link href={`/neighbourhoods/compare?ids=${visible.slice(0, 3).map((r) => byId(r.id).slug).join(",")}&beds=${p.beds}&type=${p.homeType}${p.dest ? `&to=${p.dest}&mode=${p.mode}` : ""}`}
                className="inline-block mt-6 px-8 py-4 rounded text-xs font-semibold uppercase tracking-widest hover:opacity-85" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>
                Compare the top {Math.min(3, visible.length)}
              </Link>
            )}
            {visible.length === 0 && <p className="text-[15px]" style={{ color: C.sec }}>Nothing fits everything. Try a higher budget, a longer trip, or include areas we can&apos;t fully check.</p>}
            <div className="mt-10 rounded-2xl p-6 sm:p-7" style={{ backgroundColor: "#FFFFFF", boxShadow: "0 0 0 1px #D8D2C8" }}>
              <p className="text-lg font-bold" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>Want an email when a Prospera home fits?</p>
              <p className="text-[15px] mt-1 mb-4" style={{ color: C.sec }}>Optional. Your finder answers aren&apos;t sent with it. Stop any time.</p>
              <div className="max-w-lg"><NewsletterForm source="nx-finder" cta="Email me" /></div>
            </div>
            {hidden.length > 0 && <p className="text-sm mt-6" style={{ color: C.muted }}>{hidden.length} other areas are hidden ({[...new Set(hidden.map((h) => h.hiddenWhy))].join("; ").toLowerCase()}). <Link href="/neighbourhoods" className="underline underline-offset-4">See every area on the map</Link>.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function Card({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-6 sm:p-8" style={{ boxShadow: "0 0 0 1px #D8D2C8" }}>
      <h2 className="text-2xl font-bold" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{title}</h2>
      <p className="text-[15px] mt-1 mb-6" style={{ color: C.sec }}>{sub}</p>
      {children}
    </section>
  );
}

function Nav({ back, next, skip, nextLabel = "Next" }: { back?: () => void; next: () => void; skip?: () => void; nextLabel?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-8">
      <button onClick={next} className="px-8 py-4 rounded text-xs font-semibold uppercase tracking-widest hover:opacity-85 transition-opacity active:scale-[0.96]" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>{nextLabel}</button>
      {skip && <button onClick={skip} className="text-[15px] font-semibold underline underline-offset-4" style={{ color: C.navy }}>Skip</button>}
      {back && <button onClick={back} className="text-[15px]" style={{ color: C.muted }}>← Back</button>}
    </div>
  );
}
