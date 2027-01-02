/**
 * Tenant statements: the facts for each tenant's monthly note.
 *
 * Everything here is worked out by code from the books. No AI touches the
 * numbers. Money comes from the General Ledger (the accountant's books, the same
 * ones owner statements use): account 1100 is rent owed by tenants, so a debit is
 * rent charged and a credit is rent received. Tenants and repairs come from Notion.
 * `loadSource` is the only place that knows where data lives.
 */
import { DB, queryDatabase, text, num, dateStart, fetchAllTenants, fetchAllProperties, fetchMaintenanceForProperties } from "@/lib/notion";

const RENT_OWED = 1100;
// Owner-fund lines that are money moves, not work done at the home.
const NOT_WORK = /\b(rent|management fee|payout|owner funds|deposit|placement fee|reversal|refund|transfer|reclass)\b/i;

export const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export interface Warning { level: "red" | "amber"; text: string }

export interface HistoryRow { label: string; due: number; paid: number; status: "paid" | "partial" | "unpaid" | "credit" }

export interface TenantStatementData {
  period: string;             // YYYY-MM
  monthLabel: string;         // January 2027
  monthName: string;          // January
  tenantName: string;
  greeting: string;           // first names
  home: string;               // address line shown in the email
  city: string;               // for local events
  rentDue: number | null;     // this month
  rentPaid: number;           // this month
  datePaid: string | null;
  status: "paid" | "covered" | "partial" | "unpaid" | "none";   // covered = short this month, but earlier credit covers it
  balance: number;            // what the tenant sees: money owed, never less than 0 (credits aren't raised with tenants)
  booksBalance: number;       // the real running balance from the books; negative = credit (Ebin only)
  history: HistoryRow[];      // up to the last 6 months, newest first
  nextDue: { date: string; amount: number | null };
  leaseEnd: string | null;
  portalUrl: string | null;
}

/** What Prospera did at the home recently, in raw form. Only used to draft the "What we took care of" lines; never shown as-is. */
export interface EffortFacts { repairsDone: string[]; repairsUnderway: string[]; work: { date: string; what: string }[]; leaseEnd: string | null }

// ── The books (Notion today) ─────────────────────────────────────────────

export interface SourceTenant { id: string; name: string; email: string; propertyId: string; monthlyRent: number | null; leaseEnd: string | null; status: string }
export interface SourceRent { tenantId: string | null; propertyId: string; month: string; year: number | null; due: number | null; paid: number | null; datePaid: string | null; status: string; kind?: "rent" | "adjust" }
export interface SourceRepair { propertyId: string; issue: string; status: string; reported: string | null; completed: string | null }
export interface SourceWork { date: string; property: string; entry: string }
export interface Source { tenants: SourceTenant[]; homes: Map<string, { address: string; city: string }>; rent: SourceRent[]; repairs: SourceRepair[]; unmatched: { property: string; entry: string }[]; work: SourceWork[] }

export async function loadSource(): Promise<Source> {
  const [tenants, props, ledger] = await Promise.all([fetchAllTenants(), fetchAllProperties(), queryDatabase(DB.generalLedger)]);
  const repairs = await fetchMaintenanceForProperties(props.map((p) => p.id));
  const homes = new Map(props.map((p) => [p.id, { address: p.address || p.name, city: p.city || "London" }]));
  const names = tenants.filter((t) => t.name.trim()).map((t) => ({ t, key: t.name.trim().toLowerCase() }))
    .sort((a, b) => b.key.length - a.key.length); // longest first, so "Ben Carol" beats "Ben"

  const rent: SourceRent[] = [];
  const unmatched: { property: string; entry: string }[] = [];
  const work: SourceWork[] = [];
  for (const p of ledger) {
    // Work paid for at a home (repairs, supplies, contractors, permits): proof of effort for the tenant's update.
    const acct = num(p, "Account Number");
    if (acct !== RENT_OWED) {
      const entry = text(p, "Entry"), date = dateStart(p, "Date"), property = text(p, "Property").trim();
      if (acct === 2120 && (num(p, "Debit") ?? 0) > 0 && date && property && !NOT_WORK.test(entry)) work.push({ date, property, entry });
      continue;
    }
    const entry = text(p, "Entry");
    const debit = num(p, "Debit") ?? 0, credit = num(p, "Credit") ?? 0;
    const date = dateStart(p, "Date");
    const hit = names.find((n) => entry.toLowerCase().includes(n.key));
    if (!hit) { unmatched.push({ property: text(p, "Property"), entry }); continue; }
    // The month the line is for, from the entry ("January 2027 rent received — …"), else its date.
    const m = entry.match(new RegExp(`(${MONTHS.join("|")})\\s+(\\d{4})`, "i"));
    const month = m ? MONTHS.find((x) => x.toLowerCase() === m[1].toLowerCase())! : date ? MONTHS[Number(date.slice(5, 7)) - 1] : "";
    const year = m ? Number(m[2]) : date ? Number(date.slice(0, 4)) : null;
    // Rent lines fill the month's "rent" and "paid" figures. Everything else on the account (credits applied,
    // credits recognized, fees) still counts toward the balance, exactly as the ledger adds up.
    const kind = /\brent (earned|received)\b/i.test(entry) ? "rent" : "adjust";
    rent.push({ tenantId: hit.t.id, propertyId: hit.t.propertyId, month, year, due: debit, paid: credit, datePaid: credit > 0 && kind === "rent" ? date : null, status: "", kind });
  }
  return {
    tenants: tenants.map((t) => ({ id: t.id, name: t.name, email: t.email, propertyId: t.propertyId, monthlyRent: t.monthlyRent, leaseEnd: t.leaseEnd, status: t.status })),
    homes, rent, unmatched, work,
    repairs: repairs.map((m) => ({ propertyId: m.propertyId, issue: m.issue, status: m.status, reported: m.dateReported, completed: m.dateCompleted })),
  };
}

