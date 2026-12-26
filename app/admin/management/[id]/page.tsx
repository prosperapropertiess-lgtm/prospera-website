"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Badge, Button, C, Loading, Page, Tabs, inputStyle, type Tone } from "@/components/admin/kit";
import { STAGE_LABEL } from "@/components/management/admin-labels";
import AgreementTab from "@/components/management/admin/AgreementTab";
import { ChecklistTab, FilesTab, HandoverTab, ReviewTab } from "@/components/management/admin/WorkTabs";
import { fmt, ReasonButton, Section, small, type Act, type Detail } from "@/components/management/admin/shared";

type Tab = "overview" | "agreement" | "files" | "review" | "checklist" | "handover" | "emails" | "history";

function Inner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "overview");

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/management/${id}`, { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error ?? "Couldn't load."); return; }
    setD(j);
  }, [id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch; state is set after the response
  useEffect(() => { load(); }, [load]);

  const act: Act = useCallback(async (action, body = {}) => {
    const r = await fetch(`/api/admin/management/${id}/action`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...body }) });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, ...j };
  }, [id]);

  const switchTab = (t: Tab) => { setTab(t); router.replace(`/admin/management/${id}?tab=${t}`, { scroll: false }); };

  if (err) return <Page><p style={{ color: C.red }}>{err}</p></Page>;
  if (!d) return <Loading />;
  const e = d.engagement;
  const [label, tone] = STAGE_LABEL[e.stage] ?? [e.stage, "grey" as Tone];
  const conflicts = d.facts.filter((f) => f.review_status === "conflict").length;
  const toReview = d.facts.filter((f) => f.review_status === "proposed").length + conflicts;
  const openQ = d.requests.filter((r) => r.status === "open" && r.priority !== "helpful_history").length;
  const openChecks = d.handover.filter((c) => c.state === "open").length;
  const failedMail = d.outbox.filter((o) => ["failed", "bounced"].includes(o.status)).length;

  return (
    <Page width={1100}>
      <Link href="/admin/management" style={{ fontSize: 14, color: C.muted, textDecoration: "none" }}>← Management onboarding</Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap", margin: "10px 0 22px" }}>
        <div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <h1 style={{ fontSize: 28, fontWeight: 700, color: C.navy, letterSpacing: "-0.02em", margin: 0 }}>{e.owner_label}</h1>
            <Badge tone={tone}>{label}</Badge>
            {!["active", "cancelled", "declined"].includes(e.stage) && <Badge tone={e.waiting_on === "us" ? "amber" : "grey"}>{e.waiting_on === "us" ? "Waiting on us" : e.waiting_on === "owner" ? "Waiting on owner" : e.waiting_on === "third_party" ? "Waiting on someone else" : "—"}</Badge>}
          </div>
          <p style={{ fontSize: 15, color: C.muted, margin: "6px 0 0" }}>{e.properties.map((p) => `${p.address}${p.unit ? ` ${p.unit}` : ""}, ${p.city}`).join(" · ")} · {e.owner_email}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {e.stage === "draft" && !d.versions.length && (
            <Button size="sm" variant="danger" onClick={async () => {
              if (!confirm(`Delete the draft for ${e.owner_label}? This can't be undone.`)) return;
              const r = await fetch(`/api/admin/management/${e.id}`, { method: "DELETE" });
              const j = await r.json().catch(() => ({}));
              if (!r.ok) { alert(j.error ?? "Couldn't delete."); return; }
              router.push("/admin/management");
            }}>Delete draft</Button>
          )}
          {e.stage === "paused" ? <Button size="sm" onClick={async () => { await act("resume"); load(); }}>Resume</Button> : !["cancelled", "declined", "active"].includes(e.stage) && (
            <ReasonButton label="Pause" placeholder="Why (owner will see a plain version)" onSubmit={async (reason) => { const r = await act("stage", { to: "paused", reason, notifyOwner: e.stage !== "draft" }); if (!r.ok) alert(r.error); load(); }} />
          )}
          {!["cancelled", "declined", "active", "draft"].includes(e.stage) && <ReasonButton label="Cancel" variant="danger" placeholder="Why" onSubmit={async (reason) => { if (!confirm("Cancel this onboarding? A signed agreement stays as it is.")) return; const r = await act("stage", { to: "cancelled", reason, notifyOwner: e.stage !== "draft" }); if (!r.ok) alert(r.error); load(); }} />}
        </div>
      </div>

      {params.get("sent") === "1" && d.agreement && !d.locked && (
        <div style={{ background: C.greenBg, color: C.green, borderRadius: 12, padding: "12px 16px", marginBottom: 16, fontSize: 15 }}>Sent to {e.owner_email}. You&apos;ll get an email when they sign.</div>
      )}
      {d.locked && <Journey d={d} act={act} reload={load} goto={switchTab} />}
      {!d.locked ? (
        <Tabs value={tab === "agreement" || tab === "history" ? tab : "overview"} onChange={switchTab} options={[
          { value: "overview", label: "Status" },
          { value: "agreement", label: "Agreement" },
          { value: "history", label: "History" },
        ]} />
      ) : <Tabs value={tab} onChange={switchTab} options={[
        { value: "overview", label: "Overview" },
        { value: "agreement", label: "Agreement" },
        { value: "files", label: "Files", count: d.documents.filter((x) => !x.parent_id).length },
        { value: "review", label: "Review", count: toReview },
        { value: "checklist", label: "Owner checklist", count: openQ },
        { value: "handover", label: "Handover", count: openChecks },
        { value: "emails", label: "Emails", count: failedMail || undefined },
        { value: "history", label: "History" },
      ]} />}

      {!d.locked && tab !== "agreement" && tab !== "history" && <BeforeSigning d={d} act={act} reload={load} goto={switchTab} />}
      {d.locked && tab === "overview" && <Overview d={d} act={act} reload={load} goto={switchTab} />}
      {tab === "agreement" && <AgreementTab d={d} act={act} reload={load} />}
      {tab === "files" && <FilesTab d={d} act={act} reload={load} />}
      {tab === "review" && <ReviewTab d={d} act={act} reload={load} />}
      {tab === "checklist" && <ChecklistTab d={d} act={act} reload={load} />}
      {tab === "handover" && <HandoverTab d={d} act={act} reload={load} />}
      {tab === "emails" && <Emails d={d} act={act} reload={load} />}
      {tab === "history" && <History d={d} act={act} reload={load} />}
    </Page>
  );
}

