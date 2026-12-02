"use client";

// Leasing command centre: every live home as its own sales pipeline.
// The numbers say where to look; problem homes are listed first.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Page, PageHeader, Card, Stat, Grid, Badge, Button, Loading, ErrorNote, EmptyState, C, money, titleCaseAddress, inputStyle } from "@/components/admin/kit";
import type { CommandCentre, Pipeline, Health } from "@/lib/leasing-command";

const OBJECTIONS: [string, string][] = [
  ["price", "Price"], ["size", "Size"], ["layout", "Layout"], ["condition", "Condition"], ["location", "Location"], ["parking", "Parking"],
  ["laundry", "Laundry"], ["utilities", "Utilities"], ["pets", "Pet rules"], ["move_in_date", "Move-in date"], ["other", "Other"],
];
const HEALTH: Record<Health, { tone: "red" | "amber" | "green"; label: string }> = {
  problem: { tone: "red", label: "Needs attention" },
  watch: { tone: "amber", label: "Watch" },
  good: { tone: "green", label: "On track" },
};
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "–");

export default function LeasingCommandCentre() {
  const [data, setData] = useState<CommandCentre | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetch("/api/admin/leasing/command").then(async (r) => {
      if (!r.ok) throw new Error(r.status === 401 ? "You've been signed out. Sign in again." : "Couldn't load the numbers.");
      setData(await r.json());
    }).catch((e) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <Page width={1280}>
      <PageHeader title="Leasing command centre" subtitle="Every live home as its own pipeline. The numbers show where to look." />
      {error && <ErrorNote>{error}</ErrorNote>}
      {!data ? !error && <Loading /> : (
        <>
          <Grid min={200} gap={14}>
            <Stat label="Commission at stake" value={money(data.totals.potential_commission)} hint="One month's rent per live home" />
            <Stat label="Live homes" value={data.totals.live_homes} hint={data.totals.avg_days_on_market != null ? `${data.totals.avg_days_on_market} days on market on average` : undefined} />
            <Stat label="Need attention" value={data.totals.needs_attention} tone={data.totals.needs_attention ? "alert" : undefined} />
            <Stat label="Applications" value={data.totals.applications} hint={`${data.totals.approved_applicants} approved`} />
          </Grid>
          <div style={{ height: 24 }} />
          {data.homes.length === 0
            ? <EmptyState title="No live homes" body="Publish a listing and it shows up here." />
            : <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>{data.homes.map((p) => <HomeCard key={p.property_id} p={p} onSaved={load} />)}</div>}
        </>
      )}
    </Page>
  );
}

