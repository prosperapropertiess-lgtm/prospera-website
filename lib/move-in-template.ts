// Move-in inspection checklists, and the walk-through for a given home.
// Rooms and items follow Prospera's own Property Survey checklist
// (05_Templates/24 Property Survey Chklst), in the order you walk it.
// Adding a section drops its whole checklist in; "Mark the rest Good"
// handles everything that's fine.
export const BEDROOM_ITEMS = ["Floors", "Walls", "Ceiling", "Lights/Fans", "Doors", "Windows", "Window coverings", "Screens", "Closets"];
export const BATHROOM_ITEMS = ["Floors", "Walls/Ceilings", "Lights/Fans", "Doors", "Windows/Screens/Curtain", "Sinks/Faucets", "Caulking", "Tub/Shower", "Toilet", "Countertops/Cabinets"];
export const LANDSCAPE_ITEMS = ["Trees/Shrubs", "Grass", "Ground Cover/Bark/Rock", "Watering system"];

export const ROOM_TEMPLATES: { name: string; items: string[] }[] = [
  { name: "General Exterior", items: ["Paint", "Dry rot", "Roof", "Gutters"] },
  { name: "General Interior", items: ["Paint", "Flooring"] },
  { name: "Outside Areas", items: ["Front porch", "Front yard", "Side yards", "Back yard", "Decks", "Driveway"] },
  { name: "Landscape, Front", items: LANDSCAPE_ITEMS },
  { name: "Landscape, Back", items: LANDSCAPE_ITEMS },
  { name: "Pool / Spa", items: ["Pool", "Spa", "Waterfall"] },
  { name: "Entry", items: ["Floors", "Walls/Ceiling", "Lights/Fans", "Doors/Closets", "Windows/Screens"] },
  { name: "Living Room", items: ["Floors", "Walls/Ceiling", "Lights/Fans", "Doors", "Windows/Screens", "Window coverings", "Fireplace"] },
  { name: "Family Room", items: ["Floors", "Walls/Ceiling", "Lights/Fans", "Doors", "Windows/Screens", "Window coverings", "Fireplace"] },
  { name: "Dining Room", items: ["Floors", "Walls/Ceilings", "Lights/Fans", "Doors", "Windows/Screens", "Window coverings"] },
  { name: "Hallway", items: ["Floors", "Walls/Ceiling", "Lights", "Doors", "Hardware", "Windows"] },
  { name: "Kitchen", items: ["Floors", "Walls/Ceilings", "Lights/Fans", "Doors", "Windows/Screens/Drape", "Sink/Faucets", "Dishwasher", "Garbage Disposal", "Stove/Oven/Microwave", "Refrigerator", "Countertops", "Cabinets"] },
  { name: "Master Bedroom", items: ["Floors", "Walls", "Ceiling", "Lights/Fans", "Doors", "Windows", "Window coverings", "Screens", "Fireplace", "Closets"] },
  { name: "Bedroom 1", items: BEDROOM_ITEMS },
  { name: "Bedroom 2", items: BEDROOM_ITEMS },
  { name: "Bedroom 3", items: BEDROOM_ITEMS },
  { name: "Bedroom 4", items: BEDROOM_ITEMS },
  { name: "Bedroom 5", items: BEDROOM_ITEMS },
  { name: "Master Bathroom", items: BATHROOM_ITEMS },
  { name: "Bathroom 2", items: BATHROOM_ITEMS },
  { name: "Bathroom 3", items: BATHROOM_ITEMS },
  { name: "Garage", items: ["Walls", "Floor", "Laundry area", "Door to house", "Door to front of garage", "Side garage door to outside"] },
  { name: "Laundry / Utility", items: ["Washer", "Dryer", "Sink/Faucets", "Walls/Ceilings", "Floor", "Lights/Fans", "Doors", "Windows/Screens/Curtain"] },
  { name: "General Systems", items: ["Electrical", "Plumbing", "Water Heater", "Heating", "Air-conditioning"] },
  { name: "Life Safety & Code", items: ["Smoke alarms", "Carbon monoxide detectors", "Fire extinguisher", "Bedroom egress windows", "Stair handrails", "Balcony / deck guardrails", "GFCI outlets", "Stair / hallway lighting", "Emergency exit paths clear"] },
  { name: "Moisture & Mold", items: ["Visible mold", "Musty odors", "Bathroom exhaust fan working", "Kitchen hood vent exhausts outside", "Foundation cracks / water staining", "Sump pump", "Signs of past flooding"] },
  { name: "Pest / Infestation", items: ["Rodent activity (droppings, nests)", "Insect activity (roaches, ants, bed bugs)", "Damaged screens / gaps at doors", "Sealed entry points"] },
  { name: "Lease Compliance", items: ["Unauthorized occupants", "Unauthorized pets", "Smoking / vaping evidence", "Cannabis growing", "Hoarding / excessive clutter"] },
  { name: "Mechanical & Emergency", items: ["Main water shutoff labeled & accessible", "Electrical panel labeled", "Furnace filter condition", "Hot water tank age & TPR valve", "Gas shutoff location", "Dryer vent clear (fire risk)"] },
];


