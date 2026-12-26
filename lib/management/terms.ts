// Management agreement terms: the one field list the admin editor, the owner's summary, the full
// contract and the signed PDF all read from. A blank value is never the same as $0, "Included" or
// "Not applicable" — those are typed out on purpose, and blanks block the agreement from going out.

export type TermKind = "text" | "longtext" | "money" | "percent" | "int" | "date" | "email" | "choice";

export interface TermOption { value: string; label: string; text: string }

export interface TermField {
  key: string;
  label: string;
  group: "parties" | "service" | "money" | "term" | "care";
  kind: TermKind;
  help?: string;
  options?: TermOption[];
  /** Choice fields with a custom option store the owner-facing words in `${key}_custom`. */
  allowCustom?: boolean;
  default?: string;
  /** Shown in the owner's short summary. */
  summary?: string;
}

export const TEMPLATE_VERSION = "prospera-mgmt-template-0.1 (2026-12-26)";
export const STATEMENT_VERSION = "slide-statement-0.1";

export const EARLY_EXIT: TermOption[] = [
  { value: "A", label: "Rule A — either side can leave any time with notice, even in the first term", text: "Either side may end this contract at any time by giving the written notice shown above. This includes the first term." },
  { value: "B", label: "Rule B — notice any time, but the end date can't be before the first term ends", text: "Either side may give the written notice shown above at any time. The end date must be at least that many days after the notice is received and cannot be before the first term ends." },
];

export const TERM_FIELDS: TermField[] = [
  // Parties
  { key: "owner_legal_names", label: "Owner's full legal name or company name", group: "parties", kind: "text", summary: "Owner" },
  { key: "owner_mailing_address", label: "Owner's mailing address", group: "parties", kind: "text" },
  { key: "owner_notice_email", label: "Owner's email for written notices", group: "parties", kind: "email" },
  { key: "manager_legal_name", label: "Manager's full legal name", group: "parties", kind: "text", default: "Ebin Jaison", help: "Shown as \"…, doing business as Prospera Properties\". Don't write a corporation name unless one is registered." },
  { key: "manager_business_address", label: "Manager's business address", group: "parties", kind: "text" },
  { key: "manager_notice_email", label: "Manager's email for written notices", group: "parties", kind: "email", default: "hello@prosperaproperties.co" },

  // Term
  { key: "planned_management_start_date", label: "Planned management start date", group: "term", kind: "date", summary: "Planned start" },
  { key: "initial_term_months", label: "First term (months)", group: "term", kind: "int", default: "3", summary: "First term" },
  { key: "termination_notice_days", label: "Notice to end (calendar days)", group: "term", kind: "int", default: "30", summary: "Notice to end" },
  { key: "early_exit_rule", label: "Leaving during the first term", group: "term", kind: "choice", options: EARLY_EXIT, help: "The old agreement didn't say. Pick one on purpose.", summary: "Leaving early" },
  { key: "final_account_business_days", label: "Final statement and money after we stop (business days)", group: "term", kind: "int", default: "10" },

  // Money
  { key: "management_fee_percent", label: "Monthly management fee (% of gross rent collected)", group: "money", kind: "percent", default: "10", summary: "Management fee" },
  {
    key: "tax_treatment", label: "Tax on our fees", group: "money", kind: "choice", allowCustom: true, summary: "Tax on our fees",
    options: [
      { value: "hst", label: "We add 13% HST", text: "We add 13% HST to our fees. It is shown on your statement." },
      { value: "none", label: "We don't charge tax on our fees", text: "We do not charge tax on our fees." },
    ],
  },
  { key: "repair_approval_limit_cad", label: "Repair limit without asking first (CAD, per issue, incl. tax)", group: "money", kind: "money", default: "200", summary: "Repair limit" },
  { key: "reserve_amount_cad", label: "Money kept for repairs and bills (CAD)", group: "money", kind: "money", help: "Type 0 for no set reserve. Blank is not allowed.", summary: "Money kept back" },
  { key: "monthly_payout_day", label: "Usual payout day of the month", group: "money", kind: "int", default: "5", summary: "Payout" },
  { key: "late_rent_payout_business_days", label: "Late rent paid out within (business days after it clears)", group: "money", kind: "int" },
  { key: "monthly_statement_deadline", label: "Monthly statement date", group: "money", kind: "text", help: "For example: \"By the 10th of each month\"." },
  { key: "money_handling", label: "Money-handling arrangement", group: "money", kind: "longtext", help: "Describe the real setup. Don't write \"trust account\" unless you've checked it is one." },
  {
    key: "owner_direct_rent_fee", label: "Rent a tenant pays straight to the owner", group: "money", kind: "choice", allowCustom: true,
    options: [
      { value: "fee", label: "Our fee applies", text: "If a tenant pays rent for a managed unit straight to you during the service period, it counts as gross rent collected and our fee applies. Tell us within 5 business days so the records stay right." },
      { value: "no_fee", label: "No fee on it", text: "We do not charge our fee on rent a tenant pays straight to you. Tell us within 5 business days so the records stay right." },
    ],
  },
  {
    key: "old_arrears_fee", label: "Rent owed from before we started", group: "money", kind: "choice", allowCustom: true,
    options: [
      { value: "no_fee", label: "No fee on old arrears", text: "We do not charge our fee on rent owed from before the management start date, even if we help collect it." },
      { value: "fee", label: "Our fee applies if we collect it", text: "If we collect rent owed from before the management start date, our fee applies to the amount we collect." },
    ],
  },
  { key: "extra_fees", label: "Other agreed services and fees", group: "money", kind: "longtext", help: "List each extra fee with an amount, or type \"No other fees.\"", summary: "Other fees" },

  // Care
  { key: "inspection_schedule", label: "Inspection schedule", group: "care", kind: "text", summary: "Inspections" },
  { key: "emergency_contact", label: "Urgent repair contact and real availability", group: "care", kind: "longtext" },
];

