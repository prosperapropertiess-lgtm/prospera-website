"use client";

// One landlord call's rental analysis. While it runs: a checklist with time left.
// When Muse and the fit form are in: is it worth it, the price, and what's on
// Facebook Marketplace right now, each ad compared with this home.

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Page, PageHeader, Card, Button, Badge, ErrorNote, C, money, ago } from "@/components/admin/kit";
import { STAGE_LABELS, SOURCE_LABELS, type EngineComp, type Home, type Lookup, type Owner, type PriceResult, type StageKey, type Stages } from "@/lib/rent-engine/types";

type Analysis = { id: string; created_at: string; status: string; address: string; city: string; home: Home; stages: Stages; comps: EngineComp[]; result: { price?: PriceResult; lookup?: Lookup } | null; owner: Owner | null; expected_rent: number | null; occupancy: string | null };
type Typical = Partial<Record<StageKey, number>>;
type Muse = { status: string; claimed_at: string | null; created_at: string } | null;

const ORDER: StageKey[] = ["locate", "lookup", "scan", "web", "muse", "fit", "price"];
const SERIAL: StageKey[] = ["locate", "scan", "web", "price"]; // lookup runs alongside; Muse alongside everything
const MARK: Record<string, [string, string]> = { done: ["✓", C.green], running: ["…", C.blue], waiting: ["", C.faint], error: ["!", C.red], skipped: ["–", C.faint] };
const CONF: Record<string, ["green" | "amber" | "red", string]> = { high: ["green", "Strong data"], medium: ["amber", "Fair data"], low: ["red", "Thin data. Check by hand"] };
const TONE: Record<string, [string, string]> = { good: ["✓", C.green], watch: ["!", C.muted], bad: ["✕", C.red] };

const secs = (s: number) => s < 60 ? `${Math.max(5, Math.round(s / 5) * 5)} sec` : `${Math.round(s / 60)} min`;

/** Seconds left for one step: typical minus time already spent (never below 10 while it's still going). */
function left(k: StageKey, st: Stages, typ: Typical, now: number) {
  const s = st[k];
  if (!s || s.status === "waiting") return typ[k] ?? 30;
  if (s.status === "running") return Math.max(10, (typ[k] ?? 30) - (s.started ? (now - Date.parse(s.started)) / 1000 : 0));
  return 0;
}