const itemsFor = (name: string) => ROOM_TEMPLATES.find((t) => t.name === name)?.items ?? [];

export interface HomeFacts {
  bedrooms?: number | string | null;
  bathrooms?: number | string | null;
  property_type?: string | null;
  laundry_type?: string | null;
  parking?: boolean | null;
  parking_type?: string | null;
  appliances?: string[] | null;
}

/** The rooms to walk for this home, in walk order, each with its checklist.
 *  Built from what the listing already says, so nobody adds rooms by hand. */
export function walkthroughFor(home: HomeFacts | null): { name: string; items: string[] }[] {
  const type = (home?.property_type ?? "").toLowerCase();
  const unitOnly = /condo|apartment|basement|room|unit|suite/.test(type);
  const beds = Math.max(1, Math.min(6, Math.round(Number(home?.bedrooms) || 1)));
  const baths = Math.max(1, Math.min(4, Math.ceil(Number(home?.bathrooms) || 1)));
  const laundry = (home?.laundry_type ?? "").toLowerCase();
  const garage = /garage/.test((home?.parking_type ?? "").toLowerCase()) && !unitOnly;

  const rooms: { name: string; items: string[] }[] = [];
  if (!unitOnly) rooms.push({ name: "General Exterior", items: itemsFor("General Exterior") }, { name: "Outside Areas", items: itemsFor("Outside Areas") });
  rooms.push(
    { name: "Entry", items: itemsFor("Entry") },
    { name: "Living Room", items: itemsFor("Living Room").filter((i) => i !== "Fireplace") },
    { name: "Kitchen", items: itemsFor("Kitchen") },
  );
  for (let i = 1; i <= beds; i++) rooms.push({ name: beds === 1 ? "Bedroom" : `Bedroom ${i}`, items: BEDROOM_ITEMS });
  for (let i = 1; i <= baths; i++) rooms.push({ name: baths === 1 ? "Bathroom" : `Bathroom ${i}`, items: BATHROOM_ITEMS });
  if (laundry === "in-unit" || laundry === "in_unit") rooms.push({ name: "Laundry / Utility", items: itemsFor("Laundry / Utility").filter((i) => i !== "Washer" && i !== "Dryer") });
  if (garage) rooms.push({ name: "Garage", items: itemsFor("Garage") });
  rooms.push(
    { name: "General Systems", items: itemsFor("General Systems") },
    { name: "Life Safety & Code", items: itemsFor("Life Safety & Code") },
  );
  return rooms;
}

/** Appliances to log, straight from the listing (washer/dryer included). */
export function appliancesFor(home: HomeFacts | null): string[] {
  const list = (home?.appliances ?? []).filter((a) => typeof a === "string" && a.trim());
  return [...new Set(list.map((a) => a.trim()))];
}
