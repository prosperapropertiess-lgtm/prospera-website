"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { marked } from "marked";
import SlideToSign from "./SlideToSign";
import { Bezel, Check, Eyebrow, GLOBAL_CSS, H2, Note, Pill, Primary, Quiet, Spinner, T, bytes } from "./ui";

// ── Types (shape of /api/management/[token]) ─────────────────────────────
interface Party { name: string; role: string; represents: string; kind: string; signed: boolean; signed_at: string | null; me: boolean }
interface Agreement { id: string; version: number; status: string; digest: string; executed_at: string | null; pdf_status: string; summary: { label: string; value: string }[]; body: string; statement: string; parties: Party[] }
interface Step { n: number; title: string; state: "done" | "current" | "next" }
interface Prop { key: string; label: string; occupancy: string | null; status: string; effective_date: string | null }
interface Upload { id: string; created_at: string; original_name: string; size_bytes: number; upload_status: string; read_status: string; read_note: string | null; doc_type: string | null; summary: string | null; property_key: string | null; parent_id: string | null }
interface Req { id: string; property_key: string; key: string; question: string; why: string; priority: string; status: string; answer: string | null; short: string; secure: string | null; choices: string[] | null; hints: { value: string; from: string; conflict: boolean }[] }
interface Secure { id: string; kind: string; property_key: string; hint: string | null; submitted_at: string; verified_at: string | null }
interface View {
  verified: true;
  me: { name: string; first: string; role: string; represents: string; email: string; signed: boolean; signed_at: string | null };
  engagement: { stage: string; paused: boolean; cancelled: boolean; step: number; steps: Step[]; assigned_to: string; next_update: string | null; waiting_on: string; no_files_yet: boolean; properties: Prop[] };
  agreement: Agreement | null;
  progress: { agreement: { done: boolean; waitingFor: string[] }; files: { received: number; read: number; needsAttention: number; pending: number }; owner: { done: number; total: number; open: number }; blocker: string | null };
  uploads: Upload[];
  requests: Req[];
  secure: Secure[];
  openBatch: string | null;
}
type Gate = { verified: false; name: string; email: string };

// Mirrors section 3 of the agreement. Keep the two in step.
const RELIEF: [string, string][] = [
  ["Your tenants deal with us, not you", "Questions, complaints, repair requests and after-hours calls all come to us. You don’t have to talk to your tenants unless you want to."],
  ["We collect the rent", "We track every payment, follow up when it’s late, and send you your money with a statement each month."],
  ["We handle repairs", "We find the tradesperson, book the work and check it was done. You only hear from us first when a job costs more than your repair limit."],
  ["We take the emergency calls", "A burst pipe at night is our call to deal with, not yours."],
  ["We inspect the property", "We visit on schedule, give tenants proper notice, and send you what we found."],
  ["We keep the records and follow the rules", "Rent, costs and paperwork in one place, and tenant notices and deposits handled the way Ontario law requires."],
];

const fmtTime = (iso: string) => new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function OwnerFlow({ token }: { token: string }) {
  const api = `/api/management/${token}`;
  const [data, setData] = useState<View | Gate | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const [justSigned, setJustSigned] = useState(false);
  const [sheet, setSheet] = useState<null | "change" | "help" | "paper">(null);

  const load = useCallback(async () => {
    const r = await fetch(api, { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setGone(j.error ?? "This link doesn't work any more."); return null; }
    setData(j);
    return j as View | Gate;
  }, [api]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch; state is set after the response
  useEffect(() => { load(); }, [load]);

  const post = useCallback(async (body: Record<string, unknown>) => {
    const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && j.code === "reauth") { await load(); }
    return { ok: r.ok, status: r.status, ...j };
  }, [api, load]);

  return (
    <div className="pm-root" style={{ minHeight: "100dvh" }}>
      <style>{GLOBAL_CSS}</style>
      <header className="pm-noprint" style={{ maxWidth: 760, margin: "0 auto", padding: "22px 20px 0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Prospera Properties" style={{ height: 30, width: "auto" }} />
        {data?.verified && <Quiet onClick={() => setSheet("help")}>Get help</Quiet>}
      </header>
      <main style={{ maxWidth: 760, margin: "0 auto", padding: "40px 20px 96px" }}>
        {gone ? <Gone text={gone} /> : !data ? <Skeleton /> : !data.verified ? <Verify gate={data} post={post} onDone={load} /> : (
          <Signed view={data} post={post} reload={load} justSigned={justSigned} setJustSigned={setJustSigned} openSheet={setSheet} token={token} />
        )}
      </main>
      {sheet && data?.verified && <MessageSheet kind={sheet} onClose={() => setSheet(null)} post={post} />}
    </div>
  );
}

function Skeleton() {
  return (
    <div aria-busy style={{ display: "grid", gap: 18 }}>
      {[120, 260, 180].map((h, i) => <div key={i} style={{ height: h, borderRadius: 30, background: "rgba(31,47,58,0.045)" }} />)}
    </div>
  );
}

function Gone({ text }: { text: string }) {
  return (
    <div className="pm-rise">
      <Eyebrow>Prospera Properties</Eyebrow>
      <h1 style={{ fontSize: 32, fontWeight: 700, color: T.navy, margin: "16px 0 12px" }}>This link doesn’t open any more</h1>
      <p style={{ fontSize: 17, color: T.body, lineHeight: 1.6, margin: "0 0 8px" }}>{text}</p>
      <p style={{ fontSize: 17, color: T.body, lineHeight: 1.6 }}>Need help? Email <a className="pm-link" href="mailto:hello@prosperaproperties.co">hello@prosperaproperties.co</a>.</p>
    </div>
  );
}

// ── Email code ───────────────────────────────────────────────────────────
function Verify({ gate, post, onDone }: { gate: Gate; post: (b: Record<string, unknown>) => Promise<Record<string, unknown> & { ok: boolean }>; onDone: () => void }) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const send = async () => {
    setBusy(true); setErr(null);
    const r = await post({ action: "send_code" });
    setBusy(false);
    if (!r.ok) { setErr(String(r.error ?? "We couldn't send it. Try again.")); return; }
    setSent(true);
    setTimeout(() => input.current?.focus(), 50);
  };
  const verify = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (code.replace(/\D/g, "").length !== 6) { setErr("The code has 6 numbers."); return; }
    setBusy(true); setErr(null);
    const r = await post({ action: "verify_code", code });
    setBusy(false);
    if (!r.ok) { setErr(String(r.error ?? "That didn't work.")); return; }
    onDone();
  };

  return (
    <div>
      <div className="pm-rise"><Eyebrow>Step 1 of 7</Eyebrow></div>
      <h1 className="pm-rise-2" style={{ fontSize: 36, lineHeight: 1.15, fontWeight: 700, color: T.navy, margin: "18px 0 14px" }}>Hi {gate.name}. Let’s make sure it’s you.</h1>
      <p className="pm-rise-2" style={{ fontSize: 17, color: T.body, lineHeight: 1.6, margin: "0 0 30px", maxWidth: 560 }}>Your agreement and files are private. We’ll email a 6-number code to <strong className="pm-num">{gate.email}</strong>. Type it here to open your page.</p>
      <div className="pm-rise-3">
        <Bezel>
          {!sent ? (
            <div style={{ display: "grid", gap: 16, justifyItems: "start" }}>
              <Primary onClick={send} busy={busy}>Email me a code</Primary>
              <p style={{ fontSize: 14, color: T.muted, margin: 0 }}>Not your email? Don’t use this link. Tell us at hello@prosperaproperties.co.</p>
            </div>
          ) : (
            <form onSubmit={verify} style={{ display: "grid", gap: 16 }}>
              <label htmlFor="pm-code" style={{ fontSize: 15, fontWeight: 600, color: T.navy }}>The code from your email</label>
              <input id="pm-code" ref={input} className="pm-input pm-num" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))} placeholder="123456"
                style={{ fontSize: 28, letterSpacing: "0.4em", textAlign: "center", fontWeight: 600, maxWidth: 300 }} />
              <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
                <Primary type="submit" busy={busy}>Open my page</Primary>
                <Quiet onClick={send}>Send a new code</Quiet>
              </div>
            </form>
          )}
          {err && <div style={{ marginTop: 16 }}><Note tone="error">{err}</Note></div>}
        </Bezel>
      </div>
    </div>
  );
}