// ── Working it out ───────────────────────────────────────────────────────

const periodOf = (r: SourceRent) => {
  const m = MONTHS.indexOf(r.month);
  return m >= 0 && r.year ? `${r.year}-${String(m + 1).padStart(2, "0")}` : null;
};
const labelOf = (period: string) => { const [y, m] = period.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; };
const firstName = (full: string) => full.trim().split(/\s+/)[0] ?? full;
const cents = (n: number) => Math.round(n * 100) / 100;

function rowStatus(due: number, paid: number): HistoryRow["status"] {
  if (paid > due + 0.005) return "credit";
  if (paid >= due - 0.005) return "paid";
  return paid > 0 ? "partial" : "unpaid";
}

export function isActive(t: SourceTenant) { return !/ended|former|moved out|past/i.test(t.status); }

/** Facts for one tenant and month, plus what Ebin should check before sending. */
export function buildFor(t: SourceTenant, src: Source, period: string, portalUrl: string | null): { data: TenantStatementData; warnings: Warning[]; homeLines: string[]; effort: EffortFacts } {
  const [y, m] = period.split("-").map(Number);
  const mine = src.rent.filter((r) => r.tenantId === t.id).map((r) => ({ ...r, period: periodOf(r) })).filter((r) => r.period && r.period <= period);
  const rentLines = mine.filter((r) => r.kind !== "adjust");
  const thisMonth = rentLines.filter((r) => r.period === period);
  const rentDue = thisMonth.length ? thisMonth.reduce((s, r) => s + (r.due ?? 0), 0) : null;
  const rentPaid = thisMonth.reduce((s, r) => s + (r.paid ?? 0), 0);
  const datePaid = thisMonth.map((r) => r.datePaid).filter(Boolean).sort().pop() ?? null;
  // The balance is the ledger's balance on this tenant's account, every line counted.
  const booksBalance = cents(mine.reduce((s, r) => s + (r.due ?? 0) - (r.paid ?? 0), 0));
  const balance = booksBalance;

  const byPeriod = new Map<string, { due: number; paid: number }>();
  for (const r of rentLines) {
    const cur = byPeriod.get(r.period!) ?? { due: 0, paid: 0 };
    byPeriod.set(r.period!, { due: cur.due + (r.due ?? 0), paid: cur.paid + (r.paid ?? 0) });
  }
  // When earlier overpayments cover a short month, that month reads as paid (the tenant owes nothing).
  const history = [...byPeriod.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6)
    .map(([p, v]) => ({ label: labelOf(p), due: cents(v.due), paid: cents(v.paid), status: rowStatus(v.due, v.paid) }))
    .map((h) => (booksBalance <= 0.005 && h.status === "partial" ? { ...h, status: "paid" as const } : h));

  const status: TenantStatementData["status"] = rentDue == null ? "none"
    : rentPaid >= rentDue - 0.005 ? "paid"
    : booksBalance <= 0.005 ? "covered"
    : rentPaid > 0 ? "partial" : "unpaid";
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const latestP = [...byPeriod.keys()].sort().pop();
  const latestDue = latestP ? cents(byPeriod.get(latestP)!.due) : null;
  const home = src.homes.get(t.propertyId)?.address ?? "";
  const city = src.homes.get(t.propertyId)?.city ?? "London";

  const data: TenantStatementData = {
    period, monthLabel: labelOf(period), monthName: MONTHS[m - 1], tenantName: t.name, greeting: firstName(t.name) || "there", home, city,
    rentDue: rentDue == null ? null : cents(rentDue), rentPaid: cents(rentPaid), datePaid, status, balance, booksBalance, history,
    // The latest rent row is the truth (it includes any increase); the tenant record is the fallback.
    nextDue: { date: next, amount: latestDue ?? t.monthlyRent ?? null },
    leaseEnd: t.leaseEnd, portalUrl,
  };

  const warnings: Warning[] = [];
  if (!t.email?.trim()) warnings.push({ level: "red", text: "No email for this tenant in Notion." });
  if (rentDue == null) warnings.push({ level: "red", text: `No ${MONTHS[m - 1]} rent charge for this tenant in the General Ledger yet. Post it, then rebuild.` });
  if (status === "paid" && !datePaid) warnings.push({ level: "amber", text: "Marked paid but there's no Date Paid. The email won't say when it came in." });
  // The balance is only as good as the rows behind it: a missing month makes it wrong.
  const periods = [...byPeriod.keys()].sort();
  if (periods.length) {
    const missing: string[] = [];
    let [cy, cm] = periods[0].split("-").map(Number);
    while (`${cy}-${String(cm).padStart(2, "0")}` < period) {
      const p = `${cy}-${String(cm).padStart(2, "0")}`;
      if (!byPeriod.has(p)) missing.push(labelOf(p));
      cm++; if (cm > 12) { cm = 1; cy++; }
    }
    if (missing.length) warnings.push({ level: "red", text: `No rent lines in the General Ledger for this tenant for ${missing.join(", ")}. The balance only adds up the months that are there, so it's likely wrong. Post them, then rebuild.` });
  }
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  const homeKey = norm(home).slice(0, 10);
  const unlinked = homeKey ? src.unmatched.filter((u) => u.property && (norm(u.property).startsWith(homeKey) || homeKey.startsWith(norm(u.property).slice(0, 10)))).length : 0;
  if (unlinked) warnings.push({ level: "amber", text: `${unlinked} rent line${unlinked === 1 ? "" : "s"} in the General Ledger for this home ${unlinked === 1 ? "doesn't" : "don't"} name a tenant, so ${unlinked === 1 ? "it isn't" : "they aren't"} counted. Put the tenant's full name in the entry.` });
  if (balance > 0.005) warnings.push({ level: "amber", text: `The email tells them they owe $${balance.toFixed(2)}. Check that's right.` });

  if (latestDue != null && t.monthlyRent != null && Math.abs(latestDue - t.monthlyRent) > 0.005) warnings.push({ level: "amber", text: `The books charge $${latestDue.toFixed(2)} a month but the tenant record in Notion says $${t.monthlyRent.toFixed(2)}. The email uses $${latestDue.toFixed(2)}. Update whichever is wrong.` });
  if (!home) warnings.push({ level: "amber", text: "This tenant isn't linked to a home in Notion." });

  return { data, warnings, homeLines: defaultHomeLines(t, src, period), effort: effortFor(t, src, period, home) };
}

