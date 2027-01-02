"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, Badge, Button, Grid, Stat, SectionTitle, EmptyState, Loading, ErrorNote, SuccessNote, C, money } from "@/components/admin/kit";
import { incomeLabel, creditLabel, type Answers, type PublicHome } from "@/lib/viewing-requests";
import { BookSheet, type DeckReq } from "../viewing-requests/SwipeDeck";
import { api, act, fTime, fDay, cash, STATUS, dayOf } from "./shared";

interface A { id: string; starts_at: string; ends_at: string; status: string; tenant_name: string; acknowledged_at: string | null; agent_id: string | null; properties: { address: string }; agents: { name: string } | null }
interface Req {
  id: string; full_name: string; phone: string; email: string | null; priority: "call_today" | "maybe" | "not_now" | null; status: string;
  property_id: string | null; property_snapshot: PublicHome; created_at: string; reviewed_at: string | null; review_reason: string | null;
  move_in_date: string; occupants: number; income_range: string; credit_range: string; answers: Answers | null; homeGone: boolean;
}
interface FollowUp { id: string; starts_at: string; tenant_name: string; tenant_email: string | null; properties: { address: string } | null; agents: { name: string } | null; fo_checklists: { outcome: string | null; interest: string | null }[] | { outcome: string | null; interest: string | null } | null }
interface Data {
  upcoming: A[];
  exceptions: { overdue: A[]; unacked: A[]; unassigned: A[]; failedMessages: { id: string; template: string; recipient: string; error: string | null; created_at: string; appointment_id: string | null }[] };
  awaiting: Req[];
  followUps: FollowUp[];
  funnel: { booked: number; attended: number; noShow: number; leases: number };
  pendingPay: number;
  specialists: { active: number; invited: number };
}

const PRI: Record<string, { label: string; tone: "green" | "amber" | "grey" }> = {
  call_today: { label: "Strong", tone: "green" }, maybe: { label: "Maybe", tone: "amber" }, not_now: { label: "Not now", tone: "grey" },
};
const ORDER = ["call_today", null, "maybe", "not_now"];
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
const waited = (iso: string) => { const d = daysSince(iso); return d === 0 ? "Today" : d === 1 ? "1 day" : `${d} days`; };
const first = (n: string) => n.trim().split(/\s+/)[0] ?? n;
const smsBody = (r: Req) => `Hi ${first(r.full_name)}, this is Ebin from Prospera Properties about ${r.property_snapshot?.address}. Thanks for your viewing request. What days and times work for you to see it?`;

