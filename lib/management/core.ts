import { getSupabaseAdmin } from "@/lib/supabase";
import type { PropertyLine, Terms } from "./terms";

// Shared types and small helpers for the management onboarding flow. This flow is separate from
// tenant placement (onboarding_sessions / lib/placements): nothing here reads or writes those tables.

export const db = () => getSupabaseAdmin();

export type Stage =
  | "draft" | "awaiting_signatures" | "collecting_files" | "processing" | "waiting_on_owner"
  | "staff_review" | "handover" | "ready" | "active" | "paused" | "cancelled" | "declined";

export interface MgmtProperty extends PropertyLine {
  beds?: number | null;
  baths?: number | null;
  status: "onboarding" | "ready" | "active" | "paused";
  effective_date?: string | null;
  activated_at?: string | null;
  activated_by?: string | null;
}

export interface Engagement {
  id: string;
  created_at: string;
  updated_at: string;
  stage: Stage;
  stage_since: string;
  paused_from: Stage | null;
  owner_label: string;
  owner_email: string;
  owner_phone?: string | null;
  owner_first_name: string | null;
  owner_type: "individual" | "co_owners" | "company";
  landlord_id: string | null;
  discovery_call_id: string | null;
  assigned_to: string;
  next_action: string | null;
  next_update_at: string | null;
  waiting_on: "us" | "owner" | "third_party" | "none";
  terms: Terms & { _reviewed?: string };
  properties: MgmtProperty[];
  has_current_manager: boolean | null;
  no_files_yet: boolean;
  drive_root_id: string | null;
  drive_folders: Record<string, string>;
  drive_status: string;
  notes: string | null;
  draft_signers: import("./terms").SignerLine[];
  last_owner_activity_at: string | null;
  gaps_digest: string | null;
}

export interface Agreement {
  id: string;
  engagement_id: string;
  version: number;
  status: "issued" | "partially_signed" | "executed" | "superseded" | "void";
  template_version: string;
  terms: Terms;
  body_md: string;
  content_digest: string;
  issued_at: string;
  issued_by: string;
  executed_at: string | null;
  pdf_status: "not_ready" | "pending" | "ready" | "failed";
  pdf_path: string | null;
  pdf_error: string | null;
}

export interface Signer {
  id: string;
  engagement_id: string;
  agreement_id: string;
  kind: "owner" | "manager";
  sort: number;
  name: string;
  email: string;
  role_label: string;
  represents: string;
  invite_expires_at: string | null;
  invite_revoked_at: string | null;
  email_verified_at: string | null;
  status: "pending" | "signed" | "superseded";
  signed_at: string | null;
  typed_name: string | null;
  signing_method: "slide" | "button" | null;
  signed_digest: string | null;
  statement_text: string | null;
  statement_version: string | null;
  role_confirmed: boolean | null;
  esign_consent: boolean | null;
  signed_ip: string | null;
  signed_user_agent: string | null;
}

export const SIGNER_PUBLIC = "id, engagement_id, agreement_id, kind, sort, name, email, role_label, represents, invite_expires_at, invite_revoked_at, email_verified_at, status, signed_at, typed_name, signing_method, signed_digest, statement_text, statement_version, role_confirmed, esign_consent, signed_ip, signed_user_agent";

export const STAGE_ORDER: Stage[] = ["awaiting_signatures", "collecting_files", "processing", "waiting_on_owner", "staff_review", "handover", "ready", "active"];

/** The 7 owner-facing steps from the spec, and which internal stages sit in each. */
export const OWNER_STEPS: { n: number; title: string; stages: Stage[] }[] = [
  { n: 1, title: "Sign your agreement", stages: ["draft", "awaiting_signatures"] },
  { n: 2, title: "Add your files", stages: ["collecting_files"] },
  { n: 3, title: "We check your files", stages: ["processing"] },
  { n: 4, title: "Fill the gaps", stages: ["waiting_on_owner"] },
  { n: 5, title: "We review the property", stages: ["staff_review"] },
  { n: 6, title: "We arrange the handover", stages: ["handover", "ready"] },
  { n: 7, title: "Management starts", stages: ["active"] },
];

export function ownerStep(stage: Stage, pausedFrom: Stage | null): number {
  const s = stage === "paused" && pausedFrom ? pausedFrom : stage;
  return OWNER_STEPS.find((x) => x.stages.includes(s))?.n ?? 1;
}

