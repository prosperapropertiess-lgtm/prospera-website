"use client";

// New landlord call: take 5 things on the phone, press Start. That saves the call and runs the
// rental analysis (our data, live sites, Muse on Facebook Marketplace). Ebin sends the Zoho
// welcome email with the fit form by hand; when the owner fills it in, the price updates.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Page, PageHeader, Card, Button, Field, ErrorNote, Badge, C, inputStyle, money, ago } from "@/components/admin/kit";

type Row = { id: string; created_at: string; status: string; address: string; city: string; owner: { name: string | null } | null; expected_rent: number | null; home: { beds: number; baths: number | null; type: string | null }; market: number | null };

const STATUS: Record<string, [string, "green" | "amber" | "grey" | "red" | "blue"]> = {
  running: ["Working", "blue"], waiting: ["Waiting on Muse or fit form", "amber"], waiting_muse: ["Waiting on Muse", "amber"], done: ["Ready", "green"], needs_data: ["Not enough comps", "red"],
};

const h2 = { fontSize: 13, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase" as const, color: C.muted, margin: "0 0 12px" };

export default function NewCall() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [f, setF] = useState({ ownerName: "", ownerPhone: "", ownerEmail: "", address: "", city: "London", beds: "2", baths: "1", type: "", occupancy: "", expectedRent: "", parking: "", laundry: "", sqft: "", utilities: "", condition: "", ac: "", yard: "", notes: "" });
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => { fetch("/api/admin/rent-engine").then((r) => r.json()).then((d) => setRows(d.analyses ?? [])).catch(() => setRows([])); }, []);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (!f.address.trim()) { setErr("Type the address."); return; }
    if (!f.ownerEmail.trim()) { setErr("Get their email. It's how the fit form finds this call."); return; }
    setBusy(true); setErr(null);
    const r = await fetch("/api/admin/rent-engine", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error ?? "That didn't work. Try again."); setBusy(false); return; }
    router.push(`/admin/rent-engine/${d.id}`);
  }

  const sel = (k: keyof typeof f, opts: [string, string][], blank = "Not sure") => (
    <select value={f[k]} onChange={set(k)} style={inputStyle}>
      <option value="">{blank}</option>
      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
  const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16 };

  return (
    <Page width={1000}>
      <PageHeader title="New landlord call" subtitle="Take these down on the phone, then press Start. Say you'll call back in a few minutes." />
      <Card>
        <form onSubmit={start} style={{ display: "grid", gap: 24 }}>
          <div>
            <p style={h2}>1. The owner</p>
            <div style={grid}>
              <Field label="Name"><input value={f.ownerName} onChange={set("ownerName")} style={inputStyle} autoFocus /></Field>
              <Field label="Phone"><input value={f.ownerPhone} onChange={set("ownerPhone")} inputMode="tel" style={inputStyle} /></Field>
              <Field label="Email"><input value={f.ownerEmail} onChange={set("ownerEmail")} type="email" inputMode="email" style={inputStyle} /></Field>
            </div>
          </div>
          <div>
            <p style={h2}>2. The home</p>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,1fr)", gap: 16, marginBottom: 16 }}>
              <Field label="Address"><input value={f.address} onChange={set("address")} placeholder="241 Homestead Crescent" style={inputStyle} /></Field>
              <Field label="City"><select value={f.city} onChange={set("city")} style={inputStyle}>{["London", "St. Thomas", "Strathroy"].map((c) => <option key={c}>{c}</option>)}</select></Field>
            </div>
            <div style={grid}>
              <Field label="Bedrooms"><input type="number" min={0} max={8} value={f.beds} onChange={set("beds")} style={inputStyle} /></Field>
              <Field label="Bathrooms"><input type="number" min={0} max={6} step={0.5} value={f.baths} onChange={set("baths")} style={inputStyle} /></Field>
              <Field label="Type">{sel("type", [["house", "House"], ["townhouse", "Townhouse"], ["apartment", "Apartment"], ["condo", "Condo"], ["basement", "Basement unit"], ["duplex", "Duplex unit"]])}</Field>
            </div>
          </div>
          <div>
            <p style={h2}>3. Vacant or occupied</p>
            <div style={{ display: "flex", gap: 10 }}>
              {([["vacant", "Vacant"], ["occupied", "Someone lives there"]] as const).map(([v, l]) => (
                <button key={v} type="button" onClick={() => setF((x) => ({ ...x, occupancy: x.occupancy === v ? "" : v }))}
                  style={{ ...inputStyle, width: "auto", cursor: "pointer", fontWeight: 600, background: f.occupancy === v ? C.navy : C.surface, color: f.occupancy === v ? "#FAF8F5" : C.text }}>{l}</button>
              ))}
            </div>
          </div>
          <div>
            <p style={h2}>4. The rent they expect</p>
            <div style={{ maxWidth: 220 }}><input type="number" value={f.expectedRent} onChange={set("expectedRent")} placeholder="$ a month" style={inputStyle} /></div>
          </div>

          <div>
            <button type="button" onClick={() => setMore(!more)} style={{ background: "none", border: "none", padding: 0, color: C.navy, fontWeight: 600, cursor: "pointer", fontSize: 15 }}>
              {more ? "− Hide extra details" : "+ Extra details (if they told you)"}
            </button>
            {more && <div style={{ ...grid, marginTop: 16 }}>
              <Field label="Size (sq ft)"><input type="number" value={f.sqft} onChange={set("sqft")} style={inputStyle} /></Field>
              <Field label="Parking">{sel("parking", [["garage", "Garage"], ["driveway", "Driveway"], ["street", "Street only"], ["none", "None"]])}</Field>
              <Field label="Laundry">{sel("laundry", [["in-unit", "In the unit"], ["shared", "Shared"], ["none", "None"]])}</Field>
              <Field label="Utilities included">{sel("utilities", [["none", "None"], ["some", "Some"], ["all", "All"]])}</Field>
              <Field label="Condition">{sel("condition", [["updated", "Updated"], ["average", "Average"], ["dated", "Dated"]])}</Field>
              <Field label="Air conditioning">{sel("ac", [["yes", "Yes"], ["no", "No"]])}</Field>
              <Field label="Yard">{sel("yard", [["yes", "Yes"], ["no", "No"]])}</Field>
              <div style={{ gridColumn: "1 / -1" }}><Field label="Notes from the call"><textarea value={f.notes} onChange={set("notes")} rows={2} style={{ ...inputStyle, resize: "vertical" }} /></Field></div>
            </div>}
            <p style={{ fontSize: 14, color: C.muted, margin: "8px 0 0" }}>Anything you skip comes from their fit form when they fill it in.</p>
          </div>

          {err && <ErrorNote>{err}</ErrorNote>}
          <div><Button type="submit" variant="primary" disabled={busy}>{busy ? "Starting…" : "Start"}</Button></div>
        </form>
      </Card>

      <h2 style={{ fontSize: 20, fontWeight: 700, color: C.navy, margin: "36px 0 12px" }}>Past calls</h2>
      {!rows ? <p style={{ color: C.muted }}>Loading…</p> : !rows.length ? <p style={{ color: C.muted }}>None yet.</p> : (
        <div style={{ display: "grid", gap: 8 }}>
          {rows.map((r) => {
            const [label, tone] = STATUS[r.status] ?? [r.status, "grey"];
            return (
              <a key={r.id} href={`/admin/rent-engine/${r.id}`} style={{ display: "flex", alignItems: "center", gap: 16, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 18px", textDecoration: "none", color: C.text }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: C.navy }}>{r.owner?.name ? `${r.owner.name} · ` : ""}{r.address}, {r.city}</div>
                  <div style={{ fontSize: 14, color: C.muted }}>{r.home.beds} bed{r.home.baths != null ? ` · ${r.home.baths} bath` : ""}{r.home.type ? ` · ${r.home.type}` : ""}{r.expected_rent ? ` · wants ${money(r.expected_rent)}` : ""} · {ago(r.created_at)}</div>
                </div>
                {r.market != null && <div style={{ fontWeight: 700, color: C.navy, fontSize: 18 }}>{money(r.market)}</div>}
                <Badge tone={tone}>{label}</Badge>
              </a>
            );
          })}
        </div>
      )}
    </Page>
  );
}
