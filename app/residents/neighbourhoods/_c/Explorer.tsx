"use client";

// The explorer: toolbar, drawn map and the list of every district, kept in step with the URL
// (?d=byron&beds=2&type=all&sort=price&cmp=byron,oakridge) so links, refresh and back/forward work.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { BAND_FILL, bands, fmtDate, money, shown, statFor, track } from "@/lib/nx/format";
import { BEDS, BEDS_LABEL, HOME_TYPES, HOME_TYPE_LABEL, MODE_LABEL, type Beds, type Commutes, type DistrictLite, type HomeType, type Mode } from "@/lib/nx/types";
import { fmtM } from "@/lib/nx/match";
import type { ExplorerData } from "@/lib/nx/view";
import { LAYER_LABEL, type Layer } from "./CityMap";
import { MiniMap } from "./MapDefs";

const CityMap = dynamic(() => import("./CityMap"), { ssr: false, loading: () => <div className="w-full h-full animate-pulse" style={{ backgroundColor: "#EEE9E1" }} /> });

const C = { navy: "#1F2F3A", burgundy: "#8B2030", border: "#D8D2C8", text: "#222222", sec: "#333333", muted: "#666666", bg: "#F7F5F2" };
type Sort = "name" | "price" | "price-desc" | "homes" | "commute";
const SORT_LABEL: Record<Sort, string> = { name: "Name (A–Z)", price: "Rent: low to high", "price-desc": "Rent: high to low", homes: "Prospera homes now", commute: "Travel time" };
const ALL_LAYERS: Layer[] = ["rent", "homes", "nature", "grocery", "gym", "cafe", "transit"];

