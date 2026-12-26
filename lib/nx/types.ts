// Neighbourhood Explorer: shared types (safe for server and browser).

export type Beds = "0" | "1" | "2" | "3" | "4+";
export type HomeType = "all" | "apartment" | "house" | "basement" | "townhouse" | "room";
export const BEDS: Beds[] = ["0", "1", "2", "3", "4+"];
export const BEDS_LABEL: Record<Beds, string> = { "0": "Studio", "1": "1 bedroom", "2": "2 bedrooms", "3": "3 bedrooms", "4+": "4+ bedrooms" };
export const HOME_TYPES: HomeType[] = ["all", "apartment", "house", "basement", "townhouse", "room"];
export const HOME_TYPE_LABEL: Record<HomeType, string> = {
  all: "Any whole home", apartment: "Apartment", house: "House", basement: "Basement unit", townhouse: "Townhouse", room: "Private room",
};

/** Sample-size rules. n >= 15 shown normally; 5–14 shown as "Limited data"; under 5 not shown. */
export const STANDARD_N = 15;
export const LIMITED_N = 5;
export type Confidence = "standard" | "limited" | "insufficient";
export const confidenceOf = (n: number): Confidence => (n >= STANDARD_N ? "standard" : n >= LIMITED_N ? "limited" : "insufficient");

export interface Stat { n: number; median: number | null; mean: number | null; p25: number | null; p75: number | null }
/** areaKey ("city" or a district id) -> home type -> beds ("any" for rooms) -> stat */
export type Aggregates = Record<string, Partial<Record<HomeType, Record<string, Stat>>>>;

export interface RentView {
  publishedAt: string;
  scanDate: string | null;
  windowStart: string;
  windowEnd: string;
  stale: boolean;
  aggregates: Aggregates;
  history: { month: string; aggregates: Aggregates }[]; // one per month, oldest first
  stats: Record<string, number>;
}

export interface DistrictLite {
  id: string; slug: string; name: string; areaKm2: number;
  path: string; labelXY: [number, number]; refXY: [number, number]; refLabel: string;
  aliases: string[];
  facts: DistrictFacts;
}

export interface DistrictFacts {
  grocery: number; gym: number; cafe: number; pharmacy: number; library: number; community: number; health: number; school: number;
  transitStops: number; stopsPerKm2: number;
  parksHa: number; parks: number; majorGreen: string[]; // named parks >= 10 ha or nature areas touching the district
  trails: { name: string; km: number }[];
  nearest: Partial<Record<"grocery" | "pharmacy" | "gym" | "cafe" | "transit" | "park", { name: string | null; m: number }>>;
  within: Record<"400" | "800" | "1200", { grocery: number; cafe: number; gym: number; transit: number; park: number }>;
}

export interface Destination { key: string; label: string; xy: [number, number] }
export type Mode = "drive" | "bike" | "walk";
export const MODE_LABEL: Record<Mode, string> = { drive: "Driving", bike: "Cycling", walk: "Walking" };
export type Commutes = Record<string, Record<string, Partial<Record<Mode, { min: number; km: number } | null>>>>;

export interface ProsperaHomeLite { id: string; slug: string | null; address: string; price: number; bedrooms: number | null; district: string | null; xy: [number, number] | null }
