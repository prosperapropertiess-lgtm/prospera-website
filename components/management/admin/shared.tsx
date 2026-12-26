"use client";

import { useState, type ReactNode } from "react";
import { C, inputStyle } from "@/components/admin/kit";

export interface Field { key: string; label: string; group: string; kind: string; help?: string; options?: { value: string; label: string; text: string }[]; allowCustom?: boolean }
export interface Prop { key: string; address: string; unit: string | null; city: string; type: string | null; occupancy: string | null; status: string; effective_date?: string | null }
export interface SignerLine { kind: "owner" | "manager"; name: string; email: string; role_label: string; represents: string }
export interface Signer extends SignerLine { id: string; status: string; signed_at: string | null; email_verified_at: string | null; signing_method: string | null; invite_expires_at: string | null }
export interface Doc { id: string; created_at: string; original_name: string; size_bytes: number; upload_status: string; read_status: string; read_note: string | null; detected_kind: string | null; doc_type: string | null; doc_date: string | null; property_key: string | null; property_match: string | null; summary: string | null; drive_status: string; drive_error: string | null; drive_name: string | null; review_status: string; parent_id: string | null; uploaded_by: string; duplicate_of: string | null }
export interface Fact { id: string; property_key: string | null; unit_label: string | null; field: string; value: unknown; unit: string | null; source_document_id: string | null; source_ref: string | null; excerpt: string | null; doc_date: string | null; method: string; critical: boolean; review_status: string; review_note: string | null; confirmed_by: string | null; confirmed_at: string | null; created_at: string }
export interface Req { id: string; property_key: string; key: string; question: string; why: string; priority: string; status: string; answer: string | null; answered_at: string | null; answered_by: string | null; accepted_by: string | null; short: string }
export interface Check { id: string; property_key: string; key: string; label: string; critical: boolean; state: string; note: string | null; by_name: string | null; at: string | null }
export interface SecureRow { id: string; kind: string; property_key: string; hint: string | null; submitted_by: string; submitted_at: string; verified_by: string | null; verified_at: string | null; superseded_at: string | null }
export interface Outbox { id: string; created_at: string; template: string; to_email: string; status: string; attempts: number; error: string | null; sent_at: string | null; send_after: string }
export interface Event { id: string; at: string; actor: string; action: string; detail: Record<string, unknown> }

export interface Detail {
  engagement: {
    id: string; stage: string; stage_since: string; paused_from: string | null; owner_label: string; owner_email: string; owner_phone?: string | null; owner_first_name: string | null; owner_type: string;
    assigned_to: string; next_action: string | null; next_update_at: string | null; waiting_on: string; terms: Record<string, string>; properties: Prop[]; draft_signers: SignerLine[];
    has_current_manager: boolean | null; notes: string | null; drive_status: string; no_files_yet?: boolean;
  };
  fields: Field[];
  ownerFields: string[];
  standard: { missing: string[]; differs: string[] };
  problems: string[];
  preview: string | null;
  summary: { label: string; value: string }[];
  agreement: { id: string; version: number; status: string; content_digest: string; issued_at: string; executed_at: string | null; pdf_status: string; pdf_error: string | null; terms: Record<string, string> } | null;
  versions: { id: string; version: number; status: string; issued_at: string; executed_at: string | null; pdf_status: string }[];
  signers: Signer[];
  documents: Doc[];
  facts: Fact[];
  requests: Req[];
  handover: Check[];
  secure: SecureRow[];
  outbox: Outbox[];
  events: Event[];
  progress: { agreement: { label: string; done: boolean; waitingFor: string[] }; files: { received: number; read: number; needsAttention: number; pending: number }; owner: { done: number; total: number; open: number }; us: { done: number; total: number; blockers: string[] }; blocker: string | null };
  journey: { step: number; steps: { n: number; title: string }[]; lastOwnerAt: string | null; lastOwnerAction: string | null; payoutAdded: boolean; lastNudge: string | null };
  drive: { connected: boolean; folder: string | null; status: string };
  secureReady: boolean;
  locked: boolean;
}

export type Act = (action: string, body?: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; problems?: string[]; [k: string]: unknown }>;

export function propLabel(d: Detail, key: string | null) {
  if (!key || key === "*") return "Whole engagement";
  const p = d.engagement.properties.find((x) => x.key === key);
  return p ? `${p.address}${p.unit ? ` ${p.unit}` : ""}` : key;
}

export const fmt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—");

/** A small inline "why" prompt used for actions that need a reason in the history. */
export function ReasonButton({ label, placeholder, onSubmit, variant = "secondary", required = true }: { label: string; placeholder: string; onSubmit: (reason: string) => Promise<void> | void; variant?: "secondary" | "danger" | "primary"; required?: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const color = variant === "danger" ? C.red : variant === "primary" ? "#fff" : C.navy;
  const bg = variant === "primary" ? C.burgundy : C.surface;
  if (!open) return <button type="button" onClick={() => setOpen(true)} style={{ fontSize: 13, fontWeight: 600, padding: "6px 12px", borderRadius: 10, border: `1px solid ${variant === "primary" ? C.burgundy : C.borderStrong}`, background: bg, color, cursor: "pointer", whiteSpace: "nowrap" }}>{label}</button>;
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} style={{ ...inputStyle, width: 260, padding: "6px 10px", fontSize: 14 }} />
      <button type="button" disabled={busy || (required && !text.trim())} onClick={async () => { setBusy(true); await onSubmit(text.trim()); setBusy(false); setOpen(false); setText(""); }} style={{ fontSize: 13, fontWeight: 600, padding: "6px 12px", borderRadius: 10, border: `1px solid ${C.navy}`, background: C.navy, color: "#fff", cursor: "pointer", opacity: required && !text.trim() ? 0.5 : 1 }}>Save</button>
      <button type="button" onClick={() => setOpen(false)} style={{ fontSize: 13, background: "none", border: "none", color: C.muted, cursor: "pointer" }}>Cancel</button>
    </span>
  );
}

export function Section({ title, sub, right, children }: { title: string; sub?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24, marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", marginBottom: 14, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: C.navy, margin: 0 }}>{title}</h2>
          {sub && <p style={{ fontSize: 14, color: C.muted, margin: "4px 0 0" }}>{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

export const small = { fontSize: 13, fontWeight: 600, padding: "6px 12px", borderRadius: 10, border: `1px solid ${C.borderStrong}`, background: C.surface, color: C.navy, cursor: "pointer" } as const;