// ── After the code: route to the right screen ────────────────────────────
type Post = (b: Record<string, unknown>) => Promise<Record<string, unknown> & { ok: boolean; status: number }>;

function Signed({ view, post, reload, justSigned, setJustSigned, openSheet, token }: { view: View; post: Post; reload: () => Promise<View | Gate | null>; justSigned: boolean; setJustSigned: (v: boolean) => void; openSheet: (k: "change" | "help" | "paper") => void; token: string }) {
  const a = view.agreement;
  useEffect(() => { if (a && a.status !== "executed" && !view.me.signed) post({ action: "viewed" }); }, [a?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!a) return (
    <Hero step={1} title="We're getting your agreement ready" sub="We'll email you when it's ready to read. Nothing for you to do yet." />
  );
  if (view.engagement.cancelled) return (
    <>
      <Hero step={view.engagement.step} title="This setup is closed" sub="Your signed documents stay here for your records. Contact us if you need help." />
      {a.status === "executed" && <AgreementCard view={view} token={token} />}
    </>
  );
  const top = () => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  let screen: React.ReactNode;
  if (a.status !== "executed") {
    screen = view.me.signed ? <Waiting view={view} token={token} />
      : <Review view={view} post={post} reload={reload} onSigned={(executed) => { setJustSigned(executed); top(); reload(); }} openSheet={openSheet} token={token} />;
  } else if (justSigned) screen = <SignedNow view={view} token={token} onContinue={() => { setJustSigned(false); top(); }} />;
  else screen = <Home view={view} post={post} reload={reload} token={token} />;
  return <><Milestones view={view} />{screen}</>;
}

function Hero({ step, title, sub, eyebrow }: { step: number; title: string; sub?: React.ReactNode; eyebrow?: string }) {
  return (
    <div style={{ marginBottom: 30 }}>
      {eyebrow !== "" && <div className="pm-rise"><Eyebrow>{eyebrow ?? `Step ${step} of 7`}</Eyebrow></div>}
      <h1 className="pm-rise-2" style={{ fontSize: "clamp(30px, 5vw, 40px)", lineHeight: 1.12, fontWeight: 700, color: T.navy, margin: "18px 0 14px" }}>{title}</h1>
      {sub && <p className="pm-rise-2" style={{ fontSize: 17, color: T.body, lineHeight: 1.6, margin: 0, maxWidth: 580 }}>{sub}</p>}
    </div>
  );
}

// ── Screen A + B + C: review, intent, slide ──────────────────────────────
function Review({ view, post, reload, onSigned, openSheet, token }: { view: View; post: Post; reload: () => Promise<View | Gate | null>; onSigned: (executed: boolean) => void; openSheet: (k: "change" | "help" | "paper") => void; token: string }) {
  const a = view.agreement!;
  const me = view.me;
  const [name, setName] = useState("");
  const [role, setRole] = useState(false);
  const [esign, setEsign] = useState(false);
  const [stmt, setStmt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signed, setSigned] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [key] = useState(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`));
  const norm = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
  const nameOk = norm(name) === norm(me.name);
  const ready = nameOk && role && esign && stmt;
  const html = useMemo(() => marked.parse(a.body.replace(/</g, "&lt;"), { async: false }) as string, [a.body]);

  const sign = async (method: "slide" | "button") => {
    if (!ready || saving) return;
    setSaving(true); setErr(null);
    let r: Awaited<ReturnType<Post>> | null = null;
    try {
      r = await post({ action: "sign", typedName: name, roleConfirmed: role, esignConsent: esign, statementAccepted: stmt, method, digest: a.digest, version: a.version, idempotencyKey: key });
    } catch { r = null; }
    if (!r) {
      // The request may have reached us. Check before offering a retry, so nobody signs twice.
      const fresh = await reload();
      if (fresh && fresh.verified && fresh.me.signed) { setSaving(false); setSigned(true); setTimeout(() => onSigned(fresh.agreement?.status === "executed"), 900); return; }
      setSaving(false); setErr("We lost the connection, and your signature wasn't saved. Check your internet and slide again.");
      return;
    }
    setSaving(false);
    if (!r.ok) { setErr(String(r.error ?? "That didn't work. Nothing was signed.")); if (r.code === "changed" || r.code === "superseded") reload(); return; }
    setSigned(true);
    setTimeout(() => onSigned(r!.executed === true), 900);
  };

  return (
    <div>
      <Hero step={1} eyebrow="" title="Hand us the day-to-day." sub={<>Hi {me.first}. Once this is signed, your tenants, rent, repairs and emergency calls come to us, not you. Read your terms below, save a copy, and sign when you’re ready.</>} />

      <div className="pm-rise-3" style={{ display: "grid", gap: 20 }}>
        <Bezel>
          <H2 sub="From your start date. The full details are in section 3 of the agreement.">What we take off your plate</H2>
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {RELIEF.map(([title, body]) => (
              <li key={title} style={{ display: "grid", gridTemplateColumns: "28px 1fr", gap: 12, padding: "14px 0", borderTop: `1px solid ${T.line}` }}>
                <span aria-hidden style={{ width: 24, height: 24, borderRadius: 999, background: T.navy, color: T.cream, display: "inline-flex", alignItems: "center", justifyContent: "center", marginTop: 1 }}>
                  <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </span>
                <span><strong style={{ display: "block", fontSize: 16, color: T.ink, fontWeight: 600 }}>{title}</strong><span style={{ fontSize: 15, color: T.muted, lineHeight: 1.55 }}>{body}</span></span>
              </li>
            ))}
          </ul>
          <p style={{ fontSize: 15, color: T.body, margin: "16px 0 0", paddingTop: 16, borderTop: `1px solid ${T.line}`, lineHeight: 1.6 }}><strong>You stay in charge of the big decisions.</strong> We ask you first before approving a new tenant, signing a lease for you, a repair over your limit, or starting a legal case.</p>
        </Bezel>

        <Bezel>
          <H2 sub="Pulled from the same terms as the full agreement below.">Your terms at a glance</H2>
          <dl style={{ margin: 0 }}>
            {a.summary.map((r) => (
              <div key={r.label} style={{ display: "grid", gridTemplateColumns: "minmax(120px, 34%) 1fr", gap: 16, padding: "14px 0", borderTop: `1px solid ${T.line}` }}>
                <dt style={{ fontSize: 14.5, color: T.muted }}>{r.label}</dt>
                <dd style={{ margin: 0, fontSize: 15.5, color: T.ink, fontWeight: 500, lineHeight: 1.55, whiteSpace: "pre-line" }} className="pm-num">{r.value}</dd>
              </div>
            ))}
          </dl>
          <div style={{ marginTop: 18, paddingTop: 18, borderTop: `1px solid ${T.line}` }}>
            <p style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: T.muted, margin: "0 0 10px" }}>Who signs</p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
              {a.parties.map((p) => (
                <li key={p.name + p.kind} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", fontSize: 15.5 }}>
                  <span><strong style={{ color: T.ink }}>{p.name}</strong> <span style={{ color: T.muted }}>— {p.role}{p.kind === "owner" && p.represents !== p.name ? ` for ${p.represents}` : ""}{p.me ? " (you)" : ""}</span></span>
                  <Pill tone={p.signed ? "navy" : "grey"}>{p.signed ? "Signed" : p.kind === "manager" ? "Signs after you" : "Not signed yet"}</Pill>
                </li>
              ))}
            </ul>
          </div>
        </Bezel>

        <Bezel>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
            <H2 sub={`Version ${a.version}. Every section and schedule is here.`}>The full agreement</H2>
            <div className="pm-noprint" style={{ display: "flex", gap: 18, paddingTop: 4 }}>
              <Quiet href={`/api/management/${token}/agreement`}>Save PDF</Quiet>
              <Quiet onClick={() => window.print()}>Print</Quiet>
            </div>
          </div>
          <article className="pm-md" dangerouslySetInnerHTML={{ __html: html }} style={{ borderTop: `1px solid ${T.line}`, paddingTop: 4 }} />
          <div className="pm-noprint" style={{ marginTop: 22, paddingTop: 18, borderTop: `1px solid ${T.line}`, display: "flex", gap: 22, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 15, color: T.muted }}>Something not right?</span>
            <Quiet onClick={() => openSheet("change")}>Ask for a change</Quiet>
            <Quiet onClick={() => openSheet("paper")}>Sign on paper</Quiet>
          </div>
        </Bezel>

        <Bezel id="sign" className="pm-noprint">
          <H2 sub="Take your time. Nothing is signed until you finish the slide.">Sign your agreement</H2>
          <label htmlFor="pm-name" style={{ display: "block", fontSize: 15, fontWeight: 600, color: T.navy, marginBottom: 8 }}>Type your full legal name</label>
          <input id="pm-name" className="pm-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder={me.name} />
          <p style={{ fontSize: 14, color: nameOk || !name ? T.muted : T.error, margin: "8px 0 18px" }}>
            {nameOk ? "Matches the agreement." : <>It must match the agreement: <strong>{me.name}</strong>. Name wrong? <button type="button" onClick={() => openSheet("change")} className="pm-link" style={{ fontSize: 14 }}>Ask for a change</button>.</>}
          </p>
          <Check id="pm-role" checked={role} onChange={setRole}>{me.represents === me.name ? <>I am <strong>{me.name}</strong>, the owner of the property listed above.</> : <>I am <strong>{me.name}</strong>. I’m allowed to sign as <strong>{me.role}</strong> for <strong>{me.represents}</strong>.</>}</Check>
          <Check id="pm-esign" checked={esign} onChange={setEsign}>I agree to sign electronically and get my copies by email and on this page. I know I can ask to sign on paper instead.</Check>
          <div style={{ borderTop: `1px solid ${T.line}`, paddingTop: 16 }}>
            <blockquote style={{ margin: "0 0 4px", padding: "16px 18px", borderRadius: 16, background: "#F7F5F2", boxShadow: `inset 3px 0 0 ${T.burgundy}`, fontSize: 15.5, lineHeight: 1.65, color: T.ink }}>{a.statement}</blockquote>
          </div>
          <Check id="pm-stmt" checked={stmt} onChange={setStmt}>I accept the statement above.</Check>
          <div style={{ marginTop: 8 }}>
            <SlideToSign ready={ready} saving={saving} signed={signed} onSign={sign} notReadyText={!nameOk ? "Type your name above first" : "Tick the boxes above first"} />
          </div>
          {err && <div style={{ marginTop: 16 }}><Note tone="error">{err}</Note></div>}
        </Bezel>
      </div>
    </div>
  );
}

function Waiting({ view, token }: { view: View; token: string }) {
  const others = view.agreement!.parties.filter((p) => !p.signed);
  const label = others.map((p) => (p.kind === "manager" ? "Prospera's signature" : p.name)).join(" and ");
  return (
    <div>
      <Hero step={1} eyebrow="" title="Your signature is saved" sub={<>We’re waiting for <strong>{label}</strong>. We’ll email you the moment it’s fully signed. Then you can add your property files.</>} />
      <div className="pm-rise-3" style={{ display: "grid", gap: 20 }}>
        <Bezel>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <Lock />
            <div>
              <p style={{ fontSize: 16.5, fontWeight: 600, color: T.navy, margin: 0 }}>Your files area opens when everyone has signed</p>
              <p style={{ fontSize: 15, color: T.muted, margin: "4px 0 0" }}>The agreement isn’t fully signed yet, so we haven’t started.</p>
            </div>
          </div>
        </Bezel>
        <AgreementCard view={view} token={token} />
      </div>
    </div>
  );
}

function Lock() {
  return (
    <span aria-hidden style={{ width: 48, height: 48, borderRadius: 16, background: "rgba(31,47,58,0.06)", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: T.navy }}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="4" y="9" width="12" height="8" rx="2" stroke="currentColor" strokeWidth="1.5" /><path d="M7 9V6.5a3 3 0 016 0V9" stroke="currentColor" strokeWidth="1.5" /></svg>
    </span>
  );
}

// ── Screen D ─────────────────────────────────────────────────────────────
function SignedNow({ view, token, onContinue }: { view: View; token: string; onContinue: () => void }) {
  const ready = view.agreement?.pdf_status === "ready";
  return (
    <div>
      <Hero step={2} eyebrow="" title="You’re signed." sub={ready ? "Your copy is ready. Next, add your property files. You can add more later." : "We are preparing your copy. Next, add your property files. You can add more later."} />
      <div className="pm-rise-3">
        <Bezel>
          <div style={{ display: "grid", gap: 20, justifyItems: "start" }}>
            <Primary onClick={onContinue}>Add my files</Primary>
            <div style={{ display: "flex", gap: 22, flexWrap: "wrap" }}>
              {ready ? <Quiet href={`/api/management/${token}/agreement`} download>Download signed agreement</Quiet> : <span style={{ fontSize: 15, color: T.muted, display: "inline-flex", gap: 8, alignItems: "center" }}><Spinner size={14} /> Preparing your copy</span>}
              <Quiet onClick={onContinue}>View signing record</Quiet>
            </div>
          </div>
        </Bezel>
      </div>
    </div>
  );
}

// ── Onboarding home ──────────────────────────────────────────────────────
function statusLine(v: View): string {
  const s = v.engagement.stage, p = v.progress;
  if (v.engagement.paused) return "Your setup is paused. Your files and signed agreement are saved.";
  if (s === "collecting_files") return "Next, add your property files. You don't need to sort them.";
  if (s === "processing") return p.files.pending ? `Your files are saved. We're reading ${p.files.pending} of them now.` : "Your files are saved. We're reading them now.";
  if (s === "waiting_on_owner") return `We need ${p.owner.open} ${p.owner.open === 1 ? "detail" : "details"} from you.`;
  if (s === "staff_review") return `${v.engagement.assigned_to} is checking your property record.`;
  if (s === "handover" || s === "ready") return "We're arranging the handover: keys, records and the start date.";
  if (s === "active") return "Management has started.";
  return "";
}

type Card = "files" | "questions" | "secure" | "done";

function firstCard(v: View): Card {
  const neededOpen = v.requests.some((r) => r.status === "open" && !r.secure && (r.priority === "needed_for_handover" || r.priority === "needed_for_signing"));
  if (!v.uploads.length && !v.engagement.no_files_yet && v.engagement.stage !== "active") return "files";
  if (neededOpen) return "questions";
  if (!v.secure.some((x) => x.kind === "payout")) return "secure";
  return "done";
}

function Home({ view, post, reload, token }: { view: View; post: Post; reload: () => Promise<View | Gate | null>; token: string }) {
  const e = view.engagement;
  const cards: { key: Card; label: string }[] = [
    ...(e.stage !== "active" ? [{ key: "files" as Card, label: "Your files" }] : []),
    { key: "questions", label: "A few questions" },
    { key: "secure", label: "Secure details" },
    { key: "done", label: "All set" },
  ];
  const [card, setCard] = useState<Card>(() => firstCard(view));
  const i = Math.max(0, cards.findIndex((c) => c.key === card));
  const go = (k: Card) => { setCard(k); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const next = () => go(cards[Math.min(cards.length - 1, i + 1)].key);
  const back = () => go(cards[Math.max(0, i - 1)].key);
  const openQ = view.requests.filter((r) => r.status === "open" && !r.secure).length;
  const payout = view.secure.some((x) => x.kind === "payout");

  // While files are being read, refresh quietly so their status updates.
  useEffect(() => {
    if (!view.uploads.some((u) => ["waiting", "reading"].includes(u.read_status))) return;
    const t = setInterval(() => reload(), 8000);
    return () => clearInterval(t);
  }, [view.uploads, reload]);

  const done: Record<Card, boolean> = { files: view.uploads.length > 0 || e.no_files_yet, questions: openQ === 0, secure: payout, done: false };

  return (
    <div>
      <div style={{ marginBottom: 22 }}>
        <h1 className="pm-rise" style={{ fontSize: "clamp(28px, 5vw, 36px)", lineHeight: 1.15, fontWeight: 700, color: T.navy, margin: "0 0 10px" }}>Hi {view.me.first}.</h1>
        <p className="pm-rise-2" style={{ fontSize: 16.5, color: T.body, lineHeight: 1.6, margin: 0 }}>{statusLine(view)}{e.next_update && e.waiting_on === "us" ? ` We’ll update you by ${e.next_update}.` : ""}</p>
      </div>

      {/* Card switcher: always shows where you are and lets you jump back */}
      <nav aria-label="Your setup" className="pm-noprint" style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4, marginBottom: 16, scrollbarWidth: "none" }}>
        {cards.map((c, n) => {
          const on = c.key === card;
          return (
            <button key={c.key} type="button" onClick={() => go(c.key)} aria-current={on ? "step" : undefined} className="pm-press pm-focus"
              style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 8, minHeight: 40, padding: "0 14px 0 8px", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 14, fontWeight: 600, background: on ? T.navy : "#fff", color: on ? T.cream : T.navy, boxShadow: on ? "none" : `inset 0 0 0 1px ${T.line}` }}>
              <span className="pm-num" style={{ width: 24, height: 24, borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12.5, background: on ? "rgba(250,248,245,0.16)" : done[c.key] ? T.navy : "#F1EEE9", color: on ? T.cream : done[c.key] ? T.cream : T.muted }}>
                {done[c.key] && !on ? <svg width="11" height="11" viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg> : n + 1}
              </span>
              {c.label}{c.key === "questions" && openQ > 0 ? ` (${openQ})` : ""}
            </button>
          );
        })}
      </nav>

      <div key={card} className="pm-rise">
        {card === "files" && <UploadArea view={view} post={post} reload={reload} onDone={next} />}
        {card === "questions" && (view.requests.length ? <Checklist view={view} post={post} reload={reload} onPrev={i > 0 ? back : undefined} onNext={next} /> : <Bezel><H2 sub="Once we’ve read your files, any questions show up here.">No questions yet</H2></Bezel>)}
        {card === "secure" && <SecureForms view={view} post={post} reload={reload} />}
        {card === "done" && (
          <div style={{ display: "grid", gap: 20 }}>
            <Steps view={view} />
            {view.uploads.length > 0 && <FilesList uploads={view.uploads} />}
            <AgreementCard view={view} token={token} />
          </div>
        )}
      </div>

      {card !== "files" && !(card === "questions" && view.requests.length > 0) && (
        <div className="pm-noprint" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginTop: 20 }}>
          {i > 0 ? <Quiet onClick={back}>← Back</Quiet> : <span />}
          {card !== "done" && <Primary onClick={next}>{card === "questions" && openQ > 0 ? "Skip for now" : "Next"}</Primary>}
        </div>
      )}
    </div>
  );
}

