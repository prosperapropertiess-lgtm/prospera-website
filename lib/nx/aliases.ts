// Common names people use for parts of London, and the official planning district each sits in.
// These are names, not boundaries: we never draw a shape for them. Each was checked by looking the
// name (or an address on its main street) up in OpenStreetMap and testing which official district it falls in.

export interface Alias { name: string; districtSlug: string; kind: "common name" | "part of"; basis: string }

export const ALIASES: Alias[] = [
  { name: "Downtown", districtSlug: "central-london", kind: "common name", basis: "City Hall and Dundas Place sit inside the Central London district." },
  { name: "Old North", districtSlug: "north-london", kind: "common name", basis: "Places named Old North on Richmond Street sit inside the North London district." },
  { name: "Old South", districtSlug: "south-london", kind: "common name", basis: "Places named Old South on Wortley Road sit inside the South London district." },
  { name: "Wortley Village", districtSlug: "south-london", kind: "part of", basis: "OpenStreetMap places Wortley Village inside the South London district." },
  { name: "Old East Village", districtSlug: "east-london", kind: "part of", basis: "Its main stretch of Dundas Street (around 700 Dundas) sits inside the East London district." },
  { name: "Riverbend", districtSlug: "river-bend", kind: "common name", basis: "Another spelling of the River Bend district." },
  { name: "Pond Mills", districtSlug: "glen-cairn", kind: "part of", basis: "OpenStreetMap places Pond Mills inside the Glen Cairn district." },
  { name: "Summerside", districtSlug: "jackson", kind: "part of", basis: "OpenStreetMap places Summerside inside the Jackson district." },
  { name: "Sherwood Forest", districtSlug: "medway", kind: "part of", basis: "OpenStreetMap places Sherwood Forest inside the Medway district." },
  { name: "Cleardale", districtSlug: "highland", kind: "part of", basis: "OpenStreetMap places Cleardale inside the Highland district." },
];

export const aliasesFor = (slug: string) => ALIASES.filter((a) => a.districtSlug === slug);
