"use client";

// Rental analysis: type an address and the home's basics. The engine finds the home,
// pulls comps from our scans, saved ads, live rental sites and Muse (Facebook Marketplace),
// and works out a price range. Each analysis opens on its own page.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Page, PageHeader, Card, Button, Field, ErrorNote, Badge, C, inputStyle, money, ago } from "@/components/admin/kit";

type Row = { id: string; created_at: string; status: string; address: string; city: string; home: { beds: number; baths: number | null; type: string | null }; market: number | null; low: number | null; premium: number | null };

const STATUS: Record<string, [string, "green" | "amber" | "grey" | "red" | "blue"]> = {
  running: ["Working", "blue"], waiting_muse: ["Waiting on Muse", "amber"], done: ["Done", "green"], needs_data: ["Not enough comps", "red"],
};

export default function RentEngine() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [f, setF] = useState({ address: "", city: "London", beds: "2", baths: "1", type: "", parking: "", laundry: "", sqft: "", utilities: "", condition: "", ac: "", yard: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => { fetch("/api/admin/rent-engine").then((r) => r.json()).then((d) => setRows(d.analyses ?? [])).catch(() => setRows([])); }, []);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (!f.address.trim()) { setErr("Type the address."); return; }
    setBusy(true); setErr(null);
    const r = await fetch("/api/admin/rent-engine", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error ?? "That didn't work. Try again."); setBusy(false); return; }
    router.push(`/admin/rent-engine/${d.id}`);
  }

  const sel = (k: keyof typeof f, opts: [string, string][]) => (
    <select value={f[k]} onChange={set(k)} style={inputStyle}>
      <option value="">Not sure</option>
      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );

  return (
    <Page width={1000}>
      <PageHeader title="Rental analysis" subtitle="Type an address. We check our own listing data, live rental sites and Facebook Marketplace, then work out a price." />
      <Card>
        <form onSubmit={start} style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,1fr)", gap: 16 }}>
            <Field label="Address"><input value={f.address} onChange={set("address")} placeholder="241 Homestead Crescent" style={inputStyle} autoFocus /></Field>
            <Field label="City">
              <select value={f.city} onChange={set("city")} style={inputStyle}>{["London", "St. Thomas", "Strathroy"].map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 16 }}>
            <Field label="Bedrooms"><input type="number" min={0} max={8} value={f.beds} onChange={set("beds")} style={inputStyle} /></Field>
            <Field label="Bathrooms"><input type="number" min={0} max={6} step={0.5} value={f.baths} onChange={set("baths")} style={inputStyle} /></Field>
            <Field label="Type">{sel("type", [["house", "House"], ["townhouse", "Townhouse"], ["apartment", "Apartment"], ["condo", "Condo"], ["basement", "Basement unit"], ["duplex", "Duplex unit"]])}</Field>
            <Field label="Size (sq ft)"><input type="number" value={f.sqft} onChange={set("sqft")} placeholder="Optional" style={inputStyle} /></Field>
            <Field label="Parking">{sel("parking", [["garage", "Garage"], ["driveway", "Driveway"], ["street", "Street only"], ["none", "None"]])}</Field>
            <Field label="Laundry">{sel("laundry", [["in-unit", "In the unit"], ["shared", "Shared"], ["none", "None"]])}</Field>
            <Field label="Utilities included">{sel("utilities", [["none", "None"], ["some", "Some"], ["all", "All"]])}</Field>
            <Field label="Condition">{sel("condition", [["updated", "Updated"], ["average", "Average"], ["dated", "Dated"]])}</Field>
            <Field label="Air conditioning">{sel("ac", [["yes", "Yes"], ["no", "No"]])}</Field>
            <Field label="Yard">{sel("yard", [["yes", "Yes"], ["no", "No"]])}</Field>
          </div>
          <Field label="Anything else" hint="What the owner told you: recent updates, finished basement, extras.">
            <textarea value={f.notes} onChange={set("notes")} rows={2} style={{ ...inputStyle, resize: "vertical" }} />
          </Field>
          {err && <ErrorNote>{err}</ErrorNote>}
          <div><Button type="submit" variant="primary" disabled={busy}>{busy ? "Starting…" : "Run the analysis"}</Button></div>
        </form>
      </Card>

      <h2 style={{ fontSize: 20, fontWeight: 700, color: C.navy, margin: "36px 0 12px" }}>Past analyses</h2>
      {!rows ? <p style={{ color: C.muted }}>Loading…</p> : !rows.length ? <p style={{ color: C.muted }}>None yet.</p> : (
        <div style={{ display: "grid", gap: 8 }}>
          {rows.map((r) => {
            const [label, tone] = STATUS[r.status] ?? [r.status, "grey"];
            return (
              <a key={r.id} href={`/admin/rent-engine/${r.id}`} style={{ display: "flex", alignItems: "center", gap: 16, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 18px", textDecoration: "none", color: C.text }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: C.navy }}>{r.address}, {r.city}</div>
                  <div style={{ fontSize: 14, color: C.muted }}>{r.home.beds} bed{r.home.baths != null ? ` · ${r.home.baths} bath` : ""}{r.home.type ? ` · ${r.home.type}` : ""} · {ago(r.created_at)}</div>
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
