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
  { label: "Ready to rent", hint: "Clean, everything works", icon: "star" },
  { label: "A few small fixes", hint: "Paint, touch-ups, small repairs", icon: "construction" },
  { label: "Needs real work first", hint: "Flooring, repairs, bigger jobs", icon: "build" },
] as const;
export const LAUNDRY = ["In the unit", "Shared", "None"] as const;
export const AIR = ["Central air", "Window or wall units", "None"] as const;
export const PARKING = ["0", "1", "2", "3+"] as const;

export const NONE_OF_THESE = "None of these";
export const HIGHLIGHT_GROUPS: { title: string; icon: string; options: string[] }[] = [
  { title: "Inside the home", icon: "chair", options: ["Updated kitchen", "Updated bathroom", "Newer appliances", "Finished basement", "Lots of light", "Lots of storage"] },
  { title: "Outside the home", icon: "yard", options: ["Fenced yard", "Big yard", "Deck or patio", "Garage", "Private entrance"] },
  { title: "Living there", icon: "location_city", options: ["Quiet street", "Close to shopping", "Close to a bus route", "Near parks or trails", "Easy highway access", "Near a school, hospital or university"] },
];

export const CONCERNS = [
  "Busy road or noise", "Older appliances", "Old windows or drafty", "Small bedrooms",
  "Had pests before", "Trouble with a past tenant", "Repairs I've put off", "Nothing I know of",
] as const;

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
export const REPLY_SPEED = ["Same day", "In a day or two", "It can take a while"] as const;

export const REPAIRS = [
  { label: "Fix small things, tell me after", icon: "handyman" },
  { label: "Ask me first, every time", icon: "help" },
  { label: "Just handle it", icon: "verified" },
] as const;
export const PREP = ["I'll fix it", "Only what's needed", "I'd rather rent it as is"] as const;

export const RENTED_BEFORE = [
  { label: "Yes, I managed it myself", icon: "person" },
  { label: "Yes, with another company", icon: "apartment" },
  { label: "No, first time", icon: "key" },
] as const;
export const OCCUPANCY = ["Someone lives there now", "It's empty"] as const;
export const SERVICES = ["Full management", "Just find me a tenant", "Not sure yet"] as const;
export const TIMELINES = ["As soon as possible", "Within a month", "Just looking"] as const;

// Fields the landlord may write through the public fit link.
export const FIT_WRITABLE_FIELDS = [
  "landlord_name", "landlord_phone", "num_properties_owned",
  "property_address", "property_city", "occupancy_status",
  "property_condition", "laundry", "air_conditioning", "parking_spots",
  "highlights", "highlights_note", "concerns", "concerns_note",
  "rent_expectation", "rent_flexibility", "approx_monthly_rent",
  "update_frequency", "reply_speed", "repair_approval", "prep_willingness",
  "rented_before", "past_manager_note",
  "service_type", "timeline", "condition_notes",
] as const;

/** Clean one submitted value: trim strings, keep only short strings in arrays. */
export function cleanFitValue(v: unknown): unknown {
  if (typeof v === "string") return v.trim().slice(0, 2000) || null;
  if (Array.isArray(v)) return v.filter((x) => typeof x === "string").map((x) => x.slice(0, 100)).slice(0, 20);
  return v;
}
