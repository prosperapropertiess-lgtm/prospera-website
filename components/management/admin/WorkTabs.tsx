"use client";

import { useState } from "react";
import { Badge, Button, C, inputStyle, type Tone } from "@/components/admin/kit";
import { fmt, propLabel, ReasonButton, Section, small, type Act, type Detail, type Doc, type Fact } from "./shared";

const DOC_TYPES = ["lease", "lease_amendment", "tenant_notice", "ltb_or_court", "tenant_contact_list", "rent_roll", "rent_ledger", "deposit_record", "owner_statement", "bank_or_payment_record", "property_tax_bill", "utility_bill", "invoice", "mortgage_statement", "repair_record", "warranty_or_manual", "appliance_record", "upgrade_record", "permit", "inspection_report", "municipal_notice", "service_contract", "contractor_list", "insurance", "ownership_or_authority", "photo", "floor_plan", "property_info", "condo_rules", "key_or_access_list", "manager_handover", "archive", "other"];
const nice = (s: string | null | undefined) => (s ? s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "—");

// ── Files ────────────────────────────────────────────────────────────────
const READ_TONE: Record<string, Tone> = { read: "green", partial: "green", waiting: "grey", reading: "blue", duplicate: "grey", unreadable: "red", locked: "amber", unsupported: "amber", rejected: "red" };
const DRIVE_TONE: Record<string, Tone> = { filed: "green", pending: "grey", failed: "red", skipped: "grey", needs_review: "amber" };

