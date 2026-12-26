"use client";

// Neighbourhood Explorer data: is it fresh, did the last refresh work, what did people report.

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, C, Card, ErrorNote, Grid, Loading, Page, PageHeader, SectionTitle, Stat, Table, ago, shortDate, td } from "@/components/admin/kit";

interface Pub { id: string; created_at: string; status: string; scan_date: string; window_start: string; window_end: string; stats: Record<string, number> }
interface Run { id: number; started_at: string; finished_at: string | null; ok: boolean | null; log: Record<string, unknown> }
interface Report { id: number; created_at: string; slug: string; message: string; contact: string | null }
interface Data { publications: Pub[]; runs: Run[]; reports: Report[]; geocodes: Record<string, number>; geo: Record<string, { retrievedAt?: string } | string>; ageDays: number | null }

export default function NeighbourhoodsAdmin() {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/admin/neighbourhoods").then((r) => r.json()).then(setD).catch(() => setErr("Couldn't load."));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(action: string, id?: string | number) {
    setBusy(action + (id ?? "")); setMsg(null);
    const r = await fetch("/api/admin/neighbourhoods", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, id }) });
    const j = await r.json().catch(() => ({}));
    setBusy(null);
    if (action === "refresh") {
      const g = j.geocode as { looked?: number; remaining?: number } | undefined;
      const p = j.publish as { published?: boolean; reason?: string } | undefined;
      setMsg(j.ok ? `Done. Looked up ${g?.looked ?? 0} addresses (${g?.remaining ?? 0} still to do). ${p?.published ? "New rents published." : `Rents unchanged (${p?.reason ?? "no change"}).`}` : `Didn't work: ${j.error ?? "unknown error"}`);
    }
    load();
  }

  if (err) return <Page><ErrorNote>{err}</ErrorNote></Page>;
  if (!d) return <Loading />;
  const live = d.publications.find((p) => p.status === "published");
  const s = live?.stats ?? {};
  const g = d.geocodes;
  const ageDays = live ? (d.ageDays ?? null) : null;
  const geoDate = (k: string) => { const v = d.geo[k]; return typeof v === "object" && v?.retrievedAt ? shortDate(v.retrievedAt) : "—"; };

  return (
    <Page width={1100}>
      <PageHeader
        title="Neighbourhood Explorer"
        subtitle={<>The rent, map and places data behind <a href="https://residents.prosperaproperties.co/neighbourhoods" style={{ color: C.navy, fontWeight: 600 }}>residents.prosperaproperties.co/neighbourhoods</a>. It refreshes by itself every day.</>}
        actions={<Button variant="primary" onClick={() => act("refresh")} disabled={!!busy}>{busy === "refresh" ? "Refreshing… (up to 5 min)" : "Refresh now"}</Button>}
      />
      {msg && <Card padding={16} style={{ marginBottom: 16 }}>{msg}</Card>}

      <Grid min={200}>
        <Stat label="Rents are from" value={live ? shortDate(live.scan_date) : "Nothing yet"} hint={ageDays != null ? (ageDays > 14 ? `${ageDays} days old: check the market sync` : `${ageDays} days old`) : undefined} tone={ageDays != null && ageDays > 14 ? "alert" : undefined} />
        <Stat label="Listings counted" value={s.inWindow ?? 0} hint={`${s.placedInDistrict ?? 0} placed in a district`} />
        <Stat label="Addresses found" value={g.ok ?? 0} hint={`${g.low_precision ?? 0} street-only · ${g.not_found ?? 0} not found`} />
        <Stat label="Corrections to check" value={d.reports.length} tone={d.reports.length ? "alert" : undefined} />
      </Grid>

      <div style={{ height: 28 }} />
      <SectionTitle>Corrections people sent</SectionTitle>
      {d.reports.length === 0 ? <Card padding={20}><span style={{ color: C.muted }}>None waiting.</span></Card> : (
        <Table head={["When", "Page", "What they said", ""]}>
          {d.reports.map((r) => (
            <tr key={r.id}>
              <td style={td}>{ago(r.created_at)}</td>
              <td style={td}><a href={`https://residents.prosperaproperties.co/neighbourhoods/${r.slug}`} style={{ color: C.navy }}>{r.slug || "explorer"}</a></td>
              <td style={td}>{r.message}{r.contact ? <div style={{ color: C.muted, fontSize: 13 }}>{r.contact}</div> : null}</td>
              <td style={td}><Button size="sm" onClick={() => act("resolve", r.id)} disabled={!!busy}>Done</Button></td>
            </tr>
          ))}
        </Table>
      )}

      <div style={{ height: 28 }} />
      <SectionTitle>Rent updates</SectionTitle>
      <Table head={["Scan", "Listings", "In a district", "Repeats removed", "Status", ""]}>
        {d.publications.map((p) => (
          <tr key={p.id}>
            <td style={td}>{shortDate(p.scan_date)}<div style={{ color: C.muted, fontSize: 13 }}>made {ago(p.created_at)}</div></td>
            <td style={td}>{p.stats.inWindow ?? 0}</td>
            <td style={td}>{p.stats.placedInDistrict ?? 0}</td>
            <td style={td}>{p.stats.dupes ?? 0}</td>
            <td style={td}>{p.id === live?.id ? <Badge tone="green">Live</Badge> : p.status === "rolled_back" ? <Badge tone="amber">Rolled back</Badge> : <Badge>Older</Badge>}</td>
            <td style={td}>
              {p.id === live?.id && <Button size="sm" onClick={() => act("rollback", p.id)} disabled={!!busy}>Roll back</Button>}
              {p.status === "rolled_back" && <Button size="sm" onClick={() => act("restore", p.id)} disabled={!!busy}>Restore</Button>}
            </td>
          </tr>
        ))}
      </Table>

      <div style={{ height: 28 }} />
      <SectionTitle>Last refreshes</SectionTitle>
      <Table head={["Started", "Result", "Details"]}>
        {d.runs.map((r) => (
          <tr key={r.id}>
            <td style={td}>{ago(r.started_at)}</td>
            <td style={td}>{r.ok == null ? <Badge tone="blue">Running</Badge> : r.ok ? <Badge tone="green">Worked</Badge> : <Badge tone="red">Failed</Badge>}</td>
            <td style={{ ...td, fontSize: 13, color: C.muted }}>{runText(r.log)}</td>
          </tr>
        ))}
      </Table>

      <div style={{ height: 28 }} />
      <Card padding={20}>
        <p style={{ margin: 0, fontWeight: 600, color: C.navy }}>Map, places and travel times</p>
        <p style={{ margin: "6px 0 0", color: C.muted, fontSize: 14 }}>
          District shapes {geoDate("districts")} · places and trails {geoDate("places")} · travel times {geoDate("commutes")}. These change slowly. To refresh them, run <code>node scripts/build-neighbourhoods.mjs</code> in the website folder and push.
        </p>
      </Card>
    </Page>
  );
}

function runText(log: Record<string, unknown>) {
  if (log.error) return `Error: ${String(log.error)}`;
  const g = log.geocode as { looked?: number; ok?: number; remaining?: number } | undefined;
  const p = log.publish as { published?: boolean; reason?: string } | undefined;
  return `${g ? `Looked up ${g.looked ?? 0} addresses, ${g.ok ?? 0} placed, ${g.remaining ?? 0} left. ` : ""}${p ? (p.published ? "Published new rents." : `No new rents (${p.reason}).`) : ""}`;
}