function HomeCard({ p, onSaved }: { p: Pipeline; onSaved: () => void }) {
  const [panel, setPanel] = useState<"none" | "showing" | "weekly">("none");
  const f = p.funnel;
  const h = HEALTH[p.health];
  const steps: { label: string; value: number; conv?: string }[] = [
    { label: "Views", value: f.listing_views },
    { label: "Inquiries", value: f.inquiries, conv: pct(f.inquiries, f.listing_views) },
    { label: "Qualified", value: f.qualified_leads, conv: pct(f.qualified_leads, f.inquiries) },
    { label: "Showings booked", value: f.showings_booked, conv: pct(f.showings_booked, f.qualified_leads) },
    { label: "Showings done", value: f.showings_completed, conv: pct(f.showings_completed, f.showings_booked) },
    { label: "Applications", value: f.applications, conv: pct(f.applications, f.showings_completed) },
    { label: "Approved", value: f.approved_applicants, conv: pct(f.approved_applicants, f.applications) },
  ];

  return (
    <Card padding={0}>
      <div style={{ display: "flex", gap: 18, padding: 20, flexWrap: "wrap", alignItems: "flex-start" }}>
        <Link href={`/admin/properties/${p.property_id}`} style={{ flexShrink: 0 }}>
          {p.image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={p.image} alt="" style={{ width: 96, height: 96, borderRadius: 12, objectFit: "cover", objectPosition: "top center", display: "block" }} />
            : <div style={{ width: 96, height: 96, borderRadius: 12, background: C.bg }} />}
        </Link>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <Badge tone={h.tone}>{h.label}</Badge>
            <span style={{ fontSize: 14, color: C.muted }}>{p.days_on_market != null ? `${p.days_on_market} day${p.days_on_market === 1 ? "" : "s"} on market` : "Not live yet"}</span>
          </div>
          <Link href={`/admin/properties/${p.property_id}`} style={{ display: "block", fontSize: 19, fontWeight: 700, color: C.text, textDecoration: "none", margin: "6px 0 2px" }}>
            {titleCaseAddress(p.address)}{p.city ? `, ${p.city}` : ""}
          </Link>
          <p style={{ fontSize: 14, color: C.muted, margin: 0 }}>
            {p.rent ? `${money(p.rent)}/mo` : "No rent set"}{p.bedrooms ? ` · ${p.bedrooms} bed` : ""}{p.bathrooms ? ` · ${p.bathrooms} bath` : ""}
          </p>
          <p style={{ fontSize: 16, fontWeight: 600, color: p.health === "good" ? C.text : p.health === "watch" ? C.amber : C.red, margin: "10px 0 0" }}>{p.investigate}</p>
        </div>
        <div style={{ textAlign: "right", minWidth: 150 }}>
          <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>Commission at stake</p>
          <p style={{ fontSize: 26, fontWeight: 700, color: C.navy, margin: "2px 0 0" }}>{p.potential_commission ? money(p.potential_commission) : "–"}</p>
        </div>
      </div>

      {/* The funnel, left to right, with the share that made it to each step */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(118px, 1fr))", borderTop: `1px solid ${C.border}` }}>
        {steps.map((s, i) => (
          <div key={s.label} style={{ padding: "14px 16px", borderLeft: i ? `1px solid ${C.border}` : "none", background: s.value === 0 && i > 0 && steps[i - 1].value > 0 ? C.amberBg : undefined }}>
            <p style={{ fontSize: 12, fontWeight: 600, color: C.muted, margin: 0, textTransform: "uppercase", letterSpacing: "0.04em" }}>{s.label}</p>
            <p style={{ fontSize: 24, fontWeight: 700, color: C.text, margin: "4px 0 0" }}>{s.value}</p>
            <p style={{ fontSize: 13, color: C.muted, margin: "2px 0 0" }}>{s.conv ? `${s.conv} of previous` : " "}</p>
          </div>
        ))}
      </div>

      <div style={{ borderTop: `1px solid ${C.border}`, padding: "14px 20px", display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ flex: 1, minWidth: 240, fontSize: 14, color: C.muted }}>
          <strong style={{ color: C.text }}>Feedback:</strong>{" "}
          {p.feedback.reports === 0 ? "none logged yet" : <>
            {p.feedback.interested} interested · {p.feedback.maybe} maybe · {p.feedback.not_interested} not
            {f.no_shows ? ` · ${f.no_shows} no-show${f.no_shows === 1 ? "" : "s"}` : ""}
            {p.feedback.objections.length > 0 && <> · held back by {p.feedback.objections.slice(0, 3).map((o) => `${o.label.toLowerCase()} (${o.count})`).join(", ")}</>}
          </>}
          {p.unreviewed_inquiries > 0 && <> · <Link href="/admin/viewing-requests" style={{ color: C.amber, fontWeight: 600 }}>{p.unreviewed_inquiries} inquir{p.unreviewed_inquiries === 1 ? "y" : "ies"} not reviewed</Link></>}
          {p.feedback.latest_notes[0] && <p style={{ margin: "6px 0 0", fontStyle: "italic" }}>&ldquo;{p.feedback.latest_notes[0].note}&rdquo;</p>}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Button size="sm" variant={panel === "showing" ? "primary" : "secondary"} onClick={() => setPanel(panel === "showing" ? "none" : "showing")}>Log a showing</Button>
          <Button size="sm" onClick={() => setPanel(panel === "weekly" ? "none" : "weekly")}>Weekly numbers</Button>
        </div>
      </div>

      {panel === "showing" && <ShowingForm propertyId={p.property_id} onDone={() => { setPanel("none"); onSaved(); }} />}
      {panel === "weekly" && <WeeklyForm propertyId={p.property_id} onDone={() => { setPanel("none"); onSaved(); }} />}
    </Card>
  );
}

const chip = (on: boolean): React.CSSProperties => ({
  padding: "10px 16px", minHeight: 44, borderRadius: 22, border: `1.5px solid ${on ? C.navy : C.borderStrong}`,
  background: on ? C.navy : "#FFFFFF", color: on ? "#FFFFFF" : C.text, fontSize: 15, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
});

