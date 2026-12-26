"use client";

// Send a management agreement: who, how to reach them, which property. Press Send.
// Your standard terms fill in the rest. Onboarding starts when the owner signs.

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, C, Card, ErrorNote, Field, Page, PageHeader, inputStyle } from "@/components/admin/kit";

export default function SendAgreement() {
  const router = useRouter();
  const [f, setF] = useState({ ownerLabel: "", ownerEmail: "", ownerPhone: "", ownerMailingAddress: "", plannedStart: "", address: "", unit: "", city: "London", occupancy: "", company: false, signerName: "", signerRole: "" });
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!f.ownerLabel.trim() || !f.ownerEmail.trim() || !f.ownerMailingAddress.trim() || !f.address.trim() || !f.plannedStart) { setErr("Fill in the name, email, mailing address, property and start date."); return; }
    setBusy(true); setErr(null);
    const r = await fetch("/api/admin/management", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        send: true,
        ownerLabel: f.ownerLabel, ownerEmail: f.ownerEmail, ownerPhone: f.ownerPhone, ownerMailingAddress: f.ownerMailingAddress, plannedStart: f.plannedStart,
        ownerType: f.company ? "company" : "individual", signerName: f.company ? f.signerName : "", signerRole: f.company ? f.signerRole : "",
        properties: [{ address: f.address, unit: f.unit, city: f.city, occupancy: f.occupancy }],
      }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErr(d.error ?? "That didn't work."); return; }
    if (!d.sent) { router.push(`/admin/management/${d.id}?tab=agreement`); return; }
    router.push(`/admin/management/${d.id}?sent=1`);
  }

  const two = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 };

  return (
    <Page width={760}>
      <PageHeader title="Send a management agreement" subtitle="The owner gets an email to read and sign it. Onboarding starts when they do." />
      <Card padding={28}>
        <form onSubmit={send} style={{ display: "grid", gap: 18 }}>
          <Field label={f.company ? "Company's full legal name" : "Owner's full legal name"}><input value={f.ownerLabel} onChange={set("ownerLabel")} style={inputStyle} autoFocus autoComplete="off" /></Field>
          <div style={two}>
            <Field label="Email"><input type="email" value={f.ownerEmail} onChange={set("ownerEmail")} style={inputStyle} autoComplete="off" /></Field>
            <Field label="Phone"><input type="tel" value={f.ownerPhone} onChange={set("ownerPhone")} style={inputStyle} autoComplete="off" /></Field>
          </div>
          <Field label="Mailing address"><input value={f.ownerMailingAddress} onChange={set("ownerMailingAddress")} placeholder="Where they get their mail" style={inputStyle} autoComplete="off" /></Field>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,1fr) minmax(0,1.4fr)", gap: 12 }}>
            <Field label="Property"><input value={f.address} onChange={set("address")} placeholder="27 Horton Street" style={inputStyle} autoComplete="off" /></Field>
            <Field label="Unit"><input value={f.unit} onChange={set("unit")} placeholder="Optional" style={inputStyle} /></Field>
            <Field label="City"><select value={f.city} onChange={set("city")} style={inputStyle}>{["London", "St. Thomas", "Strathroy", "Sarnia"].map((c) => <option key={c}>{c}</option>)}</select></Field>
          </div>
          <div style={{ maxWidth: 260 }}>
            <Field label="Management start date" hint="The day we take over."><input type="date" value={f.plannedStart} onChange={set("plannedStart")} style={inputStyle} /></Field>
          </div>

          <div>
            <button type="button" onClick={() => setMore(!more)} style={{ background: "none", border: "none", padding: 0, color: C.navy, fontWeight: 600, cursor: "pointer", fontSize: 14 }}>{more ? "− Fewer options" : "+ Owned by a company, or someone lives there?"}</button>
            {more && (
              <div style={{ display: "grid", gap: 14, marginTop: 14 }}>
                <label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 15 }}>
                  <input type="checkbox" checked={f.company} onChange={(e) => setF((x) => ({ ...x, company: e.target.checked }))} /> A company owns it
                </label>
                {f.company && (
                  <div style={two}>
                    <Field label="Person who signs"><input value={f.signerName} onChange={set("signerName")} style={inputStyle} /></Field>
                    <Field label="Their role"><input value={f.signerRole} onChange={set("signerRole")} placeholder="Director" style={inputStyle} /></Field>
                  </div>
                )}
                <Field label="Does someone live there now?">
                  <select value={f.occupancy} onChange={set("occupancy")} style={inputStyle}><option value="">Not sure (we&apos;ll ask them)</option><option value="occupied">Yes</option><option value="vacant">No, it&apos;s empty</option></select>
                </Field>
              </div>
            )}
          </div>

          {err && <ErrorNote>{err}</ErrorNote>}
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <Button type="submit" variant="primary" disabled={busy}>{busy ? "Sending…" : "Sign and send"}</Button>
            <span style={{ fontSize: 13.5, color: C.muted, lineHeight: 1.5 }}>This signs it for Prospera as Ebin Jaison, using your <Link href="/admin/management/standard" style={{ color: C.navy, fontWeight: 600 }}>standard terms</Link> (10% fee, $200 repair limit, 3-month first term). The owner signs next, and onboarding starts.</span>
          </div>
        </form>
      </Card>
    </Page>
  );
}
