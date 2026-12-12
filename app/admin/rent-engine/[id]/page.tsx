"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Page, PageHeader, Card, Button, Badge, ErrorNote, C, money, ago } from "@/components/admin/kit";
import { STAGE_LABELS, SOURCE_LABELS, type EngineComp, type Home, type Lookup, type PriceResult, type StageKey, type Stages } from "@/lib/rent-engine/types";

type Analysis = { id: string; created_at: string; status: string; address: string; city: string; lat: number | null; lng: number | null; home: Home; stages: Stages; comps: EngineComp[]; result: { price?: PriceResult; lookup?: Lookup } | null };

const ORDER: StageKey[] = ["locate", "lookup", "scan", "web", "muse", "price"];
const MARK: Record<string, [string, string]> = { done: ["✓", C.green], running: ["…", C.blue], waiting: ["·", C.faint], error: ["!", C.red], skipped: ["–", C.faint] };
const CONF: Record<string, ["green" | "amber" | "red", string]> = { high: ["green", "Strong data"], medium: ["amber", "Fair data"], low: ["red", "Thin data. Check by hand"] };

export default function AnalysisPage() {
  const { id } = useParams<{ id: string }>();
  const [a, setA] = useState<Analysis | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(() => fetch(`/api/admin/rent-engine?id=${id}`).then((r) => r.json()).then((d) => d.analysis ? setA(d.analysis) : setErr(d.error ?? "Not found")).catch(() => setErr("Couldn't load.")), [id]);
  useEffect(() => { load(); }, [load]);
  const live = a && (a.status === "running" || a.status === "waiting_muse");
  useEffect(() => { if (!live) return; const t = setInterval(load, a?.status === "running" ? 3000 : 20000); return () => clearInterval(t); }, [live, a?.status, load]);

  async function act(action: "reprice" | "rerun") {
    await fetch("/api/admin/rent-engine", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    setTimeout(load, 1500);
  }

  if (err) return <Page><ErrorNote>{err}</ErrorNote></Page>;
  if (!a) return <Page><p style={{ color: C.muted }}>Loading…</p></Page>;
  const p = a.result?.price, lk = a.result?.lookup;
  const h = a.home;
  const used = (a.comps ?? []).filter((c) => c.used);
  const shown = showAll ? used : used.slice(0, 15);
  const maxW = Math.max(...used.map((c) => c.weight ?? 0), 0.001);

  return (
    <Page width={1100}>
      <PageHeader title={a.address} subtitle={`${a.city} · ${h.beds} bed${h.baths != null ? ` · ${h.baths} bath` : ""}${h.type ? ` · ${h.type}` : ""}${h.parking ? ` · parking: ${h.parking}` : ""}${h.laundry ? ` · laundry: ${h.laundry}` : ""} · started ${ago(a.created_at)}`}
        actions={<div style={{ display: "flex", gap: 8 }}>
          <Button onClick={() => act("rerun")} size="sm">Run again</Button>
          {p && <Button href={`/admin/onboard?new=1&analysis=${a.id}`} variant="primary" size="sm">Add as a landlord</Button>}
        </div>} />

      {/* Progress */}
      <Card padding={20}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "10px 24px" }}>
          {ORDER.map((k) => {
            const s = a.stages?.[k] ?? { status: "waiting" };
            const [m, col] = MARK[s.status] ?? MARK.waiting;
            return (
              <div key={k} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <span style={{ width: 24, height: 24, borderRadius: 999, background: C.greyBg, color: col, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{m}</span>
                <div>
                  <div style={{ fontWeight: 600, color: C.navy, fontSize: 15 }}>{STAGE_LABELS[k]}</div>
                  {s.note && <div style={{ fontSize: 14, color: C.muted }}>{s.note}</div>}
                </div>
              </div>
            );
          })}
        </div>
        {a.status === "waiting_muse" && <p style={{ fontSize: 14, color: C.muted, margin: "14px 0 0" }}>The price below is ready to use. When Muse posts its Facebook comps, it updates by itself.</p>}
      </Card>

      {/* The price */}
      {p && (
        <div style={{ marginTop: 20 }}>
          <Card>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: C.muted }}>Suggested asking rent</div>
              <Badge tone={CONF[p.confidence][0]}>{CONF[p.confidence][1]}</Badge>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 16, marginTop: 16 }}>
              {([["Fast rent", p.low, "Lower end. Likely more interest, sooner."], ["Market", p.market, "Where most similar homes ask."], ["Top", p.premium, "Upper end. Needs the home to stand out."]] as const).map(([l, v, n], i) => (
                <div key={l} style={{ border: `${i === 1 ? 2 : 1}px solid ${i === 1 ? C.navy : C.border}`, borderRadius: 12, padding: 16 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: C.muted }}>{l}</div>
                  <div style={{ fontSize: i === 1 ? 40 : 30, fontWeight: 700, color: C.navy, lineHeight: 1.1, marginTop: 4 }}>{money(v)}</div>
                  <div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>{n}</div>
                </div>
              ))}
            </div>
            {p.summary && (
              <div style={{ marginTop: 20 }}>
                <p style={{ fontSize: 18, fontWeight: 600, color: C.navy, margin: "0 0 10px" }}>{p.summary.headline}</p>
                <ul style={{ margin: 0, paddingLeft: 20, color: C.text, lineHeight: 1.6 }}>{p.summary.points.map((x) => <li key={x}>{x}</li>)}</ul>
                {p.summary.advice?.length > 0 && <>
                  <div style={{ fontSize: 14, fontWeight: 600, color: C.navy, margin: "14px 0 6px" }}>How to use it</div>
                  <ul style={{ margin: 0, paddingLeft: 20, color: C.text, lineHeight: 1.6 }}>{p.summary.advice.map((x) => <li key={x}>{x}</li>)}</ul>
                </>}
              </div>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 20px", marginTop: 18, fontSize: 14, color: C.muted }}>
              <span>{p.usedComps} comps used ({p.sources.map((s) => `${s.n} ${SOURCE_LABELS[s.source].split(" (")[0].toLowerCase()}`).join(", ")})</span>
              <span>{p.nearby.within1} within 1 km · {p.nearby.within3} within 3 km</span>
              {p.area && <span>Area: {p.area}</span>}
              {p.scanGroup && <span>Our scan, {p.scanGroup.label}: {money(p.scanGroup.p25)}–{money(p.scanGroup.p75)}, typical {money(p.scanGroup.median)} ({p.scanGroup.n} ads)</span>}
            </div>
          </Card>
        </div>
      )}

      {/* Online about this address */}
      {lk && (lk.facts.length > 0 || lk.pastAds.length > 0 || lk.links.length > 0) && (
        <div style={{ marginTop: 20 }}>
          <Card>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: C.navy, margin: "0 0 4px" }}>What&apos;s online about this address</h2>
            <p style={{ fontSize: 14, color: C.muted, margin: "0 0 14px" }}>Found by search. Check each one before you rely on it.</p>
            {lk.facts.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
              {lk.facts.map((f) => <a key={f.label + f.value} href={f.url ?? undefined} target="_blank" rel="noreferrer" style={{ background: C.greyBg, borderRadius: 10, padding: "10px 12px", textDecoration: "none" }}>
                <div style={{ fontSize: 13, color: C.muted }}>{f.label}</div><div style={{ fontWeight: 600, color: C.navy }}>{f.value}</div>
              </a>)}
            </div>}
            {lk.pastAds.length > 0 && <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: C.navy, marginBottom: 6 }}>Past rental ads for this address</div>
              {lk.pastAds.map((x) => <div key={x.url} style={{ fontSize: 14 }}><a href={x.url} target="_blank" rel="noreferrer" style={{ color: C.navy }}>{x.site}</a>{x.rent ? ` · ${money(x.rent)}` : ""}{x.date ? ` · ${x.date}` : ""}</div>)}
            </div>}
            {lk.links.length > 0 && <div style={{ marginTop: 14, fontSize: 14 }}>
              {lk.links.map((l) => <div key={l.url}><a href={l.url} target="_blank" rel="noreferrer" style={{ color: C.navy }}>{l.title}</a></div>)}
            </div>}
          </Card>
        </div>
      )}

      {/* The comps */}
      {used.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <Card padding={0}>
            <div style={{ padding: "20px 24px 8px" }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: C.navy, margin: 0 }}>The comps, most similar first</h2>
              <p style={{ fontSize: 14, color: C.muted, margin: "4px 0 0" }}>&quot;Adjusted&quot; is what each one would ask with this home&apos;s bedrooms, bathrooms, laundry and parking. The bar shows how much it counts.</p>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                <thead><tr style={{ textAlign: "left", color: C.muted }}>
                  {["Ad", "Where", "Size", "Asks", "Adjustments", "Adjusted", "Counts"].map((x) => <th key={x} style={{ padding: "10px 12px", fontWeight: 600, borderBottom: `1px solid ${C.border}` }}>{x}</th>)}
                </tr></thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.id}>
                      <td style={{ padding: "10px 12px", borderBottom: `1px solid ${C.border}`, maxWidth: 260 }}>
                        <div style={{ fontWeight: 600, color: C.navy }}>{c.url ? <a href={c.url} target="_blank" rel="noreferrer" style={{ color: C.navy }}>{c.address ?? c.title ?? "Ad"}</a> : (c.address ?? c.title ?? "Ad")}</div>
                        <div style={{ color: C.muted, fontSize: 13 }}>{c.site ?? SOURCE_LABELS[c.source]}{c.seen ? ` · ${c.seen}` : ""}</div>
                      </td>
                      <td style={{ padding: "10px 12px", borderBottom: `1px solid ${C.border}`, color: C.muted, whiteSpace: "nowrap" }}>{c.km != null ? `${c.km} km` : c.area ?? "—"}</td>
                      <td style={{ padding: "10px 12px", borderBottom: `1px solid ${C.border}`, whiteSpace: "nowrap" }}>{c.beds ?? "?"} bed{c.baths != null ? ` · ${c.baths} ba` : ""}{c.type ? ` · ${c.type}` : ""}</td>
                      <td style={{ padding: "10px 12px", borderBottom: `1px solid ${C.border}`, fontWeight: 600 }}>{money(c.rent)}</td>
                      <td style={{ padding: "10px 12px", borderBottom: `1px solid ${C.border}`, color: C.muted, fontSize: 13 }}>{c.adjustments?.length ? c.adjustments.map((x) => `${x.label} ${x.amount >= 0 ? "+" : "−"}$${Math.abs(x.amount)}`).join(" · ") : "—"}</td>
                      <td style={{ padding: "10px 12px", borderBottom: `1px solid ${C.border}`, fontWeight: 700, color: C.navy }}>{money(c.adjusted)}</td>
                      <td style={{ padding: "10px 12px", borderBottom: `1px solid ${C.border}`, width: 90 }}>
                        <div style={{ height: 8, background: C.greyBg, borderRadius: 4 }}><div style={{ height: 8, width: `${Math.round(((c.weight ?? 0) / maxW) * 100)}%`, background: C.navy, borderRadius: 4 }} /></div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {used.length > 15 && <div style={{ padding: "12px 24px" }}><Button size="sm" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer" : `Show all ${used.length}`}</Button></div>}
          </Card>
        </div>
      )}

      {/* How adjustments were worked out */}
      {p && (
        <div style={{ marginTop: 20 }}>
          <Card>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: C.navy, margin: "0 0 8px" }}>How the adjustments were worked out</h2>
            <ul style={{ margin: 0, paddingLeft: 20, color: C.text, lineHeight: 1.6, fontSize: 15 }}>{p.premiums.basis.map((x) => <li key={x}>{x}</li>)}</ul>
            <p style={{ fontSize: 13, color: C.muted, margin: "12px 0 0" }}>Each comp counts more when it&apos;s closer, newer, and the same size and type. The range is the middle half of the adjusted rents. Asking rents in public ads, not signed leases.</p>
          </Card>
        </div>
      )}
    </Page>
  );
}
