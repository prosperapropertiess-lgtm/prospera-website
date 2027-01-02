/**
 * Hot / warm / cold for a viewing request, worked out fresh every time from the form
 * answers and today's date. Plain rules, no AI, so it never goes stale and is the same
 * every time. It only orders the call list; a person decides.
 *
 * Only money, timing and how fresh the request is count. Household size, family,
 * where income comes from (jobs, benefits, ODSP all count the same), pets and
 * smoking never move the score.
 */
export type Heat = "hot" | "warm" | "cold";
export interface HeatTag { text: string; good: boolean }
export interface LeadHeat { heat: Heat; score: number; tags: HeatTag[] }

const INCOME_MID: Record<string, number> = { under_3000: 2500, "3000_4000": 3500, "4000_5000": 4500, "5000_6000": 5500, "6000_plus": 6500 };
const DAY = 86_400_000;
const days = (a: string, b: string) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / DAY);

export function leadHeat(r: {
  income_range: string; credit_range: string; move_in_date: string; created_at: string;
  answers?: Record<string, unknown> | null; property_snapshot?: { price?: number | null; available_date?: string | null } | null;
}, today: string): LeadHeat {
  const tags: HeatTag[] = [];
  let s = 0;
  const add = (n: number, text: string) => { s += n; tags.push({ text, good: n > 0 }); };

  const rent = Number(r.property_snapshot?.price) || 0;
  const inc = INCOME_MID[r.income_range];
  if (rent && inc) {
    const x = inc / rent;
    if (x >= 3) add(2, "Income covers rent well");
    else if (x >= 2.5) add(1, "Income covers rent");
    else if (x >= 2) add(-1, "Income a bit tight");
    else add(-2, "Income tight for the rent");
  }

  const c = r.credit_range;
  if (c === "750_plus" || c === "700_749") add(1, "Good credit");
  else if (c === "600_649") add(-1, "Credit 600s");
  else if (c === "below_600") add(-2, "Credit below 600");
  if ((c === "below_600" || c === "600_649") && r.answers?.cosigner === "yes") add(1, "Has a co-signer");

  const free = r.property_snapshot?.available_date && r.property_snapshot.available_date > today ? r.property_snapshot.available_date : today;
  const late = days(r.move_in_date, free);
  const passed = days(today, r.move_in_date);
  if (passed > 7) add(-3, "Their move-in date has passed");
  else if (late <= 14) add(2, "Can move in when it's free");
  else if (late <= 35) add(1, "Move-in within a month");
  else if (late > 60) add(-2, "Wants to move much later");
  else tags.push({ text: "Move-in a few weeks later", good: false });

  const fl = r.answers?.first_last;
  if (fl === "yes") add(1, "First + last ready");
  else if (fl === "not_sure") add(-1, "First + last not sure");

  const age = days(today, new Date(r.created_at).toLocaleDateString("en-CA", { timeZone: "America/Toronto" }));
  if (age <= 3) add(1, "Sent in the last 3 days");
  else if (age > 35) add(-2, `Waiting ${age} days`);
  else if (age > 21) add(-1, `Waiting ${age} days`);

  return { heat: s >= 3 ? "hot" : s >= 0 ? "warm" : "cold", score: s, tags };
}

/** Same person across requests: phone digits, else email. */
export const personKey = (r: { phone?: string | null; email?: string | null; full_name: string }) =>
  (r.phone ?? "").replace(/\D/g, "").slice(-10) || (r.email ?? "").trim().toLowerCase() || r.full_name.trim().toLowerCase();
