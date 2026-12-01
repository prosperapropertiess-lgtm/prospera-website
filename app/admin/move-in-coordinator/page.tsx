"use client";
import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const BG = "#F7F5F2";
const SURFACE = "#FFFFFF";
const BORDER = "#D8D2C8";
const TEXT = "#222222";
const TEXT_SEC = "#666666";
const TEXT_MUT = "#999999";
const ACCENT = "#8B2030";
const NAVY = "#1F2F3A";
const GREEN = "#2D7A4F";
const AMBER = "#B45309";

interface SessionRow {
  id: string; campaign_id: string; status: "draft" | "awaiting_signatures" | "completed";
  report_version: number; move_in_date: string | null; inspector_name: string | null; updated_at: string;
  campaign: { id: string; owner_name: string | null; property: { address: string | null; title: string | null; name: string | null } | null } | null;
  application: { legal_name: string | null; email: string | null } | null;
}
interface CampaignRow {
  id: string; owner_name: string | null; stage: string;
  property: { address: string | null; title: string | null; name: string | null } | null;
}

const STATUS_META: Record<SessionRow["status"], { label: string; bg: string; text: string }> = {
  draft: { label: "Draft", bg: "#FEF3C7", text: "#92400E" },
  awaiting_signatures: { label: "Awaiting Signatures", bg: "#DBEAFE", text: "#1E40AF" },
  completed: { label: "Completed", bg: "#D1FAE5", text: "#065F46" },
};

function addressOf(p: { address: string | null; title: string | null; name: string | null } | null | undefined) {
  return p?.address || p?.title || p?.name || "Unknown property";
}

