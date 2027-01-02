"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Page, PageHeader, Card, Badge, Button, Tabs, EmptyState, Loading, ErrorNote, SuccessNote, C, money, shortDate, inputStyle, type Tone,
} from "@/components/admin/kit";
import type { StatementRow, MonthRow } from "@/lib/tenant-statements/store";
import type { LocalEvent } from "@/lib/tenant-statements/events";

type Filter = "ready" | "fix" | "sent" | "skipped";

const monthName = (p: string) => { const [y, m] = p.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("en-CA", { month: "long", year: "numeric" }); };
const needsFix = (r: StatementRow) => r.warnings.some((w) => w.level === "red") || !r.emails.length;
const PAY: Record<string, { label: string; tone: Tone }> = {
  paid: { label: "Paid", tone: "green" }, covered: { label: "Paid with credit", tone: "green" }, partial: { label: "Part paid", tone: "amber" }, unpaid: { label: "Not paid", tone: "red" }, none: { label: "No rent row", tone: "grey" },
};

export default function TenantStatementsPage() {
  const [period, setPeriod] = useState<string | null>(null);
  const [periods, setPeriods] = useState<string[]>([]);
  const [month, setMonth] = useState<MonthRow | null>(null);
  const [rows, setRows] = useState<StatementRow[] | null>(null);
  const [filter, setFilter] = useState<Filter>("ready");
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rev, setRev] = useState(0); // bumps when the shared note, tips or events change, so open previews refresh

  const load = useCallback(async (p: string | null) => {
    const res = await fetch(`/api/admin/tenant-statements${p ? `?period=${p}` : ""}`);
    if (!res.ok) { setRows([]); setError("Couldn't load statements. Refresh to try again."); return; }
    const d = await res.json();
    setPeriod(d.period); setPeriods(d.periods); setMonth(d.month); setRows(d.statements);
  }, []);
  useEffect(() => { const t = setTimeout(() => load(null), 0); return () => clearTimeout(t); }, [load]);

  const groups = useMemo(() => {
    const list = rows ?? [];
    return {
      ready: list.filter((r) => r.status === "draft" && !needsFix(r)),
      fix: list.filter((r) => r.status === "draft" && needsFix(r)),
      sent: list.filter((r) => r.status === "sent"),
      skipped: list.filter((r) => r.status === "skipped"),
    };
  }, [rows]);

  async function post(body: Record<string, unknown>) {
    const res = await fetch("/api/admin/tenant-statements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ period, ...body }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error ?? "That didn't work. Try again.");
    return d;
  }

  async function build() {
    setBusy("build"); setError(null); setNotice(null);
    try { const d = await post({ action: "build" }); setNotice(`Built ${d.built} from Notion.${d.left ? ` ${d.left} already sent or skipped, left as they are.` : ""}`); await load(period); }
    catch (e) { setError((e as Error).message); }
    setBusy(null);
  }

  async function sendAll() {
    const n = groups.ready.length;
    if (!n || !confirm(`Send ${n} statement${n === 1 ? "" : "s"} for ${monthName(period!)}? Each tenant gets their own email.`)) return;
    setBusy("send"); setError(null); setNotice(null);
    let sent = 0; const failed: string[] = [];
    try {
      for (let i = 0; i < 40; i++) {
        setNotice(`Sending… ${sent} of ${n} done.`);
        const d = await post({ action: "send_ready" });
        sent += d.sent; failed.push(...d.failed.map((f: { name: string; error: string }) => `${f.name} (${f.error})`));
        if (!d.remaining || !d.sent) break;
      }
      setNotice(`Sent ${sent} statement${sent === 1 ? "" : "s"}.`);
      if (failed.length) setError(`Didn't send: ${failed.join("; ")}`);
    } catch (e) { setError((e as Error).message); }
    setBusy(null); await load(period);
  }

  const shown = groups[filter];

  return (
    <Page width={1100}>
      <PageHeader
        title="Tenant Statements"
        subtitle="A monthly note for each tenant: thanks for the rent, their balance, what's happening at home, and a few tips. Built on the 5th from Notion. Nothing goes out until you send it."
        actions={
          <>
            {periods.length > 0 && (
              <select style={{ ...inputStyle, width: "auto" }} value={period ?? ""} onChange={(e) => { setRows(null); setOpen(null); load(e.target.value); }}>
                {periods.map((p) => <option key={p} value={p}>{monthName(p)}</option>)}
              </select>
            )}
            <Button onClick={build} disabled={!!busy || !period}>{busy === "build" ? "Building…" : "Rebuild from Notion"}</Button>
          </>
        }
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      {notice && <div style={{ marginBottom: 16 }}><SuccessNote>{notice}</SuccessNote></div>}

      {!rows || !month ? <Loading /> : (<>
          <EventsCard key={`ev-${month.period}-${month.events_found_at ?? ""}`} month={month}
            onFind={async () => { const d = await post({ action: "find_events" }); await load(period); return d as { found: number; cities: string[] }; }}
            onSave={async (events) => { await post({ action: "month", events }); setMonth({ ...month, events }); setRev((v) => v + 1); }} />
          <div style={{ height: 20 }} />
          <MonthCard key={month.period} month={month} onSave={async (patch) => { await post({ action: "month", ...patch }); setMonth({ ...month, ...patch } as MonthRow); setRev((v) => v + 1); }} />
      </>)}

      {rows && month && rows.length === 0 && (
        <div style={{ marginTop: 28 }}>
          <EmptyState title={`No statements for ${period ? monthName(period) : "this month"} yet`}
            body="Build them from the General Ledger and Notion's tenant list. You'll check each one before it goes anywhere."
            action={<Button variant="primary" onClick={build} disabled={!!busy}>{busy === "build" ? "Building…" : "Build statements"}</Button>} />
        </div>
      )}

      {rows && month && rows.length > 0 && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", margin: "28px 0 4px" }}>
            <Tabs value={filter} onChange={(v) => { setFilter(v); setOpen(null); }} options={[
              { value: "ready", label: "Ready", count: groups.ready.length },
              { value: "fix", label: "Needs a fix", count: groups.fix.length },
              { value: "sent", label: "Sent", count: groups.sent.length },
              { value: "skipped", label: "Not sending", count: groups.skipped.length },
            ]} />
            {groups.ready.length > 0 && (
              <Button variant="primary" onClick={sendAll} disabled={!!busy}>{busy === "send" ? "Sending…" : `Send all ready (${groups.ready.length})`}</Button>
            )}
          </div>

          {shown.length === 0 ? (
            <EmptyState title={filter === "fix" ? "Nothing needs fixing" : filter === "ready" ? "Nothing ready to send" : "Nothing here"} />
          ) : (
            <Card padding={0}>
              {shown.map((r) => (
                <Row key={r.id} r={r} rev={rev} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)}
                  onChanged={() => load(period)} onError={setError} onNotice={setNotice} />
              ))}
            </Card>
          )}
          {filter === "fix" && shown.length > 0 && <div style={{ fontSize: 14, color: C.muted, marginTop: 10 }}>Fix these in Notion, then press Rebuild from Notion. Your edits to notes are kept.</div>}
        </>
      )}
    </Page>
  );
}

