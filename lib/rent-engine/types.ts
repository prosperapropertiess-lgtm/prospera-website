// Rental analysis engine: shared shapes.

export type StageKey = "locate" | "lookup" | "scan" | "web" | "muse" | "fit" | "price";
export type StageStatus = "waiting" | "running" | "done" | "error" | "skipped";
export interface Stage { status: StageStatus; note?: string | null; at?: string | null; started?: string | null }
export type Stages = Partial<Record<StageKey, Stage>>;

export const STAGE_LABELS: Record<StageKey, string> = {
  locate: "Find the home on the map",
  lookup: "Look up the address online",
  scan: "Our own listing data",
  web: "Live ads on rental sites",
  muse: "Facebook Marketplace right now (Muse)",
  fit: "Owner's fit form",
  price: "Work out the price",
};

export interface Home {
  beds: number;
  baths: number | null;
  type: "apartment" | "condo" | "townhouse" | "house" | "basement" | "duplex" | null;
  parking: "none" | "street" | "driveway" | "garage" | null;
  laundry: "in-unit" | "shared" | "none" | null;
  sqft: number | null;
  utilities: "none" | "some" | "all" | null;
  condition: "updated" | "average" | "dated" | null;
  ac: boolean | null;
  yard: boolean | null;
  notes: string | null;
}

export type CompSource = "scan" | "kijiji_db" | "web" | "muse";
export const SOURCE_LABELS: Record<CompSource, string> = {
  scan: "Our scan (Facebook Marketplace)",
  kijiji_db: "Our saved ads (Kijiji)",
  web: "Live web search",
  muse: "Muse (Facebook Marketplace)",
};

export interface Adjustment { label: string; amount: number }

export interface EngineComp {
  id: string;
  source: CompSource;
  site: string | null;        // Kijiji, Rentals.ca, Facebook Marketplace…
  title: string | null;
  address: string | null;
  area: string | null;
  lat: number | null;
  lng: number | null;
  km: number | null;
  rent: number;
  beds: number | null;
  baths: number | null;
  type: string | null;
  laundry: string | null;
  parking: string | null;
  sqft: number | null;
  seen: string | null;        // YYYY-MM-DD we first saw it (or the ad date)
  url: string | null;
  description: string | null;
  // Extra detail Muse can read off a Marketplace ad.
  vsHome?: string | null;           // "Has: garage. Doesn't have: in-unit laundry."
  features?: Record<string, boolean | null> | null;
  utilities?: string | null;
  photos?: string[] | null;
  available?: string | null;
  daysListed?: number | null;
  check?: string | null;            // "low" | "typical" | "high" vs our scan
  // Filled by the pricing step.
  weight?: number;
  adjusted?: number;
  adjustments?: Adjustment[];
  used?: boolean;
}

export interface Premiums {
  bedStep: number | null;     // one more bedroom, from our scan
  bath: number;               // one more bathroom
  laundry: number | null;     // in-unit vs not
  garage: number | null;
  parking: number | null;     // any parking vs none
  basement: number | null;    // basement vs above ground
  basis: string[];            // plain words on where each came from
}

export interface PriceResult {
  low: number; market: number; premium: number;
  confidence: "high" | "medium" | "low";
  usedComps: number;
  effectiveComps: number;
  sources: { source: CompSource; n: number }[];
  nearby: { within1: number; within3: number };
  scanGroup: { label: string; n: number; median: number; p25: number; p75: number } | null;
  premiums: Premiums;
  area: string | null;
  summary: { headline: string; points: string[]; advice: string[] } | null;
  opportunity: Opportunity | null;
  computedAt: string;
}

/** Is this owner worth taking on? Plain signals, each from something we know. */
export interface Opportunity {
  expected: number | null;          // the rent the owner has in mind
  gapPct: number | null;            // expected vs our market price, + means they want more
  signals: { tone: "good" | "watch" | "bad"; text: string }[];
}

export interface Owner { name: string | null; phone: string | null; email: string | null }

/** The fit form answers we use (discovery_calls row). */
export interface FitAnswers {
  property_condition: string | null; laundry: string | null; air_conditioning: string | null; parking_spots: string | null;
  highlights: string[] | null; highlights_note: string | null; concerns: string[] | null; concerns_note: string | null;
  rent_expectation: string | null; rent_utilities?: string | null; rent_basis: string | null; rent_last_rented: string | null; rent_flexibility: string | null;
  occupancy_status: string | null; tenant_needed_by: string | null; rented_before: string | null; past_manager_note: string | null;
  service_type: string | null; timeline: string | null; condition_notes: string | null; update_frequency: string | null;
  fit_submitted_at: string | null;
}

export interface Lookup {
  facts: { label: string; value: string; url: string | null }[];
  pastAds: { date: string | null; rent: number | null; url: string; site: string }[];
  links: { title: string; url: string }[];
}