/** Filled per owner. Everything else comes from the standard terms set once in admin. */
export const OWNER_FIELDS = ["owner_legal_names", "owner_mailing_address", "owner_notice_email", "planned_management_start_date"];
export const STANDARD_FIELDS = () => TERM_FIELDS.filter((f) => !OWNER_FIELDS.includes(f.key));

export const FIELD_BY_KEY = Object.fromEntries(TERM_FIELDS.map((f) => [f.key, f])) as Record<string, TermField>;

export type Terms = Record<string, string>;

export function defaultTerms(): Terms {
  const t: Terms = {};
  for (const f of TERM_FIELDS) if (f.default != null) t[f.key] = f.default;
  return t;
}

const money = (v: string) => {
  const n = Number(v);
  return `$${n.toLocaleString("en-CA", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
};

/** The exact owner-facing words for one field, or null if it isn't filled in correctly. */
export function termText(t: Terms, key: string): string | null {
  const f = FIELD_BY_KEY[key];
  const raw = (t[key] ?? "").trim();
  // No start date yet is normal: the real date is agreed in writing after signing (section 1).
  if (key === "planned_management_start_date" && !raw) return "To be agreed with you in writing after signing";
  if (!f || !raw) return null;
  switch (f.kind) {
    case "money": return Number.isFinite(Number(raw)) && Number(raw) >= 0 ? money(raw) : null;
    case "percent": return Number.isFinite(Number(raw)) && Number(raw) > 0 && Number(raw) < 100 ? `${Number(raw)}%` : null;
    case "int": return /^\d+$/.test(raw) ? raw : null;
    case "date": {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
      return new Date(`${raw}T12:00:00`).toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
    }
    case "email": return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(raw) ? raw : null;
    case "choice": {
      if (raw === "custom") return f.allowCustom ? ((t[`${key}_custom`] ?? "").trim() || null) : null;
      return f.options?.find((o) => o.value === raw)?.text ?? null;
    }
    default: return raw;
  }
}

export interface PropertyLine { key: string; address: string; city: string; unit?: string | null; type?: string | null; occupancy?: string | null }
export interface SignerLine { kind: "owner" | "manager"; name: string; email: string; role_label: string; represents: string }

/** Everything that would stop this agreement from going out. Empty list = ready to issue. */
export function issueProblems(t: Terms, props: PropertyLine[], signers: SignerLine[], reviewed: boolean): string[] {
  const out: string[] = [];
  for (const f of TERM_FIELDS) if (termText(t, f.key) == null) out.push(`${f.label} is blank or not valid.`);
  if (!props.length) out.push("Add at least one property.");
  for (const p of props) if (!p.address?.trim() || !p.city?.trim()) out.push("Every property needs an address and a city.");
  const owners = signers.filter((s) => s.kind === "owner");
  if (!owners.length) out.push("Add the owner who signs.");
  for (const s of signers) {
    if (!s.name.trim()) out.push("Every signer needs a full legal name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email.trim())) out.push(`${s.name || "A signer"} needs a real email.`);
    if (!s.role_label.trim() || !s.represents.trim()) out.push(`${s.name || "A signer"} needs a role and who they sign for.`);
  }
  if (signers.filter((s) => s.kind === "manager").length !== 1) out.push("Add exactly one person who signs for Prospera.");
  if (!reviewed) out.push("Tick \"I checked every term\" before it goes out.");
  return [...new Set(out)];
}

/** The short summary the owner sees first. Built from the same frozen terms as the contract. */
export function summaryRows(t: Terms, props: PropertyLine[]): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  rows.push({ label: "Properties", value: props.map(propertyLabel).join("\n") });
  const fee = termText(t, "management_fee_percent");
  if (fee) rows.push({ label: "Management fee", value: `${fee} of the rent we collect each month` });
  const tax = t.tax_treatment === "hst" ? "We add 13% HST to our fee" : t.tax_treatment === "none" ? "No tax on our fee" : termText(t, "tax_treatment");
  if (tax) rows.push({ label: "Tax on our fee", value: tax });
  const extra = termText(t, "extra_fees");
  if (extra) rows.push({ label: "Other fees", value: extra });
  const rep = termText(t, "repair_approval_limit_cad");
  if (rep) rows.push({ label: "Repair limit", value: `We can approve up to ${rep} per repair (tax in) without asking you. Above that, we ask first. Urgent safety work is the exception.` });
  const res = termText(t, "reserve_amount_cad");
  if (res) rows.push({ label: "Money kept back", value: Number(t.reserve_amount_cad) === 0 ? "No set reserve" : `${res} kept for repairs and bills` });
  const pay = termText(t, "monthly_payout_day");
  if (pay) rows.push({ label: "Your payout", value: `By day ${pay} of each month, for rent that has cleared` });
  const start = termText(t, "planned_management_start_date");
  if (start) rows.push({ label: "Planned start", value: t.planned_management_start_date ? `${start}. We agree on the real start date with you in writing.` : "We agree on the start date with you in writing after you sign." });
  const months = termText(t, "initial_term_months"), notice = termText(t, "termination_notice_days");
  if (months && notice) rows.push({ label: "How long", value: `First term is ${months} months, then month to month. Either side can end it with ${notice} days' written notice.` });
  if (t.early_exit_rule === "A") rows.push({ label: "Leaving early", value: "You can leave during the first term with the same notice." });
  if (t.early_exit_rule === "B") rows.push({ label: "Leaving early", value: "You can give notice any time, but the end date can't be before the first term ends." });
  return rows;
}

export function propertyLabel(p: PropertyLine): string {
  const unit = p.unit?.trim() ? `, ${p.unit.trim()}` : "";
  return `${p.address.trim()}${unit}, ${p.city.trim()}`;
}