// One note and up to four tips, shared by every statement this month.
function MonthCard({ month, onSave }: { month: MonthRow; onSave: (p: { note?: string | null; tips?: string[] }) => Promise<void> }) {
  const [note, setNote] = useState(month.note ?? "");
  const [tips, setTips] = useState<string[]>([...(month.tips ?? []), "", "", "", ""].slice(0, 4));
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = note !== (month.note ?? "") || JSON.stringify(tips.map((t) => t.trim()).filter(Boolean)) !== JSON.stringify((month.tips ?? []).filter(Boolean));
  async function save() { setSaving(true); await onSave({ note, tips }); setSaving(false); setSaved("Saved. It's in every tenant's email now."); }
  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <div>
          <div style={{ fontSize: 17, fontWeight: 700, color: C.navy }}>This month, for everyone</div>
          <div style={{ fontSize: 14, color: C.muted, marginTop: 2 }}>Shows in every tenant&apos;s email.</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {!dirty && saved && <span style={{ fontSize: 13, color: C.green, fontWeight: 600 }}>{saved}</span>}
          {dirty && <span style={{ fontSize: 13, color: C.amber, fontWeight: 600 }}>Not saved yet</span>}
          <Button variant="primary" disabled={!dirty || saving} onClick={save}>{saving ? "Saving…" : "Save"}</Button>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20, marginTop: 16 }}>
        <label style={{ display: "grid", gap: 6, alignContent: "start" }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: C.navy }}>A note for everyone <span style={{ fontWeight: 400, color: C.muted }}>(optional)</span></span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={5}
            placeholder="e.g. Our office is closed Feb 16 for Family Day. For emergencies, call as usual." style={{ ...inputStyle, resize: "vertical", lineHeight: 1.5 }} />
        </label>
        <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: C.navy }}>Good to know <span style={{ fontWeight: 400, color: C.muted }}>(clear one to drop it)</span></span>
          {tips.map((t, i) => (
            <div key={i} style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <span style={{ width: 22, fontSize: 14, fontWeight: 300, color: C.faint, fontVariantNumeric: "tabular-nums" }}>{String(i + 1).padStart(2, "0")}</span>
              <input value={t} onChange={(e) => setTips(tips.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder="Add a tip" style={{ ...inputStyle, flex: 1 }} />
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

// Local events, found on the web for the cities our tenants live in. Each tenant sees up to 3 from their own city.
function EventsCard({ month, onFind, onSave }: { month: MonthRow; onFind: () => Promise<{ found: number; cities: string[] }>; onSave: (e: LocalEvent[]) => Promise<void> }) {
  const [events, setEvents] = useState<LocalEvent[]>(month.events ?? []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const cities = [...new Set(events.map((e) => e.city))];
  async function find() {
    if (events.length && !confirm("Replace this month's events with a fresh search?")) return;
    setBusy(true); setErr(null); setMsg("Searching the web. This takes about a minute…");
    try { const d = await onFind(); setMsg(`Found ${d.found} events in ${d.cities.join(", ")}. Check each one, then switch off any you don't want.`); }
    catch (e) { setErr((e as Error).message); setMsg(null); }
    setBusy(false);
  }
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const dirty = JSON.stringify(events.map((e) => [e.id, e.on])) !== JSON.stringify((month.events ?? []).map((e) => [e.id, e.on]));
  function update(next: LocalEvent[]) { setEvents(next); setSaved(null); }
  async function save() {
    setSaving(true); setErr(null);
    try {
      await onSave(events);
      const on = events.filter((e) => e.on);
      const per = [...new Set(on.map((e) => e.city))].map((c) => `${Math.min(on.filter((e) => e.city === c).length, 3)} in ${c}`).join(", ");
      setSaved(on.length ? `Saved. Tenants will see ${per}. Open a tenant below to see it in their email.` : "Saved. No events will show in the emails.");
    } catch (e) { setErr((e as Error).message); }
    setSaving(false);
  }
  const fmt = (e: LocalEvent) => new Date(`${e.date}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) + (e.endDate ? ` – ${new Date(`${e.endDate}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" })}` : "");
  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 17, fontWeight: 700, color: C.navy }}>Around town</div>
          <div style={{ fontSize: 14, color: C.muted, marginTop: 2 }}>
            {events.length ? `${events.filter((e) => e.on).length} of ${events.length} switched on. Each tenant sees up to 3 from their own city.` : "Find real local events for the weeks after statements go out. Each one links to where it was found."}
          </div>
        </div>
        <Button onClick={find} disabled={busy}>{busy ? "Searching…" : events.length ? "Search again" : "Find local events"}</Button>
      </div>
      {msg && !saved && <div style={{ fontSize: 14, color: C.text, marginTop: 12 }}>{msg}</div>}
      {err && <div style={{ fontSize: 14, color: C.red, marginTop: 12 }}>{err}</div>}
      {events.length > 0 && (
        <div style={{ position: "sticky", top: 64, zIndex: 5, marginTop: 14, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "10px 14px", borderRadius: 12, background: dirty ? C.amberBg : saved ? C.greenBg : C.greyBg }}>
          <span style={{ flex: 1, minWidth: 200, fontSize: 14, fontWeight: 600, color: dirty ? C.amber : saved ? C.green : C.muted }}>
            {dirty ? "You have changes that aren't saved yet." : saved ?? "All changes saved."}
          </span>
          <Button variant="primary" disabled={!dirty || saving} onClick={save}>{saving ? "Saving…" : "Save events"}</Button>
        </div>
      )}
      {cities.map((city) => (
        <div key={city} style={{ marginTop: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 8 }}>{city}</div>
          <div style={{ display: "grid", gap: 8 }}>
            {events.filter((e) => e.city === city).map((e) => (
              <label key={e.id} style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 12, alignItems: "start", padding: "10px 12px", borderRadius: 10, border: `1px solid ${C.border}`, background: e.on ? "#fff" : C.greyBg, opacity: e.on ? 1 : 0.6, cursor: "pointer" }}>
                <input type="checkbox" checked={e.on} onChange={(x) => update(events.map((y) => (y.id === e.id ? { ...y, on: x.target.checked } : y)))} style={{ marginTop: 4 }} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 600, color: C.navy }}>{e.title}{e.free ? <span style={{ fontSize: 12, color: C.muted }}> · free</span> : null}</span>
                  <span style={{ display: "block", fontSize: 13, color: C.muted }}>{fmt(e)}{e.time ? ` · ${e.time}` : ""}{e.place ? ` · ${e.place}` : ""}</span>
                  {e.blurb && <span style={{ display: "block", fontSize: 14, color: C.text, marginTop: 3 }}>{e.blurb}</span>}
                  <a href={e.url} target="_blank" rel="noreferrer" onClick={(x) => x.stopPropagation()} style={{ fontSize: 13, color: C.navy, fontWeight: 600 }}>Check the source →</a>
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </Card>
  );
}

function Row({ r, rev, open, onToggle, onChanged, onError, onNotice }: { r: StatementRow; rev: number; open: boolean; onToggle: () => void; onChanged: () => void; onError: (e: string | null) => void; onNotice: (n: string | null) => void }) {
  const d = r.data;
  const pay = PAY[d.status];
  const fix = needsFix(r);
  return (
    <div style={{ borderBottom: `1px solid ${C.border}` }}>
      <button onClick={onToggle} style={{ all: "unset", boxSizing: "border-box", cursor: "pointer", width: "100%", display: "grid", gridTemplateColumns: "minmax(0,1.4fr) minmax(0,1.6fr) auto auto", gap: 16, alignItems: "center", padding: "14px 20px", background: open ? C.greyBg : undefined }}>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: "block", fontWeight: 700, color: C.navy, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.tenant_name}</span>
          <span style={{ display: "block", fontSize: 13, color: C.faint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.emails[0] ?? "No email"}</span>
        </span>
        <span style={{ fontSize: 14, color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.home || "No home linked"}</span>
        <span style={{ textAlign: "right" }}>
          <span style={{ display: "block", fontWeight: 700, color: d.balance > 0.005 ? C.burgundy : C.navy, fontVariantNumeric: "tabular-nums" }}>{d.balance < -0.005 ? `${money(-d.balance)} credit` : d.balance > 0.005 ? money(d.balance) : "$0.00"}</span>
          <span style={{ display: "block", fontSize: 12, color: C.faint }}>{d.balance > 0.005 ? "owing" : "ledger balance"}</span>
        </span>
        <span style={{ display: "flex", gap: 6, justifyContent: "flex-end", minWidth: 150, flexWrap: "wrap" }}>
          {r.status === "sent" ? <Badge tone="green">Sent {shortDate(r.sent_at)}</Badge> : r.status === "skipped" ? <Badge tone="grey">Not sending</Badge> : fix ? <Badge tone="red">Fix first</Badge> : <Badge tone={pay.tone}>{pay.label}</Badge>}
        </span>
      </button>
      {open && <Detail r={r} rev={rev} onChanged={onChanged} onError={onError} onNotice={onNotice} />}
    </div>
  );
}

function Detail({ r, rev, onChanged, onError, onNotice }: { r: StatementRow; rev: number; onChanged: () => void; onError: (e: string | null) => void; onNotice: (n: string | null) => void }) {
  const [lines, setLines] = useState((r.home_lines ?? []).join("\n"));
  const [note, setNote] = useState(r.note ?? "");
  const [html, setHtml] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const draft = r.status === "draft";
  const fix = needsFix(r);
  const dirty = lines !== (r.home_lines ?? []).join("\n") || note !== (r.note ?? "");

  const preview = useCallback(async () => {
    const res = await fetch(`/api/admin/tenant-statements/${r.id}`);
    if (res.ok) setHtml((await res.json()).html);
  }, [r.id]);
  useEffect(() => { const t = setTimeout(preview, 0); return () => clearTimeout(t); }, [preview, rev]);

  async function act(action: string, extra: Record<string, unknown> = {}) {
    const res = await fetch(`/api/admin/tenant-statements/${r.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error ?? "That didn't work. Try again.");
  }
  const save = () => act("save", { home_lines: lines.split("\n"), note });

  async function run(kind: string, fn: () => Promise<void>, done?: string, reload = true) {
    setBusy(kind); onError(null); onNotice(null);
    try { await fn(); if (done) onNotice(done); if (reload) onChanged(); }
    catch (e) { onError((e as Error).message); }
    setBusy(null);
  }

  return (
    <div style={{ padding: "4px 20px 22px", background: C.greyBg, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 20 }}>
      <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
        {r.warnings.length > 0 && (
          <div style={{ display: "grid", gap: 8 }}>
            {[...r.warnings].sort((a, b) => (a.level === "red" ? -1 : 1) - (b.level === "red" ? -1 : 1)).map((w, i) => (
              <div key={i} style={{ background: w.level === "red" ? C.redBg : C.amberBg, color: w.level === "red" ? C.red : C.amber, borderRadius: 10, padding: "10px 14px", fontSize: 14 }}>{w.text}</div>
            ))}
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          <Fig k={`${r.data.monthName} rent`} v={r.data.rentDue == null ? "—" : money(r.data.rentDue)} />
          <Fig k="Paid" v={`${money(r.data.rentPaid)}${r.data.datePaid ? ` · ${shortDate(r.data.datePaid)}` : ""}`} />
          <Fig k="Ledger balance" v={r.data.balance < -0.005 ? `${money(-r.data.balance)} credit` : r.data.balance > 0.005 ? `${money(r.data.balance)} owing` : "$0.00"} />
        </div>
        {draft ? (
          <>
            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: C.navy }}>What we took care of <span style={{ fontWeight: 400, color: C.muted }}>· one per line, drafted from the repair log and the books</span></span>
              <textarea value={lines} onChange={(e) => setLines(e.target.value)} rows={4} placeholder="e.g. We had the furnace serviced, so it's ready for the cold." style={{ ...inputStyle, resize: "vertical", lineHeight: 1.5 }} />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: C.navy }}>A personal line <span style={{ fontWeight: 400, color: C.muted }}>(optional)</span></span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="e.g. Thanks for letting the plumber in last week." style={{ ...inputStyle, resize: "vertical", lineHeight: 1.5 }} />
            </label>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {dirty && <Button disabled={!!busy} onClick={() => run("save", async () => { await save(); await preview(); }, "Saved.", false)}>{busy === "save" ? "Saving…" : "Save and preview"}</Button>}
              <Button variant="primary" disabled={!!busy || fix} onClick={() => {
                if (!confirm(`Send to ${r.emails.join(", ")}?`)) return;
                run("send", async () => { if (dirty) await save(); await act("send"); }, `Sent to ${r.tenant_name}.`);
              }}>{busy === "send" ? "Sending…" : "Send to tenant"}</Button>
              <Button variant="ghost" disabled={!!busy} onClick={() => run("skip", () => act("skip"))}>Don&apos;t send this month</Button>
            </div>
          </>
        ) : r.status === "skipped" ? (
          <div><Button disabled={!!busy} onClick={() => run("unskip", () => act("unskip"))}>Bring it back</Button></div>
        ) : null}
      </div>
      <div>
        {html ? <iframe title={`Statement for ${r.tenant_name}`} srcDoc={html} style={{ width: "100%", height: 760, border: `1px solid ${C.border}`, borderRadius: 12, background: C.bg }} />
          : <div style={{ color: C.muted, fontSize: 14, padding: 20 }}>Loading preview…</div>}
      </div>
    </div>
  );
}

function Fig({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ background: "#fff", borderRadius: 10, padding: "10px 12px", border: `1px solid ${C.border}` }}>
      <div style={{ fontSize: 12, color: C.muted }}>{k}</div>
      <div style={{ fontSize: 15, fontWeight: 700, color: C.navy, marginTop: 2, fontVariantNumeric: "tabular-nums" }}>{v}</div>
    </div>
  );
}