// Costs and quotes are between us and the owner, never the tenant.
const clean = (s: string) => s.replace(/\$\s?[\d,]+(\.\d+)?k?/gi, "").replace(/\b(quote|owner approval|sent to owner)\b.*$/i, "").replace(/\s*[—–-]\s*$/, "").replace(/\s{2,}/g, " ").trim();
const FRIENDLY: Record<string, string> = {
  "Quote Requested": "being arranged", "Quote Received": "being arranged", "Sent to Owner": "being arranged", "Owner Approved": "approved and being booked",
  "Work Scheduled": "booked in", "In Progress": "underway", "On Hold": "paused for now",
};

/** Recent work at this tenant's home: since the start of last month. Lines naming another tenant are left out. */
function effortFor(t: SourceTenant, src: Source, period: string, home: string): EffortFacts {
  const [y, m] = period.split("-").map(Number);
  const from = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
  const key = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  const homeStreet = key(home).match(/^\d+[a-z]{4}/)?.[0] ?? key(home).slice(0, 8);
  const others = src.tenants.filter((x) => x.id !== t.id && x.name.trim()).map((x) => x.name.trim().toLowerCase());
  const mine = src.repairs.filter((r) => r.propertyId === t.propertyId);
  return {
    repairsDone: mine.filter((r) => r.status === "Done" && r.completed && r.completed >= from).map((r) => clean(r.issue)).filter(Boolean),
    repairsUnderway: mine.filter((r) => r.status !== "Done").map((r) => `${clean(r.issue)} (${FRIENDLY[r.status] ?? "on our list"})`).filter((x) => !x.startsWith(" (")),
    work: src.work
      .filter((w) => w.date >= from && homeStreet && key(w.property).startsWith(homeStreet.slice(0, 6)) && !others.some((o) => w.entry.toLowerCase().includes(o)))
      .map((w) => ({ date: w.date, what: clean(w.entry) }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    leaseEnd: t.leaseEnd,
  };
}

/** The starting "At your home this month" lines. Ebin can change every one before sending. */
function defaultHomeLines(t: SourceTenant, src: Source, period: string): string[] {
  const out: string[] = [];
  const start = `${period}-01`, end = `${period}-31`;
  for (const r of src.repairs.filter((x) => x.propertyId === t.propertyId)) {
    const issue = clean(r.issue);
    if (!issue) continue;
    if (r.status === "Done" && r.completed && r.completed >= start && r.completed <= end) out.push(`Fixed: ${issue}.`);
    else if (r.status !== "Done") out.push(`${issue}: ${FRIENDLY[r.status] ?? "on our list"}.`);
  }
  if (t.leaseEnd) {
    const days = (Date.parse(t.leaseEnd) - Date.parse(start)) / 864e5;
    if (days >= 0 && days <= 75) {
      const d = new Date(`${t.leaseEnd}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });
      out.push(`Your lease term ends on ${d}. You don't need to do anything yet. We'll be in touch before then about next steps.`);
    }
  }
  return out;
}