function Stat({ label, value, sub, onClick, alert }: { label: string; value: string; sub?: string; onClick?: () => void; alert?: boolean }) {
  return (
    <button type="button" onClick={onClick} style={{ textAlign: "left", background: C.surface, border: `1px solid ${alert ? "#F0CFCF" : C.border}`, borderRadius: 14, padding: "16px 18px", cursor: onClick ? "pointer" : "default", fontFamily: "inherit" }}>
      <div style={{ fontSize: 13, color: C.muted }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: alert ? C.red : C.navy, margin: "4px 0 2px", fontVariantNumeric: "tabular-nums" }}>{value}</div>
      {sub && <div style={{ fontSize: 13, color: C.muted }}>{sub}</div>}
    </button>
  );
}

const NEXT: Record<string, { to: string; label: string; hint: string }[]> = {
  collecting_files: [{ to: "staff_review", label: "Skip to our review", hint: "Owner has few or no files" }],
  processing: [{ to: "staff_review", label: "Move to our review", hint: "Reading is stuck or done" }],
  waiting_on_owner: [{ to: "staff_review", label: "Move to our review", hint: "Enough to go on" }],
  staff_review: [{ to: "handover", label: "Review done → handover", hint: "Critical conflicts settled or documented" }, { to: "waiting_on_owner", label: "Ask the owner for more", hint: "" }],
  handover: [{ to: "staff_review", label: "Back to review", hint: "" }],
};

