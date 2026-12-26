import { db, loadEngagement, type Engagement, type MgmtProperty } from "./core";

// What we ask each owner, and when we stop asking. Extract first, then ask only for what's still
// missing. Every request has a reason and a priority. "I don't know", "I don't have this",
// "Not applicable" and "Ask my current manager" are answers, not blanks.

export type Priority = "needed_for_signing" | "needed_for_handover" | "needed_for_ongoing_service" | "helpful_history";

interface Ctx { e: Engagement; p: MgmtProperty | null }

interface Req {
  key: string;
  scope: "engagement" | "property";
  short: string;
  question: string;
  why: string;
  priority: Priority;
  when?: (c: Ctx) => boolean;
  docTypes?: string[];
  facts?: string[];
  secure?: "payout" | "access";
  /** Can also be satisfied by the owner's typed answer alone (ordinary facts, not money). */
  answerSatisfies?: boolean;
}

const occupied = (c: Ctx) => c.p?.occupancy === "occupied";
const vacant = (c: Ctx) => c.p?.occupancy === "vacant";

export const REQUIREMENTS: Req[] = [
  // Whole engagement
  { key: "current_manager", scope: "engagement", short: "who manages it now", question: "Does another company or person manage this property right now?", why: "If someone does, we plan the handover with them so nothing gets dropped.", priority: "needed_for_handover", when: (c) => c.e.has_current_manager == null, answerSatisfies: true },
  { key: "outgoing_manager", scope: "engagement", short: "your current manager's details", question: "Who is your current manager? Can we contact them for the records, keys and money?", why: "We only contact them after you say yes here.", priority: "needed_for_handover", when: (c) => c.e.has_current_manager === true, answerSatisfies: true },
  { key: "authority", scope: "engagement", short: "proof you can sign for the company", question: "Add a document that shows you can sign for the company. For example, a director list or articles.", why: "The agreement is with the company, so we need to know who can speak for it.", priority: "needed_for_handover", when: (c) => c.e.owner_type === "company", docTypes: ["ownership_or_authority"] },
  { key: "emergency_backup", scope: "engagement", short: "a backup emergency contact", question: "Who should we call if we can't reach you in an emergency?", why: "So an urgent repair never waits on one phone number.", priority: "needed_for_handover", answerSatisfies: true },
  { key: "payout_details", scope: "engagement", short: "where to send your rent", question: "Add the bank account where we send your money. Use the secure form.", why: "We check it with you by phone before any money moves. It is never sent by email.", priority: "needed_for_handover", secure: "payout" },
  { key: "updates", scope: "engagement", short: "how you like updates", question: "How do you like to hear from us, and how often?", why: "So you get updates the way you want them.", priority: "needed_for_ongoing_service", answerSatisfies: true },

  // Each property
  { key: "occupancy", scope: "property", short: "if someone lives there", question: "Does someone live there right now?", why: "It changes what we need. A home with a tenant needs the lease and rent records.", priority: "needed_for_handover", when: (c) => !c.p?.occupancy || c.p.occupancy === "unknown", answerSatisfies: true },
  { key: "lease", scope: "property", short: "the current lease", question: "Add the current lease for each tenant, and any changes to it.", why: "The lease tells us the rent, the dates and what's included.", priority: "needed_for_handover", when: occupied, docTypes: ["lease", "lease_amendment"] },
  { key: "rent_now", scope: "property", short: "the rent each tenant pays", question: "How much rent does each tenant pay now, and on what day of the month?", why: "We check this against the lease before we collect anything.", priority: "needed_for_handover", when: occupied, facts: ["monthly_rent"] },
  { key: "lmr_deposit", scope: "property", short: "the last month's rent deposit", question: "Do you hold a last month's rent deposit? How much, and who holds it now?", why: "That money has to move with the tenancy and be used only as the law allows.", priority: "needed_for_handover", when: occupied, facts: ["rent_deposit_lmr"] },
  { key: "balances", scope: "property", short: "rent owed or paid ahead", question: "Does any tenant owe rent, or have rent paid ahead? As of today, how much?", why: "We start from the right numbers so nobody is charged twice or missed.", priority: "needed_for_handover", when: occupied, facts: ["arrears_balance", "prepaid_balance"] },
  { key: "tenant_contacts", scope: "property", short: "tenant contact details", question: "Tenant names, phone numbers and emails.", why: "So we can introduce ourselves when you're ready. We don't contact them before you say so.", priority: "needed_for_handover", when: occupied, docTypes: ["tenant_contact_list"], facts: ["tenant_contact"] },
  { key: "open_matters", scope: "property", short: "open notices or promises", question: "Any open notices, Landlord and Tenant Board cases, or promises made to a tenant?", why: "Deadlines and promises carry over. We need to know them on day one.", priority: "needed_for_handover", when: occupied, answerSatisfies: true },
  { key: "deposit_interest", scope: "property", short: "deposit interest records", question: "When was interest on the deposit last paid or added?", why: "Ontario has rules on this, so we keep the record going.", priority: "needed_for_ongoing_service", when: occupied, facts: ["deposit_interest_paid_to"] },
  { key: "ready_to_rent", scope: "property", short: "if it's ready to rent", question: "Is the home ready for a new tenant now? If not, what needs doing?", why: "So we plan the work before anyone sees it.", priority: "needed_for_handover", when: vacant, answerSatisfies: true },
  { key: "insurance", scope: "property", short: "your insurance", question: "Add your current landlord insurance policy or certificate.", why: "We check the dates. We don't decide if the coverage is right for you.", priority: "needed_for_handover", docTypes: ["insurance"] },
  { key: "keys_access", scope: "property", short: "keys and access", question: "How many keys and fobs are there, and where are they now? Put door or alarm codes in the secure form, not here.", why: "So we can get in for repairs and inspections.", priority: "needed_for_handover", answerSatisfies: true },
  { key: "known_issues", scope: "property", short: "known problems", question: "Any leaks, pests, heating, electrical or safety problems we should know about?", why: "A known problem with no paperwork still matters. Tell us here.", priority: "needed_for_handover", answerSatisfies: true },
  { key: "utilities", scope: "property", short: "who pays each utility", question: "Who pays hydro, gas and water, and which companies are they with?", why: "So bills don't land on the wrong person.", priority: "needed_for_ongoing_service", docTypes: ["utility_bill"], facts: ["utilities_responsibility"], answerSatisfies: true },
  { key: "property_tax", scope: "property", short: "your property tax bill", question: "Add your latest property tax bill.", why: "Useful for your records and statements.", priority: "needed_for_ongoing_service", docTypes: ["property_tax_bill"] },
  { key: "service_contracts", scope: "property", short: "service contracts", question: "Any service contracts or rented equipment? For example, a rented water heater, lawn or snow service.", why: "So we know who to call and what each costs.", priority: "needed_for_ongoing_service", docTypes: ["service_contract"], answerSatisfies: true },
  { key: "appliances", scope: "property", short: "appliance details", question: "Appliance models, warranties or manuals, if you have them.", why: "It helps us order the right part the first time.", priority: "helpful_history", docTypes: ["warranty_or_manual", "appliance_record"] },
  { key: "work_history", scope: "property", short: "past work on the home", question: "Work done on the home in the last few years, with dates if you know them.", why: "Helpful history. Skip it if you don't have it.", priority: "helpful_history", docTypes: ["upgrade_record", "repair_record"] },
];

