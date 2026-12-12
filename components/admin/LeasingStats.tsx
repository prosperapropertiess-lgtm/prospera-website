"use client";

// A home's leasing pipeline: where to look, the funnel from views to
// approved, showing feedback, and quick logging (showings, weekly numbers).
// Shown on the right side of Admin → Properties.

import { useRef, useState } from "react";
import Link from "next/link";
import { Button, C, money, inputStyle } from "@/components/admin/kit";
import type { Pipeline, Health, WeeklyField, SnapshotTile } from "@/lib/leasing-command";

const OBJECTIONS: [string, string][] = [
  ["price", "Price"], ["size", "Size"], ["layout", "Layout"], ["condition", "Condition"], ["location", "Location"], ["parking", "Parking"],
  ["laundry", "Laundry"], ["utilities", "Utilities"], ["pets", "Pet rules"], ["move_in_date", "Move-in date"], ["other", "Other"],
];
const HEALTH: Record<Health, { tone: "red" | "amber" | "green"; label: string }> = {
  problem: { tone: "red", label: "Needs attention" },
  watch: { tone: "amber", label: "Watch" },
  good: { tone: "green", label: "On track" },
};

const HEALTH_DOT: Record<Health, string> = { problem: C.red, watch: C.amber, good: C.green };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const today = () => new Date().toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });

