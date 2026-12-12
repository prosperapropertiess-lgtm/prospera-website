// Rental analysis engine: shared shapes.

export type StageKey = "locate" | "lookup" | "scan" | "web" | "muse" | "price";
export type StageStatus = "waiting" | "running" | "done" | "error" | "skipped";
export interface Stage { status: StageStatus; note?: string | null; at?: string | null }
export type Stages = Partial<Record<StageKey, Stage>>;

export const STAGE_LABELS: Record<StageKey, string> = {
  locate: "Find the home on the map",
  lookup: "Look up the address online",
  scan: "Our own listing data",
  web: "Live ads on rental sites",
  muse: "Facebook Marketplace (Muse)",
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
  computedAt: string;
}

export interface Lookup {
  facts: { label: string; value: string; url: string | null }[];
  pastAds: { date: string | null; rent: number | null; url: string; site: string }[];
  links: { title: string; url: string }[];
}
