"use client";

// Start a management engagement. Only what's needed to name the right parties and properties;
// terms come next on the engagement page, and the owner's full intake comes after they sign.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, C, Card, ErrorNote, Field, Page, PageHeader, inputStyle } from "@/components/admin/kit";

type P = { address: string; unit: string; city: string; type: string; occupancy: string };
const blank = (): P => ({ address: "", unit: "", city: "London", type: "", occupancy: "" });
const h2 = { fontSize: 13, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase" as const, color: C.muted, margin: "0 0 12px" };

export default function NewManagement() {
  const router = useRouter();
  const [ownerType, setOwnerType] = useState<"individual" | "co_owners" | "company">("individual");
  const [f, setF] = useState({ ownerLabel: "", signerName: "", signerRole: "", ownerEmail: "", ownerFirstName: "", manager: "", ownerMailingAddress: "", plannedStart: "" });
  const [props, setProps] = useState<P[]>([blank()]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const setP = (i: number, k: keyof P) => (e: { target: { value: string } }) => setProps((ps) => ps.map((p, j) => (j === i ? { ...p, [k]: e.target.value } : p)));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const r = await fetch("/api/admin/management", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, ownerType, properties: props, hasCurrentManager: f.manager === "yes" ? true : f.manager === "no" ? false : null }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error ?? "That didn't work."); setBusy(false); return; }
    router.push(`/admin/management/${d.id}?tab=agreement`);
  }

  const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 };
  const toggle = <T extends string>(value: T, cur: T, onClick: () => void, label: string) => (
    <button key={value} type="button" onClick={onClick} style={{ ...inputStyle, width: "auto", cursor: "pointer", fontWeight: 600, background: cur === value ? C.navy : C.surface, color: cur === value ? "#FAF8F5" : C.text }}>{label}</button>
  );

  return (
    <Page width={900}>
      <PageHeader title="New management client" subtitle="Just the owner and the property. Your standard terms fill in the rest." />
      <Card>
        <form onSubmit={create} style={{ display: "grid", gap: 28 }}>
          <div>
            <p style={h2}>1. Who owns it</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
              {toggle("individual", ownerType, () => setOwnerType("individual"), "One person")}
              {toggle("co_owners", ownerType, () => setOwnerType("co_owners"), "Two or more owners")}
              {toggle("company", ownerType, () => setOwnerType("company"), "A company")}
            </div>
            <div style={grid}>
              <Field label={ownerType === "company" ? "Company's full legal name" : ownerType === "co_owners" ? "All owners' legal names" : "Owner's full legal name"} hint={ownerType === "co_owners" ? "As on title, e.g. \"Tina Grozelle and Sam Grozelle\". Add the second signer on the next screen." : undefined}>
                <input value={f.ownerLabel} onChange={set("ownerLabel")} style={inputStyle} autoFocus />
              </Field>
              {ownerType !== "individual" && (
                <Field label="Person who signs first" hint={ownerType === "company" ? "A contact person isn't automatically allowed to sign." : undefined}>
                  <input value={f.signerName} onChange={set("signerName")} style={inputStyle} />
                </Field>
              )}
              {ownerType === "company" && <Field label="Their role"><input value={f.signerRole} onChange={set("signerRole")} placeholder="Director" style={inputStyle} /></Field>}
              <Field label="Signer's email" hint="The agreement and the sign-in code go here."><input type="email" value={f.ownerEmail} onChange={set("ownerEmail")} style={inputStyle} /></Field>
              <Field label="First name for emails"><input value={f.ownerFirstName} onChange={set("ownerFirstName")} style={inputStyle} /></Field>
              <Field label="Owner’s mailing address" hint="Where written notices go. Often not the rental."><input value={f.ownerMailingAddress} onChange={set("ownerMailingAddress")} style={inputStyle} /></Field>
              <Field label="Planned start date" hint="Rough is fine. The real date is agreed later in writing."><input type="date" value={f.plannedStart} onChange={set("plannedStart")} style={inputStyle} /></Field>
            </div>
          </div>

          <div>
            <p style={h2}>2. Properties</p>
            <div style={{ display: "grid", gap: 14 }}>
              {props.map((p, i) => (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,1fr) minmax(0,1.4fr) minmax(0,1.4fr) auto", gap: 10, alignItems: "end" }}>
                  <Field label={i === 0 ? "Address" : ""}><input value={p.address} onChange={setP(i, "address")} placeholder="27 Horton Street" style={inputStyle} /></Field>
                  <Field label={i === 0 ? "Unit" : ""}><input value={p.unit} onChange={setP(i, "unit")} placeholder="Optional" style={inputStyle} /></Field>
                  <Field label={i === 0 ? "City" : ""}><select value={p.city} onChange={setP(i, "city")} style={inputStyle}>{["London", "St. Thomas", "Strathroy", "Sarnia"].map((c) => <option key={c}>{c}</option>)}</select></Field>
                  <Field label={i === 0 ? "Someone lives there?" : ""}>
                    <select value={p.occupancy} onChange={setP(i, "occupancy")} style={inputStyle}><option value="">Not sure</option><option value="occupied">Yes, occupied</option><option value="vacant">No, vacant</option></select>
                  </Field>
                  <div>{props.length > 1 && <Button variant="ghost" size="sm" onClick={() => setProps((ps) => ps.filter((_, j) => j !== i))}>Remove</Button>}</div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 12 }}><Button size="sm" onClick={() => setProps((ps) => [...ps, blank()])}>+ Add another property</Button></div>
            <p style={{ fontSize: 14, color: C.muted, margin: "10px 0 0" }}>One agreement can cover several properties when the same owners sign for all of them.</p>
          </div>

          <div>
            <p style={h2}>3. Is someone managing it now?</p>
            <div style={{ display: "flex", gap: 10 }}>
              {toggle("yes", f.manager, () => setF((x) => ({ ...x, manager: "yes" })), "Yes")}
              {toggle("no", f.manager, () => setF((x) => ({ ...x, manager: "no" })), "No")}
              {toggle("", f.manager, () => setF((x) => ({ ...x, manager: "" })), "Not sure")}
            </div>
          </div>

          {err && <ErrorNote>{err}</ErrorNote>}
          <div><Button type="submit" variant="primary" disabled={busy}>{busy ? "Creating…" : "Next: check and send"}</Button></div>
        </form>
      </Card>
      <p style={{ fontSize: 14, color: C.muted, marginTop: 16 }}>This doesn’t touch tenant placement. A placement client who buys management gets a new management agreement here.</p>
    </Page>
  );
}
