"use client";

// Management onboarding: every owner moving onto ongoing management, where they're stuck, and
// who's holding it up. "Waiting on us" is its own filter so owner follow-ups can't hide our delays.

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Badge, Button, C, EmptyState, Loading, Page, PageHeader, Tabs, ago, shortDate } from "@/components/admin/kit";
import { STAGE_LABEL, OWNER_STEP_TITLES, stepFor } from "@/components/management/admin-labels";

interface Row {
  id: string; created_at: string; updated_at: string; stage: string; stage_since: string; owner_label: string; owner_email: string; assigned_to: string;
  waiting_on: string; next_action: string | null; next_update_at: string | null; properties: { address: string; unit: string | null; city: string; status: string }[];
  pending_signers: string[]; prospera_must_sign: boolean; file_problems: number; files_reading: number; open_questions: number; failed_emails: number; conflicts: number; to_confirm: number;
}



type Filter = "all" | "us" | "owner" | "active" | "closed";

function List() {
  const params = useSearchParams();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [drive, setDrive] = useState<boolean | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [now] = useState(() => Date.now());
  const driveMsg = params.get("drive");

  useEffect(() => {
    fetch("/api/admin/management").then((r) => r.json()).then((d) => setRows(d.engagements ?? [])).catch(() => setRows([]));
    fetch("/api/admin/management/drive-status").then((r) => r.json()).then((d) => setDrive(!!d.connected)).catch(() => setDrive(null));
  }, []);

  const live = (r: Row) => !["active", "cancelled", "declined"].includes(r.stage);
  const counts = useMemo(() => ({
    all: rows?.filter(live).length ?? 0,
    us: rows?.filter((r) => live(r) && r.waiting_on === "us").length ?? 0,
    owner: rows?.filter((r) => live(r) && r.waiting_on === "owner").length ?? 0,
    active: rows?.filter((r) => r.stage === "active").length ?? 0,
    closed: rows?.filter((r) => ["cancelled", "declined"].includes(r.stage)).length ?? 0,
  }), [rows]);
  const shown = (rows ?? []).filter((r) => filter === "all" ? live(r) : filter === "us" ? live(r) && r.waiting_on === "us" : filter === "owner" ? live(r) && r.waiting_on === "owner" : filter === "active" ? r.stage === "active" : ["cancelled", "declined"].includes(r.stage));

  return (
    <Page width={1100}>
      <PageHeader title="Management onboarding" subtitle="Owners moving onto ongoing management. Separate from tenant placement." actions={<div style={{ display: "flex", gap: 10 }}><Button href="/admin/management/standard">Standard terms</Button><Button variant="primary" href="/admin/management/new">Send an agreement</Button></div>} />

      {driveMsg && (
        <div style={{ background: driveMsg === "connected" ? C.greenBg : C.redBg, color: driveMsg === "connected" ? C.green : C.red, borderRadius: 12, padding: "12px 16px", marginBottom: 16, fontSize: 15 }}>
          {driveMsg === "connected" ? "Google Drive is connected. Files will be filed into \"Prospera Management\"." : driveMsg}
        </div>
      )}
      {drive === false && (
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: "16px 20px", marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontWeight: 600, color: C.navy }}>Connect Google Drive</div>
            <div style={{ fontSize: 14, color: C.muted, marginTop: 2 }}>Owner files are safe in our storage now. Connect Drive once so they’re also filed into folders.</div>
          </div>
          <Button href="/api/admin/drive/connect">Connect Drive</Button>
        </div>
      )}

      <Tabs value={filter} onChange={setFilter} options={[
        { value: "all", label: "In progress", count: counts.all },
        { value: "us", label: "Waiting on us", count: counts.us },
        { value: "owner", label: "Waiting on owner", count: counts.owner },
        { value: "active", label: "Managing", count: counts.active },
        { value: "closed", label: "Closed", count: counts.closed },
      ]} />

      {!rows ? <Loading /> : !shown.length ? (
        <EmptyState title={filter === "us" ? "Nothing is waiting on us." : "No one here yet."} body={filter === "all" ? "Start one after a landlord says yes to management." : undefined} action={filter === "all" ? <Button variant="primary" href="/admin/management/new">+ New management client</Button> : undefined} />
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {shown.map((r) => {
            const [label, tone] = STAGE_LABEL[r.stage] ?? [r.stage, "grey"];
            const days = Math.floor((now - new Date(r.stage_since).getTime()) / 86_400_000);
            const flags = [
              r.prospera_must_sign && "You need to sign",
              r.pending_signers.length && !r.prospera_must_sign && `Waiting for ${r.pending_signers.join(", ")} to sign`,
              r.conflicts && `${r.conflicts} conflict${r.conflicts === 1 ? "" : "s"}`,
              r.to_confirm && `${r.to_confirm} money/legal fact${r.to_confirm === 1 ? "" : "s"} to confirm`,
              r.file_problems && `${r.file_problems} file problem${r.file_problems === 1 ? "" : "s"}`,
              r.failed_emails && `${r.failed_emails} failed email${r.failed_emails === 1 ? "" : "s"}`,
              r.open_questions && r.stage !== "draft" && `${r.open_questions} open question${r.open_questions === 1 ? "" : "s"}`,
            ].filter(Boolean) as string[];
            const overdue = r.waiting_on === "us" && r.next_update_at && new Date(r.next_update_at).getTime() < now;
            return (
              <a key={r.id} href={`/admin/management/${r.id}`} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 16, alignItems: "center", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: "16px 20px", textDecoration: "none", color: C.text }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 700, color: C.navy, fontSize: 16 }}>{r.owner_label}</span>
                    <Badge tone={tone}>{label}</Badge>
                    {r.waiting_on === "us" && live(r) && <Badge tone={overdue ? "red" : "amber"}>{overdue ? "Update overdue" : "Waiting on us"}</Badge>}
                  </div>
                  <div style={{ fontSize: 14, color: C.muted, marginTop: 4 }}>
                    {r.properties.map((p) => `${p.address}${p.unit ? ` ${p.unit}` : ""}, ${p.city}`).join(" · ")}
                  </div>
                  <div style={{ fontSize: 14, color: C.text, marginTop: 6 }}><span style={{ color: C.muted }}>Step {stepFor(r.stage)} of 7 · {OWNER_STEP_TITLES[stepFor(r.stage) - 1]} · </span>{r.next_action ?? "—"}{flags.length ? <span style={{ color: C.muted }}> · {flags.join(" · ")}</span> : null}</div>
                </div>
                <div style={{ textAlign: "right", fontSize: 13, color: C.muted, whiteSpace: "nowrap" }}>
                  <div>{days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"}`} in this step</div>
                  <div>{r.assigned_to}{r.next_update_at ? ` · update by ${shortDate(r.next_update_at)}` : ""}</div>
                  <div>Changed {ago(r.updated_at)}</div>
                  {r.stage === "draft" && (
                    <button type="button" onClick={async (ev) => {
                      ev.preventDefault(); ev.stopPropagation();
                      if (!confirm(`Delete the draft for ${r.owner_label}? This can't be undone.`)) return;
                      const res = await fetch(`/api/admin/management/${r.id}`, { method: "DELETE" });
                      const j = await res.json().catch(() => ({}));
                      if (!res.ok) { alert(j.error ?? "Couldn't delete."); return; }
                      setRows((rs) => (rs ?? []).filter((x) => x.id !== r.id));
                    }} style={{ marginTop: 6, background: "none", border: "none", padding: 0, color: C.red, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Delete draft</button>
                  )}
                </div>
              </a>
            );
          })}
        </div>
      )}
    </Page>
  );
}

export default function ManagementList() {
  return <Suspense fallback={<Loading />}><List /></Suspense>;
}
