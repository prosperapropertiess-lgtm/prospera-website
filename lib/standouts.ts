// "What makes it stand out": the few real things that set one home apart.
// Built only from facts saved on the listing (and the market scan for price),
// never from AI text, so every card is true and no two homes read the same.

import type { TypicalRent } from "@/lib/market/typical-rent";

export interface Standout {
  key: string;
  headline: string; // the fact, short
  detail: string;   // why it matters, in plain words
  score: number;    // higher = shown first
}

export interface PriceStandout {
  saving: number;   // dollars a month below typical
  typical: number;
  count: number;
  scannedOn: string;
  bedrooms: number;
}

type P = Record<string, unknown>;
const NAMES: Record<string, string> = { heat: "Heat", hydro: "Hydro", water: "Water", gas: "Gas", internet: "Internet" };
const ORDER = ["heat", "hydro", "water", "gas", "internet"];

function list(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

export function priceStandout(p: P, typical: TypicalRent | null): PriceStandout | null {
  const price = Number(p.price);
  const beds = Number(p.bedrooms);
  if (!typical || !Number.isFinite(price) || price <= 0) return null;
  const saving = Math.round((typical.median - price) / 5) * 5;
  if (saving < 50) return null; // only worth saying when it's real money
  return { saving, typical: typical.median, count: typical.count, scannedOn: typical.scannedOn, bedrooms: beds };
}

export function buildStandouts(p: P): Standout[] {
  const out: Standout[] = [];
  const add = (s: Standout) => out.push(s);

  // Utilities the owner pays
  const detail = (p.utilities_detail ?? {}) as Record<string, { included?: boolean; avg_cost?: number | string }>;
  const inc = ORDER.filter((k) => detail[k]?.included);
  if (inc.length) {
    const all = ORDER.filter((k) => k in detail).every((k) => detail[k]?.included);
    const saved = inc.reduce((s, k) => s + (Number(detail[k]?.avg_cost) > 0 ? Number(detail[k]?.avg_cost) : 0), 0);
    add({
      key: "utilities",
      headline: all ? "All utilities included" : `${list(inc.map((k, i) => (i ? NAMES[k].toLowerCase() : NAMES[k])))} included`,
      detail: saved > 0
        ? `That's about $${Math.round(saved)} a month you don't pay on top of rent.`
        : `${["", "One less bill", "Two fewer bills", "Three fewer bills", "Four fewer bills"][inc.length] || "Fewer bills"} to set up and pay each month.`,
      score: 90 + inc.length,
    });
  }

  if (p.laundry_type === "in-unit") {
    add({ key: "laundry", headline: "Washer and dryer inside", detail: "Do laundry any time. No coins, no sharing, no laundromat.", score: 80 });
  } else if (p.laundry_type === "shared") {
    add({ key: "laundry", headline: "Free laundry on site", detail: "Shared machines, and you don't pay per load.", score: 45 });
  }

  const spaces = Number(p.parking_spaces) || 0;
  if (["driveway", "garage", "underground", "lot"].includes(String(p.parking_type))) {
    const where = p.parking_type === "garage" ? "garage" : p.parking_type === "underground" ? "underground" : p.parking_type === "lot" ? "lot" : "driveway";
    add({
      key: "parking",
      headline: spaces > 1 ? `${spaces} parking spots` : "Your own parking spot",
      detail: `In the ${where}. No hunting for a spot on the street.`,
      score: 70 + Math.min(spaces, 3),
    });
  }

  const beds = Number(p.bedrooms) || 0;
  const baths = Number(p.bathrooms) || 0;
  if (baths >= 2) {
    add({ key: "baths", headline: `${baths % 1 ? baths.toFixed(1) : baths} bathrooms`, detail: beds >= 2 ? "Less waiting in the morning." : "One for you, one for guests.", score: 60 + baths });
  }

  const sqft = Number(p.sqft) || 0;
  if (sqft >= 1200 || (beds >= 2 && sqft / beds >= 600)) {
    add({ key: "space", headline: `${sqft.toLocaleString()} sq ft`, detail: "Lots of room to spread out and store your things.", score: 55 + Math.min(sqft / 200, 10) });
  }

  if (p.outdoor_space === "yard") add({ key: "outdoor", headline: "Private yard", detail: "Outdoor space that's just yours.", score: 58 });
  else if (["deck", "patio", "balcony"].includes(String(p.outdoor_space))) {
    const name = String(p.outdoor_space);
    add({ key: "outdoor", headline: `Your own ${name}`, detail: "Fresh air without leaving home.", score: 48 });
  }

  if (p.furnished === true) add({ key: "furnished", headline: "Comes furnished", detail: "Move in without buying or hauling furniture.", score: 65 });
  if (p.pet_friendly === true) add({ key: "pets", headline: "Pets welcome", detail: "Bring your pet with you.", score: 62 });

  const appliances = ((p.appliances as string[] | null) ?? []).map((a) => a.toLowerCase());
  if (appliances.includes("dishwasher")) add({ key: "dishwasher", headline: "Dishwasher", detail: "Skip the sink full of dishes.", score: 40 });
  if (p.ac === true) add({ key: "ac", headline: "Air conditioning", detail: "Stay cool through the summer.", score: 35 });
  if (p.storage === true) add({ key: "storage", headline: "Extra storage", detail: "Space for bikes, boxes and seasonal things.", score: 30 });

  return out.sort((a, b) => b.score - a.score);
}
