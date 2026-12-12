"use client";

// Landlords: one folder per owner. Each home has a checklist that ticks itself
// (analysis → agreement → dashboard → photos → listed → weekly updates →
// applicants → move-in). Where a step needs you, there's a button.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Page, PageHeader, Button, Loading, ErrorNote, SuccessNote, EmptyState, C, inputStyle } from "@/components/admin/kit";
import type { Landlord, Home, Step } from "@/lib/landlords";

const NO_OWNER = "__no_owner__";
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-CA", { month: "short", day: "numeric" }) : "");

export default function LandlordsPage() {
  const [data, setData] = useState<{ landlords: Landlord[]; unowned: Home[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const load = useCallback(() => {
    fetch("/api/admin/landlords").then(async (r) => {
      if (!r.ok) throw new Error(r.status === 401 ? "You've been signed out. Sign in again." : "Couldn't load landlords.");
      setData(await r.json());
    }).catch((e) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(body: Record<string, unknown>, done: string) {
    setError(null); setNotice(null);
    const res = await fetch("/api/admin/landlords", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { setError(d.error ?? "That didn't work. Try again."); return false; }
    const w = typeof d.welcome === "string" && d.welcome.startsWith("failed") ? ` The link email didn't send: ${d.welcome.slice(8)}` : "";
    setNotice(done + w);
    load();
    return true;
  }

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data?.landlords ?? []).filter((l) => !t || `${l.name} ${l.email ?? ""} ${l.homes.map((h) => h.address).join(" ")}`.toLowerCase().includes(t));
  }, [data, q]);
  const current = sel === NO_OWNER ? null : list.find((l) => l.key === sel) ?? (sel ? null : list[0] ?? null);
  const showUnowned = sel === NO_OWNER;

  return (
    <Page width={1320}>
      <style>{`
        .ll-wrap { display: grid; grid-template-columns: minmax(280px, 340px) minmax(0, 1fr); gap: 20px; align-items: start; }
        .ll-detail { position: sticky; top: 76px; }
        .ll-back { display: none; }
        @media (max-width: 899px) {
          .ll-wrap { grid-template-columns: 1fr; }
          .ll-detail { position: static; display: none; }
          .ll-wrap.open .ll-detail { display: block; }
          .ll-wrap.open .ll-list { display: none; }
          .ll-back { display: inline-flex; }
        }
      `}</style>
      <PageHeader title="Landlords" subtitle="One folder per owner. Each home's checklist ticks itself as things happen."
        actions={<div style={{ display: "flex", gap: 8 }}><Button href="/admin/onboard/new">+ Add a landlord</Button><Button href="/admin/rent-engine" variant="primary">New landlord call</Button></div>} />
      {error && <ErrorNote>{error}</ErrorNote>}
      {notice && <div style={{ marginBottom: 16 }}><SuccessNote>{notice}</SuccessNote></div>}

      {!data ? !error && <Loading /> : (
        <div className={`ll-wrap${open ? " open" : ""}`}>
          <div className="ll-list" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search owners or addresses" style={{ ...inputStyle, borderRadius: 12, marginBottom: 4 }} />
            {list.map((l) => {
              const on = !showUnowned && current?.key === l.key;
              const waiting = l.homes.filter((h) => h.next !== "All done" && h.next !== "Rented").length;
              return (
                <button key={l.key} type="button" onClick={() => { setSel(l.key); setOpen(true); }} style={rowStyle(on)}>
                  <span style={avatar}>{(l.name || "?").slice(0, 1).toUpperCase()}</span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: C.text }}>{l.name}</span>
                    <span style={{ display: "block", fontSize: 13, color: C.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {l.homes.map((h) => h.address).join(" · ")}
                    </span>
                  </span>
                  {waiting > 0 && <span style={{ fontSize: 12, fontWeight: 700, color: C.amber, background: C.amberBg, borderRadius: 10, padding: "3px 8px" }}>{waiting}</span>}
                </button>
              );
            })}
            {data.unowned.length > 0 && (
              <button type="button" onClick={() => { setSel(NO_OWNER); setOpen(true); }} style={{ ...rowStyle(showUnowned), borderStyle: "dashed" }}>
                <span style={{ ...avatar, background: C.bg, color: C.muted }}>?</span>
                <span style={{ flex: 1, textAlign: "left" }}>
                  <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: C.text }}>No owner connected</span>
                  <span style={{ display: "block", fontSize: 13, color: C.muted }}>{data.unowned.length} listing{data.unowned.length === 1 ? "" : "s"}</span>
                </span>
              </button>
            )}
            {list.length === 0 && <EmptyState title="No landlords yet" action={<Button href="/admin/onboard/new" variant="primary">+ Add a landlord</Button>} />}
          </div>

          <div className="ll-detail">
            <button type="button" className="ll-back" onClick={() => setOpen(false)} style={{ background: "none", border: "none", color: C.muted, fontSize: 15, cursor: "pointer", padding: "0 0 10px", fontFamily: "inherit" }}>← All landlords</button>
            {showUnowned ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <p style={{ fontSize: 15, color: C.muted, margin: 0 }}>These live listings aren&apos;t connected to an owner, so nobody gets updates. Add the owner and they get their own dashboard.</p>
                {data.unowned.map((h) => <HomeCard key={h.key} h={h} act={act} connect />)}
              </div>
            ) : current ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ ...card, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
                  <span style={{ ...avatar, width: 52, height: 52, fontSize: 22 }}>{current.name.slice(0, 1).toUpperCase()}</span>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <p style={{ fontSize: 21, fontWeight: 700, color: C.text, margin: 0 }}>{current.name}</p>
                    <p style={{ fontSize: 14, color: C.muted, margin: "2px 0 0" }}>{[current.email, current.phone].filter(Boolean).join(" · ") || "No contact details"}</p>
                  </div>
                  {current.dashboard_url && <Button size="sm" href={current.dashboard_url} target="_blank">Their dashboard ↗</Button>}
                </div>
                {current.homes.map((h) => <HomeCard key={h.key} h={h} act={act} />)}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </Page>
  );
}

function HomeCard({ h, act, connect }: { h: Home; act: (b: Record<string, unknown>, done: string) => Promise<boolean>; connect?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [owner, setOwner] = useState({ name: "", email: "", phone: "", send: true });
  const doneCount = h.steps.filter((s) => s.done).length;

  async function run(action: Step["action"]) {
    if (!action) return;
    const confirmText = action === "create_dashboard" ? `Make ${h.address}'s owner dashboard and email the owner their link?`
      : action === "send_welcome" ? `Email the owner their dashboard link for ${h.address}?`
      : `Email the owner that ${h.address} is live?`;
    if (!confirm(confirmText)) return;
    setBusy(true);
    await act(action === "create_dashboard" ? { action, onboarding_id: h.onboarding_id, property_id: h.property_id, send_welcome: true } : { action, placement_id: h.placement_id },
      action === "create_dashboard" ? "Dashboard made." : action === "send_welcome" ? "Dashboard link sent." : "Owner told the home is live.");
    setBusy(false);
  }

  return (
    <div style={card}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline", flexWrap: "wrap", marginBottom: 14 }}>
        <div>
          <p style={{ fontSize: 18, fontWeight: 700, color: C.text, margin: 0 }}>{h.address}{h.city ? `, ${h.city}` : ""}</p>
          <p style={{ fontSize: 14, color: C.muted, margin: "2px 0 0" }}>{doneCount} of {h.steps.length} done · Next: {h.next}</p>
        </div>
        <span style={{ display: "flex", gap: 14, fontSize: 14 }}>
          {h.listing_url && <a href={h.listing_url} target="_blank" rel="noopener" style={linkStyle}>Listing ↗</a>}
          {h.admin_url && <Link href={h.admin_url} style={linkStyle}>Dashboard settings & updates</Link>}
        </span>
      </div>

      <div style={{ height: 6, borderRadius: 3, background: C.bg, overflow: "hidden", marginBottom: 14 }}>
        <div style={{ width: `${(doneCount / h.steps.length) * 100}%`, height: "100%", background: C.green, borderRadius: 3 }} />
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        {h.steps.map((s, i) => (
          <div key={s.key} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderTop: i ? `1px solid ${C.border}` : "none" }}>
            <span aria-label={s.done ? "Done" : "Not done"} style={{ width: 24, height: 24, borderRadius: 12, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700,
              background: s.done ? C.green : "#FFFFFF", color: "#FFFFFF", border: s.done ? "none" : `2px solid ${C.borderStrong}` }}>{s.done ? "✓" : ""}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 15, fontWeight: s.done ? 500 : 600, color: s.done ? C.text : C.text }}>{s.label}</span>
              {(s.detail || s.date) && <span style={{ display: "block", fontSize: 13, color: s.detail && !s.done ? C.amber : C.muted }}>{[s.detail, s.date ? fmt(s.date) : null].filter(Boolean).join(" · ")}</span>}
            </span>
            {s.action && !connect && (
              <Button size="sm" variant="primary" onClick={() => run(s.action)} disabled={busy}>
                {s.action === "create_dashboard" ? "Make dashboard + send link" : s.action === "send_welcome" ? "Send dashboard link" : "Tell owner it's live"}
              </Button>
            )}
          </div>
        ))}
      </div>

      {connect && h.property_id && (
        <div style={{ marginTop: 14, padding: 16, background: C.bg, borderRadius: 14 }}>
          <p style={{ fontSize: 15, fontWeight: 600, color: C.text, margin: "0 0 10px" }}>Connect the owner</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 8 }}>
            <input value={owner.name} onChange={(e) => setOwner({ ...owner, name: e.target.value })} placeholder="Owner's name" style={{ ...inputStyle, borderRadius: 12, background: "#FFFFFF" }} />
            <input value={owner.email} type="email" onChange={(e) => setOwner({ ...owner, email: e.target.value })} placeholder="Owner's email" style={{ ...inputStyle, borderRadius: 12, background: "#FFFFFF" }} />
            <input value={owner.phone} type="tel" onChange={(e) => setOwner({ ...owner, phone: e.target.value })} placeholder="Phone (optional)" style={{ ...inputStyle, borderRadius: 12, background: "#FFFFFF" }} />
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, color: C.text, margin: "10px 0 12px", cursor: "pointer" }}>
            <input type="checkbox" checked={owner.send} onChange={(e) => setOwner({ ...owner, send: e.target.checked })} style={{ width: 18, height: 18 }} />
            Email them their dashboard link now
          </label>
          <Button variant="primary" disabled={busy || !owner.name.trim() || !owner.email.includes("@")} onClick={async () => {
            setBusy(true);
            await act({ action: "create_dashboard", property_id: h.property_id, name: owner.name, email: owner.email, phone: owner.phone, send_welcome: owner.send }, owner.send ? "Owner connected and their link was sent." : "Owner connected.");
            setBusy(false);
          }}>{busy ? "Saving…" : "Connect owner"}</Button>
        </div>
      )}
    </div>
  );
}

const card: React.CSSProperties = { background: C.surface, border: `1px solid ${C.border}`, borderRadius: 20, padding: 22 };
const avatar: React.CSSProperties = { width: 40, height: 40, borderRadius: 20, background: C.navy, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16, flexShrink: 0 };
const linkStyle: React.CSSProperties = { color: C.navy, fontWeight: 600, textDecoration: "none" };
const rowStyle = (on: boolean): React.CSSProperties => ({
  display: "flex", gap: 12, alignItems: "center", textAlign: "left", width: "100%", padding: 12, borderRadius: 14, cursor: "pointer", fontFamily: "inherit",
  background: on ? "#FFFFFF" : "transparent", border: `1.5px solid ${on ? C.navy : C.border}`, boxShadow: on ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
});
