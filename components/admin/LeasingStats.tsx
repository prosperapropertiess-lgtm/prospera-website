"use client";

// A home's leasing pipeline: where to look, the funnel from views to
// approved, showing feedback, and quick logging (showings, weekly numbers).
// Shown on the right side of Admin → Properties.

import { useRef, useState } from "react";
import Link from "next/link";
import { Badge, Button, C, money, inputStyle } from "@/components/admin/kit";
import type { Pipeline, Health, WeeklyField } from "@/lib/leasing-command";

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

export default function LeasingStats({ p, onSaved }: { p: Pipeline; onSaved: () => void }) {
  const [panel, setPanel] = useState<"none" | "showing">("none");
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
    <div style={{ border: `1px solid ${C.border}`, borderRadius: 14, overflow: "hidden", background: "#FFFFFF" }}>
      <div style={{ display: "flex", gap: 16, padding: "16px 20px", alignItems: "flex-start", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <Badge tone={h.tone}>{h.label}</Badge>
            <span style={{ fontSize: 14, color: C.muted }}>{p.days_on_market != null ? `${p.days_on_market} day${p.days_on_market === 1 ? "" : "s"} on market` : ""}</span>
          </div>
          <p style={{ fontSize: 16, fontWeight: 600, color: p.health === "good" ? C.text : p.health === "watch" ? C.amber : C.red, margin: "10px 0 0" }}>{p.investigate}</p>
        </div>
        <div style={{ textAlign: "right" }}>
          <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>Commission at stake</p>
          <p style={{ fontSize: 24, fontWeight: 700, color: C.navy, margin: "2px 0 0" }}>{p.potential_commission ? money(p.potential_commission) : "–"}</p>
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
        </div>
      </div>

      {panel === "showing" && <ShowingForm propertyId={p.property_id} onDone={() => { setPanel("none"); onSaved(); }} />}
      <WeeklyEntry p={p} onSaved={onSaved} />
    </div>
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

// This week's numbers, typed in. Always on screen, saves as you go,
// with ← → to fill in other weeks, and the past weeks listed below.
const WEEK_FIELDS: [WeeklyField, string][] = [
  ["views", "Views"], ["inquiries", "Inquiries"], ["qualified_leads", "Qualified"],
  ["showings_booked", "Showings booked"], ["showings_completed", "Showings done"], ["applications", "Applications"],
];
const DAY_MS = 86_400_000;
function mondayISO(d: Date) {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12));
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x.toISOString().slice(0, 10);
}
const shiftWeek = (w: string, by: number) => new Date(new Date(`${w}T12:00:00Z`).getTime() + by * 7 * DAY_MS).toISOString().slice(0, 10);
const weekLabel = (w: string) => new Date(`${w}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
type Vals = Record<WeeklyField, string> & { notes: string };
const emptyVals = (): Vals => ({ views: "", inquiries: "", qualified_leads: "", showings_booked: "", showings_completed: "", applications: "", notes: "" });

function WeeklyEntry({ p, onSaved }: { p: Pipeline; onSaved: () => void }) {
  const thisWeek = mondayISO(new Date());
  const [week, setWeek] = useState(thisWeek);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const changeWeek = (w: string) => { setWeek(w); setState("idle"); };

  const past = p.weeks.filter((w) => WEEK_FIELDS.some(([f]) => w[f] > 0));

  return (
    <div style={{ borderTop: `1px solid ${C.border}`, padding: "16px 20px", background: C.bg }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
        <strong style={{ fontSize: 15, color: C.text }}>Numbers for the week of {weekLabel(week)}</strong>
        <span style={{ display: "flex", gap: 4 }}>
          <button type="button" aria-label="Previous week" onClick={() => changeWeek(shiftWeek(week, -1))} style={navBtn}>←</button>
          <button type="button" aria-label="Next week" disabled={week >= thisWeek} onClick={() => changeWeek(shiftWeek(week, 1))} style={{ ...navBtn, opacity: week >= thisWeek ? 0.4 : 1 }}>→</button>
        </span>
        {week !== thisWeek && <button type="button" onClick={() => changeWeek(thisWeek)} style={{ background: "none", border: "none", color: C.muted, textDecoration: "underline", cursor: "pointer", fontSize: 14, fontFamily: "inherit" }}>This week</button>}
        <span style={{ marginLeft: "auto", fontSize: 13, fontWeight: 600, color: state === "error" ? C.red : C.green }}>
          {state === "saving" ? "Saving…" : state === "saved" ? "✓ Saved" : state === "error" ? "Not saved. Try again." : ""}
        </span>
      </div>
      <WeekInputs key={`${p.property_id}-${week}`} propertyId={p.property_id} week={week}
        initial={p.weeks.find((x) => x.week_start === week)} onState={setState} onSaved={onSaved} />

      {past.length > 0 && (
        <div style={{ overflowX: "auto", marginTop: 14 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr>{["Week", ...WEEK_FIELDS.map(([, l]) => l)].map((h) => <th key={h} style={{ textAlign: h === "Week" ? "left" : "right", padding: "6px 8px", color: C.muted, fontWeight: 600, fontSize: 12, borderBottom: `1px solid ${C.border}`, whiteSpace: "nowrap" }}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {past.map((w) => (
                <tr key={w.week_start} onClick={() => changeWeek(w.week_start)} style={{ cursor: "pointer", background: w.week_start === week ? "#FFFFFF" : undefined }}>
                  <td style={{ padding: "6px 8px", borderBottom: `1px solid ${C.border}`, whiteSpace: "nowrap" }}>{weekLabel(w.week_start)}</td>
                  {WEEK_FIELDS.map(([f]) => <td key={f} style={{ padding: "6px 8px", textAlign: "right", borderBottom: `1px solid ${C.border}` }}>{w[f] || "–"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
type WeekRow = Pipeline["weeks"][number];
function WeekInputs({ propertyId, week, initial, onState, onSaved }: { propertyId: string; week: string; initial?: WeekRow; onState: (s: "idle" | "saving" | "saved" | "error") => void; onSaved: () => void }) {
  const [vals, setVals] = useState<Vals>(() => {
    const v = emptyVals();
    if (initial) { for (const [f] of WEEK_FIELDS) v[f] = initial[f] ? String(initial[f]) : ""; v.notes = initial.notes ?? ""; }
    return v;
  });
  const dirty = useRef(false);
  const setState = onState;
  const p = { property_id: propertyId };

  async function save(next: Vals) {
    if (!dirty.current) return;
    setState("saving");
    const res = await fetch("/api/admin/leasing/weekly", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ property_id: p.property_id, week_start: week, notes: next.notes, ...Object.fromEntries(WEEK_FIELDS.map(([f]) => [f, Number(next[f]) || 0])) }),
    }).catch(() => null);
    if (res?.ok) { dirty.current = false; setState("saved"); onSaved(); } else setState("error");
  }

  const set = (k: keyof Vals, v: string) => { dirty.current = true; setVals({ ...vals, [k]: k === "notes" ? v : v.replace(/[^0-9]/g, "") }); };

  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 8 }}>
        {WEEK_FIELDS.map(([f, label]) => (
          <label key={f} style={{ fontSize: 12, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: "0.03em" }}>
            {label}
            <input value={vals[f]} inputMode="numeric" placeholder="0" onChange={(e) => set(f, e.target.value)} onBlur={() => save(vals)}
              style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginTop: 5, fontSize: 18, fontWeight: 700, padding: "10px 12px", background: "#FFFFFF" }} />
          </label>
        ))}
      </div>
      <input value={vals.notes} onChange={(e) => set("notes", e.target.value)} onBlur={() => save(vals)} placeholder="Notes for the week (where the leads came from, what you changed…)"
        style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginTop: 8, background: "#FFFFFF" }} />

    </>
  );
}

const navBtn: React.CSSProperties = { width: 34, height: 34, borderRadius: 8, border: `1px solid ${C.borderStrong}`, background: "#FFFFFF", cursor: "pointer", fontSize: 15, fontFamily: "inherit" };