export const REQ_BY_KEY = Object.fromEntries(REQUIREMENTS.map((r) => [r.key, r]));

/** Recompute which questions apply, add new ones, and mark ones our files or confirmed facts now answer. */
export async function syncRequirements(engagementId: string): Promise<void> {
  const e = await loadEngagement(engagementId);
  if (!e) return;
  const [{ data: existing }, { data: docs }, { data: facts }, { data: secure }] = await Promise.all([
    db().from("mgmt_requests").select("id, property_key, key, status").eq("engagement_id", e.id),
    db().from("mgmt_documents").select("doc_type, property_key, read_status").eq("engagement_id", e.id).in("read_status", ["read", "partial"]),
    db().from("mgmt_facts").select("field, property_key, review_status").eq("engagement_id", e.id).in("review_status", ["confirmed", "corrected"]),
    db().from("mgmt_secure").select("kind, property_key, verified_at").eq("engagement_id", e.id).is("superseded_at", null),
  ]);
  const have = new Map((existing ?? []).map((r) => [`${r.property_key}|${r.key}`, r]));
  const applicable = new Set<string>();
  const inserts: Record<string, unknown>[] = [];

  const satisfied = (r: Req, pk: string) => {
    const pkMatch = (x: { property_key: string | null }) => r.scope === "engagement" || x.property_key === pk || x.property_key == null;
    if (r.docTypes && (docs ?? []).some((d) => r.docTypes!.includes(d.doc_type) && pkMatch(d))) return true;
    if (r.facts && (facts ?? []).some((f) => r.facts!.includes(f.field) && pkMatch(f))) return true;
    if (r.secure && (secure ?? []).some((s) => s.kind === r.secure)) return true;
    return false;
  };

  for (const r of REQUIREMENTS) {
    const targets: (MgmtProperty | null)[] = r.scope === "engagement" ? [null] : e.properties;
    for (const p of targets) {
      if (r.when && !r.when({ e, p })) continue;
      const pk = p?.key ?? "*";
      const id = `${pk}|${r.key}`;
      applicable.add(id);
      const row = have.get(id);
      const isMet = satisfied(r, pk);
      if (!row) inserts.push({ engagement_id: e.id, property_key: pk, key: r.key, question: r.question, why: r.why, priority: r.priority, status: isMet ? "satisfied" : "open", ...(isMet ? { answered_by: "system", answered_at: new Date().toISOString() } : {}) });
      else if (row.status === "open" && isMet) await db().from("mgmt_requests").update({ status: "satisfied", answered_by: "system", answered_at: new Date().toISOString() }).eq("id", row.id);
    }
  }
  if (inserts.length) await db().from("mgmt_requests").upsert(inserts, { onConflict: "engagement_id,property_key,key", ignoreDuplicates: true });
  for (const [id, row] of have) {
    if (!applicable.has(id) && row.status === "open") await db().from("mgmt_requests").update({ status: "waived", answer: "No longer needed for this property.", answered_by: "system", answered_at: new Date().toISOString() }).eq("id", row.id);
  }
}