export default function Overview({ onOpen, onTab }: { onOpen: (id: string) => void; onTab: (t: string) => void }) {
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [booking, setBooking] = useState<Req | null>(null);
  const [showGone, setShowGone] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const load = () => api<Data>("overview").then(setD).catch((e) => setError(e.message));
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, []);

  async function setStatus(ids: string[], status: string, done: string) {
    setHidden((h) => [...h, ...ids]); setError(null); setNotice(null);
    const res = await Promise.all(ids.map((id) => fetch(`/api/admin/viewing-requests/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) })));
    if (res.some((r) => !r.ok)) { setHidden((h) => h.filter((x) => !ids.includes(x))); setError("That didn't save. Try again."); return; }
    setNotice(done); load();
  }

  // Tapping Call or Text marks them contacted quietly; they stay on the list until booked or closed.
  function markContacted(id: string) {
    fetch(`/api/admin/viewing-requests/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "contacted" }) })
      .then(() => setD((x) => x && { ...x, awaiting: x.awaiting.map((r) => r.id === id ? { ...r, status: "contacted" } : r) }));
  }

  async function sendApp(f: FollowUp) {
    setBusy(f.id); setError(null); setNotice(null);
    const r = await act({ action: "send_application", appointment: f.id });
    setBusy(null);
    if (!r.ok) { setError(String(r.data.error ?? "Couldn't send it.")); return; }
    setNotice(`Application link emailed to ${f.tenant_name}.`); load();
  }

  if (error && !d) return <ErrorNote>{error}</ErrorNote>;
  if (!d) return <Loading />;

  const ex = d.exceptions;
  const exCount = ex.overdue.length + ex.unacked.length + ex.unassigned.length + ex.failedMessages.length;
  const today = dayOf(new Date().toISOString());
  const todays = d.upcoming.filter((a) => dayOf(a.starts_at) === today);
  const later = d.upcoming.filter((a) => dayOf(a.starts_at) !== today);
  const live = d.awaiting.filter((r) => !hidden.includes(r.id));
  const toCall = live.filter((r) => !r.homeGone)
    .sort((a, b) => ORDER.indexOf(a.priority) - ORDER.indexOf(b.priority) || b.created_at.localeCompare(a.created_at));
  const gone = live.filter((r) => r.homeGone);
  const slow = toCall.filter((r) => daysSince(r.created_at) >= 2).length;

  return (
    <div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {notice && <div style={{ marginBottom: 16 }}><SuccessNote>{notice}</SuccessNote></div>}

      {d.specialists.active === 0 && (
        <Card style={{ marginBottom: 20 }}>
          <div style={{ fontWeight: 700, color: C.navy, fontSize: 17 }}>Before you can book</div>
          <div style={{ marginTop: 6, color: C.text, fontSize: 15 }}>
            <button onClick={() => onTab("team")} style={{ border: 0, background: "none", padding: 0, color: C.burgundy, fontWeight: 600, cursor: "pointer", fontSize: 15 }}>Add a specialist</button> (you can add yourself) and the hours they&apos;re free. Then open times show up when you book.
          </div>
          {d.specialists.invited > 0 && <div style={{ marginTop: 8, fontSize: 14, color: C.muted }}>{d.specialists.invited} invited, waiting for them to set up.</div>}
        </Card>
      )}

      <Grid min={170}>
        <Stat label="To call" value={toCall.length} hint={slow ? `${slow} waiting 2+ days` : toCall.length ? "all fresh" : "all caught up"} tone={slow ? "alert" : undefined} />
        <Stat label="Showings today" value={todays.length} hint={`${d.upcoming.length} in the next 7 days`} />
        <Stat label="Follow up" value={d.followUps.length} hint="shown, no application yet" tone={d.followUps.length ? "alert" : undefined} />
        <Stat label="Needs you" value={exCount} hint={exCount ? "see below" : "all clear"} tone={exCount ? "alert" : undefined} />
        <Stat label="Pay to approve" value={cash(d.pendingPay)} hint="pending" />
      </Grid>

      {exCount > 0 && (
        <>
          <SectionTitle>Needs you</SectionTitle>
          <Card padding={0}>
            {[
              ...ex.unassigned.map((a) => ({ a, tone: "red" as const, what: "No specialist. Reassign or reschedule." })),
              ...ex.overdue.map((a) => ({ a, tone: "red" as const, what: "Finished but no report yet." })),
              ...ex.unacked.map((a) => ({ a, tone: "amber" as const, what: `${a.agents?.name ?? "Specialist"} hasn't tapped Got it.` })),
            ].map(({ a, tone, what }, i) => (
              <button key={`${a.id}-${i}`} onClick={() => onOpen(a.id)} style={rowBtn}>
                <Badge tone={tone}>{tone === "red" ? "Act now" : "Check"}</Badge>
                <span style={{ fontWeight: 600, color: C.navy }}>{fDay(a.starts_at)} {fTime(a.starts_at)} · {a.properties.address}</span>
                <span style={{ color: C.muted, fontSize: 14 }}>{what}</span>
              </button>
            ))}
            {ex.failedMessages.map((m) => (
              <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 20px", borderBottom: `1px solid ${C.border}` }}>
                <Badge tone="red">Email failed</Badge>
                <span style={{ fontWeight: 600, color: C.navy }}>{m.template.replace(/_/g, " ")} to {m.recipient}</span>
                <span style={{ color: C.muted, fontSize: 14 }}>{m.error}</span>
                {m.appointment_id && <Button size="sm" onClick={() => onOpen(m.appointment_id!)}>Open</Button>}
              </div>
            ))}
          </Card>
        </>
      )}

      <SectionTitle right={<Link href="/admin/viewing-requests" style={{ fontSize: 14, color: C.navy, fontWeight: 600 }}>All requests →</Link>}>Call these people</SectionTitle>
      {toCall.length === 0 ? <EmptyState title="No one waiting for a call" body="New viewing requests show up here as soon as someone sends the form." /> : (
        <div style={{ display: "grid", gap: 10 }}>
          {toCall.map((r) => (
            <CallRow key={r.id} r={r}
              onBook={() => setBooking(r)}
              onNotFit={() => setStatus([r.id], "not_a_fit", `${r.full_name} moved to Closed. Nobody was contacted.`)}
              onCalled={() => markContacted(r.id)} />
          ))}
        </div>
      )}
      {gone.length > 0 && (
        <Card style={{ marginTop: 10 }} padding={16}>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ flex: 1, fontSize: 15, color: C.text }}><b style={{ color: C.navy }}>{gone.length}</b> waiting for homes that are already rented.</span>
            <Button size="sm" variant="ghost" onClick={() => setShowGone(!showGone)}>{showGone ? "Hide" : "See them"}</Button>
            <Button size="sm" onClick={() => setStatus(gone.map((r) => r.id), "closed", `Closed ${gone.length} request${gone.length === 1 ? "" : "s"} for rented homes.`)}>Close all</Button>
          </div>
          {showGone && <div style={{ marginTop: 10, fontSize: 14, color: C.muted }}>{gone.map((r) => `${r.full_name} · ${r.property_snapshot?.address}`).join(" · ")}</div>}
        </Card>
      )}

      <SectionTitle right={<Button size="sm" variant="ghost" onClick={() => onTab("calendar")}>Open calendar →</Button>}>Coming up</SectionTitle>
      {d.upcoming.length === 0 ? <EmptyState title="Nothing booked in the next 7 days" body="Book someone from the list above." /> : (
        <Card padding={0}>
          {[...todays, ...later].map((a) => {
            const isToday = dayOf(a.starts_at) === today;
            return (
              <button key={a.id} onClick={() => onOpen(a.id)} style={{ ...rowBtn, display: "grid", gridTemplateColumns: "110px 1fr auto", background: isToday ? C.greyBg : undefined }}>
                <span>
                  <span style={{ display: "block", fontSize: 13, color: C.muted }}>{isToday ? "Today" : fDay(a.starts_at)}</span>
                  <span style={{ display: "block", fontSize: 17, fontWeight: 700, color: C.navy }}>{fTime(a.starts_at)}</span>
                </span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 600, color: C.navy }}>{a.properties.address}</span>
                  <span style={{ display: "block", fontSize: 14, color: C.muted }}>{a.tenant_name} · {a.agents?.name ?? "no specialist"}</span>
                </span>
                <Badge tone={STATUS[a.status]?.tone}>{STATUS[a.status]?.label}</Badge>
              </button>
            );
          })}
        </Card>
      )}

      {d.followUps.length > 0 && (
        <>
          <SectionTitle>After the showing</SectionTitle>
          <Card padding={0}>
            {d.followUps.map((f) => {
              const cl = Array.isArray(f.fo_checklists) ? f.fo_checklists[0] : f.fo_checklists;
              return (
                <div key={f.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 20px", borderBottom: `1px solid ${C.border}`, flexWrap: "wrap" }}>
                  <button onClick={() => onOpen(f.id)} style={{ all: "unset", cursor: "pointer", flex: 1, minWidth: 220 }}>
                    <span style={{ display: "block", fontWeight: 600, color: C.navy }}>{f.tenant_name} · {f.properties?.address}</span>
                    <span style={{ display: "block", fontSize: 14, color: C.muted }}>
                      Shown {fDay(f.starts_at)}{f.agents?.name ? ` by ${f.agents.name}` : ""}{cl?.interest ? ` · interest: ${cl.interest.replace(/_/g, " ")}` : ""}
                    </span>
                  </button>
                  {f.tenant_email
                    ? <Button size="sm" variant="primary" disabled={busy === f.id} onClick={() => sendApp(f)}>{busy === f.id ? "Sending…" : "Send application"}</Button>
                    : <span style={{ fontSize: 13, color: C.faint }}>No email. Ask for one.</span>}
                </div>
              );
            })}
          </Card>
        </>
      )}

      <SectionTitle>Last 30 days</SectionTitle>
      <Card>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
          {[["Booked", d.funnel.booked], ["Showed up", d.funnel.attended], ["No-shows", d.funnel.noShow], ["Leases signed", d.funnel.leases]].map(([k, v], i) => (
            <div key={k as string} style={{ textAlign: "center", padding: "6px 0", borderLeft: i ? `1px solid ${C.border}` : 0 }}>
              <div style={{ fontSize: 28, fontWeight: 700, color: C.navy, fontVariantNumeric: "tabular-nums" }}>{v}</div>
              <div style={{ fontSize: 13, color: C.muted }}>{k}</div>
            </div>
          ))}
        </div>
      </Card>

      {booking && (
        <BookSheet r={booking as unknown as DeckReq} onClose={() => setBooking(null)}
          onBooked={(text) => { setBooking(null); setNotice(`${text} Reminders go out 24 hours and 2 hours before.`); load(); }} />
      )}
    </div>
  );
}

