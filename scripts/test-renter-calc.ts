// Checks the renter tools against the numeric fixtures in the build spec. Run: npx tsx scripts/test-renter-calc.ts
import assert from "node:assert/strict";
import { housingTotal, monthlyIncomeCents, budget, moveInCash, type CostRow, type MoveInRow } from "../lib/renter-calc";

const k = (key: string, amount: number): CostRow => ({ key, label: key, state: "known", amount });
const inc = (key: string): CostRow => ({ key, label: key, state: "included" });

// Spec 11: rent 1,700 + extras → 2,045 / 24,540 a year
const rows = [k("electricity", 90), k("heating", 60), inc("water"), k("internet", 65), k("parking", 75), k("laundry", 25), k("insurance", 30)];
const t = housingTotal(1700, rows);
assert.equal(t.highCents, 204500); assert.equal(t.highCents * 12, 2454000); assert.ok(t.complete);

// income 4,000, other 1,200, savings 300
const b = budget(t.highCents, monthlyIncomeCents(4000, "monthly"), 120000, 30000);
assert.equal(b.remainingAfterHousingCents, 195500);
assert.equal(b.remainingAfterPlanCents, 45500);
assert.equal(b.housingSharePercent!.toFixed(1), "51.1");

// 1,763 biweekly ≈ 3,819.83
assert.equal((monthlyIncomeCents(1763, "biweekly") / 100).toFixed(2), "3819.83");

// everything included → 1,700
assert.equal(housingTotal(1700, [inc("electricity"), inc("water")]).highCents, 170000);

// electricity unknown → known 1,700, no complete total
const u = housingTotal(1700, [{ key: "e", label: "Electricity", state: "unknown" }]);
assert.equal(u.knownCents, 170000); assert.equal(u.complete, false); assert.deepEqual(u.missing, ["Electricity"]);

// income 0 → no percentage
assert.equal(budget(170000, 0, 0, 0).housingSharePercent, null);

// Spec 12: Home A 2,070 vs Home B 1,955 → 115/month, 1,380/year
const a = housingTotal(1650, [k("e", 150), k("h", 90), k("i", 75), k("p", 75), k("ins", 30)]).highCents;
const bb = housingTotal(1850, [inc("utilities"), k("i", 75), inc("p"), k("ins", 30)]).highCents;
assert.equal(a, 207000); assert.equal(bb, 195500); assert.equal(a - bb, 11500); assert.equal((a - bb) * 12, 138000);

// Spec 13: move-in cash 4,850; 1,800 paid → 3,050; 1,000 saved → 2,050 more
const m = (label: string, amount: number, paid = 0): MoveInRow => ({ key: label, label, kind: "upfront", amount, paid, enabled: true });
const mv = moveInCash([m("first", 1800, 1800), m("last", 1800), m("key", 50), m("movers", 400), m("setup", 100), m("essentials", 500), m("contingency", 200)], 1000);
assert.equal(mv.totalCents, 485000); assert.equal(mv.remainingCents, 305000); assert.equal(mv.extraSavingsNeededCents, 205000);

console.log("All renter-calc fixtures pass");