function Overview({ d, act, reload, goto }: { d: Detail; act: Act; reload: () => void; goto: (t: Tab) => void }) {
  const e = d.engagement;
  const p = d.progress;
  const [handoverDate, setHandoverDate] = useState("");
  const [note, setNote] = useState(e.notes ?? "");
  const [nextAction, setNextAction] = useState(e.next_action ?? "");
  const patch = async (body: Record<string, unknown>) => { await fetch(`/api/admin/management/${e.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); reload(); };

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginBottom: 16 }}>
        <Stat label="Agreement" value={p.agreement.label} sub={p.agreement.waitingFor.length ? `Waiting for ${p.agreement.waitingFor.join(", ")}` : undefined} onClick={() => goto("agreement")} />
        <Stat label="Files" value={`${p.files.read} of ${p.files.received} read`} sub={p.files.needsAttention ? `${p.files.needsAttention} need attention` : p.files.pending ? `${p.files.pending} reading` : undefined} alert={p.files.needsAttention > 0} onClick={() => goto("files")} />
        <Stat label="Owner's checklist" value={p.owner.total ? `${p.owner.done} of ${p.owner.total}` : "—"} sub={p.owner.open ? `${p.owner.open} open` : undefined} onClick={() => goto("checklist")} />
        <Stat label="Our handover checks" value={p.us.total ? `${p.us.done} of ${p.us.total}` : "—"} sub={p.us.blockers[0]} alert={p.us.blockers.length > 0} onClick={() => goto("handover")} />
      </div>

      <Section title={p.blocker ? `Held up by: ${p.blocker}` : "Nothing is holding this up"} sub={`In "${STAGE_LABEL[e.stage]?.[0] ?? e.stage}" since ${fmt(e.stage_since)}. Assigned to ${e.assigned_to}.`}>
        <div style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 14, color: C.muted, width: 130 }}>Next action</span>
            <input value={nextAction} onChange={(ev) => setNextAction(ev.target.value)} onBlur={() => nextAction !== (e.next_action ?? "") && patch({ next_action: nextAction })} style={{ ...inputStyle, flex: 1, minWidth: 260 }} />
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 14, color: C.muted, width: 130 }}>Owner told</span>
            <span style={{ fontSize: 14 }}>{e.next_update_at ? `We'll update by ${fmt(e.next_update_at)}` : "No update date promised"}</span>
            <button style={small} onClick={async () => { await act("next_update", { days: 2 }); reload(); }}>Promise 2 business days</button>
            <ReasonButton label="Send a delay update" placeholder="Plain reason, e.g. the insurance company's reply" onSubmit={async (reason) => { const r = await act("delay_update", { reason, days: 3 }); if (!r.ok) alert(r.error); reload(); }} />
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 14, color: C.muted, width: 130 }}>Waiting on</span>
            {(["us", "owner", "third_party"] as const).map((w) => <button key={w} style={{ ...small, ...(e.waiting_on === w ? { background: C.navy, color: "#fff", borderColor: C.navy } : {}) }} onClick={() => patch({ waiting_on: w })}>{w === "us" ? "Us" : w === "owner" ? "Owner" : "Someone else"}</button>)}
          </div>
          {e.has_current_manager == null && (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 14, color: C.muted, width: 130 }}>Current manager?</span>
              <button style={small} onClick={() => patch({ has_current_manager: true })}>Yes</button>
              <button style={small} onClick={() => patch({ has_current_manager: false })}>No</button>
            </div>
          )}
        </div>
      </Section>

      {NEXT[e.stage] && (
        <Section title="Move to the next step" sub="Each move is saved with your reason.">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            {NEXT[e.stage].map((n) => n.to === "handover" ? (
              <span key={n.to} style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                <input type="date" value={handoverDate} onChange={(ev) => setHandoverDate(ev.target.value)} style={{ ...inputStyle, width: 170 }} title="Handover date (optional, emails the owner)" />
                <ReasonButton label={n.label} placeholder={n.hint} variant="primary" onSubmit={async (reason) => { const r = await act("stage", { to: n.to, reason, handoverDate: handoverDate || undefined }); if (!r.ok) alert(r.error); reload(); }} />
              </span>
            ) : <ReasonButton key={n.to} label={n.label} placeholder={n.hint || "Why"} onSubmit={async (reason) => { const r = await act("stage", { to: n.to, reason }); if (!r.ok) alert(r.error); reload(); }} />)}
          </div>
          {e.stage === "staff_review" && (d.facts.some((f) => f.review_status === "conflict") ? <p style={{ fontSize: 13.5, color: C.amber, margin: "10px 0 0" }}>There are unsettled conflicts. Settle them in Review, or write the plan in your reason.</p> : null)}
        </Section>
      )}

      <Section title="Notes" sub="Internal only.">
        <textarea value={note} onChange={(ev) => setNote(ev.target.value)} onBlur={() => note !== (e.notes ?? "") && patch({ notes: note })} rows={3} style={{ ...inputStyle, resize: "vertical" }} />
      </Section>

      <Section title="Google Drive" sub={d.drive.connected ? "Connected. Files are copied into folders after they're read; unsure ones go to 90 Needs Review." : "Not connected yet. Files are safe in protected storage and will be filed once Drive is connected."}
        right={d.drive.connected ? (d.drive.folder ? <Button size="sm" href={d.drive.folder} target="_blank">Open folder</Button> : null) : <Button size="sm" href="/api/admin/drive/connect">Connect Drive</Button>}>
        <span style={{ fontSize: 14, color: d.drive.status === "failed" ? C.red : C.muted }}>{d.drive.status === "failed" ? "Some files failed to file. Retry from the Files tab." : d.drive.status === "ok" ? "Filing is working." : "No files filed yet."}</span>
      </Section>
    </div>
  );
}