/** Milestones across the top, on every screen after the code: where they are out of 7. */
function Milestones({ view }: { view: View }) {
  const steps = view.engagement.steps;
  const cur = steps.find((s) => s.state === "current") ?? steps[steps.length - 1];
  const doneCount = steps.filter((s) => s.state === "done").length;
  const pct = view.engagement.stage === "active" ? 100 : ((doneCount + 0.5) / steps.length) * 100;
  return (
    <div className="pm-noprint pm-rise" style={{ marginBottom: 30 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginBottom: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: T.muted }}>Step {cur.n} of {steps.length}</span>
        <span style={{ fontSize: 15, fontWeight: 600, color: T.navy }}>{view.engagement.stage === "active" ? "Management started" : cur.title}</span>
      </div>
      <div style={{ position: "relative", height: 8, borderRadius: 999, background: "rgba(31,47,58,0.08)" }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 999, background: T.navy, transformOrigin: "left", transform: `scaleX(${pct / 100})`, transition: `transform 600ms ${T.ease}` }} />
        {steps.map((s, n) => (
          <span key={s.n} aria-hidden style={{ position: "absolute", top: "50%", left: `${(n / (steps.length - 1)) * 100}%`, width: 14, height: 14, marginLeft: -7, marginTop: -7, borderRadius: 999, background: s.state === "next" ? "#fff" : T.navy, boxShadow: s.state === "current" ? `0 0 0 3px #fff, 0 0 0 5px ${T.burgundy}` : `0 0 0 3px ${T.bg}`, transition: `background-color 300ms ${T.ease}` }} />
        ))}
      </div>
      <ol className="pm-ms-labels" style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gridTemplateColumns: `repeat(${steps.length}, 1fr)`, gap: 4 }}>
        {steps.map((s) => <li key={s.n} style={{ fontSize: 12, lineHeight: 1.3, textAlign: "center", color: s.state === "current" ? T.navy : s.state === "done" ? T.body : T.faint, fontWeight: s.state === "current" ? 600 : 400 }}>{s.title}</li>)}
      </ol>
      <style>{"@media (max-width: 640px) { .pm-ms-labels { display: none !important; } }"}</style>
    </div>
  );
}

