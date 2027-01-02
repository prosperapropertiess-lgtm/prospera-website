"use client";
import { useCallback, useEffect, useState } from "react";
import {
  Page, PageHeader, Card, Badge, Button, EmptyState, Loading, ErrorNote, SuccessNote, C, money, shortDate, inputStyle,
} from "@/components/admin/kit";
import type { HomeFacts, OwnerUpdateRow, Warning } from "@/lib/owner-updates";

interface Win { start: string; end: string }

const label = (w: Win) => {
  const f = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
  return `${f(w.start)} – ${f(w.end)}`;
};

export default function OwnerUpdatesPage() {
  const [end, setEnd] = useState<string | null>(null);
  const [windows, setWindows] = useState<Win[]>([]);
  const [now, setNow] = useState<Win | null>(null);
  const [rows, setRows] = useState<OwnerUpdateRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);

  const load = useCallback(async (e: string | null) => {
    const res = await fetch(`/api/admin/owner-updates${e ? `?end=${e}` : ""}`);
    if (!res.ok) { setRows([]); setError("Couldn't load updates. Refresh to try again."); return; }
    const d = await res.json();
    setEnd(d.end); setWindows(d.windows); setNow(d.now); setRows(d.updates);
  }, []);

  useEffect(() => { const t = setTimeout(() => load(null), 0); return () => clearTimeout(t); }, [load]);

  async function build() {
    setBuilding(true); setError(null); setNotice(null);
    const res = await fetch("/api/admin/owner-updates", { method: "POST" });
    const d = await res.json().catch(() => ({}));
    if (res.ok) { setNotice(`Drafted ${d.built} update${d.built === 1 ? "" : "s"}.${d.left ? ` ${d.left} already sent or skipped, left as they are.` : ""}`); await load(d.end); }
    else setError(d.error ?? "Couldn't draft them. Try again.");
    setBuilding(false);
  }

  const drafts = rows?.filter((r) => r.status === "draft").length ?? 0;

  return (
    <Page width={960}>
      <PageHeader
        title="Owner Updates"
        subtitle="A short update for each owner you manage, drafted on the 1st and 15th from Notion and the site. Nothing goes to an owner until you press Send."
        actions={
          <>
            {windows.length > 0 && (
              <select style={{ ...inputStyle, width: "auto" }} value={end ?? ""} onChange={(e) => { setRows(null); load(e.target.value); }}>
                {windows.map((w) => <option key={w.end} value={w.end}>{label(w)}</option>)}
              </select>
            )}
            <Button onClick={build} disabled={building}>{building ? "Drafting… (about a minute)" : now ? `Draft ${label(now)} now` : "Draft now"}</Button>
          </>
        }
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      {notice && <div style={{ marginBottom: 16 }}><SuccessNote>{notice}</SuccessNote></div>}

      {!rows ? <Loading /> : rows.length === 0 ? (
        <EmptyState
          title="No updates yet"
          body="Draft them now for the last two weeks. You'll read each one before it goes anywhere."
          action={<Button variant="primary" onClick={build} disabled={building}>{building ? "Drafting…" : "Draft updates"}</Button>}
        />
      ) : (
        <>
          <div style={{ fontSize: 15, color: C.muted, marginBottom: 16 }}>{drafts ? `${drafts} to check.` : "All done for these two weeks."}</div>
          <div style={{ display: "grid", gap: 20 }}>
            {rows.map((r) => <UpdateCard key={r.id} row={r} onChanged={() => load(end)} onError={setError} onNotice={setNotice} />)}
          </div>
        </>
      )}
    </Page>
  );
}

