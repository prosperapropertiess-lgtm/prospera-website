"use client";
import { useState } from "react";
import { Shell, heading, NAVY, MUTED, BORDER, BURGUNDY, Question, Choice, Next, Input, Err } from "@/components/flow/FlowUI";
import DocUploadSlot, { type UploadedFile } from "@/components/apply/DocUploadSlot";
import { INCOME_SOURCES, DOC_OPTIONS, optionSlots, missingOptionDocs, type DocOption } from "@/lib/application-requirements";

export default function JoinForm({ token, first, lead, address, rent }: { token: string; first: string; lead: string; address: string; rent: number }) {
  const [source, setSource] = useState("");
  const [income, setIncome] = useState("");
  const [option, setOption] = useState<DocOption | "">("");
  const [docs, setDocs] = useState<Record<string, UploadedFile[]>>({});
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const files = Object.entries(docs).flatMap(([doc_type, fs]) => fs.map((f) => ({ doc_type, path: f.path })));

  async function submit() {
    if (!source) return setError("Tell us where your income comes from.");
    if (income === "") return setError("Enter your monthly income. Put 0 if you have none.");
    const missing = missingOptionDocs(option, files);
    if (missing) return setError(missing);
    if (!consent) return setError("Tick the box to send.");
    setError(""); setBusy(true);
    const res = await fetch(`/api/apply/join/${token}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "submit", income_source: source, monthly_income: income, doc_option: option, files, consent }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) { setDone(true); window.scrollTo({ top: 0 }); } else setError(d.error ?? "Couldn't send. Try again.");
  }

  if (done) {
    return (
      <Shell>
        <div className="view-step">
          <h1 className="text-3xl font-bold mb-3" style={heading}>Got it. Thank you, {first}.</h1>
          <p className="text-base mb-2" style={{ color: "#333" }}>We have your part for {address}. We&apos;ll look at everyone together and be in touch with {lead.split(" ")[0]}.</p>
          <p className="text-sm" style={{ color: MUTED }}>Questions? Call or text (519) 697-1227.</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="view-step grid gap-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: MUTED }}>{address}</p>
          <h1 className="text-3xl font-bold mb-3" style={heading}>Hi {first}, send your part</h1>
          <p className="text-base" style={{ color: "#333" }}>
            {lead} applied for this home and listed you on the lease. You don&apos;t need a full application. Just your ID and proof of income. We add up everyone&apos;s income together.
          </p>
        </div>

        <Question id="source" title="Where does your income come from?">
          <div className="grid gap-2">
            {INCOME_SOURCES.map((o) => <Choice key={o.value} selected={source === o.value} hint={o.hint} onClick={() => setSource(o.value)}>{o.label}</Choice>)}
          </div>
        </Question>

        <Question id="income" title="Your monthly income, before tax" sub={`Just yours. Rent here is $${rent.toLocaleString()} for everyone together.`}>
          <Input type="number" inputMode="numeric" min={0} placeholder="e.g. 2500" value={income} onChange={(e) => setIncome(e.target.value)} />
        </Question>

        <Question id="doc_option" title="How would you like to show your income?" sub="Everyone sends photo ID, plus one of these.">
          <div className="grid gap-2">
            {DOC_OPTIONS.map((o) => (
              <Choice key={o.value} selected={option === o.value} hint={`${o.hint} ${o.time}.`} onClick={() => setOption(o.value)}>{o.label}</Choice>
            ))}
          </div>
        </Question>

        <div>
          {optionSlots(option).map((slot) => (
            <DocUploadSlot key={slot.type} slot={slot} signUrl={`/api/apply/join/${token}`} files={docs[slot.type] ?? []} onChange={(fs) => setDocs((d) => ({ ...d, [slot.type]: fs }))} />
          ))}
        </div>

        <label className="flex gap-3 items-start cursor-pointer rounded-xl border-2 bg-white p-4" style={{ borderColor: error && !consent ? BURGUNDY : BORDER }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 w-5 h-5 shrink-0" style={{ accentColor: NAVY }} />
          <span className="text-sm leading-relaxed" style={{ color: "#333" }}>
            Everything I&apos;ve shared is true. I give Prospera Properties permission to review my documents and share a summary with the owner. I understand everyone on the lease is responsible for the full rent. Software helps organize the file, and a person makes every decision.
          </span>
        </label>

        <div>
          <Next onClick={submit} disabled={busy}>{busy ? "Sending…" : "Send my part"}</Next>
          {error && <Err>{error}</Err>}
        </div>
      </div>
    </Shell>
  );
}