export const HANDOVER: { key: string; label: string; when?: (e: Engagement, p: MgmtProperty) => boolean }[] = [
  { key: "agreement_scope", label: "Signed agreement covers this property; start date agreed" },
  { key: "owner_authority", label: "Legal owner or signer checked; owner and tenant contacts work" },
  { key: "unit_map", label: "Occupied or vacant confirmed; unit list is right" },
  { key: "leases", label: "Current leases on file, or a written plan for missing ones", when: (_e, p) => p.occupancy !== "vacant" },
  { key: "money_reconciled", label: "Rent, deposits, arrears and prepaid amounts match as of the cutoff date; we know who holds each amount", when: (_e, p) => p.occupancy !== "vacant" },
  { key: "payout_verified", label: "Payout details checked with the owner by phone and set up" },
  { key: "insurance", label: "Insurance on file, or a reviewed exception with a plan" },
  { key: "keys_inspection", label: "Keys and access received; first inspection and meter readings booked; urgent defects listed" },
  { key: "bills_deadlines", label: "Open bills, contracts, notices and deadlines each have a named person" },
  { key: "tenant_intro", label: "Owner approved the tenant introduction and rent-payment instructions, and when they go out", when: (_e, p) => p.occupancy !== "vacant" },
  { key: "outgoing_manager", label: "Current manager handover done; records and money received", when: (e) => e.has_current_manager !== false },
  { key: "start_confirmed", label: "Start date, first statement date and first check-in date confirmed to the owner in writing" },
];

export async function seedHandover(engagementId: string) {
  const e = await loadEngagement(engagementId);
  if (!e) return;
  const rows: Record<string, unknown>[] = [];
  for (const p of e.properties) for (const h of HANDOVER) {
    if (h.when && !h.when(e, p)) continue;
    rows.push({ engagement_id: e.id, property_key: p.key, key: h.key, label: h.label, critical: true });
  }
  if (rows.length) await db().from("mgmt_handover").upsert(rows, { onConflict: "engagement_id,property_key,key", ignoreDuplicates: true });
}

export interface ReqRow { id: string; property_key: string; key: string; question: string; why: string; priority: Priority; status: string; answer: string | null; answered_at: string | null; answered_by: string | null }

/** Short, non-sensitive summary for the "A few details are missing" email. */
export function gapSummary(open: ReqRow[]): string {
  const shorts = [...new Set(open.map((r) => REQ_BY_KEY[r.key]?.short).filter(Boolean))] as string[];
  if (!shorts.length) return "a few details";
  if (shorts.length <= 2) return shorts.join(" and ");
  return `${shorts.slice(0, 2).join(", ")} and ${shorts.length - 2} more ${shorts.length - 2 === 1 ? "thing" : "things"}`;
}