function UpdateCard({ row, onChanged, onError, onNotice }: { row: OwnerUpdateRow; onChanged: () => void; onError: (e: string | null) => void; onNotice: (n: string | null) => void }) {
  const [summary, setSummary] = useState(row.summary ?? "");
  const [ahead, setAhead] = useState((row.coming_up ?? []).join("\n"));
  const [note, setNote] = useState(row.note ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [showFacts, setShowFacts] = useState(false);
  const draft = row.status === "draft";
  const red = row.warnings.filter((w: Warning) => w.level === "red");
  const amber = row.warnings.filter((w: Warning) => w.level === "amber");
  const dirty = summary !== (row.summary ?? "") || ahead !== (row.coming_up ?? []).join("\n") || note !== (row.note ?? "");

  async function post(body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/owner-updates/${row.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error ?? "That didn't work. Try again.");
  }
  const save = () => post({ action: "save", summary, note, coming_up: ahead.split("\n") });

  async function run(kind: string, fn: () => Promise<void>, done?: string) {
    setBusy(kind); onError(null); onNotice(null);
    try { await fn(); if (done) onNotice(done); setPreview(null); onChanged(); }
    catch (e) { onError(e instanceof Error ? e.message : String(e)); }
    setBusy(null);
  }

  async function seeEmail() {
    if (preview) { setPreview(null); return; }
    if (dirty && draft) await save();
    const res = await fetch(`/api/admin/owner-updates/${row.id}`);
    if (res.ok) setPreview((await res.json()).html);
  }

  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: 19, fontWeight: 700, color: C.navy }}>{row.owner_names}</div>
          <div style={{ fontSize: 14, color: C.muted, marginTop: 2 }}>{row.properties.join(" · ")}</div>
          <div style={{ fontSize: 14, color: C.faint, marginTop: 2 }}>{row.owner_emails.join(", ") || "No email"}</div>
        </div>
        {row.status === "sent" ? <Badge tone="green">Sent {shortDate(row.sent_at)}</Badge>
          : row.status === "skipped" ? <Badge tone="grey">Not sending</Badge>
          : red.length ? <Badge tone="red">Fix before sending</Badge>
          : row.facts.quiet ? <Badge tone="amber">Quiet two weeks</Badge>
          : <Badge tone="blue">Ready to check</Badge>}
      </div>

      {row.warnings.length > 0 && draft && (
        <div style={{ marginTop: 16, display: "grid", gap: 8 }}>
          {[...red, ...amber].map((w, i) => (
            <div key={i} style={{ background: w.level === "red" ? C.redBg : C.amberBg, color: w.level === "red" ? C.red : C.amber, borderRadius: 10, padding: "10px 14px", fontSize: 14 }}>{w.text}</div>
          ))}
        </div>
      )}

      <button onClick={() => setShowFacts(!showFacts)} style={{ background: "none", border: "none", padding: 0, marginTop: 16, fontSize: 14, fontWeight: 600, color: C.navy, cursor: "pointer" }}>
        {showFacts ? "Hide what we found" : "See what we found"} ({factCount(row.facts.homes)})
      </button>
      {showFacts && <Facts homes={row.facts.homes} />}

      {draft ? (
        <div style={{ display: "grid", gap: 14, marginTop: 16 }}>
          <Label text="Your note" hint="Anything you did that isn't in Notion: a call, a visit, a fix. Then press Rewrite.">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="e.g. Checked the furnace on Dec 20. Filter changed." style={{ ...inputStyle, resize: "vertical" }} />
          </Label>
          <Label text="The update" hint={`Starts with "Hi ${row.greeting || "there"}," in the email.`}>
            <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={8} style={{ ...inputStyle, resize: "vertical", lineHeight: 1.5 }} />
          </Label>
          <Label text="Coming up" hint="One per line. Leave empty to hide it.">
            <textarea value={ahead} onChange={(e) => setAhead(e.target.value)} rows={3} style={{ ...inputStyle, resize: "vertical" }} />
          </Label>
        </div>
      ) : (
        <div style={{ marginTop: 16, whiteSpace: "pre-wrap", fontSize: 15, color: C.text, lineHeight: 1.55 }}>{row.summary}</div>
      )}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16, alignItems: "center" }}>
        <Button onClick={seeEmail}>{preview ? "Hide email" : "See the email"}</Button>
        {draft && <Button disabled={!!busy} onClick={() => run("redraft", async () => { await save(); await post({ action: "redraft" }); }, "Rewritten.")}>{busy === "redraft" ? "Rewriting…" : "Rewrite"}</Button>}
        {draft && dirty && <Button variant="ghost" disabled={!!busy} onClick={() => run("save", save, "Saved.")}>{busy === "save" ? "Saving…" : "Save"}</Button>}
        {draft && <Button variant="primary" disabled={!!busy || red.length > 0 || !summary.trim()} onClick={() => {
          if (!confirm(`Send this to ${row.owner_emails.join(", ")}?`)) return;
          run("send", async () => { if (dirty) await save(); await post({ action: "send" }); }, `Sent to ${row.owner_names}.`);
        }}>{busy === "send" ? "Sending…" : "Send to owner"}</Button>}
        {draft && <Button variant="ghost" disabled={!!busy} onClick={() => run("skip", () => post({ action: "skip" }))}>Don&apos;t send</Button>}
        {row.status === "skipped" && <Button disabled={!!busy} onClick={() => run("unskip", () => post({ action: "unskip" }))}>Bring it back</Button>}
      </div>

      {preview && <iframe title="Update email" srcDoc={preview} style={{ width: "100%", height: 640, border: `1px solid ${C.border}`, borderRadius: 10, marginTop: 16, background: C.bg }} />}
    </Card>
  );
}

