"use client";

import { useMemo, useState } from "react";
import { marked } from "marked";
import Link from "next/link";
import { Badge, Button, C, ErrorNote, Field as KitField, SuccessNote, inputStyle } from "@/components/admin/kit";
import SlideToSign from "@/components/management/SlideToSign";
import { GLOBAL_CSS } from "@/components/management/ui";
import { fmt, Section, type Act, type Detail, type Prop, type SignerLine } from "./shared";
import TermsEditor from "./TermsEditor";


export default function AgreementTab({ d, act, reload }: { d: Detail; act: Act; reload: () => void }) {
  const e = d.engagement;
  const a = d.agreement;
  const [terms, setTerms] = useState<Record<string, string>>(e.terms);
  const [props, setProps] = useState<Prop[]>(e.properties);
  const [signers, setSigners] = useState<SignerLine[]>(e.draft_signers);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showSigners, setShowSigners] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Take the server copy whenever it changes (after a save or reload).
  const [seen, setSeen] = useState(e);
  if (seen !== e) { setSeen(e); setTerms(e.terms); setProps(e.properties); setSigners(e.draft_signers); setDirty(false); }

  const executed = a?.status === "executed";
  const editable = !executed;
  const ownersSigned = d.signers.filter((s) => s.kind === "owner").every((s) => s.status === "signed");
  const manager = d.signers.find((s) => s.kind === "manager");
  const html = useMemo(() => (d.preview ? (marked.parse(d.preview.replace(/</g, "&lt;"), { async: false }) as string) : ""), [d.preview]);

  async function save(quiet = false): Promise<boolean> {
    setBusy(true); setErr(null); setMsg(null);
    const { _reviewed: _, ...plain } = terms;
    void _;
    const r = await fetch(`/api/admin/management/${e.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ terms: plain, properties: props, draft_signers: signers }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErr(j.error ?? "Didn't save."); return false; }
    setDirty(false);
    if (!quiet) { setMsg(j.draftOutOfDate ? "Saved. The owner has an older version. Send again to replace it." : "Saved."); reload(); }
    return true;
  }

  // One step: save anything changed, record the "I checked" tick, send.
  async function issue() {
    if (dirty && !(await save(true))) return;
    setBusy(true); setErr(null); setProblems(null);
    const r = await act("issue", { reviewed: checked });
    setBusy(false);
    if (!r.ok) { setProblems(r.problems ?? [r.error ?? "Not ready."]); return; }
    setMsg("Sent. The owner gets an email with their private link.");
    reload();
  }

  const t = (k: string) => terms[k] ?? "";
  const setT = (k: string, v: string) => { setTerms((x) => ({ ...x, [k]: v })); setDirty(true); };

  return (
    <div>
      <style>{GLOBAL_CSS}</style>
      {a && (
        <Section title={`Version ${a.version}`} sub={executed ? `Signed by everyone ${fmt(a.executed_at)}. Locked. Changes need a signed amendment.` : `Sent ${fmt(a.issued_at)}.`}
          right={<div style={{ display: "flex", gap: 8 }}>
            <Button size="sm" href={`/api/admin/management/${e.id}/file?agreement=${a.id}`} target="_blank">{executed && a.pdf_status === "ready" ? "Signed PDF" : "Preview PDF"}</Button>
            {!executed && <Button size="sm" onClick={async () => { const r = await act("resend_invite"); setMsg(r.ok ? "Sent again." : r.error ?? "Didn't send."); reload(); }}>Resend to owner</Button>}
            {executed && a.pdf_status !== "ready" && <Button size="sm" onClick={async () => { await act("retry_copy"); reload(); }}>Build copy again</Button>}
          </div>}>
          <div style={{ display: "grid", gap: 10 }}>
            {d.signers.map((s) => (
              <div key={s.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", padding: "10px 0", borderTop: `1px solid ${C.border}` }}>
                <div>
                  <div style={{ fontWeight: 600, color: C.navy }}>{s.name} <span style={{ fontWeight: 400, color: C.muted }}>— {s.role_label} for {s.represents}</span></div>
                  <div style={{ fontSize: 13, color: C.muted }}>{s.email}{s.kind === "owner" ? ` · ${s.email_verified_at ? `code confirmed ${fmt(s.email_verified_at)}` : "hasn't opened it yet"}` : ""}</div>
                </div>
                <Badge tone={s.status === "signed" ? "green" : "grey"}>{s.status === "signed" ? `Signed ${fmt(s.signed_at)}${s.signing_method === "button" ? " (button)" : ""}` : s.kind === "manager" ? (ownersSigned ? "Your turn" : "Signs after the owner") : "Not signed"}</Badge>
              </div>
            ))}
          </div>
          {a.pdf_error && <p style={{ color: C.red, fontSize: 14 }}>Copy error: {a.pdf_error}</p>}
          {!executed && ownersSigned && manager && manager.status !== "signed" && <ManagerSign d={d} act={act} reload={reload} />}
        </Section>
      )}

      {editable && (
        <>
          <Section title={a ? "Change and send a new version" : "Owner and property"} sub={a ? "Sending again replaces the version the owner has. Their old link stops working, and anyone who signed the old one signs again." : "The only things that change from owner to owner."}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
              {d.fields.filter((f) => d.ownerFields.includes(f.key)).map((f) => (
                <KitField key={f.key} label={f.label}>
                  <input type={f.kind === "date" ? "date" : f.kind === "email" ? "email" : "text"} value={t(f.key)} onChange={(ev) => setT(f.key, ev.target.value)} style={inputStyle} />
                </KitField>
              ))}
            </div>
            <div style={{ marginTop: 18, display: "grid", gap: 8 }}>
              {props.map((p, i) => (
                <div key={p.key} style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,1fr) minmax(0,1.3fr) minmax(0,1.3fr) auto", gap: 8 }}>
                  <input value={p.address} placeholder="Property address" onChange={(ev) => { setProps((ps) => ps.map((x, j) => (j === i ? { ...x, address: ev.target.value } : x))); setDirty(true); }} style={inputStyle} />
                  <input value={p.unit ?? ""} placeholder="Unit" onChange={(ev) => { setProps((ps) => ps.map((x, j) => (j === i ? { ...x, unit: ev.target.value } : x))); setDirty(true); }} style={inputStyle} />
                  <input value={p.city} placeholder="City" onChange={(ev) => { setProps((ps) => ps.map((x, j) => (j === i ? { ...x, city: ev.target.value } : x))); setDirty(true); }} style={inputStyle} />
                  <select value={p.occupancy ?? "unknown"} onChange={(ev) => { setProps((ps) => ps.map((x, j) => (j === i ? { ...x, occupancy: ev.target.value } : x))); setDirty(true); }} style={inputStyle}><option value="unknown">Not sure</option><option value="occupied">Occupied</option><option value="vacant">Vacant</option></select>
                  {props.length > 1 ? <Button size="sm" variant="ghost" onClick={() => { setProps((ps) => ps.filter((_, j) => j !== i)); setDirty(true); }}>Remove</Button> : <span />}
                </div>
              ))}
              <div><Button size="sm" variant="ghost" onClick={() => { setProps((ps) => [...ps, { key: `p${ps.length + 1}`, address: "", unit: null, city: "London", type: null, occupancy: "unknown", status: "onboarding" }]); setDirty(true); }}>+ Add property</Button></div>
            </div>
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.border}`, fontSize: 14, color: C.muted, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <span>Signs: {signers.map((x) => `${x.name || "(no name)"}${x.kind === "manager" ? " for Prospera" : ""}`).join(" · ")}</span>
              <button type="button" onClick={() => setShowSigners(!showSigners)} style={{ background: "none", border: "none", color: C.navy, fontWeight: 600, cursor: "pointer", padding: 0, fontSize: 14 }}>{showSigners ? "Done" : "Change who signs"}</button>
            </div>
            {showSigners && (
              <div style={{ marginTop: 12 }}>
                {signers.map((x, i) => (
                  <div key={i} style={{ display: "grid", gridTemplateColumns: "110px minmax(0,1.4fr) minmax(0,1.4fr) minmax(0,1.1fr) minmax(0,1.5fr) auto", gap: 8, marginBottom: 8, alignItems: "center" }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: C.muted }}>{x.kind === "manager" ? "For Prospera" : `Owner ${i + 1}`}</span>
                    {(["name", "email", "role_label", "represents"] as const).map((k) => (
                      <input key={k} value={x[k]} placeholder={{ name: "Full legal name", email: "Email", role_label: "Role", represents: "Signs for" }[k]} onChange={(ev) => { setSigners((ss) => ss.map((y, j) => (j === i ? { ...y, [k]: ev.target.value } : y))); setDirty(true); }} style={inputStyle} />
                    ))}
                    {x.kind === "owner" && signers.filter((y) => y.kind === "owner").length > 1 ? <Button size="sm" variant="ghost" onClick={() => { setSigners((ss) => ss.filter((_, j) => j !== i)); setDirty(true); }}>Remove</Button> : <span />}
                  </div>
                ))}
                <Button size="sm" variant="ghost" onClick={() => { setSigners((ss) => [...ss.filter((y) => y.kind === "owner"), { kind: "owner", name: "", email: "", role_label: "Owner", represents: e.owner_label }, ...ss.filter((y) => y.kind === "manager")]); setDirty(true); }}>+ Another owner who signs</Button>
              </div>
            )}
          </Section>

          <Section title="Terms" sub={d.standard.differs.length ? `Your standard terms, with ${d.standard.differs.length} change${d.standard.differs.length === 1 ? "" : "s"} for this owner: ${d.standard.differs.join(", ")}.` : "Your standard terms. Nothing changed for this owner."}
            right={<div style={{ display: "flex", gap: 8 }}>
              <Button size="sm" variant="ghost" href="/admin/management/standard">Edit standard terms</Button>
              <Button size="sm" onClick={() => setShowTerms(!showTerms)}>{showTerms ? "Done" : "Change for this owner"}</Button>
            </div>}>
            {d.standard.missing.length > 0 && (
              <div style={{ background: C.amberBg, color: C.amber, borderRadius: 10, padding: "12px 14px", fontSize: 14, marginBottom: 14 }}>
                Your standard terms aren&apos;t finished yet: {d.standard.missing.join(", ")}. <Link href="/admin/management/standard" style={{ color: C.amber, fontWeight: 700 }}>Finish them once</Link> and every owner after this is filled in for you.
              </div>
            )}
            {showTerms ? (
              <TermsEditor fields={d.fields.filter((f) => !d.ownerFields.includes(f.key))} terms={terms} onChange={setT} highlight={d.standard.differs} />
            ) : (
              <dl style={{ margin: 0 }}>
                {d.summary.filter((r) => r.label !== "Properties").map((r) => (
                  <div key={r.label} style={{ display: "grid", gridTemplateColumns: "170px 1fr", gap: 12, padding: "9px 0", borderTop: `1px solid ${C.border}`, fontSize: 14.5 }}>
                    <dt style={{ color: C.muted }}>{r.label}</dt><dd style={{ margin: 0 }}>{r.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Section>

          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24, marginBottom: 16, position: "sticky", bottom: 12, boxShadow: "0 8px 30px -12px rgba(31,47,58,0.25)" }}>
            {d.problems.length > 0 && !dirty && (
              <div style={{ fontSize: 14, color: C.amber, marginBottom: 12 }}>Before it can go: {d.problems.join(" ")}</div>
            )}
            {problems && <ErrorNote>{problems.join(" ")}</ErrorNote>}
            <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
              <label style={{ display: "inline-flex", gap: 10, alignItems: "center", fontSize: 15, color: C.text, cursor: "pointer" }}>
                <input type="checkbox" checked={checked} onChange={(ev) => setChecked(ev.target.checked)} style={{ width: 18, height: 18 }} />
                I checked these terms. Sending signs it for Prospera as {signers.find((x) => x.kind === "manager")?.name || "you"}.
              </label>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                {d.preview && <Button size="sm" variant="ghost" onClick={() => setShowPreview(!showPreview)}>{showPreview ? "Hide preview" : "See what they’ll read"}</Button>}
                {dirty && <Button onClick={() => save()} disabled={busy}>Save</Button>}
                <Button variant="primary" onClick={issue} disabled={busy || !checked || (!dirty && d.problems.length > 0)}>{busy ? "Sending…" : a ? `Sign and send version ${(a.version ?? 0) + 1}` : "Sign and send"}</Button>
              </div>
            </div>
          </div>

          {showPreview && d.preview && (
            <Section title="What the owner will read" sub="The summary and the full text come from the same values.">
              <article className="pm-md" dangerouslySetInnerHTML={{ __html: html }} style={{ maxHeight: 560, overflow: "auto", paddingRight: 8 }} />
            </Section>
          )}
          <p style={{ fontSize: 13, color: C.muted, margin: "0 0 16px" }}>Template: Prospera management agreement draft 0.1 (Dec 26, 2026). Have an Ontario lawyer review it before live use.</p>
        </>
      )}
      {msg && <SuccessNote>{msg}</SuccessNote>}
      {err && <ErrorNote>{err}</ErrorNote>}
    </div>
  );
}

function ManagerSign({ d, act, reload }: { d: Detail; act: Act; reload: () => void }) {
  const a = d.agreement!;
  const m = d.signers.find((s) => s.kind === "manager")!;
  const [name, setName] = useState("");
  const [c1, setC1] = useState(false);
  const [c2, setC2] = useState(false);
  const [c3, setC3] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signed, setSigned] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [key] = useState(() => crypto.randomUUID());
  const ok = name.trim().toLowerCase().replace(/\s+/g, " ") === m.name.toLowerCase() && c1 && c2 && c3;
  const statement = `I am ${m.name}. I am signing as ${m.role_label} for ${a.terms.manager_legal_name}, doing business as Prospera Properties. I have had a chance to read and save this agreement and its schedules. I agree to its terms. When I finish Slide to sign, I sign this agreement using my typed name. I mean to be legally bound by it.`;

  const sign = async (method: "slide" | "button") => {
    setSaving(true); setErr(null);
    const r = await act("manager_sign", { typedName: name, roleConfirmed: c1, esignConsent: c2, statementAccepted: c3, method, digest: a.content_digest, version: a.version, idempotencyKey: key });
    setSaving(false);
    if (!r.ok) { setErr(r.error ?? "Didn't sign."); return; }
    setSigned(true);
    setTimeout(reload, 900);
  };

  return (
    <div style={{ marginTop: 18, padding: 20, borderRadius: 14, background: "#F7F5F2", border: `1px solid ${C.border}` }}>
      <h3 style={{ margin: "0 0 4px", fontSize: 17, color: C.navy }}>Sign for Prospera</h3>
      <p style={{ margin: "0 0 14px", fontSize: 14, color: C.muted }}>The owner signed version {a.version}. Your signature completes it and opens their onboarding. Read the preview PDF first.</p>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder={`Type: ${m.name}`} style={{ ...inputStyle, marginBottom: 10 }} />
      {[[c1, setC1, `I am ${m.name}, and I'm authorized to sign for ${a.terms.manager_legal_name}, doing business as Prospera Properties.`], [c2, setC2, "I agree to sign electronically."], [c3, setC3, statement]].map(([v, s, label], i) => (
        <label key={i} style={{ display: "flex", gap: 10, padding: "8px 0", fontSize: 14, lineHeight: 1.5, cursor: "pointer" }}>
          <input type="checkbox" checked={v as boolean} onChange={(e) => (s as (b: boolean) => void)(e.target.checked)} style={{ marginTop: 3 }} />
          <span>{label as string}</span>
        </label>
      ))}
      <div style={{ marginTop: 10 }}><SlideToSign ready={ok} saving={saving} signed={signed} onSign={sign} notReadyText="Type your name and tick each box" /></div>
      {err && <div style={{ marginTop: 10 }}><ErrorNote>{err}</ErrorNote></div>}
    </div>
  );
}