const ACTION_LABEL: Record<string, string> = {
  email_verified: "opened their page", agreement_viewed: "read the agreement", signed: "signed", owner_answered: "answered a question",
  batch_closed: "added files", owner_has_no_files: "said they have no files", payout_details_submitted: "added payout details",
  access_codes_submitted: "added access codes", help_requested: "asked for help", change_requested: "asked for a change", signed_copy_downloaded: "downloaded their copy",
};

/** Where the owner is, what they need to do next, and how quiet they've gone. Always at the top once signed. */
function Journey({ d, act, reload, goto }: { d: Detail; act: Act; reload: () => void; goto: (t: Tab) => void }) {
  const e = d.engagement;
  const j = d.journey;
  const p = d.progress;
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const active = e.stage === "active";
  const quietDays = j.lastOwnerAt ? Math.floor((now - new Date(j.lastOwnerAt).getTime()) / 86_400_000) : null;
  const ownersTurn = e.waiting_on === "owner" || e.stage === "collecting_files" || e.stage === "waiting_on_owner";
  const gone = ownersTurn && quietDays != null && quietDays >= 2;

  const next: Record<number, { who: "Owner" | "You" | "Done"; text: string; tab?: Tab }> = {
    1: { who: "Owner", text: "Read and sign the agreement." },
    2: { who: "Owner", text: p.files.received ? `Add their property files. ${p.files.received} added so far.` : "Add their property files. None yet." },
    3: { who: "You", text: p.files.pending ? `Nothing for them. We’re reading ${p.files.pending} file${p.files.pending === 1 ? "" : "s"}.` : "Nothing for them. Their files are being read.", tab: "files" },
    4: { who: "Owner", text: `Answer ${p.owner.open} question${p.owner.open === 1 ? "" : "s"} on their checklist.`, tab: "checklist" },
    5: { who: "You", text: "Check what we found and settle anything that doesn’t match.", tab: "review" },
    6: { who: "You", text: "Work through the handover checks, then start managing.", tab: "handover" },
    7: { who: "Done", text: "Managing. Nothing left in onboarding." },
  };
  const n = next[j.step] ?? next[1];

  return (
    <div style={{ background: C.surface, border: `1px solid ${gone ? "#F0CFCF" : C.border}`, borderRadius: 16, padding: 22, marginBottom: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
        <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: C.muted }}>Step {j.step} of {j.steps.length}{e.stage === "paused" ? " · paused" : ""}</div>
        <div style={{ fontSize: 13.5, color: gone ? C.red : C.muted }}>
          {j.lastOwnerAt ? `Owner last on their page ${quietDays === 0 ? "today" : `${quietDays} day${quietDays === 1 ? "" : "s"} ago`}${j.lastOwnerAction ? ` (${ACTION_LABEL[j.lastOwnerAction] ?? j.lastOwnerAction.replace(/_/g, " ")})` : ""}` : "Owner hasn’t opened their page yet"}
        </div>
      </div>

      {/* Milestones */}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${j.steps.length}, 1fr)`, gap: 6, margin: "14px 0 6px" }}>
        {j.steps.map((s) => (
          <div key={s.n} style={{ height: 6, borderRadius: 6, background: active || s.n < j.step ? C.navy : s.n === j.step ? C.burgundy : "#EAE6DF" }} />
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${j.steps.length}, 1fr)`, gap: 6 }}>
        {j.steps.map((s) => <div key={s.n} style={{ fontSize: 12, lineHeight: 1.3, color: s.n === j.step ? C.navy : C.faint, fontWeight: s.n === j.step ? 600 : 400 }}>{s.title}</div>)}
      </div>

      <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ fontSize: 16, color: C.text }}>
          <strong style={{ color: n.who === "Owner" ? C.amber : n.who === "You" ? C.navy : C.green }}>{n.who === "Done" ? "Done" : n.who === "Owner" ? "Owner’s turn:" : "Your turn:"}</strong> {n.text}
          <div style={{ fontSize: 13.5, color: C.muted, marginTop: 4 }}>
            Files {p.files.received ? `✓ ${p.files.received}` : e.no_files_yet ? "✓ none to send" : "– not yet"} · Questions {p.owner.total ? `${p.owner.done} of ${p.owner.total}` : "–"} · Payout details {j.payoutAdded ? "✓" : "– not yet"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {n.tab && n.who === "You" && <Button size="sm" variant="primary" onClick={() => goto(n.tab!)}>Go there</Button>}
          {!active && (
            <Button size="sm" variant={gone ? "primary" : "secondary"} disabled={busy} onClick={async () => {
              setBusy(true); setMsg(null);
              const r = await act("nudge_owner");
              setBusy(false);
              setMsg(r.ok ? "Sent. Their link opens right where they left off." : r.error ?? "Didn’t send.");
              reload();
            }}>{busy ? "Sending…" : "Send their link again"}</Button>
          )}
        </div>
      </div>
      {gone && <p style={{ margin: "10px 0 0", fontSize: 14, color: C.red }}>They’ve gone quiet. Send their link again, or give them a call{e.owner_phone ? ` at ${e.owner_phone}` : ""}.</p>}
      {j.lastNudge && !msg && <p style={{ margin: "8px 0 0", fontSize: 13, color: C.muted }}>Last reminder sent {fmt(j.lastNudge)}. Automatic reminders go out after 2 and 5 business days.</p>}
      {msg && <p style={{ margin: "8px 0 0", fontSize: 14, color: C.green }}>{msg}</p>}
    </div>
  );
}

