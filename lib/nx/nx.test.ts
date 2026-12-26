// Neighbourhood Explorer rules. Run: npx tsx --test lib/nx/nx.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregate, normalizeAddress, prepare, stat, type RentRow } from "./rent";
import { confidenceOf } from "./types";
import { scoreDistrict, type Prefs } from "./match";
import { districtAt, districts, districtBySlug } from "./data";

const row = (o: Partial<RentRow>): RentRow => ({ listingId: Math.random().toString(36), addressKey: null, unit: null, district: null, type: "apartment", cohort: "whole", beds: "2", price: 2000, lastSeen: "2026-12-20", ...o });

test("sample thresholds", () => {
  assert.equal(confidenceOf(15), "standard");
  assert.equal(confidenceOf(14), "limited");
  assert.equal(confidenceOf(5), "limited");
  assert.equal(confidenceOf(4), "insufficient");
});

test("median, mean and middle half", () => {
  const s = stat([1000, 2000, 3000, 4000]);
  assert.equal(s.median, 2500); assert.equal(s.mean, 2500); assert.equal(s.p25, 1750); assert.equal(s.p75, 3250);
  assert.deepEqual(stat([]), { n: 0, median: null, mean: null, p25: null, p75: null });
});

test("window, bad prices and reposts are dropped; different units stay", () => {
  const rows = [
    row({ listingId: "a", addressKey: "1 main st", unit: "1" }),
    row({ listingId: "b", addressKey: "1 main st", unit: "1" }), // repost of a
    row({ listingId: "c", addressKey: "1 main st", unit: "2" }), // another unit
    row({ listingId: "d", lastSeen: "2026-10-01" }),             // stale
    row({ listingId: "e", price: 0 }),                            // bad price
    row({ listingId: "a" }),                                      // same listing id
  ];
  const { rows: kept, dropped } = prepare(rows, "2026-11-20");
  assert.deepEqual(kept.map((r) => r.listingId), ["a", "c"]);
  assert.deepEqual(dropped, { stale: 1, badPrice: 1, dupes: 2 });
});

test("rooms never mix with whole homes; city counts unplaced rows", () => {
  const agg = aggregate([
    row({ district: "37", price: 2000 }), row({ district: "37", price: 2200 }),
    row({ cohort: "room", type: "room", price: 700, district: "37" }),
    row({ price: 1800 }), // no district: city only
    row({ type: "condo", price: 2500, district: "37" }), // condo: "any whole home" only
  ]);
  assert.equal(agg.city.all!["2"].n, 4);
  assert.equal(agg["37"].all!["2"].n, 3);
  assert.equal(agg["37"].apartment!["2"].n, 2);
  assert.equal(agg["37"].room!.any.n, 1);
  assert.equal(agg["37"].all!["2"].median, 2200);
});

test("address normalization", () => {
  assert.deepEqual(normalizeAddress("906 - 758 Kipps Lane"), { key: "758 kipps lane", unit: "906", houseNumber: true, query: "758 Kipps Lane" });
  assert.equal(normalizeAddress("Denview Ave")!.houseNumber, false);
  assert.equal(normalizeAddress("London, ON, Canada"), null);
  assert.equal(normalizeAddress("128 Oxford St E, London, ON")!.key, "128 oxford st e");
  assert.equal(normalizeAddress("Unit 5, 12 King St")!.unit, "5");
});

test("geography: all 42 official districts, real points land in the right one", () => {
  assert.equal(districts().length, 42);
  assert.equal(districtAt([-81.2486, 42.9850]), districtBySlug("central-london")!.id); // City Hall area
  assert.equal(districtAt([-81.0, 43.5]), null); // far outside London
  assert.ok(districts().every((d) => d.path.length > 20 && d.facts));
});

test("finder: unknown stays unknown, no inventory boost, coverage reported", () => {
  const d = districts()[0];
  const p: Prefs = { budget: 2000, strictBudget: false, beds: "2", homeType: "all", dest: null, mode: "drive", maxMinutes: 20, wants: [], walkMetres: 800, includeUnknown: true };
  const m = scoreDistrict(d, p, {}, {});
  assert.equal(m.score, null);
  assert.equal(m.coverage, 0);
  assert.ok(m.unknown.length === 1);
  const m2 = scoreDistrict(d, { ...p, wants: ["transit"] }, {}, {});
  assert.equal(m2.coverage, Math.round((10 / 40) * 100));
  assert.ok(m2.score != null);
  const hidden = scoreDistrict(d, { ...p, includeUnknown: false }, {}, {});
  assert.equal(hidden.hidden, true);
});

test("neighbours are real neighbours", async () => {
  const { neighboursOf } = await import("./data");
  const c = districtBySlug("central-london")!;
  const names = neighboursOf(c.id).map((id) => districts().find((d) => d.id === id)!.name);
  assert.ok(names.includes("North London") && names.includes("South London") && names.includes("East London"), names.join(","));
  assert.ok(!names.includes("Lambeth"));
});
