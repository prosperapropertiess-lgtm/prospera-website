"use client";

import { useMemo, useState } from "react";
import { marked } from "marked";
import { Badge, Button, C, ErrorNote, Field as KitField, SuccessNote, inputStyle } from "@/components/admin/kit";
import SlideToSign from "@/components/management/SlideToSign";
import { GLOBAL_CSS } from "@/components/management/ui";
import { fmt, Section, type Act, type Detail, type Prop, type SignerLine } from "./shared";

const GROUPS: [string, string][] = [["parties", "Who"], ["term", "How long"], ["money", "Money"], ["care", "Care and contact"]];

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

  // Take the server copy whenever it changes (after a save or reload).
  const [seen, setSeen] = useState(e);
  if (seen !== e) { setSeen(e); setTerms(e.terms); setProps(e.properties); setSigners(e.draft_signers); setDirty(false); }

  const executed = a?.status === "executed";
  const editable = !executed;
  const ownersSigned = d.signers.filter((s) => s.kind === "owner").every((s) => s.status === "signed");
  const manager = d.signers.find((s) => s.kind === "manager");
  const html = useMemo(() => (d.preview ? (marked.parse(d.preview.replace(/</g, "&lt;"), { async: false }) as string) : ""), [d.preview]);

  async function save(reviewed?: boolean) {
    setBusy(true); setErr(null); setMsg(null);
    const { _reviewed: _, ...plain } = terms;
    void _;
    // Any edit clears "I checked every term"; only the checkbox itself sets it.
    const body: Record<string, unknown> = { terms: reviewed !== undefined ? { ...plain, _reviewed: reviewed ? "yes" : "" } : plain, properties: props, draft_signers: signers };
    const r = await fetch(`/api/admin/management/${e.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(reviewed !== undefined ? { terms: body.terms } : body) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErr(j.error ?? "Didn't save."); return; }
    setDirty(false);
    setMsg(j.draftOutOfDate ? "Saved. The owner has an older version. Send again to replace it." : "Saved.");
    reload();
  }

  async function issue() {
    if (dirty) await save();
    setBusy(true); setErr(null); setProblems(null);
    const r = await act("issue");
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
          {GROUPS.map(([g, title]) => (
            <Section key={g} title={title}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
                {d.fields.filter((f) => f.group === g).map((f) => (
                  <div key={f.key} style={{ gridColumn: f.kind === "longtext" || f.kind === "choice" ? "1 / -1" : undefined }}>
                    <KitField label={f.label} hint={f.help}>
                      {f.kind === "choice" ? (
                        <div style={{ display: "grid", gap: 8 }}>
                          {[...(f.options ?? []), ...(f.allowCustom ? [{ value: "custom", label: "Write our own words", text: "" }] : [])].map((o) => (
                            <label key={o.value} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 12px", borderRadius: 10, border: `1px solid ${t(f.key) === o.value ? C.navy : C.borderStrong}`, background: t(f.key) === o.value ? "#F7F5F2" : C.surface, cursor: "pointer" }}>
                              <input type="radio" name={f.key} checked={t(f.key) === o.value} onChange={() => setT(f.key, o.value)} style={{ marginTop: 4 }} />
                              <span><span style={{ fontWeight: 600, color: C.navy, fontSize: 14 }}>{o.label}</span>{o.text && <span style={{ display: "block", fontSize: 13.5, color: C.muted, marginTop: 2 }}>{o.text}</span>}</span>
                            </label>
                          ))}
                          {t(f.key) === "custom" && <textarea rows={2} value={t(`${f.key}_custom`)} onChange={(ev) => setT(`${f.key}_custom`, ev.target.value)} style={{ ...inputStyle, resize: "vertical" }} placeholder="The exact words the owner will sign" />}
                        </div>
                      ) : f.kind === "longtext" ? (
                        <textarea rows={2} value={t(f.key)} onChange={(ev) => setT(f.key, ev.target.value)} style={{ ...inputStyle, resize: "vertical" }} />
                      ) : (
                        <input type={f.kind === "date" ? "date" : f.kind === "email" ? "email" : "text"} inputMode={["money", "percent", "int"].includes(f.kind) ? "decimal" : undefined} value={t(f.key)} onChange={(ev) => setT(f.key, ev.target.value)} style={inputStyle} />
                      )}
                    </KitField>
                  </div>
                ))}
              </div>
            </Section>
          ))}

          <Section title="Properties" sub="These go into the agreement's property schedule.">
            {props.map((p, i) => (
              <div key={p.key} style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,1fr) minmax(0,1.3fr) minmax(0,1.3fr) minmax(0,1.3fr) auto", gap: 8, marginBottom: 8 }}>
                <input value={p.address} placeholder="Address" onChange={(ev) => { setProps((ps) => ps.map((x, j) => (j === i ? { ...x, address: ev.target.value } : x))); setDirty(true); }} style={inputStyle} />
                <input value={p.unit ?? ""} placeholder="Unit" onChange={(ev) => { setProps((ps) => ps.map((x, j) => (j === i ? { ...x, unit: ev.target.value } : x))); setDirty(true); }} style={inputStyle} />
                <input value={p.city} placeholder="City" onChange={(ev) => { setProps((ps) => ps.map((x, j) => (j === i ? { ...x, city: ev.target.value } : x))); setDirty(true); }} style={inputStyle} />
                <input value={p.type ?? ""} placeholder="Type (house…)" onChange={(ev) => { setProps((ps) => ps.map((x, j) => (j === i ? { ...x, type: ev.target.value } : x))); setDirty(true); }} style={inputStyle} />
                <select value={p.occupancy ?? "unknown"} onChange={(ev) => { setProps((ps) => ps.map((x, j) => (j === i ? { ...x, occupancy: ev.target.value } : x))); setDirty(true); }} style={inputStyle}><option value="unknown">Not sure</option><option value="occupied">Occupied</option><option value="vacant">Vacant</option></select>
                <Button size="sm" variant="ghost" onClick={() => { setProps((ps) => ps.filter((_, j) => j !== i)); setDirty(true); }}>Remove</Button>
              </div>
            ))}
            <Button size="sm" onClick={() => { setProps((ps) => [...ps, { key: `p${ps.length + 1}`, address: "", unit: null, city: "London", type: null, occupancy: "unknown", status: "onboarding" }]); setDirty(true); }}>+ Add property</Button>
          </Section>

          <Section title="Who signs" sub="Every owner who must sign, then one person for Prospera. A spouse or contact person isn't a signer unless they own it or are authorized.">
            {signers.map((s, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "120px minmax(0,1.4fr) minmax(0,1.4fr) minmax(0,1.2fr) minmax(0,1.6fr) auto", gap: 8, marginBottom: 8, alignItems: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: C.muted }}>{s.kind === "manager" ? "For Prospera" : `Owner signer ${i + 1}`}</span>
                {(["name", "email", "role_label", "represents"] as const).map((k) => (
                  <input key={k} value={s[k]} placeholder={{ name: "Full legal name", email: "Email", role_label: "Role", represents: "Signs for" }[k]} onChange={(ev) => { setSigners((ss) => ss.map((x, j) => (j === i ? { ...x, [k]: ev.target.value } : x))); setDirty(true); }} style={inputStyle} />
                ))}
                {s.kind === "owner" && signers.filter((x) => x.kind === "owner").length > 1 ? <Button size="sm" variant="ghost" onClick={() => { setSigners((ss) => ss.filter((_, j) => j !== i)); setDirty(true); }}>Remove</Button> : <span />}
              </div>
            ))}
            <Button size="sm" onClick={() => { setSigners((ss) => [...ss.filter((x) => x.kind === "owner"), { kind: "owner", name: "", email: "", role_label: "Owner", represents: e.owner_label }, ...ss.filter((x) => x.kind === "manager")]); setDirty(true); }}>+ Add another owner who signs</Button>
          </Section>

          <Section title={a ? "Send a new version" : "Check and send"} sub={a ? "Sending again replaces the version the owner has. Their old link stops working, and anyone who signed the old one signs again." : "The owner can't sign until every blank is filled and you've checked every term."}>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
              <Button onClick={() => save()} disabled={busy || !dirty}>{dirty ? "Save changes" : "Saved"}</Button>
              <label style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 15, color: C.text, cursor: dirty ? "not-allowed" : "pointer", opacity: dirty ? 0.5 : 1 }}>
                <input type="checkbox" disabled={dirty} checked={e.terms._reviewed === "yes"} onChange={(ev) => save(ev.target.checked)} />
                I checked every term, including the 10% fee and $200 repair limit
              </label>
            </div>
            {d.problems.length > 0 && (
              <ul style={{ margin: "0 0 14px", paddingLeft: 18, color: C.amber, fontSize: 14 }}>{d.problems.map((p) => <li key={p}>{p}</li>)}</ul>
            )}
            {problems && <ErrorNote>{problems.join(" ")}</ErrorNote>}
            <Button variant="primary" onClick={issue} disabled={busy || d.problems.length > 0 || dirty}>{a ? `Send version ${(a.version ?? 0) + 1}` : "Send agreement to owner"}</Button>
            <p style={{ fontSize: 13, color: C.muted, margin: "10px 0 0" }}>Template: Prospera management agreement draft 0.1 (Dec 26, 2026). Have an Ontario lawyer review it before live use.</p>
          </Section>

          {d.preview && (
            <Section title="What the owner will read" sub="Built from the fields above. The summary and the full text use the same values.">
              <dl style={{ margin: "0 0 18px" }}>
                {d.summary.map((r) => <div key={r.label} style={{ display: "grid", gridTemplateColumns: "180px 1fr", gap: 12, padding: "8px 0", borderTop: `1px solid ${C.border}`, fontSize: 14 }}><dt style={{ color: C.muted }}>{r.label}</dt><dd style={{ margin: 0, whiteSpace: "pre-line" }}>{r.value}</dd></div>)}
              </dl>
              <article className="pm-md" dangerouslySetInnerHTML={{ __html: html }} style={{ maxHeight: 520, overflow: "auto", paddingRight: 8 }} />
            </Section>
          )}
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
