"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Page, PageHeader, Card, Badge, Button, Tabs, EmptyState, Loading, ErrorNote, SuccessNote, C, money, ago, shortDate,
} from "@/components/admin/kit";
import { incomeLabel, creditLabel, describeAnswers, type Answers, type PublicHome } from "@/lib/viewing-requests";
import SwipeDeck, { BookSheet } from "./SwipeDeck";
import type { Heat, HeatTag } from "@/lib/lead-heat";

type Status = "new" | "contacted" | "viewing_booked" | "not_a_fit" | "closed";
type Priority = "call_today" | "maybe" | "not_now" | null;

interface Req {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  move_in_date: string;
  occupants: number;
  income_range: string;
  credit_range: string;
  property_id: string | null;
  property_snapshot: PublicHome;
  answers: Answers | null;
  rentmatch_opt_in: boolean;
  completion_seconds: number | null;
  status: Status;
  priority: Priority;
  review_reason: string | null;
  created_at: string;
  staff_note: string | null;
  person: string;
  heat: Heat;
  score: number;
  tags: HeatTag[];
  showing: { starts_at: string; status: string; specialist: string | null } | null;
}

export default function ViewingRequestsPage() {
  const [reqs, setReqs] = useState<Req[] | null>(null);
  const [tab, setTab] = useState<"leads" | "booked" | "done">("leads");
  const [mode, setMode] = useState<"homes" | "board" | "swipe">("homes");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // ?id=… from the email: show that request first.
  const [focusId, setFocusId] = useState<string | null>(null);
  const [booking, setBooking] = useState<Req | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/viewing-requests");
    if (!res.ok) { setReqs([]); setError("Couldn't load requests. Refresh to try again."); return; }
    const d = await res.json();
    setReqs(d.requests);
  }, []);

  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  useEffect(() => {
    const t = setTimeout(() => setFocusId(new URLSearchParams(window.location.search).get("id")), 0);
    return () => clearTimeout(t);
  }, []);

  // A linked request that's already handled isn't on the board: open its tab instead.
  useEffect(() => {
    const r = focusId && reqs?.find((x) => x.id === focusId);
    if (!r || r.status === "new" || r.status === "contacted") return;
    const t = setTimeout(() => setTab(r.status === "viewing_booked" ? "booked" : "done"), 0);
    return () => clearTimeout(t);
  }, [focusId, reqs]);

  async function patch(ids: string[], status: Status) {
    const results = await Promise.all(ids.map((id) => fetch(`/api/admin/viewing-requests/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) })));
    if (results.some((r) => !r.ok)) setError("That didn't save. Try again.");
  }

  async function setStatus(r: Req, status: Status) {
    setBusy(r.id); await patch([r.id], status); await load(); setBusy(null);
  }

  async function setLead(l: Lead, status: Status) {
    setBusy(l.key); setError(null); setNotice(null);
    await patch(l.reqs.map((r) => r.id), status);
    if (status === "not_a_fit") setNotice(`${l.name}: moved to Closed. Nobody was contacted.`);
    await load(); setBusy(null);
  }

  async function sendApplication(r: Req) {
    setBusy(r.id); setError(null); setNotice(null);
    const res = await fetch("/api/admin/fieldops", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send_application", request: r.id }) });
    const d = await res.json().catch(() => ({}));
    if (res.ok) setNotice(`Thank-you and personal application link emailed to ${r.full_name}.`);
    else setError(d.error ?? "Couldn't send it. Try again.");
    setBusy(null);
  }

  const list = reqs ?? [];
  const open = list.filter((r) => r.status === "new" || r.status === "contacted");
  const leads = useMemo(() => toLeads(open), [open]);
  const booked = list.filter((r) => r.status === "viewing_booked");
  const done = list.filter((r) => r.status === "not_a_fit" || r.status === "closed");
  const col = (h: Heat) => leads.filter((l) => l.heat === h).sort((a, b) => Number(b.reqs.some((r) => r.id === focusId)) - Number(a.reqs.some((r) => r.id === focusId)) || b.score - a.score || a.oldest.localeCompare(b.oldest));
  const deck = useMemo(() => [...open].sort((a, b) => b.score - a.score), [open]);

  return (
    <Page width={1320}>
      <PageHeader
        title="Viewing Requests"
        subtitle="Hot, warm and cold come from income vs rent, credit, move-in date and how long they've waited. Homes that are rented and repeat requests close on their own. You decide who to call."
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      {notice && <div style={{ marginBottom: 16 }}><SuccessNote>{notice}</SuccessNote></div>}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <Tabs value={tab} onChange={setTab} options={[
          { value: "leads", label: "Leads", count: leads.length },
          { value: "booked", label: "Viewing booked", count: booked.length },
          { value: "done", label: "Closed", count: done.length },
        ]} />
        {tab === "leads" && (
          <div style={{ display: "inline-flex", background: "#EFEBE5", borderRadius: 12, padding: 3 }}>
            {(["homes", "board", "swipe"] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)} style={{ border: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 600, padding: "7px 16px", borderRadius: 9, background: mode === m ? C.surface : "transparent", color: mode === m ? C.navy : C.muted, boxShadow: mode === m ? "0 1px 2px rgba(31,47,58,.10)" : "none" }}>
                {m === "homes" ? "By home" : m === "board" ? "Hot / Warm / Cold" : "One at a time"}
              </button>
            ))}
          </div>
        )}
      </div>

      {!reqs ? <Loading /> : tab === "leads" ? (
        mode === "swipe" ? <SwipeDeck requests={deck} focusId={focusId} onChanged={load} /> : leads.length === 0 ? (
          <EmptyState title="No one waiting for a call" body="New requests show up here as soon as someone sends the form." />
        ) : mode === "homes" ? (
          <div style={{ display: "grid", gap: 28 }}>
            {byHome(open).map((g) => (
              <section key={g.key}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", padding: "0 4px 10px", borderBottom: `1px solid ${C.borderStrong}`, marginBottom: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: C.navy }}>{g.address}</h2>
                  <span style={{ fontSize: 15, color: C.muted }}>{money(g.price)}/mo</span>
                  <span style={{ fontSize: 14, color: C.muted, marginLeft: "auto" }}>
                    {g.leads.length} {g.leads.length === 1 ? "lead" : "leads"}
                    {(["hot", "warm", "cold"] as Heat[]).map((h) => { const n = g.leads.filter((l) => l.heat === h).length; return n ? ` · ${n} ${HEAT[h].label.toLowerCase()}` : ""; }).join("")}
                  </span>
                </div>
                <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", alignItems: "start" }}>
                  {g.leads.map((l) => (
                    <LeadCard key={l.key} l={l} home busy={busy === l.key} focus={l.reqs.some((r) => r.id === focusId)}
                      onBook={(r) => setBooking(r)} onCalled={() => setLead(l, "contacted")} onNotFit={() => setLead(l, "not_a_fit")} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", alignItems: "start" }}>
            {(["hot", "warm", "cold"] as Heat[]).map((h) => (
              <section key={h}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "0 4px 10px" }}>
                  <span style={{ width: 10, height: 10, borderRadius: 99, background: HEAT[h].dot, display: "inline-block", alignSelf: "center" }} />
                  <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: C.navy }}>{HEAT[h].label}</h2>
                  <span style={{ fontSize: 14, color: C.muted }}>{col(h).length}</span>
                  <span style={{ fontSize: 13, color: C.faint, marginLeft: "auto" }}>{HEAT[h].hint}</span>
                </div>
                <div style={{ display: "grid", gap: 10 }}>
                  {col(h).map((l) => (
                    <LeadCard key={l.key} l={l} busy={busy === l.key} focus={l.reqs.some((r) => r.id === focusId)}
                      onBook={(r) => setBooking(r)} onCalled={() => setLead(l, "contacted")} onNotFit={() => setLead(l, "not_a_fit")} />
                  ))}
                  {col(h).length === 0 && <div style={{ fontSize: 14, color: C.faint, padding: "18px 4px" }}>No one here.</div>}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (tab === "booked" ? booked : done).length === 0 ? (
        <EmptyState title="Nothing here yet" />
      ) : (
        <div style={{ display: "grid", gap: 12, marginTop: 4, gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))", alignItems: "start" }}>
          {(tab === "booked" ? booked : done).sort((a, b) => Number(b.id === focusId) - Number(a.id === focusId)).map((r) => (
            <RequestCard key={r.id} r={r} busy={busy === r.id} onStatus={(s) => setStatus(r, s)} onBook={() => setBooking(r)} onApply={() => sendApplication(r)} />
          ))}
        </div>
      )}
      {booking && (
        <BookSheet r={booking} onClose={() => setBooking(null)}
          onBooked={async (text) => { setBooking(null); setNotice(`${text} Reminders go out 24 hours and 2 hours before.`); await load(); }} />
      )}
    </Page>
  );
}

const HEAT: Record<Heat, { label: string; hint: string; dot: string }> = {
  hot: { label: "Hot", hint: "Call these first", dot: C.burgundy },
  warm: { label: "Warm", hint: "Worth a call", dot: C.amber },
  cold: { label: "Cold", hint: "Long shot or gone quiet", dot: C.borderStrong },
};

interface Lead { also?: string[]; key: string; name: string; phone: string; email: string | null; reqs: Req[]; heat: Heat; score: number; tags: HeatTag[]; oldest: string; newest: string; called: boolean }

// One lead per person: their open requests together, scored by their best one.
function toLeads(open: Req[]): Lead[] {
  const m = new Map<string, Req[]>();
  for (const r of open) m.set(r.person, [...(m.get(r.person) ?? []), r]);
  return [...m.entries()].map(([key, rs]) => {
    const sorted = [...rs].sort((a, b) => b.score - a.score);
    const best = sorted[0];
    const byDate = [...rs].sort((a, b) => a.created_at.localeCompare(b.created_at));
    return { key, name: best.full_name, phone: best.phone, email: rs.find((r) => r.email)?.email ?? null, reqs: sorted, heat: best.heat, score: best.score, tags: best.tags, oldest: byDate[0].created_at, newest: byDate[byDate.length - 1].created_at, called: rs.some((r) => r.status === "contacted") };
  });
}

// One section per home, hottest first. A person who asked about 3 homes shows under each,
// with the other homes named, so "Not a fit" here only closes this home's request.
function byHome(open: Req[]) {
  const people = new Map<string, Req[]>();
  for (const r of open) people.set(r.person, [...(people.get(r.person) ?? []), r]);
  const homes = new Map<string, { key: string; address: string; price: number; leads: Lead[] }>();
  for (const r of open) {
    const key = r.property_id ?? r.property_snapshot.address;
    const g = homes.get(key) ?? { key, address: r.property_snapshot.address, price: r.property_snapshot.price, leads: [] };
    const others = (people.get(r.person) ?? []).filter((x) => x.id !== r.id);
    g.leads.push({ key: r.id, name: r.full_name, phone: r.phone, email: r.email ?? others.find((x) => x.email)?.email ?? null, reqs: [r], heat: r.heat, score: r.score, tags: r.tags, oldest: r.created_at, newest: r.created_at, called: r.status === "contacted", also: others.map((x) => x.property_snapshot.address) });
    homes.set(key, g);
  }
  const rank = { hot: 0, warm: 1, cold: 2 };
  const out = [...homes.values()];
  for (const g of out) g.leads.sort((a, b) => b.score - a.score || a.oldest.localeCompare(b.oldest));
  // Homes with the most hot leads first, then the most leads.
  return out.sort((a, b) => b.leads.filter((l) => l.heat === "hot").length - a.leads.filter((l) => l.heat === "hot").length || b.leads.length - a.leads.length || a.address.localeCompare(b.address))
    .map((g) => ({ ...g, leads: g.leads.sort((a, b) => rank[a.heat] - rank[b.heat] || b.score - a.score) }));
}

function LeadCard({ l, home, busy, focus, onBook, onCalled, onNotFit }: { l: Lead; home?: boolean; busy: boolean; focus: boolean; onBook: (r: Req) => void; onCalled: () => void; onNotFit: () => void }) {
  const [open, setOpen] = useState(false);
  const best = l.reqs[0];
  const details = describeAnswers(best.answers ?? {}).filter((x) => x.id !== "income" && x.id !== "credit");
  return (
    <div style={{ background: C.surface, borderRadius: 14, padding: 16, boxShadow: focus ? `0 0 0 2px ${C.navy}` : "0 1px 2px rgba(31,47,58,.06), 0 0 0 1px rgba(31,47,58,.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: C.navy }}>{l.name}</div>
          <div style={{ fontSize: 13, color: C.muted }}>Sent {ago(l.newest)}{l.reqs.length > 1 ? ` · ${l.reqs.length} homes` : ""}</div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {l.called && <Badge tone="blue">Called</Badge>}
          {home && <Badge tone={l.heat === "hot" ? "green" : l.heat === "warm" ? "amber" : "grey"}>{HEAT[l.heat].label}</Badge>}
        </div>
      </div>

      {home && !!l.also?.length && <div style={{ fontSize: 13, color: C.muted, marginTop: 6 }}>Also asked about {l.also.join(", ")}</div>}
      {!home && <div style={{ marginTop: 10, display: "grid", gap: 4 }}>
        {l.reqs.map((r) => (
          <div key={r.id} style={{ fontSize: 14, color: C.text, display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.property_snapshot.address}</span>
            <span style={{ color: C.muted, whiteSpace: "nowrap" }}>{money(r.property_snapshot.price)}</span>
          </div>
        ))}
      </div>}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
        {l.tags.map((t) => (
          <span key={t.text} style={{ fontSize: 13, fontWeight: 600, borderRadius: 999, padding: "3px 10px", background: t.good ? C.greenBg : C.amberBg, color: t.good ? C.green : C.amber }}>{t.text}</span>
        ))}
      </div>

      <div style={{ fontSize: 13, color: C.muted, marginTop: 8 }}>
        Move-in {shortDate(best.move_in_date)} · {best.occupants} {best.occupants === 1 ? "person" : "people"} · {incomeLabel(best.income_range)}/mo · credit {creditLabel(best.credit_range)}
      </div>

      <button type="button" onClick={() => setOpen(!open)} style={{ marginTop: 6, background: "none", border: 0, padding: 0, color: C.navy, fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>
        {open ? "Hide details" : "Details"}
      </button>
      {open && (
        <div style={{ marginTop: 6 }}>
          {best.review_reason && <div style={{ fontSize: 13, color: C.text, background: C.greyBg, borderRadius: 10, padding: "8px 12px", marginBottom: 6 }}>{best.review_reason}</div>}
          {details.map((x) => (
            <div key={x.id} style={{ display: "flex", gap: 10, justifyContent: "space-between", padding: "5px 0", borderBottom: `1px solid ${C.border}`, fontSize: 13 }}>
              <span style={{ color: C.muted }}>{x.question}</span>
              <span style={{ color: C.navy, fontWeight: 600, textAlign: "right" }}>{x.answer}</span>
            </div>
          ))}
          {l.email && <div style={{ fontSize: 13, color: C.muted, marginTop: 6 }}>{l.email}</div>}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <Button size="sm" href={`tel:${l.phone}`}>Call</Button>
        <Button size="sm" href={`sms:${l.phone}`}>Text</Button>
        <Button size="sm" variant="primary" disabled={busy || !best.property_id} onClick={() => onBook(best)}>Book viewing</Button>
        {!l.called && <Button size="sm" variant="ghost" disabled={busy} onClick={onCalled}>Mark called</Button>}
        <Button size="sm" variant="ghost" disabled={busy} onClick={onNotFit}>Not a fit</Button>
      </div>
    </div>
  );
}

const isFuture = (iso: string) => new Date(iso).getTime() > Date.now();
const fWhen = (iso: string) => new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).replace(/\./g, "");

// Compact card: the essentials up top, the full answers one tap away.
function RequestCard({ r, busy, onStatus, onBook, onApply }: { r: Req; busy: boolean; onStatus: (s: Status) => void; onBook: () => void; onApply: () => void }) {
  const [open, setOpen] = useState(false);
  const h = r.property_snapshot;
  const details = describeAnswers(r.answers ?? {}).filter((x) => x.id !== "income" && x.id !== "credit");
  const upcoming = r.showing && isFuture(r.showing.starts_at);
  return (
    <Card padding={16}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: C.navy }}>{r.full_name}</div>
          <div style={{ fontSize: 14, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            <a href={`tel:${r.phone}`} style={{ color: C.navy, fontWeight: 600 }}>{r.phone}</a>
            {r.email && <> · <a href={`mailto:${r.email}`} style={{ color: C.muted }}>{r.email}</a></>}
          </div>
          <div style={{ fontSize: 13, color: C.faint }}>Sent {ago(r.created_at)}{r.rentmatch_opt_in ? " · RentMatch" : ""}</div>
        </div>
      </div>

      {r.showing && (
        <div style={{ marginTop: 10, borderRadius: 10, padding: "8px 12px", background: upcoming ? C.navy : C.greyBg, color: upcoming ? "#fff" : C.navy, fontSize: 14 }}>
          <b>{fWhen(r.showing.starts_at)}</b> · {r.showing.specialist ? `with ${r.showing.specialist}` : "no specialist yet"}
          {!upcoming && <span style={{ color: C.muted }}> · {r.showing.status.replace(/_/g, " ")}</span>}
        </div>
      )}
      {!r.showing && r.status === "viewing_booked" && <div style={{ marginTop: 10, fontSize: 13, color: C.amber }}>Marked booked, but not on the showing calendar. Use Book viewing to add it.</div>}

      {r.staff_note && (r.status === "closed" || r.status === "not_a_fit") && <div style={{ marginTop: 10, fontSize: 13, color: C.muted }}>{r.staff_note}</div>}
      {r.review_reason && r.status === "new" && (
        <div style={{ marginTop: 10, fontSize: 14, color: C.text, background: C.greyBg, borderRadius: 10, padding: "8px 12px", display: "-webkit-box", WebkitLineClamp: open ? undefined : 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.review_reason}</div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10, fontSize: 13 }}>
        <Chip>{h.address} · {money(h.price)}</Chip>
        <Chip>Move-in {shortDate(r.move_in_date)}</Chip>
        <Chip>{r.occupants} {r.occupants === 1 ? "person" : "people"}</Chip>
        <Chip>{incomeLabel(r.income_range)}/mo</Chip>
        <Chip>Credit {creditLabel(r.credit_range)}</Chip>
      </div>

      {details.length > 0 && (
        <button type="button" onClick={() => setOpen(!open)} style={{ marginTop: 8, background: "none", border: 0, padding: 0, color: C.navy, fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>
          {open ? "Hide answers" : `Answers (${details.length})`}
        </button>
      )}
      {open && (
        <div style={{ marginTop: 6, borderTop: `1px solid ${C.border}` }}>
          {details.map((x) => (
            <div key={x.id} style={{ display: "flex", gap: 10, justifyContent: "space-between", padding: "6px 0", borderBottom: `1px solid ${C.border}`, fontSize: 13 }}>
              <span style={{ color: C.muted }}>{x.question}</span>
              <span style={{ color: C.navy, fontWeight: 600, textAlign: "right" }}>{x.answer}</span>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        {r.status !== "not_a_fit" && r.status !== "closed" && <Button size="sm" variant={r.status === "viewing_booked" && r.showing ? undefined : "primary"} disabled={busy || !r.property_id} onClick={onBook}>{r.showing ? "Book another time" : "Book viewing"}</Button>}
        {r.status !== "not_a_fit" && r.email && <Button size="sm" variant={r.status === "viewing_booked" ? "primary" : undefined} disabled={busy} onClick={onApply}>Send application</Button>}
        {r.status === "new" && <Button size="sm" disabled={busy} onClick={() => onStatus("contacted")}>Contacted</Button>}
        {r.status !== "not_a_fit" && r.status !== "closed" && <Button size="sm" variant="ghost" disabled={busy} onClick={() => onStatus(r.status === "viewing_booked" ? "closed" : "not_a_fit")}>{r.status === "viewing_booked" ? "Done" : "Not a fit"}</Button>}
        {(r.status === "not_a_fit" || r.status === "closed") && <Button size="sm" variant="ghost" disabled={busy} onClick={() => onStatus("new")}>Move back to To call</Button>}
      </div>
    </Card>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span style={{ background: C.greyBg, borderRadius: 999, padding: "4px 10px", color: C.navy, fontWeight: 600 }}>{children}</span>;
}