/** Before the owner signs there's only one thing to know: has it gone, and have they signed. */
function BeforeSigning({ d, act, reload, goto }: { d: Detail; act: Act; reload: () => void; goto: (t: Tab) => void }) {
  const e = d.engagement;
  const a = d.agreement;
  const owner = d.signers.find((s) => s.kind === "owner");
  const ownerSigned = d.signers.filter((s) => s.kind === "owner").every((s) => s.status === "signed") && !!owner;
  const managerPending = d.signers.some((s) => s.kind === "manager" && s.status !== "signed");
  const [msg, setMsg] = useState<string | null>(null);
  const step = (n: number, title: string, sub: string, state: "done" | "now" | "next") => (
    <div style={{ display: "grid", gridTemplateColumns: "36px 1fr", gap: 14, padding: "14px 0", borderTop: n > 1 ? `1px solid ${C.border}` : undefined }}>
      <span style={{ width: 32, height: 32, borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14, background: state === "done" ? C.navy : state === "now" ? C.surface : "#F1EEE9", color: state === "done" ? "#fff" : state === "now" ? C.navy : C.faint, boxShadow: state === "now" ? `inset 0 0 0 2px ${C.burgundy}` : undefined }}>{state === "done" ? "✓" : n}</span>
      <div><div style={{ fontWeight: 600, color: state === "next" ? C.muted : C.navy, fontSize: 16 }}>{title}</div><div style={{ fontSize: 14, color: C.muted, marginTop: 2 }}>{sub}</div></div>
    </div>
  );
  return (
    <Section title={!a ? "Not sent yet" : ownerSigned && managerPending ? "They signed. Your turn." : "Sent. Waiting for them to sign."} sub={owner ? `${owner.name} · ${owner.email}${e.owner_phone ? ` · ${e.owner_phone}` : ""}` : e.owner_email}
      right={a ? <div style={{ display: "flex", gap: 8 }}>
        <Button size="sm" href={`/api/admin/management/${e.id}/file?agreement=${a.id}`} target="_blank">View agreement</Button>
        {!ownerSigned && <Button size="sm" onClick={async () => { const r = await act("resend_invite"); setMsg(r.ok ? "Sent again." : r.error ?? "Didn't send."); reload(); }}>Send again</Button>}
      </div> : undefined}>
      {step(1, "You signed and sent it", a ? `Sent ${fmt(a.issued_at)}.` : "Fix the details on the Agreement tab, then sign and send.", a ? "done" : "now")}
      {step(2, "Owner signs", ownerSigned ? `Signed ${fmt(owner?.signed_at)}.` : owner?.email_verified_at ? `Opened it ${fmt(owner.email_verified_at)}. Not signed yet.` : "They haven't opened it yet. We remind them after 2 and 5 business days.", ownerSigned ? "done" : a ? "now" : "next")}
      {step(3, "Onboarding starts", "The moment they sign. They add their files, we read them and ask only for what's missing.", "next")}
      {managerPending && ownerSigned && <div style={{ marginTop: 10 }}><Button variant="primary" onClick={() => goto("agreement")}>Sign now</Button><span style={{ fontSize: 13, color: C.muted, marginLeft: 10 }}>This one was sent before Sign and send existed.</span></div>}
      {!a && <div style={{ marginTop: 10 }}><Button variant="primary" onClick={() => goto("agreement")}>Open the agreement</Button></div>}
      {msg && <p style={{ fontSize: 14, color: C.green, margin: "10px 0 0" }}>{msg}</p>}
    </Section>
  );
}