export default function LeasingStats({ p, onSaved }: { p: Pipeline; onSaved: () => void }) {
  const [panel, setPanel] = useState<"none" | "showing">("none");
  const f = p.funnel;
  const h = HEALTH[p.health];
  const ov = p.snapshot?.overrides ?? {};
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<SnapshotTile, string>>(() => blankDraft(ov));
  const [tips, setTips] = useState(p.snapshot?.suggestions ?? "");
  const [snapState, setSnapState] = useState<"" | "saving" | "saved" | "error">("");
  const computed: Record<SnapshotTile, number | null> = {
    days: p.days_on_market, views: f.listing_views, inquiries: f.inquiries, showings: f.showings_completed,
    applications: f.applications, approved: f.approved_applicants, saves: null,
  };
  const TILE_LABELS: [SnapshotTile, string][] = [["days", "Days on market"], ["views", "Views"], ["saves", "Saved the listing"], ["inquiries", "Inquiries"], ["showings", "Showings"], ["applications", "Applications"], ["approved", "Approved"]];
  // "Saved the listing" only shows once there's a number for it (it has no automatic count).
  const tiles = TILE_LABELS.filter(([k]) => k !== "saves" || ov.saves != null || editing)
    .map(([k, label]) => ({ key: k, label, value: ov[k] ?? computed[k] ?? "–", edited: ov[k] != null }));

  async function saveSnapshot(nextDraft = draft, nextTips = tips) {
    setSnapState("saving");
    const res = await fetch("/api/admin/leasing/snapshot", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ property_id: p.property_id, overrides: nextDraft, suggestions: nextTips }),
    }).catch(() => null);
    if (res?.ok) { setSnapState("saved"); onSaved(); } else setSnapState("error");
  }
  const wk = p.last_7_days;
  const fb = p.feedback;
  const said = fb.reports > 0
    ? [fb.interested ? `${fb.interested} interested` : null, fb.maybe ? `${fb.maybe} maybe` : null, fb.not_interested ? `${fb.not_interested} not interested` : null].filter(Boolean).join(" · ")
    : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <style>{`
        .ls-snap { container-type: inline-size; }
        .ls-tiles { display: grid; grid-template-columns: repeat(var(--n, 6), minmax(0, 1fr)); gap: 10px; }
        .ls-work { container-type: inline-size; }
        .ls-week { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; }
        .ls-week label { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .ls-week input { display: block; width: 100%; min-width: 0; margin: 0 !important; }
        @container (max-width: 620px) { .ls-tiles { grid-template-columns: repeat(3, 1fr); } }
        .ls-snap input::-webkit-outer-spin-button, .ls-snap input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        @container (max-width: 620px) { .ls-week { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
      `}</style>

      {/* ── Owner snapshot: clean enough to screenshot and send ── */}
      <div className="ls-snap" style={{ background: "#FFFFFF", border: `1px solid ${C.border}`, borderRadius: 20, padding: "26px 26px 22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-start", marginBottom: 22 }}>
          <div style={{ minWidth: 0 }}>
            <p style={{ fontSize: 13, color: C.faint, margin: 0 }}>Leasing update · {today()}</p>
            <p style={{ fontSize: 20, fontWeight: 700, color: C.text, margin: "4px 0 0", letterSpacing: "-0.01em" }}>{titleCase(p.address)}{p.city ? `, ${p.city}` : ""}</p>
            <p style={{ fontSize: 15, color: C.muted, margin: "2px 0 0" }}>
              {p.rent ? `${money(p.rent)}/mo` : ""}{p.bedrooms ? ` · ${p.bedrooms} bed` : ""}{p.bathrooms ? ` · ${p.bathrooms} bath` : ""}
            </p>
          </div>
        </div>

        <div className="ls-tiles" style={{ ["--n" as string]: tiles.length } as React.CSSProperties}>
          {tiles.map((t) => (
            <div key={t.key} style={{ background: C.bg, borderRadius: 14, padding: "16px 14px", textAlign: "center", outline: editing ? `1px dashed ${C.borderStrong}` : "none" }}>
              {editing ? (
                <input value={draft[t.key]} inputMode="numeric" placeholder={computed[t.key] != null ? String(computed[t.key]) : "0"}
                  onChange={(e) => setDraft({ ...draft, [t.key]: e.target.value.replace(/[^0-9]/g, "") })}
                  onBlur={() => saveSnapshot()}
                  style={{ width: "100%", boxSizing: "border-box", border: "none", background: "transparent", textAlign: "center", fontSize: 30, fontWeight: 700, color: C.navy, lineHeight: 1.1, padding: 0, fontFamily: "inherit", outline: "none" }} />
              ) : (
                <p style={{ fontSize: 30, fontWeight: 700, color: C.navy, margin: 0, lineHeight: 1.1, letterSpacing: "-0.02em" }}>{t.value}</p>
              )}
              <p style={{ fontSize: 13, color: C.muted, margin: "6px 0 0", lineHeight: 1.25 }}>{t.label}</p>
              {editing && t.edited && <button type="button" onClick={() => { const d = { ...draft, [t.key]: "" }; setDraft(d); saveSnapshot(d); }}
                style={{ marginTop: 4, background: "none", border: "none", padding: 0, fontSize: 12, color: C.muted, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit" }}>Use real number</button>}
            </div>
          ))}
        </div>

        <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 6, fontSize: 15, color: C.text }}>
          <p style={{ margin: 0 }}>
            <span style={{ color: C.muted }}>Last 7 days: </span>
            {wk.inquiries + wk.showings_completed + wk.applications === 0
              ? "no new activity"
              : [wk.inquiries ? plural(wk.inquiries, "new inquiry", "new inquiries") : null, wk.showings_completed ? plural(wk.showings_completed, "showing", "showings") : null, wk.applications ? plural(wk.applications, "application", "applications") : null].filter(Boolean).join(" · ")}
          </p>
          {said && (
            <p style={{ margin: 0 }}>
              <span style={{ color: C.muted }}>What viewers said: </span>{said}
              {fb.objections.length > 0 && <> · mostly {fb.objections.slice(0, 2).map((o) => o.label.toLowerCase()).join(" and ")}</>}
            </p>
          )}
        </div>
        {(editing || p.snapshot?.suggestions) && (
          <div style={{ marginTop: 18, background: C.bg, borderRadius: 14, padding: "14px 16px" }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: C.muted, margin: "0 0 6px" }}>Our suggestions</p>
            {editing ? (
              <textarea value={tips} onChange={(e) => setTips(e.target.value)} onBlur={() => saveSnapshot()} rows={3}
                placeholder="One idea per line, e.g. Drop to $2,195 to match the 3 closest homes."
                style={{ ...inputStyle, width: "100%", boxSizing: "border-box", resize: "vertical", background: "#FFFFFF" }} />
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 15, color: C.text, lineHeight: 1.55 }}>
                {(p.snapshot?.suggestions ?? "").split("\n").map((x) => x.replace(/^[-•*]\s*/, "").trim()).filter(Boolean).map((x) => <li key={x}>{x}</li>)}
              </ul>
            )}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, marginTop: 10 }}>
          {editing && snapState && <span style={{ fontSize: 12, color: snapState === "error" ? C.red : C.muted }}>{snapState === "saving" ? "Saving…" : snapState === "saved" ? "Saved" : "Not saved"}</span>}
          <button type="button" aria-label={editing ? "Done editing" : "Edit the numbers"} title={editing ? "Done editing" : "Edit the numbers"}
            onClick={() => { if (editing) saveSnapshot(); else { setDraft(blankDraft(ov)); setTips(p.snapshot?.suggestions ?? ""); } setEditing(!editing); }}
            style={{ width: 26, height: 15, borderRadius: 8, border: "none", padding: 2, cursor: "pointer", background: editing ? C.navy : "#ECE9E4", display: "flex", justifyContent: editing ? "flex-end" : "flex-start", transition: "background 0.2s" }}>
            <span style={{ width: 11, height: 11, borderRadius: 6, background: "#FFFFFF", display: "block" }} />
          </button>
        </div>
      </div>

      {/* ── Working area: yours, not the owner's ── */}
      <div className="ls-work" style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 20, overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <span title={h.label} style={{ width: 10, height: 10, borderRadius: 5, background: HEALTH_DOT[p.health], flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>Next step · {h.label}</p>
            <p style={{ fontSize: 15, fontWeight: 600, color: C.text, margin: "2px 0 0" }}>
              {p.investigate}
              {p.unreviewed_inquiries > 0 && <> <Link href="/admin/viewing-requests" style={{ color: C.navy, fontWeight: 600 }}>Review {plural(p.unreviewed_inquiries, "inquiry", "inquiries")} →</Link></>}
            </p>
          </div>
          <Button size="sm" variant={panel === "showing" ? "primary" : "secondary"} onClick={() => setPanel(panel === "showing" ? "none" : "showing")}>Log a showing</Button>
        </div>
        {panel === "showing" && <ShowingForm propertyId={p.property_id} onDone={() => { setPanel("none"); onSaved(); }} />}
        <WeeklyEntry p={p} onSaved={onSaved} />
        <div style={{ borderTop: `1px solid ${C.border}`, padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "baseline", background: "#FFFFFF" }}>
          <span style={{ fontSize: 14, color: C.muted }}>Commission at stake</span>
          <span style={{ fontSize: 18, fontWeight: 700, color: C.navy }}>{p.potential_commission ? money(p.potential_commission) : "–"}</span>
        </div>
      </div>
    </div>
  );
}

