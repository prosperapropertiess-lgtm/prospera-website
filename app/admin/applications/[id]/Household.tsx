"use client";
// Everyone on the lease, as one group: each adult's income, who still owes their part,
// the total against rent, and a one-tap way to join roommates who applied separately.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

const NAVY = "#1F2F3A", BORDER = "#E2E8F0", MUTED = "#64748B", GREEN = "#2D6A4F", AMBER = "#92400E";
const FONT = "var(--font-dm-sans, sans-serif)";
const money = (n: number) => `$${Math.round(n).toLocaleString()}`;

interface Person { id: string; name: string; email: string | null; monthly_income: number | null; sent_at: string | null; opened_at: string | null; completed_at: string | null; from_application_id: string | null; link: string | null }
interface Other { id: string; tenant_name: string; monthly_income: number | null; status: string; created_at: string; suggested: boolean }
interface Data { lead?: { name: string; monthly_income: number | null }; rent?: number; people?: Person[]; others?: Other[]; merged_into?: { id: string; tenant_name: string } | null }

export default function Household({ appId, onChanged }: { appId: string; onChanged: () => void }) {
  const [d, setD] = useState<Data | null>(null);
  const [pick, setPick] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState("");

  const load = useCallback(() => fetch(`/api/admin/applications/${appId}/people`).then((r) => r.json()).then((x) => {
    setD(x); setPick((x.others ?? []).filter((o: Other) => o.suggested).map((o: Other) => o.id));
  }).catch(() => {}), [appId]);
  useEffect(() => { load(); }, [load]);

  async function act(body: object, key: string, done?: string) {
    setBusy(key); setMsg("");
    const r = await fetch(`/api/admin/applications/${appId}/people`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const x = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) return setMsg(x.error ?? "Something went wrong");
    if (done) setMsg(done);
    await load(); onChanged();
  }

  if (!d) return null;
  if (d.merged_into) {
    return (
      <div style={{ padding: "14px 18px", background: "#F8FAFC", border: `1px solid ${BORDER}`, borderRadius: 10, marginBottom: 16, fontSize: 14, color: NAVY, fontFamily: FONT }}>
        This person is part of a group. <Link href={`/admin/applications/${d.merged_into.id}`} style={{ color: NAVY, fontWeight: 700 }}>Open {d.merged_into.tenant_name}&apos;s group application →</Link>
      </div>
    );
  }

  const people = d.people ?? [];
  const others = d.others ?? [];
  if (!people.length && !others.length) return null;

  const all = [{ name: d.lead?.name ?? "Lead", income: d.lead?.monthly_income ?? null, done: true }, ...people.map((x) => ({ name: x.name, income: x.monthly_income, done: !!x.completed_at }))];
  const total = all.reduce((t, x) => t + (x.done && x.income ? x.income : 0), 0);
  const waiting = people.filter((x) => !x.completed_at);
  const rent = d.rent ?? 0;
  const btn: React.CSSProperties = { background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 13, fontWeight: 600, color: NAVY, textDecoration: "underline", textUnderlineOffset: 3, fontFamily: FONT };

  return (
    <div style={{ backgroundColor: "#FFFFFF", border: `1px solid ${BORDER}`, borderRadius: 10, padding: "20px 24px", marginBottom: 16, fontFamily: FONT }}>
      <h3 style={{ margin: "0 0 6px", fontSize: 13, fontWeight: 700, color: MUTED, textTransform: "uppercase", letterSpacing: "0.06em" }}>Everyone on the lease</h3>
      {people.length > 0 && (
        <>
          <p style={{ margin: "0 0 14px", fontSize: 15, color: NAVY }}>
            <b>{all.length} adults · {money(total)} a month together</b>
            {total > 0 && rent > 0 && <> · rent is {Math.round((rent / total) * 100)}%</>}
            {waiting.length > 0 && <span style={{ color: AMBER }}> · waiting on {waiting.length}</span>}
          </p>
          <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
            <Row name={`${d.lead?.name} (applied)`} income={d.lead?.monthly_income ?? null} status={<span style={{ color: GREEN }}>✓ Sent</span>} />
            {people.map((x) => (
              <Row key={x.id} name={x.name} income={x.completed_at ? x.monthly_income : null}
                status={x.completed_at
                  ? <span style={{ color: GREEN }}>✓ Sent{x.from_application_id ? " (applied on their own)" : ""}</span>
                  : <span style={{ color: AMBER }}>{x.opened_at ? "Opened the link, not sent yet" : x.sent_at ? "Link sent, not opened" : x.email ? "Link not sent yet" : "No email. Add one to send the link"}</span>}
                actions={<>
                  {!x.completed_at && x.email && <button style={btn} disabled={!!busy} onClick={() => act({ action: "send", person_id: x.id }, x.id, `Sent to ${x.name}.`)}>{busy === x.id ? "Sending…" : x.sent_at ? "Send again" : "Send link"}</button>}
                  {x.link && <button style={btn} onClick={async () => { await navigator.clipboard.writeText(x.link!); setCopied(x.id); setTimeout(() => setCopied(""), 2000); }}>{copied === x.id ? "Copied ✓" : "Copy link"}</button>}
                  {x.from_application_id && <button style={{ ...btn, color: MUTED }} disabled={!!busy} onClick={() => confirm(`Take ${x.name} out of this group? Their own application comes back.`) && act({ action: "split", person_id: x.id }, x.id)}>Take out</button>}
                </>} />
            ))}
          </div>
        </>
      )}

      {others.length > 0 && (
        <div style={{ borderTop: people.length ? `1px solid ${BORDER}` : "none", paddingTop: people.length ? 14 : 0 }}>
          <p style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 700, color: NAVY }}>
            {others.some((o) => o.suggested) ? "These look like the same group" : "Other applications for this home"}
          </p>
          <p style={{ margin: "0 0 10px", fontSize: 13, color: MUTED }}>Renting together? Join them here. Their income and documents move onto this application and the AI reads everyone together. You can take anyone out later.</p>
          <div style={{ display: "grid", gap: 6, marginBottom: 12 }}>
            {others.map((o) => (
              <label key={o.id} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: NAVY, cursor: "pointer" }}>
                <input type="checkbox" checked={pick.includes(o.id)} onChange={(e) => setPick((p) => e.target.checked ? [...p, o.id] : p.filter((x) => x !== o.id))} style={{ width: 16, height: 16, accentColor: NAVY }} />
                <span><b>{o.tenant_name}</b> · {o.monthly_income != null ? `${money(o.monthly_income)} a month` : "no income given"}{o.status === "rejected" ? " · rejected on their own" : ""}{o.suggested ? " · they named each other" : ""}</span>
              </label>
            ))}
          </div>
          <button disabled={!pick.length || !!busy} onClick={() => act({ action: "join", ids: pick }, "join", "Joined. The AI is reading everyone together now. Check back in a minute.")}
            style={{ background: NAVY, color: "#FAF8F5", border: "none", borderRadius: 8, padding: "10px 16px", fontSize: 14, fontWeight: 600, cursor: pick.length ? "pointer" : "not-allowed", opacity: pick.length ? 1 : 0.5, fontFamily: FONT }}>
            {busy === "join" ? "Joining…" : `Join ${pick.length || ""} into this group`}
          </button>
        </div>
      )}
      {msg && <p style={{ margin: "10px 0 0", fontSize: 13, color: NAVY }}>{msg}</p>}
    </div>
  );
}

function Row({ name, income, status, actions }: { name: string; income: number | null; status: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 16px", padding: "10px 12px", background: "#F8FAFC", borderRadius: 8, fontSize: 14 }}>
      <span style={{ fontWeight: 700, color: NAVY, minWidth: 180 }}>{name}</span>
      <span style={{ color: NAVY, minWidth: 110 }}>{income != null ? `${money(income)} a month` : "—"}</span>
      <span style={{ flex: 1, fontSize: 13 }}>{status}</span>
      {actions && <span style={{ display: "flex", gap: 14 }}>{actions}</span>}
    </div>
  );
}