function Emails({ d, act, reload }: { d: Detail; act: Act; reload: () => void }) {
  const tone: Record<string, Tone> = { sent: "green", queued: "grey", sending: "blue", failed: "red", bounced: "red", suppressed: "grey" };
  return (
    <Section title="Emails" sub="Every owner email is checked against the current state right before it goes. 'Suppressed' means it was no longer true, so it didn't send.">
      {!d.outbox.length ? <p style={{ color: C.muted }}>None yet.</p> : (
        <div style={{ display: "grid", gap: 6 }}>
          {d.outbox.map((o) => (
            <div key={o.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", padding: "10px 0", borderTop: `1px solid ${C.border}`, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 600, color: C.navy }}>{o.template.replace(/_/g, " ")}</div>
                <div style={{ fontSize: 13, color: C.muted }}>{o.to_email} · {fmt(o.sent_at ?? o.created_at)}{o.attempts > 1 ? ` · ${o.attempts} tries` : ""}{o.error ? ` · ${o.error}` : ""}</div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Badge tone={tone[o.status] ?? "grey"}>{o.status}</Badge>
                {["failed", "bounced"].includes(o.status) && <button style={small} onClick={async () => { await act("retry_outbox", { outboxId: o.id }); reload(); }}>Retry</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function History({ d, act, reload }: { d: Detail; act: Act; reload: () => void }) {
  return (
    <Section title="History" sub="Every change, who made it, and why. Nothing here is ever edited." right={<ReasonButton label="+ Add a note" placeholder="What happened" onSubmit={async (reason) => { await act("note", { reason }); reload(); }} />}>
      <div style={{ display: "grid" }}>
        {d.events.map((ev) => (
          <div key={ev.id} style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 12, padding: "9px 0", borderTop: `1px solid ${C.border}`, fontSize: 14 }}>
            <span style={{ color: C.muted, fontVariantNumeric: "tabular-nums" }}>{fmt(ev.at)}</span>
            <span>
              <strong style={{ color: C.navy }}>{ev.action.replace(/_/g, " ")}</strong>
              <span style={{ color: C.muted }}> · {ev.actor.startsWith("owner:") ? "owner" : ev.actor}</span>
              {Object.keys(ev.detail ?? {}).length > 0 && <span style={{ color: C.muted }}> · {Object.entries(ev.detail).filter(([, v]) => v != null && typeof v !== "object").map(([k, v]) => `${k.replace(/_/g, " ")}: ${String(v).slice(0, 120)}`).join(" · ")}</span>}
            </span>
          </div>
        ))}
      </div>
    </Section>
  );
}

export default function ManagementDetail() {
  return <Suspense fallback={<Loading />}><Inner /></Suspense>;
}
