// Shared option lists for the landlord fit questionnaire (/fit and /fit/[token]).
// The web form already collects type, beds and baths, so this only asks what
// decides fit: how good the place is, and how the owner likes to work.

export const CITIES = ["London", "St. Thomas", "Strathroy", "Somewhere else"] as const;

// Rent ranges; `mid` is stored as approx_monthly_rent so the onboarding wizard has a number to start from.
export const RENT_RANGES: { label: string; mid: number }[] = [
  { label: "Under $1,500", mid: 1400 },
  { label: "$1,500 – $1,800", mid: 1650 },
  { label: "$1,800 – $2,100", mid: 1950 },
  { label: "$2,100 – $2,400", mid: 2250 },
  { label: "$2,400 – $2,800", mid: 2600 },
  { label: "$2,800 – $3,200", mid: 3000 },
  { label: "Over $3,200", mid: 3400 },
];

export const CONDITIONS = [
  { label: "Yes, ready now", hint: "Clean, everything works", icon: "star" },
  { label: "A few small fixes", hint: "Paint, touch-ups, small repairs", icon: "construction" },
  { label: "Needs real work first", hint: "Flooring, repairs, bigger jobs", icon: "build" },
] as const;
export const LAUNDRY = ["In the unit", "Shared", "None"] as const;
export const AIR = ["Central air", "Window or wall units", "None"] as const;
export const PARKING = ["0", "1", "2", "3+"] as const;

/** Each group has its own "None of these"; it's saved as e.g. "None of these (Inside the home)". */
export const noneFor = (group: string) => `None of these (${group})`;
export const isNone = (v: string) => v.startsWith("None of these (");
export const HIGHLIGHT_GROUPS: { title: string; icon: string; options: string[] }[] = [
  { title: "Inside the home", icon: "chair", options: ["Updated kitchen", "Updated bathroom", "Newer appliances", "Finished basement", "Lots of light", "Lots of storage"] },
  { title: "Outside the home", icon: "yard", options: ["Fenced yard", "Big yard", "Deck or patio", "Garage", "Private entrance"] },
  { title: "Living there", icon: "location_city", options: ["Quiet street", "Close to shopping", "Close to a bus route", "Near parks or trails", "Easy highway access", "Near a school, hospital or university"] },
];

export const CONCERN_GROUPS: { title: string; icon: string; options: string[] }[] = [
  { title: "Inside the home", icon: "chair", options: ["Older kitchen or bathroom", "Older appliances", "Small bedrooms", "Drafty or old windows", "Needs paint or flooring", "Had pests before"] },
  { title: "Outside the home", icon: "yard", options: ["Small or no yard", "Yard needs work", "Shared driveway", "Street parking only"] },
  { title: "Living there", icon: "location_city", options: ["Busy road or noisy", "Far from a bus route", "Far from shopping"] },
];

/** Does the rent they have in mind include utilities? Market prices are usually without them. */
export const RENT_UTILITIES = ["Not included", "Some included", "All included", "Not sure"] as const;

export const RENT_SOURCE = ["I've rented it for that", "It's what I think it's worth", "I'm not sure"] as const;
export const LAST_RENTED = ["This year", "1 to 2 years ago", "More than 2 years ago"] as const;

export const RENT_FLEXIBILITY = [
  { label: "That's my number", icon: "lock" },
  { label: "A little room", icon: "tune" },
  { label: "I want it rented fast", icon: "bolt" },
  { label: "I want your advice", icon: "forum" },
] as const;

export const UPDATES = [
  { label: "Every day", icon: "today" },
  { label: "Once a week", icon: "date_range" },
  { label: "Only the big stuff", icon: "notifications" },
] as const;
export const RENTED_BEFORE = [
  { label: "Yes, I managed it myself", icon: "person" },
  { label: "Yes, with another company", icon: "apartment" },
  { label: "No, first time", icon: "key" },
] as const;
export const OCCUPANCY = [
  { label: "It's empty", icon: "door_open" },
  { label: "Someone lives there now", icon: "person" },
] as const;
/** The 1st of each of the next 3 months, from today, so the options never go stale. */
export function neededByOptions(now = new Date()): string[] {
  return [1, 2, 3].map((n) => new Date(now.getFullYear(), now.getMonth() + n, 1)
    .toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" }))
    .concat("Not sure yet");
}
export const SERVICES = ["Full management", "Just find me a tenant", "Not sure yet"] as const;
export const TIMELINES = ["As soon as possible", "Within a month", "Just looking"] as const;

// Fields the landlord may write through the public fit link.
export const FIT_WRITABLE_FIELDS = [
  "landlord_name", "landlord_phone", "num_properties_owned",
  "property_address", "property_city", "occupancy_status",
  "property_condition", "laundry", "air_conditioning", "parking_spots",
  "highlights", "highlights_note", "concerns", "concerns_note",
  "rent_expectation", "rent_utilities", "rent_basis", "rent_last_rented", "rent_flexibility", "approx_monthly_rent",
  "update_frequency", "tenant_needed_by",
  "rented_before", "past_manager_note",
  "service_type", "timeline", "condition_notes",
] as const;

/** Clean one submitted value: trim strings, keep only short strings in arrays. */
export function cleanFitValue(v: unknown): unknown {
  if (typeof v === "string") return v.trim().slice(0, 2000) || null;
  if (Array.isArray(v)) return v.filter((x) => typeof x === "string").map((x) => x.slice(0, 100)).slice(0, 20);
  return v;
}