function blankDraft(ov: Partial<Record<SnapshotTile, number>>): Record<SnapshotTile, string> {
  const keys: SnapshotTile[] = ["days", "views", "inquiries", "showings", "applications", "approved", "saves"];
  return Object.fromEntries(keys.map((k) => [k, ov[k] != null ? String(ov[k]) : ""])) as Record<SnapshotTile, string>;
}

function titleCase(v: string | null) {
  return (v ?? "").replace(/\b([a-z])/g, (m) => m.toUpperCase());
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
  ["showings_booked", "Booked"], ["showings_completed", "Shown"], ["applications", "Applied"],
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

function MuseTag() {
  return <span title="Added by Muse" style={{ display: "inline-block", fontSize: 11, fontWeight: 600, color: "#5B4B8A", background: "#EFEBF7", borderRadius: 6, padding: "1px 6px", verticalAlign: "1px" }}>Muse</span>;
}

function WeeklyEntry({ p, onSaved }: { p: Pipeline; onSaved: () => void }) {
  const thisWeek = mondayISO(new Date());
  const [week, setWeek] = useState(thisWeek);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const changeWeek = (w: string) => { setWeek(w); setState("idle"); };

  const past = p.weeks.filter((w) => WEEK_FIELDS.some(([f]) => w[f] > 0));

  return (
    <div style={{ borderTop: `1px solid ${C.border}`, padding: "16px 20px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
        <strong style={{ fontSize: 15, fontWeight: 600, color: C.text }}>Week of {weekLabel(week)}</strong>
        <span style={{ display: "flex", gap: 4 }}>
          <button type="button" aria-label="Previous week" onClick={() => changeWeek(shiftWeek(week, -1))} style={navBtn}>←</button>
          <button type="button" aria-label="Next week" disabled={week >= thisWeek} onClick={() => changeWeek(shiftWeek(week, 1))} style={{ ...navBtn, opacity: week >= thisWeek ? 0.4 : 1 }}>→</button>
        </span>
        {week !== thisWeek && <button type="button" onClick={() => changeWeek(thisWeek)} style={{ background: "none", border: "none", color: C.muted, textDecoration: "underline", cursor: "pointer", fontSize: 14, fontFamily: "inherit" }}>This week</button>}
        <span style={{ marginLeft: "auto", fontSize: 13, fontWeight: 600, color: state === "error" ? C.red : C.green }}>
          {state === "saving" ? "Saving…" : state === "saved" ? "✓ Saved" : state === "error" ? "Not saved. Try again." : ""}
        </span>
      </div>
      {(() => {
        const cur = p.weeks.find((x) => x.week_start === week);
        if (cur?.source !== "muse") return null;
        const when = cur.updated_at ? new Date(cur.updated_at).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
        return <p style={{ fontSize: 13, color: C.muted, margin: "-4px 0 10px" }}><MuseTag /> Last updated by Muse{when ? ` · ${when}` : ""}</p>;
      })()}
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
                  <td style={{ padding: "6px 8px", borderBottom: `1px solid ${C.border}`, whiteSpace: "nowrap" }}>{weekLabel(w.week_start)}{w.source === "muse" && <> <MuseTag /></>}</td>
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
      <div className="ls-week">
        {WEEK_FIELDS.map(([f, label]) => (
          <label key={f} style={{ fontSize: 13, fontWeight: 500, color: C.muted, whiteSpace: "nowrap" }}>
            {label}
            <input value={vals[f]} inputMode="numeric" placeholder="0" onChange={(e) => set(f, e.target.value)} onBlur={() => save(vals)}
              style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginTop: 6, fontSize: 18, fontWeight: 600, padding: "10px 12px", height: 48, textAlign: "center", borderRadius: 12, background: "#FFFFFF" }} />
          </label>
        ))}
      </div>
      <input value={vals.notes} onChange={(e) => set("notes", e.target.value)} onBlur={() => save(vals)} placeholder="Notes for the week (where the leads came from, what you changed…)"
        style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginTop: 10, borderRadius: 12, background: "#FFFFFF" }} />

    </>
  );
}

const navBtn: React.CSSProperties = { width: 34, height: 34, borderRadius: 8, border: `1px solid ${C.borderStrong}`, background: "#FFFFFF", cursor: "pointer", fontSize: 15, fontFamily: "inherit" };