export default function Explorer({ data }: { data: ExplorerData }) {
  const router = useRouter(); const pathname = usePathname(); const sp = useSearchParams();
  const beds = (BEDS.includes(sp.get("beds") as Beds) ? sp.get("beds") : "2") as Beds;
  const type = (HOME_TYPES.includes(sp.get("type") as HomeType) ? sp.get("type") : "all") as HomeType;
  const sort = ((Object.keys(SORT_LABEL) as Sort[]).includes(sp.get("sort") as Sort) ? sp.get("sort") : "name") as Sort;
  const selSlug = sp.get("d");
  const cmp = (sp.get("cmp") ?? "").split(",").filter((s) => data.districts.some((d) => d.slug === s)).slice(0, 3);
  const destKey = sp.get("to");
  const mode = (["drive", "bike", "walk"].includes(sp.get("mode") ?? "") ? sp.get("mode") : "drive") as Mode;
  const mobileView = sp.get("view") === "list" ? "list" : "map";

  const sel = data.districts.find((d) => d.slug === selSlug) ?? null;
  const [layers, setLayers] = useState<Set<Layer>>(new Set(["rent", "homes"]));
  const [layersOpen, setLayersOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [q, setQ] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [homeId, setHomeId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [commutes, setCommutes] = useState<Commutes | null>(null);

  useEffect(() => { track("explorer_view"); }, []);
  useEffect(() => {
    if ((sort !== "commute" && !destKey) || commutes) return;
    let live = true;
    fetch("/api/nx/commutes").then((r) => r.json()).then((d) => { if (live) setCommutes(d.times); }).catch(() => {});
    return () => { live = false; };
  }, [sort, destKey, commutes]);

  const set = (patch: Record<string, string | null>, push = false) => {
    const n = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") n.delete(k); else n.set(k, v); }
    const url = `${pathname}${n.toString() ? `?${n}` : ""}`;
    if (push) router.push(url, { scroll: false }); else router.replace(url, { scroll: false });
  };
  const select = (d: DistrictLite | null) => {
    setHomeId(null); setSheetOpen(false);
    set({ d: d?.slug ?? null }, true);
    if (d) track("neighbourhood_selected", { district: d.slug });
  };
  const toggleCompare = (slug: string) => {
    const next = cmp.includes(slug) ? cmp.filter((s) => s !== slug) : [...cmp, slug].slice(0, 3);
    set({ cmp: next.join(",") || null });
  };

  const agg = data.rent?.aggregates;
  const values = useMemo(() => {
    const v: Record<string, number | null> = {};
    for (const d of data.districts) { const s = shown(statFor(agg, d.id, type, beds)); v[d.id] = s.ok ? s.median : null; }
    return v;
  }, [agg, data.districts, type, beds]);
  const cuts = useMemo(() => bands(Object.values(values).filter((x): x is number => x != null)), [values]);
  const homesBy = useMemo(() => {
    const m: Record<string, number> = {};
    for (const h of data.homes) if (h.district) m[h.district] = (m[h.district] ?? 0) + 1;
    return m;
  }, [data.homes]);
  const dest = data.destinations.find((d) => d.key === destKey) ?? null;
  const minutes = (id: string) => (dest && commutes ? commutes[id]?.[dest.key]?.[mode]?.min ?? null : null);

  const list = useMemo(() => {
    const l = [...data.districts];
    const last = (x: number | null) => (x == null ? Infinity : x);
    if (sort === "price") l.sort((a, b) => last(values[a.id]) - last(values[b.id]) || a.name.localeCompare(b.name));
    else if (sort === "price-desc") l.sort((a, b) => (values[b.id] ?? -1) - (values[a.id] ?? -1) || a.name.localeCompare(b.name));
    else if (sort === "homes") l.sort((a, b) => (homesBy[b.id] ?? 0) - (homesBy[a.id] ?? 0) || a.name.localeCompare(b.name));
    else if (sort === "commute") l.sort((a, b) => last(minutes(a.id)) - last(minutes(b.id)) || a.name.localeCompare(b.name));
    return l;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.districts, sort, values, homesBy, commutes, destKey, mode]);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const t = q.trim().toLowerCase(); if (!t) return;
    const byName = data.districts.find((d) => d.name.toLowerCase() === t) ?? data.districts.find((d) => d.name.toLowerCase().includes(t));
    const byAlias = data.districts.find((d) => d.aliases.some((a) => a.toLowerCase() === t || a.toLowerCase().includes(t)));
    const hit = byName ?? byAlias;
    if (!hit) { setNote(`We couldn't find “${q.trim()}”. Try a district name from the list.`); return; }
    const alias = !byName && byAlias ? byAlias.aliases.find((a) => a.toLowerCase().includes(t)) : null;
    setNote(alias ? `${alias} is part of the ${hit.name} district. Boundaries for local names vary, so we show the official district.` : null);
    select(hit);
  };

  const home = data.homes.find((h) => h.id === homeId) ?? null;
  const unitLabel = type === "room" ? "Private room" : `${BEDS_LABEL[beds]}${type === "all" ? "" : ` · ${HOME_TYPE_LABEL[type]}`}`;
  const field = "rounded-lg border px-3 py-2.5 text-[15px] bg-white min-h-[44px]";

  return (
    <div>
      {/* toolbar */}
      <div className="px-5 sm:px-8 py-4 border-b bg-white md:sticky md:top-20 z-20" style={{ borderColor: C.border }}>
        <div className="max-w-7xl mx-auto flex flex-wrap items-end gap-3">
          <form onSubmit={search} className="w-full md:w-auto md:flex-1 md:min-w-[220px]" role="search">
            <label className="block text-sm font-semibold mb-1" style={{ color: C.sec }} htmlFor="nx-q">Find an area</label>
            <div className="flex gap-2">
              <input id="nx-q" list="nx-names" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Byron, Wortley Village…" className={`${field} flex-1`} style={{ borderColor: C.border, color: C.text }} autoComplete="off" />
              <datalist id="nx-names">{data.districts.flatMap((d) => [d.name, ...d.aliases]).map((n) => <option key={n} value={n} />)}</datalist>
              <button className="px-4 rounded-lg border text-[15px] font-semibold min-h-[44px]" style={{ borderColor: C.border, color: C.navy }}>Go</button>
            </div>
          </form>
          <label className="block">
            <span className="block text-sm font-semibold mb-1" style={{ color: C.sec }}>Bedrooms</span>
            <select value={beds} disabled={type === "room"} onChange={(e) => { set({ beds: e.target.value }); track("filter_changed", { filter: "beds", value: e.target.value }); }} className={field} style={{ borderColor: C.border, color: C.text }}>
              {BEDS.map((b) => <option key={b} value={b}>{BEDS_LABEL[b]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="block text-sm font-semibold mb-1" style={{ color: C.sec }}>Home type</span>
            <select value={type} onChange={(e) => { set({ type: e.target.value }); track("filter_changed", { filter: "type", value: e.target.value }); }} className={field} style={{ borderColor: C.border, color: C.text }}>
              {HOME_TYPES.map((t) => <option key={t} value={t}>{HOME_TYPE_LABEL[t]}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => setMoreOpen(!moreOpen)} aria-expanded={moreOpen} className="md:hidden text-[15px] font-semibold underline underline-offset-4 min-h-[44px]" style={{ color: C.navy }}>{moreOpen ? "Fewer options" : "Sort and map layers"}</button>
          <div className={`${moreOpen ? "flex" : "hidden"} md:contents flex-wrap items-end gap-3 w-full md:w-auto`}>
          <label className="block">
            <span className="block text-sm font-semibold mb-1" style={{ color: C.sec }}>Sort</span>
            <select value={sort} onChange={(e) => set({ sort: e.target.value === "name" ? null : e.target.value, ...(e.target.value === "commute" && !destKey ? { to: "downtown" } : {}) })} className={field} style={{ borderColor: C.border, color: C.text }}>
              {(Object.keys(SORT_LABEL) as Sort[]).map((s) => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}
            </select>
          </label>
          {(sort === "commute" || destKey) && (
            <>
              <label className="block">
                <span className="block text-sm font-semibold mb-1" style={{ color: C.sec }}>To</span>
                <select value={destKey ?? ""} onChange={(e) => set({ to: e.target.value || null })} className={field} style={{ borderColor: C.border, color: C.text }}>
                  <option value="">No destination</option>
                  {data.destinations.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="block text-sm font-semibold mb-1" style={{ color: C.sec }}>By</span>
                <select value={mode} onChange={(e) => set({ mode: e.target.value === "drive" ? null : e.target.value })} className={field} style={{ borderColor: C.border, color: C.text }}>
                  {(["drive", "bike", "walk"] as Mode[]).map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
                </select>
              </label>
            </>
          )}
          <div className="relative">
            <button type="button" onClick={() => setLayersOpen(!layersOpen)} aria-expanded={layersOpen} className={`${field} font-semibold`} style={{ borderColor: C.border, color: C.navy }}>Map layers ({layers.size})</button>
            {layersOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white p-3 z-30" style={{ boxShadow: "0 8px 24px rgba(0,0,0,0.10), 0 0 0 1px #D8D2C8" }}>
                {ALL_LAYERS.map((l) => (
                  <label key={l} className="flex items-center gap-3 py-2 text-[15px] cursor-pointer" style={{ color: C.text }}>
                    <input type="checkbox" className="w-4 h-4" checked={layers.has(l)} onChange={() => setLayers((s) => { const n = new Set(s); if (n.has(l)) n.delete(l); else n.add(l); return n; })} />
                    <LayerKey l={l} /> {LAYER_LABEL[l]}
                  </label>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>
        {note && <p className="max-w-7xl mx-auto mt-3 text-[15px]" style={{ color: C.sec }} role="status">{note}</p>}
      </div>

      {/* mobile view switch */}
      <div className="md:hidden px-5 pt-4 flex gap-2" role="tablist" aria-label="Show">
        {(["map", "list"] as const).map((v) => (
          <button key={v} role="tab" aria-selected={mobileView === v} onClick={() => set({ view: v === "map" ? null : "list" })}
            className="flex-1 py-2.5 rounded-lg text-[15px] font-semibold border" style={mobileView === v ? { backgroundColor: C.navy, color: "#FAF8F5", borderColor: C.navy } : { backgroundColor: "#FFFFFF", color: C.navy, borderColor: C.border }}>
            {v === "map" ? "Map" : `List (${data.districts.length})`}
          </button>
        ))}
      </div>

      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-6">
        {/* map */}
        <div className={`${mobileView === "map" ? "block" : "hidden"} md:block`}>
          <div className="relative rounded-2xl overflow-hidden h-[62vh] md:h-[calc(100vh-190px)] md:min-h-[560px] md:sticky md:top-[96px]" style={{ boxShadow: "0 0 0 1px #D8D2C8" }}>
            <CityMap w={data.view.w} h={data.view.h} base={data.base} districts={data.districts} values={values} cuts={cuts}
              selected={sel?.id ?? null} onSelect={(id) => select(data.districts.find((d) => d.id === id) ?? null)}
              layers={layers} homes={data.homes} onHome={(id) => { setHomeId(id); track("listing_clicked", { where: "map" }); }} dest={dest} />
            {layers.has("rent") && <Legend cuts={cuts} unit={unitLabel} hasData={!!data.rent} />}
          </div>
        </div>

        {/* right column: detail or list */}
        <div className={`${mobileView === "list" ? "block" : "hidden"} md:block mt-5 md:mt-0`}>
          {home ? (
            <HomePreview home={home} onClose={() => setHomeId(null)} district={data.districts.find((d) => d.id === home.district) ?? null} />
          ) : sel ? (
            <div className="hidden md:block">
              <Detail d={sel} data={data} beds={beds} type={type} unitLabel={unitLabel} homes={homesBy[sel.id] ?? 0} onClose={() => select(null)}
                inCompare={cmp.includes(sel.slug)} onCompare={() => toggleCompare(sel.slug)} commuteMin={minutes(sel.id)} dest={dest?.label ?? null} mode={mode} />
            </div>
          ) : null}
          <div className={sel && !home ? "md:hidden" : home ? "hidden" : ""}>
            <p className="text-[15px] mb-3" style={{ color: C.muted }} aria-live="polite">
              {data.districts.length} districts · {unitLabel}{sort !== "name" ? ` · ${SORT_LABEL[sort]}` : ""}
            </p>
            <ul className="grid gap-3 md:max-h-[calc(100vh-230px)] md:overflow-y-auto md:pr-1">
              {list.map((d) => (
                <Card key={d.id} d={d} data={data} active={sel?.id === d.id} rent={statFor(agg, d.id, type, beds)} homes={homesBy[d.id] ?? 0}
                  onShow={() => { setHomeId(null); set({ d: d.slug, view: null }, true); track("neighbourhood_selected", { district: d.slug }); }} inCompare={cmp.includes(d.slug)} onCompare={() => toggleCompare(d.slug)}
                  compareFull={cmp.length >= 3} minutes={minutes(d.id)} dest={dest?.label ?? null} />
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* mobile bottom sheet for the selected district */}
      {sel && !home && mobileView === "map" && (
        <div className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-white rounded-t-2xl" style={{ boxShadow: "0 -8px 24px rgba(0,0,0,0.12)", paddingBottom: cmp.length ? 72 : 12 }} role="dialog" aria-label={`${sel.name} summary`}>
          <button className="w-full pt-2.5 pb-1 flex justify-center" onClick={() => setSheetOpen(!sheetOpen)} aria-expanded={sheetOpen} aria-label={sheetOpen ? "Show less" : "Show more"}>
            <span className="block w-10 h-1.5 rounded-full" style={{ backgroundColor: C.border }} />
          </button>
          <div className={`px-5 ${sheetOpen ? "max-h-[70vh] overflow-y-auto" : ""}`}>
            <Detail d={sel} data={data} beds={beds} type={type} unitLabel={unitLabel} homes={homesBy[sel.id] ?? 0} onClose={() => select(null)} compact={!sheetOpen}
              inCompare={cmp.includes(sel.slug)} onCompare={() => toggleCompare(sel.slug)} commuteMin={minutes(sel.id)} dest={dest?.label ?? null} mode={mode} />
          </div>
        </div>
      )}

      {/* compare tray */}
      {cmp.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t bg-white" style={{ borderColor: C.border, boxShadow: "0 -4px 16px rgba(0,0,0,0.06)" }}>
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-3 flex items-center gap-3 flex-wrap">
            <span className="text-sm font-semibold" style={{ color: C.sec }}>Compare:</span>
            {cmp.map((s) => {
              const d = data.districts.find((x) => x.slug === s)!;
              return (
                <span key={s} className="inline-flex items-center gap-1 rounded-full border pl-3 pr-1 py-1 text-sm" style={{ borderColor: C.border, color: C.text }}>
                  {d.name}
                  <button onClick={() => toggleCompare(s)} aria-label={`Remove ${d.name} from compare`} className="w-7 h-7 rounded-full flex items-center justify-center" style={{ color: C.muted }}>×</button>
                </span>
              );
            })}
            <button onClick={() => set({ cmp: null })} className="text-sm underline underline-offset-4" style={{ color: C.muted }}>Clear</button>
            <Link href={`/neighbourhoods/compare?ids=${cmp.join(",")}&beds=${beds}&type=${type}${destKey ? `&to=${destKey}&mode=${mode}` : ""}`}
              onClick={() => track("comparison_opened", { count: cmp.length })}
              aria-disabled={cmp.length < 2}
              className={`ml-auto px-6 py-3 rounded text-xs font-semibold uppercase tracking-widest transition-opacity ${cmp.length < 2 ? "opacity-40 pointer-events-none" : "hover:opacity-85"}`}
              style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>
              {cmp.length < 2 ? "Pick one more" : `Compare ${cmp.length} areas`}
            </Link>
          </div>
        </div>
      )}

      <p className="max-w-7xl mx-auto px-5 sm:px-8 pb-28 text-sm" style={{ color: C.muted }}>
        {data.rent
          ? <>Rents are advertised asking rents from local listings seen {fmtDate(data.rent.windowStart)} to {fmtDate(data.rent.windowEnd)}. {data.rent.stale ? "These numbers are more than two weeks old. " : ""}</>
          : <>Rent figures aren&apos;t available right now. </>}
        District shapes: City of London ({data.sources.districts}). Places and trails: © OpenStreetMap contributors ({data.sources.places}). <Link href="/neighbourhoods/about-the-data" className="underline underline-offset-4">How we get these numbers</Link>
      </p>
    </div>
  );
}

function LayerKey({ l }: { l: Layer }) {
  const s = 16;
  return (
    <svg width={s} height={s} viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      {l === "rent" && <><rect x="1" y="3" width="4.6" height="10" fill={BAND_FILL[1]} /><rect x="5.6" y="3" width="4.6" height="10" fill={BAND_FILL[3]} /><rect x="10.2" y="3" width="4.6" height="10" fill={BAND_FILL[4]} /></>}
      {l === "homes" && <circle cx="8" cy="8" r="5" fill="#1F2F3A" stroke="#fff" strokeWidth="2" />}
      {l === "nature" && <rect x="4.5" y="4.5" width="7" height="7" transform="rotate(45 8 8)" fill="#fff" stroke="#1F2F3A" strokeWidth="1.5" />}
      {l === "grocery" && <rect x="4" y="4" width="8" height="8" fill="#1F2F3A" />}
      {l === "gym" && <path d="M8,3L13,12L3,12Z" fill="#1F2F3A" />}
      {l === "cafe" && <circle cx="8" cy="8" r="4" fill="#fff" stroke="#1F2F3A" strokeWidth="1.8" />}
      {l === "transit" && <circle cx="8" cy="8" r="3" fill="#1F2F3A" fillOpacity="0.45" />}
    </svg>
  );
}

function Legend({ cuts, unit, hasData }: { cuts: number[]; unit: string; hasData: boolean }) {
  const labels = cuts.length ? [`Under ${money(cuts[0])}`, ...cuts.slice(0, -1).map((c, i) => `${money(c)}–${money(cuts[i + 1] - 1)}`), `${money(cuts[cuts.length - 1])}+`] : [];
  return (
    <div className="absolute left-3 bottom-3 rounded-xl bg-white/95 px-3 py-2.5 text-[13px] max-w-[260px]" style={{ boxShadow: "0 1px 2px rgba(0,0,0,0.08), 0 0 0 1px #D8D2C8", color: C.sec }}>
      <p className="font-semibold mb-1.5" style={{ color: C.navy }}>Typical asking rent · {unit}</p>
      {!hasData && <p>Rent data isn&apos;t available right now.</p>}
      <ul className="space-y-1">
        {labels.map((l, i) => <li key={l} className="flex items-center gap-2"><span className="w-4 h-3 rounded-sm" style={{ backgroundColor: BAND_FILL[i], boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.08)" }} />{l}</li>)}
        <li className="flex items-center gap-2"><svg width="16" height="12" aria-hidden="true"><rect width="16" height="12" fill="url(#nx-hatch)" /></svg>Not enough listings</li>
      </ul>
      <p className="mt-1.5" style={{ color: C.muted }}>Lower rent doesn&apos;t mean a worse area.</p>
    </div>
  );
}

function RentLine({ s, unit, big }: { s: ReturnType<typeof statFor>; unit?: string; big?: boolean }) {
  const v = shown(s);
  if (!v.ok) return <p className="text-[15px]" style={{ color: C.muted }}>{v.n > 0 ? `Not enough recent listings (${v.n})` : "Not enough recent listings"}</p>;
  return (
    <div>
      <p className={big ? "text-3xl font-bold" : "text-xl font-bold"} style={{ color: C.navy, fontVariantNumeric: "tabular-nums" }}>{money(v.median)}<span className="text-sm font-medium" style={{ color: C.muted }}> /month typical</span></p>
      <p className="text-sm" style={{ color: C.sec }}>
        Most {money(v.p25)}–{money(v.p75)} · {v.n} listings{unit ? ` · ${unit}` : ""}
        {v.limited && <span className="ml-1 font-semibold" style={{ color: C.text }}>· Limited data</span>}
      </p>
    </div>
  );
}

const plural = (n: number, w: string) => (n === 1 ? w : `${w}s`);

function facts(d: DistrictLite) {
  const f = d.facts; const out: string[] = [];
  if (f.majorGreen[0]) out.push(f.majorGreen[0]);
  if (f.trails[0]) out.push(f.trails[0].name);
  if (f.grocery) out.push(`${f.grocery} grocery ${f.grocery === 1 ? "store" : "stores"}`);
  else if (f.nearest.grocery) out.push(`Grocery ${fmtM(f.nearest.grocery.m)} away`);
  if (f.transitStops) out.push(`${f.transitStops} ${plural(f.transitStops, "bus stop")}`);
  return out.slice(0, 3);
}

function Card(p: { d: DistrictLite; data: ExplorerData; active: boolean; rent: ReturnType<typeof statFor>; homes: number; onShow: () => void; inCompare: boolean; onCompare: () => void; compareFull: boolean; minutes: number | null; dest: string | null }) {
  const { d } = p;
  return (
    <li className="rounded-xl bg-white p-4 flex gap-4 transition-shadow" style={{ boxShadow: p.active ? "0 0 0 2px #1F2F3A" : "0 0 0 1px #D8D2C8" }}>
      <MiniMap id={d.id} w={p.data.view.w} h={p.data.view.h} size={64} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-lg font-bold leading-snug" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{d.name}</h3>
          {p.homes > 0 && <span className="text-sm font-semibold shrink-0" style={{ color: C.sec }}>{p.homes} Prospera {p.homes === 1 ? "home" : "homes"}</span>}
        </div>
        {d.aliases.length > 0 && <p className="text-sm" style={{ color: C.muted }}>Includes {d.aliases.join(", ")}</p>}
        <div className="mt-1.5"><RentLine s={p.rent} /></div>
        {p.minutes != null && p.dest && <p className="text-sm mt-1" style={{ color: C.sec }}>About {p.minutes} min to {p.dest}</p>}
        <p className="text-sm mt-1.5" style={{ color: C.sec }}>{facts(d).join(" · ")}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3">
          <button onClick={p.onShow} className="text-sm font-semibold min-h-[40px]" style={{ color: C.navy }}>Show on map</button>
          <Link href={`/neighbourhoods/${d.slug}`} onClick={() => track("profile_viewed", { district: d.slug, from: "card" })} className="text-sm font-semibold underline underline-offset-4 min-h-[40px] inline-flex items-center" style={{ color: C.navy }}>Explore {d.name}</Link>
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer min-h-[40px]" style={{ color: C.sec }}>
            <input type="checkbox" className="w-4 h-4" checked={p.inCompare} disabled={!p.inCompare && p.compareFull} onChange={p.onCompare} /> Compare
          </label>
        </div>
      </div>
    </li>
  );
}

function Detail(p: { d: DistrictLite; data: ExplorerData; beds: Beds; type: HomeType; unitLabel: string; homes: number; onClose: () => void; compact?: boolean; inCompare: boolean; onCompare: () => void; commuteMin: number | null; dest: string | null; mode: Mode }) {
  const { d } = p; const f = d.facts;
  const city = shown(statFor(p.data.rent?.aggregates, "city", p.type, p.beds));
  if (p.compact) {
    const v = shown(statFor(p.data.rent?.aggregates, d.id, p.type, p.beds));
    return (
      <div className="flex items-center gap-3 pb-1">
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold leading-tight truncate" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{d.name}</h2>
          <p className="text-sm" style={{ color: C.sec }}>{v.ok ? `${money(v.median)} typical · ${v.n} listings` : "Not enough recent listings"}</p>
        </div>
        <Link href={`/neighbourhoods/${d.slug}`} className="px-4 py-3 rounded text-xs font-semibold uppercase tracking-widest shrink-0" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>Explore</Link>
        <button onClick={p.onClose} aria-label="Close" className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-2xl shrink-0" style={{ color: C.muted }}>×</button>
      </div>
    );
  }
  return (
    <section className="md:rounded-2xl md:bg-white md:p-6 md:ring-1 md:ring-[#D8D2C8] mb-4" aria-labelledby="nx-detail-title">
      <div className="flex items-start gap-4">
        <MiniMap id={d.id} w={p.data.view.w} h={p.data.view.h} size={56} />
        <div className="flex-1 min-w-0">
          <h2 id="nx-detail-title" className="text-2xl font-bold leading-tight" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{d.name}</h2>
          {d.aliases.length > 0 && <p className="text-sm" style={{ color: C.muted }}>Includes {d.aliases.join(", ")}</p>}
        </div>
        <button onClick={p.onClose} aria-label="Close" className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-2xl" style={{ color: C.muted }}>×</button>
      </div>
      <div className="mt-3"><RentLine s={statFor(p.data.rent?.aggregates, d.id, p.type, p.beds)} unit={p.unitLabel} big /></div>
      {city.ok && <p className="text-sm mt-1" style={{ color: C.muted }}>All of London: {money(city.median)} typical, same home type and dates.</p>}
      {p.commuteMin != null && p.dest && <p className="text-[15px] mt-2" style={{ color: C.sec }}>About {p.commuteMin} min to {p.dest} ({MODE_LABEL[p.mode].toLowerCase()}, typical, no traffic)</p>}
      {!p.compact && (
        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-[15px]" style={{ color: C.sec }}>
          <li><b style={{ color: C.text }}>{f.grocery}</b> {plural(f.grocery, "grocery store")}</li>
          <li><b style={{ color: C.text }}>{f.transitStops}</b> {plural(f.transitStops, "bus stop")}</li>
          <li><b style={{ color: C.text }}>{f.parks}</b> {plural(f.parks, "named park")}</li>
          <li><b style={{ color: C.text }}>{f.cafe}</b> {plural(f.cafe, "café")}</li>
          <li><b style={{ color: C.text }}>{f.gym}</b> {plural(f.gym, "gym")}</li>
          <li><b style={{ color: C.text }}>{f.trails.length}</b> {plural(f.trails.length, "named trail")}</li>
          {f.majorGreen.length > 0 && <li className="col-span-2">Large green spaces: {f.majorGreen.slice(0, 3).join(", ")}</li>}
        </ul>
      )}
      <p className="text-[15px] mt-3" style={{ color: C.sec }}>{p.homes > 0 ? `${p.homes} Prospera ${p.homes === 1 ? "home" : "homes"} available here now.` : "No Prospera homes here right now."}</p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4">
        <Link href={`/neighbourhoods/${d.slug}${p.beds !== "2" || p.type !== "all" ? `?beds=${p.beds}&type=${p.type}` : ""}`} onClick={() => track("profile_viewed", { district: d.slug, from: "panel" })}
          className="px-6 py-3 rounded text-xs font-semibold uppercase tracking-widest hover:opacity-85 transition-opacity" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>
          Explore {d.name}
        </Link>
        <label className="inline-flex items-center gap-2 text-[15px] cursor-pointer min-h-[44px]" style={{ color: C.sec }}>
          <input type="checkbox" className="w-4 h-4" checked={p.inCompare} onChange={p.onCompare} /> Compare
        </label>
      </div>
    </section>
  );
}

function HomePreview({ home, onClose, district }: { home: ExplorerData["homes"][number]; onClose: () => void; district: DistrictLite | null }) {
  return (
    <section className="rounded-2xl bg-white p-6 mb-4" style={{ boxShadow: "0 0 0 1px #D8D2C8" }} aria-label="Prospera home">
      <div className="flex justify-between items-start gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: C.muted }}>Prospera home{district ? ` · ${district.name}` : ""}</p>
          <h2 className="text-xl font-bold" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{home.address}</h2>
        </div>
        <button onClick={onClose} aria-label="Close" className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-2xl" style={{ color: C.muted }}>×</button>
      </div>
      <p className="text-2xl font-bold mt-2" style={{ color: C.navy }}>{money(home.price)}<span className="text-sm font-medium" style={{ color: C.muted }}> /month base rent</span></p>
      {home.bedrooms != null && <p className="text-[15px]" style={{ color: C.sec }}>{home.bedrooms === 0 ? "Studio" : `${home.bedrooms} bedroom${home.bedrooms === 1 ? "" : "s"}`}</p>}
      <Link href={`/homes/${home.slug || home.id}`} onClick={() => track("listing_clicked", { where: "map_preview" })} className="inline-block mt-4 px-6 py-3 rounded text-xs font-semibold uppercase tracking-widest hover:opacity-85" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>View home</Link>
    </section>
  );
}