const rowBtn: React.CSSProperties = { all: "unset", boxSizing: "border-box", cursor: "pointer", display: "flex", alignItems: "center", gap: 14, padding: "14px 20px", borderBottom: `1px solid ${C.border}`, width: "100%" };

function CallRow({ r, onBook, onNotFit, onCalled }: { r: Req; onBook: () => void; onNotFit: () => void; onCalled: () => void }) {
  const p = r.priority ? PRI[r.priority] : null;
  const days = daysSince(r.created_at);
  const stale = r.reviewed_at && daysSince(r.reviewed_at) >= 7;
  const moveIn = r.move_in_date <= dayOf(new Date().toISOString()) ? "ASAP" : fDay(`${r.move_in_date}T12:00:00`);
  return (
    <Card padding={16}>
      <div style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {p ? <Badge tone={p.tone}>{p.label}</Badge> : <Badge tone="blue">New</Badge>}
            {r.status === "contacted" && <Badge>Contacted</Badge>}
            <span style={{ fontSize: 17, fontWeight: 700, color: C.navy }}>{r.full_name}</span>
            <span style={{ fontSize: 13, color: days >= 2 ? C.amber : C.faint, fontWeight: days >= 2 ? 600 : 400 }}>Waiting {waited(r.created_at).toLowerCase()}</span>
          </div>
          <div style={{ fontSize: 14, color: C.muted, marginTop: 4 }}>
            {r.property_snapshot?.address} · {money(r.property_snapshot?.price ?? 0)} · move-in {moveIn} · {r.occupants} {r.occupants === 1 ? "person" : "people"} · {incomeLabel(r.income_range)}/mo · credit {creditLabel(r.credit_range)}
          </div>
          {r.review_reason && (
            <div style={{ fontSize: 14, color: C.text, marginTop: 6 }}>
              {r.review_reason}
              {stale && <span style={{ color: C.faint }}> (sorted {fDay(r.reviewed_at!)}, so dates in this may be out of date)</span>}
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <a href={`tel:${r.phone}`} onClick={r.status === "new" ? onCalled : undefined} style={pill}>Call</a>
          <a href={`sms:${r.phone}?&body=${encodeURIComponent(smsBody(r))}`} onClick={r.status === "new" ? onCalled : undefined} style={pill}>Text</a>
          <Button size="sm" variant="primary" disabled={!r.property_id} onClick={onBook}>Book a time</Button>
          <Button size="sm" variant="ghost" onClick={onNotFit}>Not a fit</Button>
        </div>
      </div>
    </Card>
  );
}

const pill: React.CSSProperties = { display: "inline-flex", alignItems: "center", minHeight: 36, padding: "0 14px", borderRadius: 8, border: `1px solid ${C.borderStrong}`, background: "#fff", color: C.navy, fontWeight: 600, fontSize: 14, textDecoration: "none" };