function Steps({ view }: { view: View }) {
  const e = view.engagement;
  return (
    <Bezel>
      <H2>Where things are</H2>
      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {e.steps.map((s, i) => (
          <li key={s.n} style={{ display: "grid", gridTemplateColumns: "34px 1fr", gap: 14, position: "relative", paddingBottom: i === e.steps.length - 1 ? 0 : 18 }}>
            {i < e.steps.length - 1 && <span aria-hidden style={{ position: "absolute", left: 16, top: 32, bottom: 2, width: 2, borderRadius: 2, background: s.state === "done" ? T.navy : T.line }} />}
            <span aria-hidden className="pm-num" style={{ width: 34, height: 34, borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 600, background: s.state === "done" ? T.navy : s.state === "current" ? "#fff" : "#F7F5F2", color: s.state === "done" ? T.cream : s.state === "current" ? T.navy : T.faint, boxShadow: s.state === "current" ? `inset 0 0 0 2px ${T.burgundy}` : s.state === "next" ? `inset 0 0 0 1px ${T.line}` : "none" }}>
              {s.state === "done" ? <svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 7.3l2.7 2.7 5.3-5.8" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg> : s.n}
            </span>
            <div style={{ paddingTop: 5 }}>
              <p style={{ margin: 0, fontSize: 16, fontWeight: s.state === "current" ? 700 : 500, color: s.state === "next" ? T.muted : T.ink }}>{s.title}</p>
              {s.state === "current" && (
                <p style={{ margin: "4px 0 0", fontSize: 14.5, color: T.muted, lineHeight: 1.5 }}>
                  {e.waiting_on === "owner" ? "Waiting on you." : e.waiting_on === "us" ? `${e.assigned_to} is on it.` : ""}
                  {view.progress.blocker && e.waiting_on === "us" ? ` ${view.progress.blocker}.` : ""}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
      {e.properties.length > 1 && (
        <div style={{ marginTop: 20, paddingTop: 16, borderTop: `1px solid ${T.line}`, display: "grid", gap: 8 }}>
          {e.properties.map((p) => (
            <div key={p.key} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 15 }}>
              <span style={{ color: T.ink }}>{p.label}</span>
              <Pill tone={p.status === "active" ? "navy" : "grey"}>{p.status === "active" ? "Managed" : p.status === "ready" ? "Ready" : "Setting up"}</Pill>
            </div>
          ))}
        </div>
      )}
    </Bezel>
  );
}

// ── Upload area ──────────────────────────────────────────────────────────
interface Job { key: string; file: File; name: string; docId?: string; path?: string; token?: string; pct: number; state: "queued" | "uploading" | "done" | "failed"; error?: string }

const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function putFile(job: Job, onPct: (n: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `${SUPA}/storage/v1/object/upload/sign/management-files/${job.path!.split("/").map(encodeURIComponent).join("/")}?token=${encodeURIComponent(job.token!)}`);
    if (ANON) xhr.setRequestHeader("apikey", ANON);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.setRequestHeader("Content-Type", job.file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onPct(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Connection dropped"));
    xhr.send(job.file);
  });
}

function UploadArea({ view, post, reload, onDone }: { view: View; post: Post; reload: () => Promise<View | Gate | null>; onDone: () => void }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const [batch, setBatch] = useState<string | null>(view.openBatch);
  const [closed, setClosed] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const batchRef = useRef(batch);
  useEffect(() => { batchRef.current = batch; }, [batch]);
  const [now] = useState(() => Date.now());

  const patch = (key: string, p: Partial<Job>) => setJobs((js) => js.map((j) => (j.key === key ? { ...j, ...p } : j)));

  const run = async (job: Job) => {
    patch(job.key, { state: "uploading", pct: 0, error: undefined });
    try {
      await putFile(job, (pct) => patch(job.key, { pct }));
      const r = await post({ action: "upload_done", docId: job.docId, ok: true });
      if (!r.ok) throw new Error(String(r.error ?? "We didn't get it."));
      patch(job.key, { state: "done", pct: 100 });
    } catch (e) {
      patch(job.key, { state: "failed", error: e instanceof Error ? e.message : "Didn't upload" });
    }
  };

  const add = async (list: FileList | File[]) => {
    const files = Array.from(list);
    if (!files.length) return;
    setErr(null); setClosed(false);
    // Show the files straight away; the server hands out upload slots a moment later.
    const stamp = Date.now();
    const placeholders: Job[] = files.map((file, i) => ({ key: `${stamp}-${i}`, file, name: file.name, pct: 0, state: "queued" }));
    setJobs((js) => [...placeholders, ...js]);
    const r = await post({ action: "upload_start", batchId: batchRef.current, files: files.map((f) => ({ name: f.name, size: f.size, type: f.type })) });
    if (!r.ok) {
      setJobs((js) => js.map((j) => (j.key.startsWith(`${stamp}-`) ? { ...j, state: "failed", error: String(r.error ?? "Couldn't start the upload.") } : j)));
      return;
    }
    setBatch(String(r.batchId));
    batchRef.current = String(r.batchId);
    const made: Job[] = (r.files as { docId: string; name: string; path?: string; token?: string; error?: string }[]).map((f, i) => ({
      key: `${stamp}-${i}`, file: files[i], name: f.name, docId: f.docId || undefined, path: f.path, token: f.token, pct: 0, state: f.error ? "failed" : "queued", error: f.error,
    }));
    setJobs((js) => js.map((j) => made.find((m) => m.key === j.key) ?? j));
    // Three at a time keeps phones responsive.
    const queue = made.filter((j) => j.state === "queued");
    const workers = Array.from({ length: Math.min(3, queue.length) }, async () => { for (let j = queue.shift(); j; j = queue.shift()) await run(j); });
    await Promise.all(workers);
    reload();
  };

  // Move on right away; closing the batch (and the receipt email) happens in the background.
  const finish = () => {
    const b = batch;
    setClosed(true); setBatch(null); batchRef.current = null; setJobs([]);
    onDone();
    if (b) post({ action: "close_batch", batchId: b }).then(() => setTimeout(() => reload(), 1200));
  };

  // If they leave with an open batch, close it so they still get one receipt.
  useEffect(() => {
    // pagehide, not visibilitychange: opening the camera on a phone hides the page but isn't leaving.
    const leave = () => { if (batchRef.current) navigator.sendBeacon?.(`/api/management/${location.pathname.split("/").pop()}`, new Blob([JSON.stringify({ action: "close_batch", batchId: batchRef.current })], { type: "application/json" })); };
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);

  const busy = jobs.some((j) => j.state === "uploading" || j.state === "queued");
  const doneCount = jobs.filter((j) => j.state === "done").length;
  const stale = view.uploads.filter((u) => u.upload_status === "expected" && now - new Date(u.created_at).getTime() > 30 * 60_000);

  return (
    <Bezel id="files">
      <H2 sub="Leases, bills, rent lists, photos, repair records and tax bills all help. You don't need to sort or rename them. Add what you have now. You can come back later.">Add your property files</H2>
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        style={{ borderRadius: 20, padding: "30px 20px", textAlign: "center", background: over ? "rgba(31,47,58,0.06)" : "#F7F5F2", boxShadow: `inset 0 0 0 1.5px ${over ? T.navy : T.lineStrong}`, transition: `background-color 160ms ${T.ease}, box-shadow 160ms ${T.ease}` }}
      >
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden style={{ color: T.navy, opacity: 0.7 }}><path d="M14 18V6m0 0l-5 5m5-5l5 5M6 20v1a2 2 0 002 2h12a2 2 0 002-2v-1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <p style={{ margin: "10px 0 16px", fontSize: 16, color: T.ink, fontWeight: 500 }}>Drop files here, or</p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <button type="button" onClick={() => picker.current?.click()} className="pm-press pm-focus" style={{ minHeight: 46, padding: "0 20px", borderRadius: 999, border: "none", background: T.navy, color: T.cream, fontSize: 15, fontWeight: 600, cursor: "pointer" }}>Choose files</button>
          <button type="button" onClick={() => camera.current?.click()} className="pm-press pm-focus" style={{ minHeight: 46, padding: "0 20px", borderRadius: 999, border: "none", background: "#fff", color: T.navy, fontSize: 15, fontWeight: 600, cursor: "pointer", boxShadow: `inset 0 0 0 1px ${T.lineStrong}` }}>Take a photo</button>
        </div>
        <input ref={picker} type="file" multiple hidden onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
        <p style={{ margin: "16px 0 0", fontSize: 13.5, color: T.muted }}>Up to 50 MB per file and 100 files at a time. PDF, photos, Word, Excel, CSV and ZIP work best.</p>
      </div>
      <p style={{ fontSize: 14.5, color: T.muted, margin: "14px 0 0", lineHeight: 1.55 }}>Please don’t upload passwords, SINs or unrelated personal records. Bank details and door codes go in the secure details step.</p>

      {err && <div style={{ marginTop: 14 }}><Note tone="error">{err}</Note></div>}
      {stale.length > 0 && !jobs.length && <div style={{ marginTop: 14 }}><Note>{stale.length} {stale.length === 1 ? "file" : "files"} didn’t finish last time. Please add {stale.length === 1 ? "it" : "them"} again.</Note></div>}

      {jobs.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: "18px 0 0", display: "grid", gap: 8 }}>
          {jobs.map((j) => (
            <li key={j.key} style={{ borderRadius: 14, padding: "12px 14px", background: "#F7F5F2", display: "grid", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                <span style={{ fontSize: 14.5, color: T.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{j.name} <span style={{ color: T.faint }}>· {bytes(j.file.size)}</span></span>
                {j.state === "failed" ? (j.docId ? <button type="button" className="pm-link" style={{ fontSize: 14 }} onClick={() => run(j)}>Try again</button> : <Pill tone="error">Not added</Pill>)
                  : j.state === "done" ? <Pill tone="navy">Saved</Pill> : <span className="pm-num" style={{ fontSize: 13.5, color: T.muted }}>{j.state === "queued" ? "Waiting" : `${j.pct}%`}</span>}
              </div>
              {(j.state === "uploading" || j.state === "queued") && (
                <div style={{ height: 4, borderRadius: 4, background: "rgba(31,47,58,0.08)", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: "100%", transformOrigin: "left", transform: `scaleX(${j.pct / 100})`, background: T.navy, transition: `transform 200ms ${T.ease}` }} />
                </div>
              )}
              {j.error && <span style={{ fontSize: 13.5, color: T.error }}>{j.error}</span>}
            </li>
          ))}
        </ul>
      )}

      <div style={{ marginTop: 22, display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
        {!view.uploads.length && !jobs.length && !view.engagement.no_files_yet
          ? <Quiet onClick={() => { onDone(); post({ action: "no_files" }).then(() => reload()); }}>I don’t have any files yet</Quiet>
          : <span style={{ fontSize: 14, color: T.muted }}>{view.uploads.filter((u) => !u.parent_id && u.upload_status === "received").length + doneCount ? `${view.uploads.filter((u) => !u.parent_id && u.upload_status === "received").length + doneCount} saved so far` : ""}</span>}
        <Primary onClick={doneCount > 0 || batch ? finish : onDone} disabled={busy}>{busy ? "Uploading…" : doneCount > 0 ? "Done, next" : view.uploads.length ? "Next" : "Skip for now"}</Primary>
      </div>
      {closed && <div style={{ marginTop: 14 }}><Note>Got them. We’ll email you a receipt and start reading.</Note></div>}
    </Bezel>
  );
}

// ── Checklist ────────────────────────────────────────────────────────────
const STATE_LABEL: Record<string, string> = { answered: "Answered", dont_know: "You don't know", dont_have: "You don't have it", not_applicable: "Doesn't apply", ask_manager: "Ask your current manager", accepted: "Checked by us", waived: "Not needed", satisfied: "Found in your files" };

// Questions show one at a time. Answering saves and moves on, but nothing disappears:
// Back and Next walk through every question, and an answered one shows what they picked.
const LOCKED = new Set(["accepted", "satisfied", "waived"]);
const PRIORITY = ["needed_for_signing", "needed_for_handover", "needed_for_ongoing_service", "helpful_history"];

function Checklist({ view, post, reload, onPrev, onNext }: { view: View; post: Post; reload: () => Promise<View | Gate | null>; onPrev?: () => void; onNext: () => void }) {
  const props = new Map(view.engagement.properties.map((p) => [p.key, p.label]));
  const propOrder = ["*", ...view.engagement.properties.map((p) => p.key)];
  // Stable order: by property, then how much it matters. Never by status, so answering doesn't reshuffle.
  const items = view.requests
    .filter((r) => !r.secure && !LOCKED.has(r.status))
    .sort((a, b) => propOrder.indexOf(a.property_key) - propOrder.indexOf(b.property_key) || PRIORITY.indexOf(a.priority) - PRIORITY.indexOf(b.priority) || a.id.localeCompare(b.id));
  const locked = view.requests.filter((r) => LOCKED.has(r.status));
  const answered = items.filter((r) => r.status !== "open").length;

  const [cur, setCur] = useState<string | null>(() => (items.find((r) => r.status === "open") ?? items[0])?.id ?? null);
  const [showAll, setShowAll] = useState(false);
  const itemsRef = useRef(items);
  useEffect(() => { itemsRef.current = items; });

  // If a question went away (an answer changed what we need), land on the next open one.
  const idx = Math.max(0, items.findIndex((r) => r.id === cur));
  const r = items[idx];

  const goTo = (id: string) => { setCur(id); setShowAll(false); document.getElementById("checklist")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const prev = () => (idx > 0 ? goTo(items[idx - 1].id) : onPrev?.());
  const next = () => (idx < items.length - 1 ? goTo(items[idx + 1].id) : onNext());
  const afterSave = (id: string) => {
    setTimeout(() => {
      const list = itemsRef.current;
      const at = list.findIndex((x) => x.id === id);
      const after = list.slice(at + 1).find((x) => x.status === "open") ?? list.slice(at + 1)[0];
      const skipped = list.find((x) => x.status === "open" && x.id !== id);
      const target = after ?? skipped;
      if (target) goTo(target.id); else onNext();
    }, 450);
  };

  if (!r) return (
    <div>
      <Bezel id="checklist"><H2 sub="Nothing left for you here right now.">Your checklist</H2></Bezel>
      <DeckNav onPrev={onPrev} onNext={onNext} nextLabel="Next" />
    </div>
  );

  const multi = view.engagement.properties.length > 1;
  return (
    <div>
      <Bezel id="checklist">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginBottom: 10 }}>
          <p className="pm-num" style={{ margin: 0, fontSize: 13, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: T.muted }}>
            Question {idx + 1} of {items.length}{multi || r.property_key === "*" ? ` · ${r.property_key === "*" ? "About you" : props.get(r.property_key)}` : ""}
          </p>
          <span className="pm-num" style={{ fontSize: 13.5, color: T.muted }}>{answered} answered</span>
        </div>
        {/* One segment per question: filled = answered, ringed = this one */}
        <div aria-hidden style={{ display: "flex", gap: 4, marginBottom: 6 }}>
          {items.map((x, n) => (
            <button key={x.id} type="button" tabIndex={-1} onClick={() => goTo(x.id)} style={{ flex: 1, height: 6, padding: 0, border: "none", borderRadius: 999, cursor: "pointer",
              background: x.status !== "open" ? T.navy : "#ECE8E2", boxShadow: n === idx ? `0 0 0 2px #fff, 0 0 0 3.5px ${T.navy}` : "none", transition: `background-color 200ms ${T.ease}` }} />
          ))}
        </div>
        <div key={r.id} className="pm-rise"><Ask r={r} post={post} reload={reload} onSaved={() => afterSave(r.id)} /></div>

        <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${T.line}` }}>
          <Quiet onClick={() => setShowAll(!showAll)}>{showAll ? "Hide the list" : `See all questions (${items.length + locked.length})`}</Quiet>
          {showAll && (
            <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 2 }}>
              {items.map((x, n) => (
                <li key={x.id}>
                  <button type="button" onClick={() => goTo(x.id)} className="pm-focus" style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, minHeight: 44, padding: "6px 10px", border: "none", borderRadius: 10, cursor: "pointer", textAlign: "left", fontSize: 14.5, color: T.body, background: n === idx ? "#F1EEE9" : "transparent" }}>
                    <span><span className="pm-num" style={{ color: T.muted, marginRight: 8 }}>{n + 1}.</span>{x.short[0].toUpperCase() + x.short.slice(1)}{multi && x.property_key !== "*" ? ` · ${props.get(x.property_key)}` : ""}</span>
                    <Pill tone={x.status === "open" ? "grey" : "navy"}>{x.status === "open" ? "Not yet" : STATE_LABEL[x.status] ?? x.status}</Pill>
                  </button>
                </li>
              ))}
              {locked.map((x) => (
                <li key={x.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, minHeight: 44, padding: "6px 10px", fontSize: 14.5, color: T.muted }}>
                  <span>{x.short[0].toUpperCase() + x.short.slice(1)}{multi && x.property_key !== "*" ? ` · ${props.get(x.property_key)}` : ""}</span>
                  <Pill tone="navy">{STATE_LABEL[x.status] ?? x.status}</Pill>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Bezel>
      <DeckNav onPrev={idx > 0 || onPrev ? prev : undefined} onNext={next} nextLabel={r.status === "open" ? "Skip for now" : "Next"} />
    </div>
  );
}

function DeckNav({ onPrev, onNext, nextLabel }: { onPrev?: () => void; onNext: () => void; nextLabel: string }) {
  return (
    <div className="pm-noprint" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginTop: 20 }}>
      {onPrev ? <Quiet onClick={onPrev}>← Back</Quiet> : <span />}
      <Primary onClick={onNext}>{nextLabel}</Primary>
    </div>
  );
}

function Ask({ r, post, reload, onSaved }: { r: Req; post: Post; reload: () => Promise<View | Gate | null>; onSaved: () => void }) {
  const [text, setText] = useState(r.status === "answered" && !r.choices ? r.answer ?? "" : "");
  const [picked, setPicked] = useState<string | null>(r.status === "answered" ? r.answer : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const send = async (status: string, answer = text) => {
    setBusy(true); setErr(null);
    const res = await post({ action: "answer", requestId: r.id, status, answer });
    if (!res.ok) { setBusy(false); setErr(String(res.error ?? "Didn't save.")); setPicked(r.status === "answered" ? r.answer : null); return; }
    await reload();
    setBusy(false);
    onSaved();
  };
  const opt = (label: string, status: string) => {
    const on = r.status === status;
    return (
      <button type="button" disabled={busy} aria-pressed={on} onClick={() => send(status, "")} className="pm-press pm-focus" style={{ minHeight: 40, padding: "0 14px", borderRadius: 999, border: "none", background: on ? T.navy : "#fff", boxShadow: on ? "none" : `inset 0 0 0 1px ${T.lineStrong}`, color: on ? T.cream : T.body, fontSize: 14, cursor: "pointer" }}>{label}</button>
    );
  };
  return (
    <div style={{ padding: "16px 0 0" }}>
      <p style={{ margin: 0, fontSize: 19, fontWeight: 600, color: T.ink, lineHeight: 1.4 }}>{r.question}</p>
      <p style={{ margin: "6px 0 16px", fontSize: 15, color: T.muted, lineHeight: 1.5 }}>{r.why}</p>
      {r.hints.length > 0 && (
        <div style={{ borderRadius: 14, background: "#F7F5F2", padding: "12px 14px", marginBottom: 14 }}>
          <p style={{ margin: "0 0 6px", fontSize: 13.5, color: T.muted }}>We found this in your files. Is it right?</p>
          {r.hints.map((h, i) => <p key={i} className="pm-num" style={{ margin: "2px 0", fontSize: 15, color: T.ink }}><strong>{h.value}</strong> <span style={{ color: T.muted }}>from {h.from}{h.conflict ? " (another file shows something different)" : ""}</span></p>)}
          {!r.hints.some((h) => h.conflict) && <button type="button" className="pm-link" style={{ fontSize: 14, marginTop: 6 }} disabled={busy} onClick={() => send("answered", `Owner says this is right: ${r.hints.map((h) => h.value).join("; ")}`)}>Yes, that’s right</button>}
        </div>
      )}
      {r.choices ? (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {r.choices.map((c) => {
            const on = picked === c;
            return (
              <button key={c} type="button" disabled={busy} aria-pressed={on} onClick={() => { setPicked(c); send("answered", c); }} className="pm-press pm-focus"
                style={{ minHeight: 48, padding: "0 20px", borderRadius: 999, border: "none", fontSize: 15, fontWeight: 600, cursor: busy ? "default" : "pointer", display: "inline-flex", alignItems: "center", gap: 8,
                  background: on ? T.navy : "#fff", color: on ? T.cream : T.navy, boxShadow: on ? "none" : `inset 0 0 0 1.5px ${T.lineStrong}`, opacity: busy && !on ? 0.5 : 1,
                  transition: `background-color 160ms ${T.ease}, color 160ms ${T.ease}, box-shadow 160ms ${T.ease}, opacity 160ms ${T.ease}` }}>
                {on && (busy ? <Spinner size={14} /> : <svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 7.3l2.7 2.7 5.3-5.8" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>)}
                {({ occupied: "Yes, someone lives there", vacant: "No, it’s empty", yes: "Yes", no: "No" } as Record<string, string>)[c] ?? c}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <textarea className="pm-input" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your answer" style={{ resize: "vertical" }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10, alignItems: "center" }}>
            <button type="button" disabled={busy || !text.trim()} onClick={() => send("answered")} className="pm-press pm-focus" style={{ minHeight: 40, padding: "0 18px", borderRadius: 999, border: "none", background: T.navy, color: T.cream, fontSize: 14, fontWeight: 600, cursor: text.trim() ? "pointer" : "default", opacity: text.trim() ? 1 : 0.4, display: "inline-flex", alignItems: "center", gap: 8 }}>{busy && <Spinner size={13} />}Save</button>
            {opt("I don't know", "dont_know")}
            {opt("I don't have this", "dont_have")}
            {opt("Doesn't apply", "not_applicable")}
            {["lease", "rent_now", "lmr_deposit", "balances", "tenant_contacts", "deposit_interest", "keys_access"].includes(r.key) && opt("Ask my current manager", "ask_manager")}
          </div>
        </>
      )}
      {r.status !== "open" && !busy && !err && <p style={{ margin: "12px 0 0", fontSize: 14, color: T.muted }}>Saved. You can change it any time.</p>}
      {err && <p style={{ color: T.error, fontSize: 14, margin: "8px 0 0" }}>{err}</p>}
    </div>
  );
}

// ── Secure forms ─────────────────────────────────────────────────────────
function SecureForms({ view, post, reload }: { view: View; post: Post; reload: () => Promise<View | Gate | null> }) {
  const payout = view.secure.find((s) => s.kind === "payout");
  const [open, setOpen] = useState<null | "payout" | "access">(null);
  const [f, setF] = useState({ holder: "", institution: "", transit: "", account: "", codes: "", propertyKey: view.engagement.properties[0]?.key ?? "*" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async () => {
    setBusy(true); setErr(null);
    const r = await post({ action: "secure", kind: open, ...f });
    setBusy(false);
    if (!r.ok) { setErr(String(r.error ?? "Didn't save.")); return; }
    setOpen(null); setF((x) => ({ ...x, holder: "", institution: "", transit: "", account: "", codes: "" }));
    reload();
  };
  return (
    <Bezel id="secure">
      <H2 sub="These are encrypted and kept apart from your other files. They never go in an email.">Secure details</H2>
      <div style={{ display: "grid", gap: 0 }}>
        <Row title="Where we send your money" detail={payout ? `${payout.hint}. ${payout.verified_at ? "Checked with you." : "We'll call you to check it before any money moves."}` : "Your bank account for payouts."} action={<Quiet onClick={() => setOpen(open === "payout" ? null : "payout")}>{payout ? "Change" : "Add"}</Quiet>} />
        {open === "payout" && (
          <div style={{ display: "grid", gap: 12, padding: "4px 0 20px" }}>
            <input className="pm-input" placeholder="Name on the account" value={f.holder} onChange={set("holder")} autoComplete="off" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 12 }}>
              <input className="pm-input pm-num" placeholder="Institution (3)" inputMode="numeric" maxLength={3} value={f.institution} onChange={set("institution")} autoComplete="off" />
              <input className="pm-input pm-num" placeholder="Transit (5)" inputMode="numeric" maxLength={5} value={f.transit} onChange={set("transit")} autoComplete="off" />
            </div>
            <input className="pm-input pm-num" placeholder="Account number" inputMode="numeric" maxLength={12} value={f.account} onChange={set("account")} autoComplete="off" />
            <p style={{ fontSize: 14, color: T.muted, margin: 0 }}>You’ll find these on a void cheque or in your banking app. We’ll phone you on a number we already have to confirm them.</p>
            <div><Primary onClick={save} busy={busy}>Save securely</Primary></div>
          </div>
        )}
        <Row title="Door, lockbox and alarm codes" detail={view.secure.filter((s) => s.kind === "access").length ? `Saved for ${view.secure.filter((s) => s.kind === "access").length} ${view.secure.filter((s) => s.kind === "access").length === 1 ? "property" : "properties"}.` : "Only if there are any."} action={<Quiet onClick={() => setOpen(open === "access" ? null : "access")}>Add</Quiet>} />
        {open === "access" && (
          <div style={{ display: "grid", gap: 12, padding: "4px 0 20px" }}>
            {view.engagement.properties.length > 1 && (
              <select className="pm-input" value={f.propertyKey} onChange={set("propertyKey")}>{view.engagement.properties.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select>
            )}
            <textarea className="pm-input" rows={3} placeholder="For example: Lockbox on side door 1234. Alarm panel by front door, code 5678." value={f.codes} onChange={set("codes")} autoComplete="off" />
            <div><Primary onClick={save} busy={busy}>Save securely</Primary></div>
          </div>
        )}
      </div>
      {err && <div style={{ marginTop: 12 }}><Note tone="error">{err}</Note></div>}
    </Bezel>
  );
}

function Row({ title, detail, action }: { title: string; detail: string; action: React.ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center", padding: "16px 0", borderTop: `1px solid ${T.line}` }}>
      <div><p style={{ margin: 0, fontSize: 16, fontWeight: 600, color: T.ink }}>{title}</p><p style={{ margin: "3px 0 0", fontSize: 14.5, color: T.muted }}>{detail}</p></div>
      {action}
    </div>
  );
}

// ── Files list ───────────────────────────────────────────────────────────
function fileState(u: Upload): { label: string; tone: "grey" | "navy" | "warn" | "error" } {
  if (u.upload_status === "failed") return { label: "Didn't upload", tone: "error" };
  if (u.upload_status === "expected") return { label: "Not finished", tone: "warn" };
  switch (u.read_status) {
    case "waiting": return { label: "Saved", tone: "grey" };
    case "reading": return { label: "Reading", tone: "grey" };
    case "read": return { label: "Read", tone: "navy" };
    case "partial": return { label: "Read, with a note", tone: "navy" };
    case "duplicate": return { label: "Already have it", tone: "grey" };
    case "locked": return { label: "Locked", tone: "warn" };
    case "unreadable": return { label: "Needs a clearer copy", tone: "warn" };
    case "unsupported": return { label: "Saved, not read", tone: "warn" };
    case "rejected": return { label: "Saved, not opened", tone: "warn" };
    default: return { label: "Saved", tone: "grey" };
  }
}

function FilesList({ uploads }: { uploads: Upload[] }) {
  const top = uploads.filter((u) => !u.parent_id);
  const [all, setAll] = useState(false);
  const shown = all ? top : top.slice(0, 8);
  const attention = top.filter((u) => ["locked", "unreadable", "unsupported", "rejected"].includes(u.read_status) || u.upload_status === "failed").length;
  return (
    <Bezel>
      <H2 sub={attention ? `Your files are saved. ${attention} ${attention === 1 ? "needs" : "need"} a clearer copy or another format.` : "Saved, read and checked are three different steps. Here's where each file is."}>Your files</H2>
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {shown.map((u) => {
          const s = fileState(u);
          return (
            <li key={u.id} style={{ padding: "14px 0", borderTop: `1px solid ${T.line}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                <span style={{ fontSize: 15, color: T.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.original_name}</span>
                <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>{u.read_status === "reading" && <Spinner size={13} />}<Pill tone={s.tone}>{s.label}</Pill></span>
              </div>
              <p style={{ margin: "4px 0 0", fontSize: 13.5, color: T.muted }}>{bytes(u.size_bytes)} · {fmtTime(u.created_at)}{u.summary ? ` · ${u.summary}` : ""}</p>
              {u.read_note && <p style={{ margin: "6px 0 0", fontSize: 14, color: T.body }}>{u.read_note}</p>}
            </li>
          );
        })}
      </ul>
      {top.length > 8 && <div style={{ marginTop: 12 }}><Quiet onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${top.length}`}</Quiet></div>}
    </Bezel>
  );
}

// ── Agreement + signing record ───────────────────────────────────────────
function AgreementCard({ view, token, expanded, onToggle }: { view: View; token: string; expanded?: boolean; onToggle?: () => void }) {
  const a = view.agreement!;
  const executed = a.status === "executed";
  const [open, setOpen] = useState(false);
  const show = expanded ?? open;
  return (
    <Bezel>
      <H2 sub={executed ? (a.pdf_status === "ready" ? `Signed by everyone on ${fmtTime(a.executed_at!)}.` : "Signed by everyone. We are preparing your copy.") : `Version ${a.version}. Not fully signed yet.`}>Your agreement</H2>
      <div style={{ display: "flex", gap: 22, flexWrap: "wrap" }}>
        {executed ? (a.pdf_status === "ready" ? <Quiet href={`/api/management/${token}/agreement`} download>Download signed agreement</Quiet> : null) : <Quiet href={`/api/management/${token}/agreement`}>Save a copy</Quiet>}
        <Quiet onClick={() => (onToggle ? onToggle() : setOpen(!open))}>{show ? "Hide" : "View"} signing record</Quiet>
      </div>
      {show && (
        <ul style={{ listStyle: "none", padding: 0, margin: "16px 0 0" }}>
          {a.parties.map((p) => (
            <li key={p.name + p.kind} style={{ padding: "12px 0", borderTop: `1px solid ${T.line}`, fontSize: 15 }}>
              <strong style={{ color: T.ink }}>{p.name}</strong> <span style={{ color: T.muted }}>— {p.role}{p.kind === "owner" && p.represents !== p.name ? ` for ${p.represents}` : ""}</span>
              <div style={{ color: T.muted, fontSize: 14, marginTop: 2 }}>{p.signed && p.signed_at ? `Signed ${fmtTime(p.signed_at)}` : "Not signed yet"}</div>
            </li>
          ))}
          <li style={{ padding: "12px 0", borderTop: `1px solid ${T.line}`, fontSize: 13.5, color: T.muted, wordBreak: "break-all" }}>Agreement {a.id} · version {a.version} · fingerprint {a.digest.slice(0, 24)}…</li>
        </ul>
      )}
    </Bezel>
  );
}

// ── Change / help / paper ────────────────────────────────────────────────
function MessageSheet({ kind, onClose, post }: { kind: "change" | "help" | "paper"; onClose: () => void; post: Post }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const copy = {
    change: { title: "Ask for a change", sub: "Tell us what you'd like changed. We'll send you a new version to read. Don't sign this one if you want it changed.", placeholder: "For example: my legal name is spelled …" },
    help: { title: "Get help", sub: "Ask anything. Ebin will get back to you.", placeholder: "Your question" },
    paper: { title: "Sign on paper", sub: "No problem. We'll send you a paper copy to sign. Add anything we should know.", placeholder: "Optional note" },
  }[kind];
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const send = async () => {
    setBusy(true); setErr(null);
    const r = await post({ action: "message", kind, text });
    setBusy(false);
    if (!r.ok) { setErr(String(r.error ?? "Didn't send.")); return; }
    setDone(true);
  };
  return (
    <div role="dialog" aria-modal aria-label={copy.title} className="pm-noprint" style={{ position: "fixed", inset: 0, zIndex: 40, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(31,47,58,0.32)", backdropFilter: "blur(6px)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="pm-rise" style={{ width: "100%", maxWidth: 560, margin: 12, background: "#fff", borderRadius: 28, padding: 26, boxShadow: "0 24px 60px -12px rgba(31,47,58,0.35)" }}>
        {done ? (
          <>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: T.navy, margin: "0 0 8px" }}>Sent</h2>
            <p style={{ fontSize: 16, color: T.body, margin: "0 0 20px" }}>We have your message. We’ll reply by email.</p>
            <Primary onClick={onClose}>Close</Primary>
          </>
        ) : (
          <>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: T.navy, margin: "0 0 8px" }}>{copy.title}</h2>
            <p style={{ fontSize: 15.5, color: T.muted, margin: "0 0 16px", lineHeight: 1.55 }}>{copy.sub}</p>
            <textarea className="pm-input" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={copy.placeholder} autoFocus />
            {err && <div style={{ marginTop: 12 }}><Note tone="error">{err}</Note></div>}
            <div style={{ display: "flex", gap: 20, alignItems: "center", marginTop: 18 }}>
              <Primary onClick={send} busy={busy}>Send</Primary>
              <Quiet onClick={onClose}>Cancel</Quiet>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