export default function AnalysisPage() {
  const { id } = useParams<{ id: string }>();
  const [a, setA] = useState<Analysis | null>(null);
  const [typ, setTyp] = useState<Typical>({});
  const [muse, setMuse] = useState<Muse>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [early, setEarly] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => fetch(`/api/admin/rent-engine?id=${id}`).then((r) => r.json()).then((d) => {
    if (!d.analysis) { setErr(d.error ?? "Not found"); return; }
    setA(d.analysis); setTyp(d.typical ?? {}); setMuse(d.muse ?? null);
  }).catch(() => setErr("Couldn't load.")), [id]);
  useEffect(() => { load(); }, [load]);
  const live = !!a && ["running", "waiting", "waiting_muse"].includes(a.status);
  useEffect(() => { if (!live) return; const t = setInterval(load, a?.status === "running" ? 3000 : 8000); return () => clearInterval(t); }, [live, a?.status, load]);
  useEffect(() => { if (!live) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [live]);

  async function act(action: "reprice" | "rerun") {
    await fetch("/api/admin/rent-engine", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    setEarly(false);
    setTimeout(load, 1500);
  }

  if (err) return <Page><ErrorNote>{err}</ErrorNote></Page>;
  if (!a) return <Page><p style={{ color: C.muted }}>Loading…</p></Page>;
  const st = a.stages ?? {};
  const p = a.result?.price, lk = a.result?.lookup, h = a.home;
  const ready = a.status === "done" || a.status === "needs_data" || (early && !!p);

  // Time left: the serial steps, or Muse, whichever is longer. The fit form depends on the owner.
  const serialLeft = SERIAL.reduce((t, k) => t + left(k, st, typ, now), 0);
  const museOpen = st.muse?.status === "running" || st.muse?.status === "waiting";
  const museLeft = museOpen ? Math.max(15, (typ.muse ?? 300) - (now - Date.parse(st.muse?.started ?? a.created_at)) / 1000) : 0;
  const total = Math.max(serialLeft, museLeft);
  const elapsed = (now - Date.parse(a.created_at)) / 1000;
  const pct = Math.min(97, Math.round((elapsed / (elapsed + total)) * 100));
  const onlyFit = !museOpen && st.fit?.status === "running" && st.price?.status === "done";
  const museNote = muse?.status === "working" ? "Muse is searching Facebook Marketplace." : muse?.status === "pending" ? "Waiting for Muse to pick it up." : null;

  const subtitle = `${a.owner?.name ? `${a.owner.name} · ` : ""}${a.city} · ${h.beds} bed${h.baths != null ? ` · ${h.baths} bath` : ""}${h.type ? ` · ${h.type}` : ""}${a.occupancy ? ` · ${a.occupancy}` : ""}${a.expected_rent ? ` · wants ${money(a.expected_rent)}` : ""} · started ${ago(a.created_at)}`;

  const checklist = (
    <div style={{ display: "grid", gap: 14 }}>
      {ORDER.map((k) => {
        const s = st[k] ?? { status: "waiting" as const };
        const [m, col] = MARK[s.status] ?? MARK.waiting;
        const note = k === "muse" && s.status === "running" ? museNote ?? s.note : s.note;
        const t = k === "fit" ? (s.status === "running" ? "depends on the owner" : null)
          : s.status === "running" ? `about ${secs(k === "muse" ? museLeft : left(k, st, typ, now))} left`
          : s.status === "waiting" ? `about ${secs(typ[k] ?? 30)}` : null;
        return (
          <div key={k} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <span style={{ width: 28, height: 28, borderRadius: 999, background: C.greyBg, color: col, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{m}</span>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <span style={{ fontWeight: 600, color: s.status === "waiting" ? C.muted : C.navy, fontSize: 16 }}>{STAGE_LABELS[k]}</span>
                {t && <span style={{ fontSize: 14, color: C.muted, whiteSpace: "nowrap" }}>{t}</span>}
              </div>
              {note && <div style={{ fontSize: 14, color: C.muted }}>{note}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );

  // ── Still working: the loading screen ──
  if (!ready) {
    const without = [st.muse?.status !== "done" && "Facebook Marketplace", st.fit?.status !== "done" && st.fit?.status !== "skipped" && "the fit form"].filter(Boolean).join(" or ");
    return (
      <Page width={760}>
        <PageHeader title={a.address} subtitle={subtitle} />
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
            <span style={{ fontSize: 20, fontWeight: 700, color: C.navy }}>{onlyFit ? "Waiting for the fit form" : "Working on it"}</span>
            <span style={{ fontSize: 18, fontWeight: 600, color: C.navy }}>{onlyFit ? "Everything else is done" : `About ${secs(total)} left`}</span>
          </div>
          <div style={{ height: 8, background: C.greyBg, borderRadius: 4, margin: "14px 0 22px" }}>
            <div style={{ height: 8, width: `${onlyFit ? 100 : pct}%`, background: C.navy, borderRadius: 4, transition: "width 0.4s" }} />
          </div>
          {checklist}
        </Card>

        {a.owner?.email && st.fit?.status === "running" && (
          <div style={{ marginTop: 16 }}>
            <Card padding={20}>
              <div style={{ fontWeight: 600, color: C.navy }}>Send the Zoho welcome email now</div>
              <div style={{ fontSize: 15, color: C.text, marginTop: 4 }}>
                To <b>{a.owner.email}</b>. When they fill in the fit form, it lands here by itself. They need to use this same email on the form.
                <button onClick={() => { navigator.clipboard?.writeText(a.owner!.email!); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                  style={{ marginLeft: 10, background: "none", border: `1px solid ${C.border}`, borderRadius: 6, padding: "2px 10px", cursor: "pointer", fontSize: 13, color: C.navy }}>{copied ? "Copied" : "Copy email"}</button>
              </div>
            </Card>
          </div>
        )}

        {p && (
          <p style={{ fontSize: 14, color: C.muted, marginTop: 16 }}>
            Can&apos;t wait? <button onClick={() => setEarly(true)} style={{ background: "none", border: "none", padding: 0, color: C.navy, fontWeight: 600, cursor: "pointer", textDecoration: "underline", fontSize: 14 }}>See the price now</button>{without ? ` (without ${without})` : ""}.
          </p>
        )}
      </Page>
    );
  }

  // ── Ready ──
  const used = (a.comps ?? []).filter((c) => c.used);
  const fb = (a.comps ?? []).filter((c) => c.source === "muse").sort((x, y) => (x.km ?? 99) - (y.km ?? 99));
  const others = used.filter((c) => c.source !== "muse");
  const shown = showAll ? others : others.slice(0, 15);
  const maxW = Math.max(...used.map((c) => c.weight ?? 0), 0.001);
  const g = p?.scanGroup;
  const where = (rent: number) => !g ? null : rent < g.p25 ? "Low for our scan" : rent > g.p75 ? "High for our scan" : "Typical for our scan";
  const missing = [st.muse?.status !== "done" && "Facebook Marketplace", st.fit?.status !== "done" && st.fit?.status !== "skipped" && "the fit form"].filter(Boolean);

  return (
    <Page width={1100}>
      <PageHeader title={a.address} subtitle={subtitle}
        actions={<div style={{ display: "flex", gap: 8 }}>
          <Button onClick={() => act("rerun")} size="sm">Run again</Button>
          {p && <Button href={`/admin/onboard?new=1&analysis=${a.id}`} variant="primary" size="sm">Send report to owner</Button>}
        </div>} />

      {missing.length > 0 && a.status !== "needs_data" && (
        <div style={{ marginBottom: 16 }}><Card padding={16}><span style={{ color: C.text }}>Still waiting on {missing.join(" and ")}. The price updates by itself when {missing.length > 1 ? "they come" : "it comes"} in. Hold off sending the report until then, so the owner gets one number.</span></Card></div>
      )}

      {a.status === "needs_data" && <div style={{ marginBottom: 16 }}><Card padding={20}>{checklist}</Card></div>}

      {p?.opportunity && p.opportunity.signals.length > 0 && (
        <Card>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: C.navy, margin: "0 0 12px" }}>Is it worth taking on?</h2>
          <div style={{ display: "grid", gap: 8 }}>
            {p.opportunity.signals.map((s) => {
              const [m, col] = TONE[s.tone];
              return <div key={s.text} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 15, color: C.text }}>
                <span style={{ color: col, fontWeight: 700, width: 16, flexShrink: 0 }}>{m}</span><span>{s.text}</span>
              </div>;
            })}
          </div>
        </Card>
      )}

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
              {g && <span>Our scan, {g.label}: {money(g.p25)}–{money(g.p75)}, typical {money(g.median)} ({g.n} ads)</span>}
            </div>
          </Card>
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <Card>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: C.navy, margin: "0 0 4px" }}>On Facebook Marketplace right now</h2>
          <p style={{ fontSize: 14, color: C.muted, margin: "0 0 16px" }}>{fb.length ? `${fb.length} similar ads Muse found, closest first. Tap one to open the real ad.` : st.muse?.status === "error" ? "Muse couldn't be asked this time." : "Muse hasn't sent its ads yet. They show here when it does."}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
            {fb.map((c) => (
              <a key={c.id} href={c.url ?? undefined} target="_blank" rel="noreferrer" style={{ display: "block", border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden", textDecoration: "none", color: C.text, background: C.surface }}>
                {c.photos?.[0] && <img src={c.photos[0]} alt="" style={{ width: "100%", height: 150, objectFit: "cover", display: "block" }} />}
                <div style={{ padding: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ fontSize: 22, fontWeight: 700, color: C.navy }}>{money(c.rent)}</span>
                    {c.km != null && <span style={{ fontSize: 14, color: C.muted }}>{c.km} km away</span>}
                  </div>
                  <div style={{ fontWeight: 600, color: C.navy, marginTop: 2 }}>{c.title ?? c.address}</div>
                  <div style={{ fontSize: 14, color: C.muted }}>{c.beds ?? "?"} bed{c.baths != null ? ` · ${c.baths} bath` : ""}{c.type ? ` · ${c.type}` : ""}{c.sqft ? ` · ${c.sqft} sq ft` : ""}{c.daysListed != null ? ` · listed ${c.daysListed} day${c.daysListed === 1 ? "" : "s"} ago` : ""}</div>
                  {c.vsHome && <div style={{ fontSize: 14, color: C.text, marginTop: 8 }}>{c.vsHome}</div>}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", fontSize: 13, color: C.muted, marginTop: 8 }}>
                    {where(c.rent) && <span>{where(c.rent)}</span>}
                    {c.adjusted != null && c.adjusted !== c.rent && <span>Like this home: {money(c.adjusted)}</span>}
                    {c.utilities && <span>Utilities: {c.utilities}</span>}
                    {c.available && <span>Available: {c.available}</span>}
                  </div>
                </div>
              </a>
            ))}
          </div>
        </Card>
      </div>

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

      {others.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <Card padding={0}>
            <div style={{ padding: "20px 24px 8px" }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: C.navy, margin: 0 }}>Other comps, most similar first</h2>
              <p style={{ fontSize: 14, color: C.muted, margin: "4px 0 0" }}>From our scans, saved ads and live rental sites. &quot;Adjusted&quot; is what each would ask with this home&apos;s bedrooms, bathrooms, laundry and parking. The bar shows how much it counts.</p>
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
            {others.length > 15 && <div style={{ padding: "12px 24px" }}><Button size="sm" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer" : `Show all ${others.length}`}</Button></div>}
          </Card>
        </div>
      )}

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