function Label({ text, hint, children }: { text: string; hint?: string; children: React.ReactNode }) {
  return (
    <label style={{ display: "grid", gap: 6 }}>
      <span style={{ fontSize: 14, fontWeight: 600, color: C.navy }}>{text}{hint && <span style={{ fontWeight: 400, color: C.muted }}> · {hint}</span>}</span>
      {children}
    </label>
  );
}

function factLines(h: HomeFacts): string[] {
  const out: string[] = [];
  for (const r of h.rent) out.push(`Rent ${r.month}: ${r.status}${r.paid != null ? `, ${money(r.paid)} paid` : ""}${r.due != null ? ` of ${money(r.due)}` : ""}${r.datePaid ? ` on ${shortDate(r.datePaid)}` : ""}`);
  for (const r of h.repairsOpened) out.push(`New repair: ${r.issue} (${r.status})`);
  for (const r of h.repairsDone) out.push(`Repair done: ${r.issue}${r.cost != null ? `, ${money(r.cost)}` : ""}`);
  for (const r of h.repairsOpen) out.push(`Still open: ${r.issue} (${r.status}${r.ownerApproval ? ", waiting on owner" : ""})`);
  for (const d of h.leasesEndingSoon) out.push(`Lease ends ${shortDate(d)}`);
  if (h.showingsDone) out.push(`${h.showingsDone} showing${h.showingsDone === 1 ? "" : "s"} done`);
  if (h.showingsBooked) out.push(`${h.showingsBooked} showing${h.showingsBooked === 1 ? "" : "s"} booked`);
  if (h.applications) out.push(`${h.applications} application${h.applications === 1 ? "" : "s"}`);
  for (const d of h.moveIns) out.push(`Move-in inspection ${shortDate(d)}`);
  return out;
}
const factCount = (homes: HomeFacts[]) => homes.reduce((n, h) => n + factLines(h).length, 0);

function Facts({ homes }: { homes: HomeFacts[] }) {
  return (
    <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
      {homes.map((h) => {
        const lines = factLines(h);
        return (
          <div key={h.name} style={{ background: C.greyBg, borderRadius: 10, padding: "12px 14px", fontSize: 14 }}>
            <div style={{ fontWeight: 600, color: C.navy }}>{h.name}{h.status && <span style={{ fontWeight: 400, color: C.muted }}> · {h.status}</span>}</div>
            {lines.length ? <ul style={{ margin: "6px 0 0", paddingLeft: 18, color: C.text }}>{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
              : <div style={{ color: C.muted, marginTop: 4 }}>Nothing recorded in these two weeks.</div>}
          </div>
        );
      })}
    </div>
  );
}