export async function logEvent(engagementId: string, actor: string, action: string, detail: Record<string, unknown> = {}) {
  const { data } = await db().from("mgmt_events").insert({ engagement_id: engagementId, actor, action, detail }).select("id").single();
  return data?.id as string | undefined;
}

export async function loadEngagement(id: string): Promise<Engagement | null> {
  const { data } = await db().from("mgmt_engagements").select("*").eq("id", id).maybeSingle();
  return (data as Engagement) ?? null;
}

export async function liveAgreement(engagementId: string): Promise<Agreement | null> {
  const { data } = await db().from("mgmt_agreements").select("*").eq("engagement_id", engagementId)
    .in("status", ["issued", "partially_signed", "executed"]).maybeSingle();
  return (data as Agreement) ?? null;
}

export async function signersFor(agreementId: string): Promise<Signer[]> {
  const { data } = await db().from("mgmt_signers").select(SIGNER_PUBLIC).eq("agreement_id", agreementId).order("kind", { ascending: false }).order("sort");
  return (data as Signer[]) ?? [];
}

const ALLOWED: Record<Stage, Stage[]> = {
  draft: ["awaiting_signatures", "cancelled", "declined"],
  awaiting_signatures: ["draft", "collecting_files", "cancelled", "declined", "paused"],
  collecting_files: ["processing", "waiting_on_owner", "staff_review", "paused", "cancelled"],
  processing: ["collecting_files", "waiting_on_owner", "staff_review", "paused", "cancelled"],
  waiting_on_owner: ["collecting_files", "processing", "staff_review", "paused", "cancelled"],
  staff_review: ["waiting_on_owner", "processing", "handover", "paused", "cancelled"],
  handover: ["staff_review", "waiting_on_owner", "ready", "active", "paused", "cancelled"],
  ready: ["handover", "active", "paused", "cancelled"],
  active: ["paused", "cancelled"],
  paused: [],
  cancelled: [],
  declined: [],
};

/**
 * Move an engagement to a new stage with a guard, an actor and a reason. Signing-gated stages
 * can't be reached without an executed agreement; "active" only comes from per-property activation.
 */
export async function setStage(e: Engagement, to: Stage, actor: string, reason: string, extra: Partial<Engagement> = {}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (e.stage === to) {
    if (Object.keys(extra).length) await db().from("mgmt_engagements").update({ ...extra, updated_at: new Date().toISOString() }).eq("id", e.id);
    return { ok: true };
  }
  const resumeTo = e.stage === "paused" && e.paused_from === to;
  if (!resumeTo && !ALLOWED[e.stage]?.includes(to)) return { ok: false, error: `Can't move from ${e.stage} to ${to}.` };
  if (!["draft", "awaiting_signatures", "cancelled", "declined", "paused"].includes(to)) {
    const a = await liveAgreement(e.id);
    if (a?.status !== "executed") return { ok: false, error: "The agreement isn't fully signed yet." };
  }
  if (to === "active" && !e.properties.every((p) => p.status === "active")) return { ok: false, error: "Every property has to be switched on first." };
  const patch: Record<string, unknown> = { ...extra, stage: to, stage_since: new Date().toISOString(), updated_at: new Date().toISOString() };
  if (to === "paused") patch.paused_from = e.stage;
  if (resumeTo) patch.paused_from = null;
  const { data } = await db().from("mgmt_engagements").update(patch).eq("id", e.id).eq("stage", e.stage).select("id");
  if (!data?.length) return { ok: false, error: "Someone else changed this at the same time. Refresh and try again." };
  await logEvent(e.id, actor, "stage_changed", { from: e.stage, to, reason });
  return { ok: true };
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://www.prosperaproperties.co").replace(/\/$/, "");
}

/** Business days (Mon–Fri) between two instants, counted in Toronto time. */
export function businessDaysBetween(from: Date, to: Date): number {
  const day = (d: Date) => new Date(d.toLocaleString("en-US", { timeZone: "America/Toronto" }));
  const a = day(from); a.setHours(0, 0, 0, 0);
  const b = day(to); b.setHours(0, 0, 0, 0);
  let n = 0;
  for (const d = new Date(a); d < b; d.setDate(d.getDate() + 1)) {
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) n++;
  }
  return n;
}

export function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    const wd = new Date(d.toLocaleString("en-US", { timeZone: "America/Toronto" })).getDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return d;
}

export function torontoDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: "long", day: "numeric" }): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto", ...opts });
}

export function torontoDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
}