function ShowingForm({ propertyId, onDone }: { propertyId: string; onDone: () => void }) {
  const [name, setName] = useState("");
  const [showedUp, setShowedUp] = useState(true);
  const [interest, setInterest] = useState<"yes" | "maybe" | "no" | null>(null);
  const [objections, setObjections] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true); setError("");
    const res = await fetch("/api/admin/leasing/showing-reports", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ property_id: propertyId, viewer_name: name, showed_up: showedUp, interest, objections, notes }),
    });
    setSaving(false);
    if (res.ok) onDone(); else setError((await res.json().catch(() => ({}))).error || "Couldn't save. Try again.");
  }

  return (
    <div style={{ borderTop: `1px solid ${C.border}`, padding: 20, background: C.bg }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <button type="button" style={chip(showedUp)} onClick={() => setShowedUp(true)}>They came</button>
        <button type="button" style={chip(!showedUp)} onClick={() => setShowedUp(false)}>No-show</button>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Their name (optional)" style={{ ...inputStyle, flex: 1, minWidth: 180 }} />
      </div>
      {showedUp && <>
        <p style={{ fontSize: 14, fontWeight: 600, color: C.muted, margin: "0 0 8px" }}>Interested?</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {(["yes", "maybe", "no"] as const).map((v) => <button key={v} type="button" style={chip(interest === v)} onClick={() => setInterest(interest === v ? null : v)}>{v === "yes" ? "Yes" : v === "maybe" ? "Maybe" : "No"}</button>)}
        </div>
        <p style={{ fontSize: 14, fontWeight: 600, color: C.muted, margin: "0 0 8px" }}>What held them back? (tap any)</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {OBJECTIONS.map(([k, label]) => <button key={k} type="button" style={chip(objections.includes(k))} onClick={() => setObjections(objections.includes(k) ? objections.filter((x) => x !== k) : [...objections, k])}>{label}</button>)}
        </div>
      </>}
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Anything they said (optional)" style={{ ...inputStyle, width: "100%", boxSizing: "border-box", resize: "vertical", marginBottom: 12 }} />
      {error && <p style={{ color: C.red, fontSize: 14, margin: "0 0 10px" }}>{error}</p>}
      <Button variant="primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save showing"}</Button>
    </div>
  );
}

function WeeklyForm({ propertyId, onDone }: { propertyId: string; onDone: () => void }) {
  const [vals, setVals] = useState({ views: "", inquiries: "", showings_booked: "", showings_completed: "" });
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/admin/leasing/weekly?property_id=${propertyId}`).then((r) => r.json()).then((d) => {
      setWeekStart(d.week_start);
      if (d.week) setVals({ views: String(d.week.views || ""), inquiries: String(d.week.inquiries || ""), showings_booked: String(d.week.showings_booked || ""), showings_completed: String(d.week.showings_completed || "") });
    }).catch(() => {});
  }, [propertyId]);

  async function save() {
    setSaving(true); setError("");
    const res = await fetch("/api/admin/leasing/weekly", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ property_id: propertyId, week_start: weekStart, ...Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, Number(v) || 0])) }),
    });
    setSaving(false);
    if (res.ok) onDone(); else setError((await res.json().catch(() => ({}))).error || "Couldn't save. Try again.");
  }

  const fields: [keyof typeof vals, string][] = [["views", "Views"], ["inquiries", "Messages / inquiries"], ["showings_booked", "Showings booked"], ["showings_completed", "Showings done"]];
  return (
    <div style={{ borderTop: `1px solid ${C.border}`, padding: 20, background: C.bg }}>
      <p style={{ fontSize: 15, color: C.muted, margin: "0 0 12px" }}>
        This week{weekStart ? ` (from Monday ${new Date(`${weekStart}T12:00:00`).toLocaleDateString("en-CA", { month: "short", day: "numeric" })})` : ""}: what happened off the website, like Marketplace views and messages, or phone showings. It&apos;s added on top of what the site counts. Saving again replaces this week.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginBottom: 12 }}>
        {fields.map(([k, label]) => (
          <label key={k} style={{ fontSize: 14, fontWeight: 600, color: C.muted }}>
            {label}
            <input type="number" min={0} inputMode="numeric" value={vals[k]} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginTop: 6 }} />
          </label>
        ))}
      </div>
      {error && <p style={{ color: C.red, fontSize: 14, margin: "0 0 10px" }}>{error}</p>}
      <Button variant="primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save this week"}</Button>
    </div>
  );
}