export default function MoveInCoordinatorDashboard() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [notStarted, setNotStarted] = useState<CampaignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | SessionRow["status"]>("all");
  const [showStartFresh, setShowStartFresh] = useState(false);

  useEffect(() => {
    fetch("/api/admin/move-in-coordinator")
      .then((r) => r.json())
      .then((d) => { setSessions(d.sessions ?? []); setNotStarted(d.notStarted ?? []); })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (filter !== "all" && s.status !== filter) return false;
      if (!q) return true;
      const haystack = `${addressOf(s.campaign?.property)} ${s.application?.legal_name ?? ""} ${s.campaign?.owner_name ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [sessions, query, filter]);

  const notStartedFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notStarted;
    return notStarted.filter((c) => addressOf(c.property).toLowerCase().includes(q));
  }, [notStarted, query]);

  async function deleteDraft(s: SessionRow) {
    if (!confirm(`Delete the draft move-in for ${addressOf(s.campaign?.property)}? Its rooms, notes and photos go too. This can't be undone.`)) return;
    const res = await fetch(`/api/admin/move-in-coordinator?id=${s.id}`, { method: "DELETE" });
    if (!res.ok) { alert((await res.json().catch(() => ({}))).error || "Couldn't delete it. Try again."); return; }
    setSessions((prev) => prev.filter((x) => x.id !== s.id));
    // The home goes back to "Start a new move-in".
    fetch("/api/admin/move-in-coordinator").then((r) => r.json()).then((d) => setNotStarted(d.notStarted ?? [])).catch(() => {});
  }

  const counts = {
    draft: sessions.filter((s) => s.status === "draft").length,
    awaiting_signatures: sessions.filter((s) => s.status === "awaiting_signatures").length,
    completed: sessions.filter((s) => s.status === "completed").length,
  };

  return (
    <div style={{ backgroundColor: BG, minHeight: "100vh", fontFamily: "var(--font-poppins, sans-serif)" }}>
      <div style={{ maxWidth: 1240, margin: "0 auto", padding: "40px 32px 80px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 700, color: NAVY, letterSpacing: "-0.02em", margin: "0 0 6px" }}>Move-ins</h1>
            <p style={{ fontSize: 17, color: TEXT_SEC, margin: "0 0 28px" }}>Room-by-room inspections, signatures, and handover documents — search, resume, or start a new one.</p>
          </div>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <Link href="/admin/move-in-coordinator/settings" style={{ fontSize: 16, color: TEXT_SEC, textDecoration: "none", whiteSpace: "nowrap" }}>⚙ Review Settings</Link>
            <button onClick={() => setShowStartFresh((s) => !s)} style={{ backgroundColor: ACCENT, color: "#FFFFFF", fontSize: 16, fontWeight: 700, padding: "14px 22px", minHeight: 48, borderRadius: 12, border: "none", cursor: "pointer", whiteSpace: "nowrap" }}>
              + Start a move-in
            </button>
          </div>
        </div>

        {showStartFresh && <StartFreshPanel onClose={() => setShowStartFresh(false)} />}

        <input
          value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by property or tenant name…"
          style={{ width: "100%", boxSizing: "border-box", fontSize: 17, padding: "16px 18px", borderRadius: 12, border: `1px solid ${BORDER}`, backgroundColor: SURFACE, marginBottom: 18 }}
        />

        <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
          {([
            ["all", `All (${sessions.length})`],
            ["draft", `Draft (${counts.draft})`],
            ["awaiting_signatures", `Awaiting Signatures (${counts.awaiting_signatures})`],
            ["completed", `Completed (${counts.completed})`],
          ] as [typeof filter, string][]).map(([value, label]) => (
            <button key={value} onClick={() => setFilter(value)} style={{
              padding: "12px 20px", minHeight: 48, borderRadius: 24, border: `1.5px solid ${filter === value ? NAVY : BORDER}`,
              backgroundColor: filter === value ? NAVY : SURFACE, color: filter === value ? "#FFFFFF" : TEXT_SEC,
              fontSize: 16, fontWeight: 700, cursor: "pointer",
            }}>
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <p style={{ color: TEXT_MUT }}>Loading…</p>
        ) : (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 36 }}>
              {filtered.length === 0 && <EmptyNote text={query || filter !== "all" ? "No move-ins match." : "No move-ins started yet — pick a campaign below to begin."} />}
              {filtered.map((s) => {
                const meta = STATUS_META[s.status];
                return (
                  <div key={s.id} style={{ display: "flex", alignItems: "stretch", gap: 8 }}>
                  <Link href={`/admin/move-in-coordinator/${s.campaign_id}`} style={{ textDecoration: "none", flex: 1, minWidth: 0 }}>
                    <div style={{ backgroundColor: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "20px 24px", minHeight: 76, height: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                      <div>
                        <p style={{ fontSize: 18, fontWeight: 700, color: TEXT, margin: "0 0 4px" }}>{addressOf(s.campaign?.property)}</p>
                        <p style={{ fontSize: 15, color: TEXT_MUT, margin: 0 }}>
                          {s.application?.legal_name || "No tenant on file"} · Owner: {s.campaign?.owner_name || "—"}
                          {s.move_in_date ? ` · Move-in ${s.move_in_date}` : ""}
                        </p>
                      </div>
                      <span style={{ backgroundColor: meta.bg, color: meta.text, fontSize: 15, fontWeight: 700, padding: "8px 14px", borderRadius: 20, whiteSpace: "nowrap" }}>{meta.label}</span>
                    </div>
                  </Link>
                  {s.status === "draft" && (
                    <button onClick={() => deleteDraft(s)} aria-label={`Delete draft for ${addressOf(s.campaign?.property)}`}
                      style={{ backgroundColor: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "0 18px", minWidth: 88, color: TEXT_SEC, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                      Delete
                    </button>
                  )}
                  </div>
                );
              })}
            </div>

            {filter === "all" && !query && (
              <>
                <h2 style={{ fontSize: 20, fontWeight: 700, color: TEXT, margin: "0 0 12px" }}>Start a New Move-In</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {notStartedFiltered.length === 0 && <EmptyNote text="No campaigns at lease-pending/signed/move-in stage without a move-in started." />}
                  {notStartedFiltered.map((c) => (
                    <Link key={c.id} href={`/admin/move-in-coordinator/${c.id}`} style={{ textDecoration: "none" }}>
                      <div style={{ backgroundColor: SURFACE, border: `1px dashed ${BORDER}`, borderRadius: 14, padding: "20px 24px", minHeight: 76, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                        <div>
                          <p style={{ fontSize: 18, fontWeight: 700, color: TEXT, margin: "0 0 4px" }}>{addressOf(c.property)}</p>
                          <p style={{ fontSize: 15, color: TEXT_MUT, margin: 0 }}>Owner: {c.owner_name || "—"} · Stage: {c.stage.replace(/_/g, " ").toLowerCase()}</p>
                        </div>
                        <span style={{ fontSize: 16, fontWeight: 700, color: ACCENT }}>Start →</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function EmptyNote({ text }: { text: string }) {
  return (
    <div style={{ backgroundColor: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 14, padding: 24, textAlign: "center" }}>
      <p style={{ color: TEXT_MUT, fontSize: 16, margin: 0 }}>{text}</p>
    </div>
  );
}

const freshInputStyle: React.CSSProperties = { fontSize: 17, padding: "14px 16px", borderRadius: 9, border: `1px solid ${BORDER}`, backgroundColor: BG, color: TEXT, fontFamily: "inherit", width: "100%", boxSizing: "border-box" };

interface PickHome {
  id: string; address: string | null; city: string | null; image: string | null;
  owner_name: string | null; owner_email: string | null;
  tenant_name: string | null; tenant_email: string | null; move_in_date: string | null;
  open_move_in: string | null;
}

// Start a move-in: pick the home (it's already in the system), then check the
// details we filled in from its approved application. Typing an address in is
// only for a home that isn't in the system yet.
function StartFreshPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [homes, setHomes] = useState<PickHome[] | null>(null);
  const [find, setFind] = useState("");
  const [picked, setPicked] = useState<PickHome | null>(null);
  const [manual, setManual] = useState(false);
  const [address, setAddress] = useState("");
  const [unit, setUnit] = useState("");
  const [city, setCity] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [tenants, setTenants] = useState([{ name: "", email: "" }]);
  const [moveInDate, setMoveInDate] = useState(new Date().toISOString().split("T")[0]);
  const [inspectorName, setInspectorName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/move-in-coordinator/properties").then((r) => r.json()).then((d) => setHomes(d.properties ?? [])).catch(() => setHomes([]));
  }, []);

  function pick(h: PickHome) {
    if (h.open_move_in) { router.push(`/admin/move-in-coordinator/${h.open_move_in}`); return; }
    setPicked(h);
    setOwnerName(h.owner_name ?? "");
    setOwnerEmail(h.owner_email ?? "");
    setTenants([{ name: h.tenant_name ?? "", email: h.tenant_email ?? "" }]);
    if (h.move_in_date) setMoveInDate(h.move_in_date.slice(0, 10));
  }

  async function submit() {
    setError("");
    if (!picked && !address.trim()) return setError("Property address is required.");
    if (!tenants.some((t) => t.name.trim())) return setError("At least one tenant name is required.");
    setSaving(true);
    const res = await fetch("/api/admin/move-in-coordinator/start-fresh", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId: picked?.id, propertyAddress: address, unitNumber: unit, city, ownerName, ownerEmail, tenants, moveInDate, inspectorName }),
    });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(body.error || "Something went wrong.");
    router.push(`/admin/move-in-coordinator/${body.campaignId}`);
  }

  const shell: React.CSSProperties = { backgroundColor: SURFACE, border: `1.5px solid ${NAVY}`, borderRadius: 16, padding: 26, marginBottom: 20 };
  const closeBtn = <button onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", color: TEXT_MUT, cursor: "pointer", fontSize: 20, width: 44, height: 44 }}>✕</button>;

  // Step 1: which home?
  if (!picked && !manual) {
    const q = find.trim().toLowerCase();
    const shown = (homes ?? []).filter((h) => !q || `${h.address} ${h.city} ${h.tenant_name ?? ""}`.toLowerCase().includes(q));
    return (
      <div style={shell}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <p style={{ fontSize: 22, fontWeight: 700, color: TEXT, margin: 0 }}>Which home is the move-in at?</p>
          {closeBtn}
        </div>
        <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search address or tenant…" style={{ ...freshInputStyle, marginBottom: 14 }} />
        {homes === null ? (
          <p style={{ fontSize: 16, color: TEXT_MUT }}>Loading homes…</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
            {shown.map((h) => (
              <button key={h.id} onClick={() => pick(h)} style={{ textAlign: "left", display: "flex", gap: 12, alignItems: "center", padding: 12, minHeight: 88, borderRadius: 14, border: `1.5px solid ${h.tenant_name ? GREEN : BORDER}`, backgroundColor: SURFACE, cursor: "pointer", fontFamily: "inherit" }}>
                {h.image
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={h.image} alt="" style={{ width: 64, height: 64, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
                  : <div style={{ width: 64, height: 64, borderRadius: 10, backgroundColor: "#EEEAE4", flexShrink: 0 }} />}
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 17, fontWeight: 700, color: TEXT }}>{h.address}</span>
                  <span style={{ display: "block", fontSize: 15, color: TEXT_SEC }}>{h.city}</span>
                  {h.open_move_in
                    ? <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: AMBER }}>Move-in already started. Tap to resume</span>
                    : h.tenant_name && <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: GREEN }}>✓ Approved: {h.tenant_name}</span>}
                </span>
              </button>
            ))}
          </div>
        )}
        <button onClick={() => setManual(true)} style={{ marginTop: 16, background: "none", border: "none", color: TEXT_SEC, fontSize: 16, textDecoration: "underline", cursor: "pointer", padding: "10px 0" }}>
          Home not in the list? Type it in
        </button>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: SURFACE, border: `1.5px solid ${NAVY}`, borderRadius: 14, padding: 22, marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
        <div>
          <button onClick={() => { setPicked(null); setManual(false); }} style={{ background: "none", border: "none", color: TEXT_SEC, fontSize: 15, cursor: "pointer", padding: "0 0 6px" }}>← Pick a different home</button>
          <p style={{ fontSize: 22, fontWeight: 700, color: TEXT, margin: 0 }}>{picked ? picked.address : "New home"}</p>
          {picked && <p style={{ fontSize: 15, color: TEXT_SEC, margin: "2px 0 0" }}>{picked.tenant_name ? "Filled in from the approved application. Check it and fix anything that's off." : "No approved application for this home yet. Add the tenant below."}</p>}
        </div>
        {closeBtn}
      </div>

      {!picked && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 10, marginBottom: 10 }}>
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Property address*" style={freshInputStyle} />
            <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Unit (optional)" style={freshInputStyle} />
          </div>
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" style={{ ...freshInputStyle, marginBottom: 10 }} />
        </>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
        <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Owner's name" style={freshInputStyle} />
        <input value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="Owner's email" style={freshInputStyle} />
      </div>

      <p style={{ fontSize: 16, fontWeight: 700, color: TEXT_SEC, margin: "0 0 8px" }}>Tenant(s)*</p>
      {tenants.map((t, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 10, marginBottom: 8 }}>
          <input value={t.name} onChange={(e) => setTenants(tenants.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} placeholder="Full name" style={freshInputStyle} />
          <input value={t.email} onChange={(e) => setTenants(tenants.map((x, j) => j === i ? { ...x, email: e.target.value } : x))} placeholder="Email" style={freshInputStyle} />
          {tenants.length > 1 && <button onClick={() => setTenants(tenants.filter((_, j) => j !== i))} style={{ background: "none", border: "none", color: ACCENT, cursor: "pointer" }}>✕</button>}
        </div>
      ))}
      <button onClick={() => setTenants([...tenants, { name: "", email: "" }])} style={{ fontSize: 15, fontWeight: 700, color: NAVY, background: "none", border: `1px solid ${BORDER}`, borderRadius: 8, padding: "12px 16px", minHeight: 44, cursor: "pointer", marginBottom: 16 }}>
        + Add Co-Tenant
      </button>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
        <div>
          <p style={{ fontSize: 14, color: TEXT_MUT, margin: "0 0 6px" }}>Move-In Date</p>
          <input type="date" value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} style={freshInputStyle} />
        </div>
        <div>
          <p style={{ fontSize: 14, color: TEXT_MUT, margin: "0 0 6px" }}>Inspector Name</p>
          <input value={inspectorName} onChange={(e) => setInspectorName(e.target.value)} style={freshInputStyle} />
        </div>
      </div>

      {error && <p style={{ color: ACCENT, fontSize: 16, marginBottom: 12 }}>{error}</p>}

      <button onClick={submit} disabled={saving} style={{ backgroundColor: ACCENT, color: "#FFFFFF", fontSize: 17, fontWeight: 700, padding: "18px 24px", borderRadius: 12, border: "none", cursor: "pointer", width: "100%" }}>
        {saving ? "Starting…" : "Start the move-in →"}
      </button>
    </div>
  );
}
