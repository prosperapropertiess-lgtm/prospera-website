// Shared maths for the renter tools on residents.prosperaproperties.co.
// Everything is done in whole cents so rounding never piles up across rows.
// These are planning aids: they never say "you can afford this" or "you qualify".

export type CostState = "included" | "known" | "range" | "unknown" | "none";

export interface CostRow {
  key: string;
  label: string;
  state: CostState;
  /** Dollars. For "known". */
  amount?: number;
  /** Dollars. For "range". */
  low?: number;
  high?: number;
}

export const toCents = (dollars: number | undefined | null) => Math.round((Number(dollars) || 0) * 100);
export const fromCents = (cents: number) => cents / 100;

export function money(dollars: number, opts: { cents?: boolean } = {}): string {
  const showCents = opts.cents ?? Math.round(dollars * 100) % 100 !== 0;
  return dollars.toLocaleString("en-CA", {
    style: "currency", currency: "CAD", currencyDisplay: "narrowSymbol",
    minimumFractionDigits: showCents ? 2 : 0, maximumFractionDigits: showCents ? 2 : 0,
  });
}

export interface HousingTotal {
  /** Cents. Sum of rent and every known amount. */
  knownCents: number;
  /** Cents. Low and high once ranges are counted (equal when there are no ranges). */
  lowCents: number;
  highCents: number;
  /** Rows still unknown. When any exist there is no complete total. */
  missing: string[];
  hasRange: boolean;
  complete: boolean;
}

/** Monthly housing cost: rent plus every row. Unknown rows block a complete total, never count as $0. */
export function housingTotal(rent: number, rows: CostRow[]): HousingTotal {
  let known = toCents(rent);
  let low = known, high = known;
  const missing: string[] = [];
  let hasRange = false;
  for (const r of rows) {
    if (r.state === "included" || r.state === "none") continue;
    if (r.state === "unknown") { missing.push(r.label); continue; }
    if (r.state === "known") { const c = toCents(r.amount); known += c; low += c; high += c; continue; }
    if (r.state === "range") {
      hasRange = true;
      const a = toCents(r.low), b = toCents(r.high);
      low += Math.min(a, b); high += Math.max(a, b);
    }
  }
  return { knownCents: known, lowCents: low, highCents: high, missing, hasRange, complete: missing.length === 0 };
}

export type PayFrequency = "monthly" | "twice_monthly" | "biweekly" | "weekly" | "annual";
export const PAY_FREQUENCIES: { value: PayFrequency; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "twice_monthly", label: "Twice a month" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "weekly", label: "Weekly" },
  { value: "annual", label: "Per year" },
];

/** Take-home pay converted to a monthly amount, in cents (unrounded until display). */
export function monthlyIncomeCents(amount: number, freq: PayFrequency): number {
  const c = toCents(amount);
  switch (freq) {
    case "monthly": return c;
    case "twice_monthly": return c * 2;
    case "biweekly": return (c * 26) / 12;
    case "weekly": return (c * 52) / 12;
    case "annual": return c / 12;
  }
}

export interface BudgetResult {
  incomeCents: number;
  remainingAfterHousingCents: number;
  remainingAfterPlanCents: number;
  /** null when income is 0 or missing. */
  housingSharePercent: number | null;
}

/** Uses the high end of the housing range so the leftover money is never overstated. */
export function budget(housingCents: number, incomeCents: number, otherExpensesCents: number, savingsCents: number): BudgetResult {
  return {
    incomeCents,
    remainingAfterHousingCents: incomeCents - housingCents,
    remainingAfterPlanCents: incomeCents - housingCents - otherExpensesCents - savingsCents,
    housingSharePercent: incomeCents > 0 ? (housingCents / incomeCents) * 100 : null,
  };
}

/** Laundry as a monthly amount from loads per week. */
export const laundryMonthly = (loadsPerWeek: number, costPerLoad: number) => (loadsPerWeek * costPerLoad * 52) / 12;

// ── Move-in cash ────────────────────────────────────────────────────────────
export type MoveInKind = "upfront" | "prepaid" | "one_time";
export interface MoveInRow { key: string; label: string; kind: MoveInKind; amount: number; paid: number; enabled: boolean }

export interface MoveInResult {
  totalCents: number;
  paidCents: number;
  remainingCents: number;
  extraSavingsNeededCents: number;
  /** Rows where more was entered as paid than the row costs. */
  overpaid: string[];
  byKind: Record<MoveInKind, number>;
}

export function moveInCash(rows: MoveInRow[], savingsAvailable: number): MoveInResult {
  let total = 0, paid = 0;
  const overpaid: string[] = [];
  const byKind: Record<MoveInKind, number> = { upfront: 0, prepaid: 0, one_time: 0 };
  for (const r of rows) {
    if (!r.enabled) continue;
    const a = toCents(r.amount);
    const p = toCents(r.paid);
    if (p > a) overpaid.push(r.label);
    total += a;
    paid += Math.min(p, a);
    byKind[r.kind] += a;
  }
  const remaining = total - paid;
  return {
    totalCents: total, paidCents: paid, remainingCents: remaining,
    extraSavingsNeededCents: Math.max(0, remaining - toCents(savingsAvailable)),
    overpaid, byKind,
  };
}