export function FilesTab({ d, act, reload }: { d: Detail; act: Act; reload: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const docs = d.documents;
  const approvable = docs.filter((x) => x.review_status === "unreviewed" && x.property_match === "matched" && x.read_status === "read");
  return (
    <Section title="Files" sub={`${d.progress.files.received} received · ${d.progress.files.read} read · ${d.progress.files.pending} reading · ${d.progress.files.needsAttention} need attention. Originals are kept in protected storage; Drive gets organized copies.`}
      right={<div style={{ display: "flex", gap: 8 }}>
        {d.drive.folder && <Button size="sm" href={d.drive.folder} target="_blank">Open Drive folder</Button>}
        {approvable.length > 0 && <Button size="sm" onClick={async () => { await act("batch_approve_docs", { docIds: approvable.map((x) => x.id) }); reload(); }}>Approve {approvable.length} clear matches</Button>}
      </div>}>
      {!docs.length ? <p style={{ color: C.muted }}>No files yet.</p> : (
        <div style={{ display: "grid", gap: 8 }}>
          {docs.map((x) => (
            <div key={x.id} style={{ border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 14px", marginLeft: x.parent_id ? 24 : 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ minWidth: 0 }}>
                  <a href={`/api/admin/management/${d.engagement.id}/file?doc=${x.id}`} target="_blank" rel="noopener" style={{ fontWeight: 600, color: C.navy, textDecoration: "none" }}>{x.original_name}</a>
                  <div style={{ fontSize: 13, color: C.muted }}>{nice(x.doc_type)} · {x.doc_date ?? "date unknown"} · {propLabel(d, x.property_key)}{x.property_match && x.property_match !== "matched" ? ` (${x.property_match})` : ""} · {fmt(x.created_at)} · {x.uploaded_by.startsWith("owner") ? "owner" : x.uploaded_by}</div>
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  {x.upload_status !== "received" ? <Badge tone={x.upload_status === "failed" ? "red" : "amber"}>{x.upload_status === "failed" ? "Upload failed" : "Upload not finished"}</Badge> : <>
                    <Badge tone={READ_TONE[x.read_status] ?? "grey"}>{nice(x.read_status)}</Badge>
                    <Badge tone={DRIVE_TONE[x.drive_status] ?? "grey"}>Drive: {nice(x.drive_status)}</Badge>
                    {x.review_status !== "unreviewed" && <Badge tone="green">{nice(x.review_status)}</Badge>}
                  </>}
                </div>
              </div>
              {x.summary && <p style={{ margin: "6px 0 0", fontSize: 14 }}>{x.summary}</p>}
              {x.read_note && <p style={{ margin: "4px 0 0", fontSize: 13.5, color: C.amber }}>{x.read_note}</p>}
              {x.drive_error && <p style={{ margin: "4px 0 0", fontSize: 13.5, color: C.red }}>Drive: {x.drive_error}</p>}
              {x.upload_status === "received" && (
                <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <button style={small} onClick={() => setEditing(editing === x.id ? null : x.id)}>{editing === x.id ? "Close" : "Fix type or property"}</button>
                  {x.review_status === "unreviewed" && ["read", "partial"].includes(x.read_status) && <button style={small} onClick={async () => { await act("doc_review", { docId: x.id, decision: "approve" }); reload(); }}>Looks right</button>}
                  {["unreadable", "partial", "unsupported", "read"].includes(x.read_status) && <button style={small} onClick={async () => { await act("retry_doc", { docId: x.id }); setTimeout(reload, 1500); }}>Read again</button>}
                  {["failed", "pending"].includes(x.drive_status) && d.drive.connected && <button style={small} onClick={async () => { await act("retry_drive", { docId: x.id }); reload(); }}>File to Drive again</button>}
                </div>
              )}
              {editing === x.id && <DocEdit d={d} doc={x} act={act} done={() => { setEditing(null); reload(); }} />}
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function DocEdit({ d, doc, act, done }: { d: Detail; doc: Doc; act: Act; done: () => void }) {
  const [type, setType] = useState(doc.doc_type ?? "other");
  const [pk, setPk] = useState(doc.property_key ?? "");
  const [date, setDate] = useState(doc.doc_date ?? "");
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
      <select value={type} onChange={(e) => setType(e.target.value)} style={{ ...inputStyle, width: 220 }}>{DOC_TYPES.map((t) => <option key={t} value={t}>{nice(t)}</option>)}</select>
      <select value={pk} onChange={(e) => setPk(e.target.value)} style={{ ...inputStyle, width: 240 }}><option value="">Not one property</option>{d.engagement.properties.map((p) => <option key={p.key} value={p.key}>{p.address}{p.unit ? ` ${p.unit}` : ""}</option>)}</select>
      <input value={date} onChange={(e) => setDate(e.target.value)} placeholder="YYYY-MM-DD" style={{ ...inputStyle, width: 140 }} />
      <Button size="sm" variant="primary" onClick={async () => { await act("doc_review", { docId: doc.id, decision: "correct", docType: type, propertyKey: pk, docDate: date }); done(); }}>Save</Button>
    </div>
  );
}

// ── Review (facts, side by side with evidence) ───────────────────────────
export function ReviewTab({ d, act, reload }: { d: Detail; act: Act; reload: () => void }) {
  const docName = new Map(d.documents.map((x) => [x.id, x.original_name]));
  const live = d.facts.filter((f) => !["superseded"].includes(f.review_status));
  const groups: [string, string, Fact[]][] = [
    ["Conflicts", "Two files disagree. Pick the right one, or type the right value. Nothing here is used until you do.", live.filter((f) => f.review_status === "conflict")],
    ["Money, deposits and legal facts to confirm", "Found by the reader. These can't be used until a person checks them against the evidence.", live.filter((f) => f.review_status === "proposed" && f.critical)],
    ["Other facts found", "Ordinary property facts. Confirm the ones you'll rely on.", live.filter((f) => f.review_status === "proposed" && !f.critical)],
    ["Confirmed", "", live.filter((f) => ["confirmed", "corrected"].includes(f.review_status))],
    ["Rejected", "", live.filter((f) => f.review_status === "rejected")],
  ];
  const [adding, setAdding] = useState(false);
  return (
    <div>
      {groups.map(([title, sub, facts]) => facts.length > 0 && (
        <Section key={title} title={`${title} (${facts.length})`} sub={sub}>
          <div style={{ display: "grid", gap: 10 }}>
            {facts.map((f) => <FactCard key={f.id} d={d} f={f} doc={f.source_document_id ? docName.get(f.source_document_id) ?? "file" : null} act={act} reload={reload} />)}
          </div>
        </Section>
      ))}
      {!live.length && <Section title="Nothing to review yet" sub="Facts appear here after the owner's files are read."><span /></Section>}
      <div style={{ marginTop: 8 }}>
        {adding ? <AddFact d={d} act={act} done={() => { setAdding(false); reload(); }} /> : <Button size="sm" onClick={() => setAdding(true)}>+ Add a fact we learned without a document</Button>}
      </div>
    </div>
  );
}

function FactCard({ d, f, doc, act, reload }: { d: Detail; f: Fact; doc: string | null; act: Act; reload: () => void }) {
  const [fix, setFix] = useState(false);
  const [val, setVal] = useState(String(f.value ?? ""));
  const done = ["confirmed", "corrected", "rejected"].includes(f.review_status);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.2fr)", gap: 0, border: `1px solid ${f.review_status === "conflict" ? "#F0CFCF" : C.border}`, borderRadius: 12, overflow: "hidden" }}>
      <div style={{ padding: 14 }}>
        <div style={{ fontSize: 13, color: C.muted }}>{nice(f.field)} · {propLabel(d, f.property_key)}{f.unit_label ? ` · ${f.unit_label}` : ""}</div>
        <div style={{ fontSize: 18, fontWeight: 700, color: C.navy, margin: "4px 0", fontVariantNumeric: "tabular-nums" }}>{String(f.value ?? "—")}{f.unit && f.unit !== "text" ? <span style={{ fontSize: 13, color: C.muted, fontWeight: 500 }}> {f.unit}</span> : null}</div>
        <div style={{ fontSize: 13, color: C.muted }}>{f.method.startsWith("ai") ? "Found by the reader" : f.method === "staff_correction" ? "Corrected by staff" : "Entered by staff"}{f.doc_date ? ` · as of ${f.doc_date}` : ""}{f.confirmed_at ? ` · checked ${fmt(f.confirmed_at)}` : ""}</div>
        {f.review_note && <div style={{ fontSize: 13, color: C.amber, marginTop: 4 }}>{f.review_note}</div>}
        {!done && (
          <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button style={{ ...small, background: C.navy, color: "#fff", borderColor: C.navy }} onClick={async () => { await act("fact", { factId: f.id, decision: "confirm" }); reload(); }}>Confirm</button>
            {fix ? (
              <span style={{ display: "inline-flex", gap: 6 }}>
                <input value={val} onChange={(e) => setVal(e.target.value)} style={{ ...inputStyle, width: 160, padding: "5px 8px", fontSize: 14 }} />
                <button style={small} onClick={async () => { await act("fact", { factId: f.id, decision: "correct", value: val }); reload(); }}>Save</button>
              </span>
            ) : <button style={small} onClick={() => setFix(true)}>Correct</button>}
            <ReasonButton label="Reject" placeholder="Why it's wrong" variant="danger" required={false} onSubmit={async (reason) => { await act("fact", { factId: f.id, decision: "reject", reason }); reload(); }} />
          </div>
        )}
      </div>
      <div style={{ padding: 14, background: "#FBFAF8", borderLeft: `1px solid ${C.border}` }}>
        <div style={{ fontSize: 13, color: C.muted, marginBottom: 6 }}>Evidence{f.source_ref ? ` · ${f.source_ref}` : ""}</div>
        {f.excerpt ? <blockquote style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: C.text, borderLeft: `3px solid ${C.borderStrong}`, paddingLeft: 10 }}>{f.excerpt}</blockquote> : <span style={{ fontSize: 14, color: C.muted }}>No excerpt.</span>}
        {doc && f.source_document_id && <div style={{ marginTop: 8 }}><a href={`/api/admin/management/${d.engagement.id}/file?doc=${f.source_document_id}`} target="_blank" rel="noopener" style={{ fontSize: 13.5, color: C.navy, fontWeight: 600 }}>Open {doc} ↗</a></div>}
      </div>
    </div>
  );
}

function AddFact({ d, act, done }: { d: Detail; act: Act; done: () => void }) {
  const [field, setField] = useState("monthly_rent");
  const [value, setValue] = useState("");
  const [pk, setPk] = useState(d.engagement.properties[0]?.key ?? "");
  const [why, setWhy] = useState("");
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 14 }}>
      <select value={field} onChange={(e) => setField(e.target.value)} style={{ ...inputStyle, width: 200 }}>{["monthly_rent", "rent_due_day", "rent_deposit_lmr", "arrears_balance", "prepaid_balance", "lease_start", "lease_end", "insurance_expiry", "utilities_responsibility", "occupancy", "open_issue", "legal_deadline", "other"].map((x) => <option key={x} value={x}>{nice(x)}</option>)}</select>
      <select value={pk} onChange={(e) => setPk(e.target.value)} style={{ ...inputStyle, width: 220 }}>{d.engagement.properties.map((p) => <option key={p.key} value={p.key}>{p.address}</option>)}</select>
      <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Value" style={{ ...inputStyle, width: 160 }} />
      <input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Where it came from (e.g. owner on the phone)" style={{ ...inputStyle, width: 300 }} />
      <Button size="sm" variant="primary" onClick={async () => { await act("add_fact", { field, value, propertyKey: pk, reason: why }); done(); }}>Add</Button>
    </div>
  );
}

// ── Checklist (owner questions) ──────────────────────────────────────────
const REQ_TONE: Record<string, Tone> = { open: "amber", answered: "blue", dont_know: "blue", dont_have: "blue", not_applicable: "grey", ask_manager: "blue", accepted: "green", waived: "grey", satisfied: "green" };

export function ChecklistTab({ d, act, reload }: { d: Detail; act: Act; reload: () => void }) {
  const order = ["needed_for_signing", "needed_for_handover", "needed_for_ongoing_service", "helpful_history"];
  const reqs = [...d.requests].sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority));
  return (
    <Section title="Owner checklist" sub="What we asked, why, and what they said. 'I don't have this' is an answer: plan around it, don't invent it."
      right={<Button size="sm" onClick={async () => { const r = await act("send_gaps"); alert(r.ok ? "Sent (if anything needed is still open)." : r.error); reload(); }}>Send the missing-details email</Button>}>
      <div style={{ display: "grid", gap: 8 }}>
        {reqs.map((r) => (
          <div key={r.id} style={{ border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 600, color: C.navy }}>{r.question}</div>
                <div style={{ fontSize: 13, color: C.muted }}>{propLabel(d, r.property_key)} · {nice(r.priority)}</div>
              </div>
              <Badge tone={REQ_TONE[r.status] ?? "grey"}>{nice(r.status)}</Badge>
            </div>
            {r.answer && <p style={{ margin: "8px 0 0", fontSize: 14.5, background: "#FBFAF8", borderRadius: 8, padding: "8px 10px" }}>{r.answer}</p>}
            <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
              {!["accepted", "satisfied", "waived"].includes(r.status) && r.status !== "open" && <button style={small} onClick={async () => { await act("request", { requestId: r.id, decision: "accept" }); reload(); }}>Accept answer</button>}
              {r.status === "open" && <ReasonButton label="Not needed" placeholder="Why (e.g. plan for missing lease)" onSubmit={async (reason) => { await act("request", { requestId: r.id, decision: "waive", reason }); reload(); }} />}
              {r.status !== "open" && <button style={small} onClick={async () => { await act("request", { requestId: r.id, decision: "reopen" }); reload(); }}>Ask again</button>}
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

// ── Handover + activation ────────────────────────────────────────────────
export function HandoverTab({ d, act, reload }: { d: Detail; act: Act; reload: () => void }) {
  const [revealed, setRevealed] = useState<Record<string, unknown>>({});
  const [err, setErr] = useState<string | null>(null);
  const inHandover = ["handover", "ready", "active"].includes(d.engagement.stage);
  return (
    <div>
      {!inHandover && <Section title="Not at handover yet" sub="Move the engagement to Handover from the Overview tab once the review is done. You can still tick checks off early."><span /></Section>}
      <Section title="Secure details" sub={d.secureReady ? "Encrypted. Reveal only when you need to set it up; each reveal is logged." : "Secure storage is off: MGMT_ENCRYPTION_KEY isn't set on the server."}>
        {!d.secure.filter((s) => !s.superseded_at).length ? <p style={{ color: C.muted, margin: 0 }}>Nothing submitted yet.</p> : d.secure.filter((s) => !s.superseded_at).map((s) => (
          <div key={s.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", padding: "10px 0", borderTop: `1px solid ${C.border}`, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 600, color: C.navy }}>{s.kind === "payout" ? "Payout account" : `Access codes · ${propLabel(d, s.property_key)}`}</div>
              <div style={{ fontSize: 13, color: C.muted }}>{s.hint} · sent {fmt(s.submitted_at)}{s.verified_at ? ` · verified ${fmt(s.verified_at)}` : ""}</div>
              {revealed[s.id] != null && <pre style={{ margin: "6px 0 0", fontSize: 13, background: "#FBFAF8", padding: 8, borderRadius: 8, whiteSpace: "pre-wrap" }}>{JSON.stringify(revealed[s.id], null, 2)}</pre>}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button style={small} onClick={async () => { if (revealed[s.id] != null) { setRevealed((r) => { const n = { ...r }; delete n[s.id]; return n; }); return; } const r = await act("reveal_secure", { secureId: s.id }); if (r.ok) setRevealed((x) => ({ ...x, [s.id]: r.value })); else setErr(r.error ?? null); }}>{revealed[s.id] != null ? "Hide" : "Reveal"}</button>
              {s.kind === "payout" && !s.verified_at && <ReasonButton label="Mark verified" placeholder="How you checked (called on known number…)" onSubmit={async (reason) => { await act("verify_secure", { secureId: s.id, reason }); reload(); }} />}
            </div>
          </div>
        ))}
        {err && <p style={{ color: C.red }}>{err}</p>}
      </Section>

      {d.engagement.properties.map((p) => {
        const checks = d.handover.filter((c) => c.property_key === p.key);
        const open = checks.filter((c) => c.state === "open").length;
        return (
          <Section key={p.key} title={`${p.address}${p.unit ? ` ${p.unit}` : ""}, ${p.city}`} sub={p.status === "active" ? `Managed since ${p.effective_date}.` : open ? `${open} of ${checks.length} checks open.` : "Every check is closed. Ready to switch on."}
            right={<Badge tone={p.status === "active" ? "green" : p.status === "ready" ? "green" : "amber"}>{p.status === "active" ? "Managing" : p.status === "ready" ? "Ready" : "Setting up"}</Badge>}>
            <div style={{ display: "grid", gap: 6 }}>
              {checks.map((c) => (
                <div key={c.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", padding: "10px 0", borderTop: `1px solid ${C.border}`, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 14.5, color: c.state === "open" ? C.text : C.muted, textDecoration: c.state === "done" ? "line-through" : undefined }}>{c.label}</div>
                    {c.note && <div style={{ fontSize: 13, color: c.state === "exception" ? C.amber : C.muted }}>{c.state === "exception" ? "Exception: " : ""}{c.note}</div>}
                    {c.at && <div style={{ fontSize: 12.5, color: C.faint }}>{fmt(c.at)}</div>}
                  </div>
                  {p.status !== "active" && (
                    <div style={{ display: "flex", gap: 6 }}>
                      {c.state === "open" ? <>
                        <button style={{ ...small, background: C.navy, color: "#fff", borderColor: C.navy }} onClick={async () => { await act("check", { checkId: c.id, state: "done" }); reload(); }}>Done</button>
                        <ReasonButton label="Exception" placeholder="The plan, and who's responsible" onSubmit={async (reason) => { await act("check", { checkId: c.id, state: "exception", reason }); reload(); }} />
                        <ReasonButton label="N/A" placeholder="Why it doesn't apply" onSubmit={async (reason) => { await act("check", { checkId: c.id, state: "not_applicable", reason }); reload(); }} />
                      </> : <button style={small} onClick={async () => { await act("check", { checkId: c.id, state: "open" }); reload(); }}>Reopen</button>}
                    </div>
                  )}
                </div>
              ))}
            </div>
            {p.status !== "active" && <Activate d={d} propertyKey={p.key} act={act} reload={reload} disabled={!inHandover || open > 0} />}
          </Section>
        );
      })}
    </div>
  );
}

function Activate({ d, propertyKey, act, reload, disabled }: { d: Detail; propertyKey: string; act: Act; reload: () => void; disabled: boolean }) {
  const [f, setF] = useState({ effectiveDate: "", statementDate: "", checkInDate: "", contact: d.engagement.assigned_to });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div style={{ marginTop: 16, padding: 16, borderRadius: 12, background: "#FBFAF8", border: `1px solid ${C.border}` }}>
      <div style={{ fontWeight: 600, color: C.navy, marginBottom: 4 }}>Switch management on</div>
      <p style={{ fontSize: 13.5, color: C.muted, margin: "0 0 10px" }}>Only on the start date agreed with the owner in writing. This property only; others keep their own status. It doesn’t move money or message tenants.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
        {([["effectiveDate", "Start date"], ["statementDate", "First statement"], ["checkInDate", "First check-in"]] as const).map(([k, l]) => (
          <label key={k} style={{ fontSize: 13, color: C.muted }}>{l}<br /><input type="date" value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))} style={{ ...inputStyle, width: 170 }} /></label>
        ))}
        <label style={{ fontSize: 13, color: C.muted }}>Their contact<br /><input value={f.contact} onChange={(e) => setF((x) => ({ ...x, contact: e.target.value }))} style={{ ...inputStyle, width: 160 }} /></label>
        <Button variant="primary" disabled={disabled || busy || !f.effectiveDate} onClick={async () => { setBusy(true); setErr(null); const r = await act("activate", { propertyKey, ...f }); setBusy(false); if (!r.ok) setErr(r.error ?? "Didn't work."); reload(); }}>Start managing</Button>
      </div>
      {disabled && <p style={{ fontSize: 13, color: C.amber, margin: "8px 0 0" }}>Close every check (done, exception or N/A) and be at the handover step first.</p>}
      {err && <p style={{ fontSize: 13.5, color: C.red, margin: "8px 0 0" }}>{err}</p>}
    </div>
  );
}
