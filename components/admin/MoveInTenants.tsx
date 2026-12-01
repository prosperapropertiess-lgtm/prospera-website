"use client";

// Who's moving in. Anyone can be removed (an approved tenant who fell
// through), and anyone who viewed or applied for the home can be added
// in one tap, or typed in.

const BG = "#F7F5F2";
const BORDER = "#D8D2C8";
const TEXT = "#222222";
const TEXT_SEC = "#666666";
const NAVY = "#1F2F3A";

export interface TenantRow { name: string; email: string }
export interface Candidate { name: string; email: string | null; source: "Applied" | "Viewed"; date: string | null }

const input: React.CSSProperties = { fontSize: 17, padding: "14px 16px", borderRadius: 10, border: `1px solid ${BORDER}`, backgroundColor: BG, color: TEXT, fontFamily: "inherit", width: "100%", boxSizing: "border-box", minWidth: 0 };

export default function MoveInTenants({ tenants, onChange, candidates = [] }: { tenants: TenantRow[]; onChange: (t: TenantRow[]) => void; candidates?: Candidate[] }) {
  const filled = tenants.filter((t) => t.name.trim());
  const key = (n: string, e: string | null) => (e || n).trim().toLowerCase();
  const onList = new Set(filled.map((t) => key(t.name, t.email)));
  const options = candidates.filter((c) => !onList.has(key(c.name, c.email)));

  const remove = (i: number) => {
    const next = tenants.filter((_, j) => j !== i);
    onChange(next.length ? next : [{ name: "", email: "" }]);
  };
  const add = (c: Candidate) => {
    const row = { name: c.name, email: c.email ?? "" };
    const blank = tenants.findIndex((t) => !t.name.trim() && !t.email.trim());
    onChange(blank >= 0 ? tenants.map((t, j) => (j === blank ? row : t)) : [...tenants, row]);
  };

  return (
    <div>
      {tenants.map((t, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 52px", gap: 10, marginBottom: 8 }}>
          <input value={t.name} onChange={(e) => onChange(tenants.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Full name" style={input} />
          <input value={t.email} type="email" onChange={(e) => onChange(tenants.map((x, j) => (j === i ? { ...x, email: e.target.value } : x)))} placeholder="Email" style={input} />
          {(tenants.length > 1 || t.name || t.email) ? (
            <button type="button" onClick={() => remove(i)} aria-label={`Remove ${t.name || "tenant"}`}
              style={{ border: `1px solid ${BORDER}`, background: "#FFFFFF", borderRadius: 10, color: TEXT_SEC, fontSize: 18, cursor: "pointer" }}>✕</button>
          ) : <span />}
        </div>
      ))}
      <button type="button" onClick={() => onChange([...tenants, { name: "", email: "" }])}
        style={{ fontSize: 15, fontWeight: 700, color: NAVY, background: "none", border: `1px solid ${BORDER}`, borderRadius: 10, padding: "12px 16px", minHeight: 44, cursor: "pointer", fontFamily: "inherit" }}>
        + Add a tenant
      </button>

      {options.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <p style={{ fontSize: 14, fontWeight: 700, color: TEXT_SEC, margin: "0 0 8px" }}>Viewed or applied for this home. Tap to add:</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {options.map((c) => (
              <button key={key(c.name, c.email)} type="button" onClick={() => add(c)}
                style={{ textAlign: "left", border: `1px solid ${BORDER}`, background: "#FFFFFF", borderRadius: 12, padding: "10px 14px", minHeight: 48, cursor: "pointer", fontFamily: "inherit" }}>
                <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: TEXT }}>+ {c.name}</span>
                <span style={{ display: "block", fontSize: 13, color: TEXT_SEC }}>
                  {c.source}{c.date ? ` · ${new Date(c.date).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}` : ""}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
