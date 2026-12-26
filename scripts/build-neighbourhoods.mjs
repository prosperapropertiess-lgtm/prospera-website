#!/usr/bin/env node
// Builds the static data behind the Neighbourhood Explorer (residents site).
//
//   node scripts/build-neighbourhoods.mjs
//
// Pulls, then writes to lib/nx/data/*.json and public/nx/layers.json:
//   1. Official City of London planning districts (geometry + names)       -> districts.json
//   2. OpenStreetMap: Thames River, major roads                            -> basemap (in districts.json)
//   3. OpenStreetMap: groceries, gyms, cafés, pharmacies, libraries, parks,
//      nature areas, trails, schools, clinics, bus stops                   -> places.json + layers.json
//   4. Common destinations (geocoded) + network routing times from each
//      district's reference point by car, bike and on foot                 -> commutes.json
//
// Safe to re-run. Every file records where it came from and when.
// Free services only, used politely: one request at a time, cached results committed to the repo.

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "lib/nx/data");
const PUB = path.join(ROOT, "public/nx");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(PUB, { recursive: true });

const UA = "prospera-neighbourhoods/1.0 (+https://residents.prosperaproperties.co/neighbourhoods)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = new Date().toISOString();

async function get(url, opts = {}) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url, { ...opts, headers: { "User-Agent": UA, ...(opts.headers || {}) } }).catch((e) => ({ ok: false, status: 0, e }));
    if (r.ok) return r.json();
    console.warn(`  retry ${i + 1} (${r.status}) ${url.slice(0, 90)}`);
    await sleep(5000 * (i + 1));
  }
  throw new Error(`failed: ${url}`);
}

const overpass = (q) => get("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } });

// ── geometry helpers ─────────────────────────────────────────────────────────
const slugify = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const rings = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates); // -> polygons[] of rings[]
function inRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inGeom = (pt, g) => rings(g).some((poly) => inRing(pt, poly[0]) && !poly.slice(1).some((h) => inRing(pt, h)));

function dp(points, tol) {
  if (points.length < 3) return points;
  const sq = (p, a, b) => {
    let [x, y] = a; let dx = b[0] - x, dy = b[1] - y;
    if (dx || dy) { const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy); if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; } }
    dx = p[0] - x; dy = p[1] - y; return dx * dx + dy * dy;
  };
  const keep = new Uint8Array(points.length); keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]]; const t2 = tol * tol;
  while (stack.length) {
    const [f, l] = stack.pop(); let max = 0, idx = 0;
    for (let i = f + 1; i < l; i++) { const d = sq(points[i], points[f], points[l]); if (d > max) { max = d; idx = i; } }
    if (max > t2) { keep[idx] = 1; stack.push([f, idx], [idx, l]); }
  }
  return points.filter((_, i) => keep[i]);
}
const round = (n, d = 5) => Math.round(n * 10 ** d) / 10 ** d;
const simplifyGeom = (g, tol) => {
  const polys = rings(g).map((poly) => poly.map((r) => dp(r, tol).map(([x, y]) => [round(x), round(y)])).filter((r) => r.length >= 4));
  return { type: "MultiPolygon", coordinates: polys.filter((p) => p.length) };
};
function haversine(a, b) {
  const r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(b[1] - a[1]) / 2) ** 2 + Math.cos(r(a[1])) * Math.cos(r(b[1])) * Math.sin(r(b[0] - a[0]) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}
function ringArea(ring) { // square metres, small-area approximation
  const lat0 = ring[0][1] * Math.PI / 180, kx = 111320 * Math.cos(lat0), ky = 110540;
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[j][0] * kx) * (ring[i][1] * ky) - (ring[i][0] * kx) * (ring[j][1] * ky);
  return Math.abs(s / 2);
}
const geomArea = (g) => rings(g).reduce((s, poly) => s + ringArea(poly[0]) - poly.slice(1).reduce((h, r) => h + ringArea(r), 0), 0);

// A point well inside the polygon (largest distance to any edge on a refined grid) — never the bare centroid,
// which can fall outside an odd-shaped district.
function interiorPoint(g) {
  const polys = rings(g);
  const main = polys.reduce((a, b) => (ringArea(b[0]) > ringArea(a[0]) ? b : a));
  const xs = main[0].map((p) => p[0]), ys = main[0].map((p) => p[1]);
  let [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const edgeDist = (pt) => {
    let best = Infinity;
    for (const r of main) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[j], b = r[i]; const dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      const ex = a[0] + t * dx - pt[0], ey = a[1] + t * dy - pt[1]; best = Math.min(best, ex * ex + ey * ey);
    }
    return best;
  };
  let best = null, bestD = -1;
  for (let pass = 0; pass < 3; pass++) {
    const n = 24;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const pt = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * j) / n];
      if (!inGeom(pt, { type: "Polygon", coordinates: main })) continue;
      const d = edgeDist(pt); if (d > bestD) { bestD = d; best = pt; }
    }
    const wx = (x1 - x0) / 6, wy = (y1 - y0) / 6;
    [x0, x1, y0, y1] = [best[0] - wx, best[0] + wx, best[1] - wy, best[1] + wy];
  }
  return [round(best[0]), round(best[1])];
}

// ── 1. districts ─────────────────────────────────────────────────────────────
console.log("1/4 planning districts (City of London)…");
const DISTRICT_URL = "https://maps.london.ca/server/rest/services/PlanningDistricts/MapServer/0/query?where=1%3D1&outFields=*&returnGeometry=true&outSR=4326&f=geojson";
const raw = await get(DISTRICT_URL);
const districts = raw.features.map((f) => {
  const p = f.properties; const name = String(p.GIS_FeatureKey).trim();
  return {
    id: String(p.GIS_ID), slug: slugify(name), name,
    infoUrl: p.NeighbourhoodInformation || null,
    lastEdited: p.LastEditDate ? new Date(p.LastEditDate).toISOString().slice(0, 10) : null,
    areaKm2: Math.round((geomArea(f.geometry) / 1e6) * 10) / 10,
    geometry: simplifyGeom(f.geometry, 0.00004), // ~4 m: used for placing addresses in districts
    display: simplifyGeom(f.geometry, 0.0003),   // ~30 m: used for drawing
  };
}).sort((a, b) => a.name.localeCompare(b.name));
for (const d of districts) d.ref = interiorPoint(d.geometry);

let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
for (const d of districts) for (const poly of d.display.coordinates) for (const [x, y] of poly[0]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
const bbox = [minY, minX, maxY, maxX]; // s,w,n,e for Overpass
const lat0 = ((minY + maxY) / 2) * Math.PI / 180;
const W = 1000, K = W / ((maxX - minX) * Math.cos(lat0)), H = Math.round((maxY - minY) * K);
const proj = ([x, y]) => [Math.round((x - minX) * Math.cos(lat0) * K * 10) / 10, Math.round((maxY - y) * K * 10) / 10];
const pathOf = (g) => rings(g).map((poly) => poly.map((r) => "M" + r.map((p) => proj(p).join(",")).join("L") + "Z").join("")).join("");
const lineOf = (pts) => "M" + pts.map((p) => proj(p).join(",")).join("L");

// ── 2. basemap ───────────────────────────────────────────────────────────────
console.log("2/4 river and major roads (OpenStreetMap)…");
const bb = bbox.join(",");
const base = await overpass(`[out:json][timeout:180];(way["waterway"="river"]["name"~"Thames"](${bb});way["highway"~"^(motorway|trunk|primary)$"](${bb}););out geom;`);
const river = [], roads = { motorway: [], trunk: [], primary: [] };
const roadNames = new Map();
for (const w of base.elements) {
  if (!w.geometry) continue;
  const pts = dp(w.geometry.map((g) => [g.lon, g.lat]), 0.0002);
  if (pts.length < 2) continue;
  if (w.tags.waterway) river.push(lineOf(pts));
  else {
    const k = w.tags.highway; roads[k].push(lineOf(pts));
    if (w.tags.name && (k === "motorway" || k === "trunk" || k === "primary")) {
      const mid = pts[Math.floor(pts.length / 2)];
      if (!roadNames.has(w.tags.name)) roadNames.set(w.tags.name, { name: w.tags.name, len: 0, at: mid });
      roadNames.get(w.tags.name).len += pts.length;
    }
  }
}
await sleep(3000);

// ── 3. places ────────────────────────────────────────────────────────────────
console.log("3/4 everyday places, parks and trails (OpenStreetMap)…");
const CAT = [
  ["grocery", `nwr["shop"="supermarket"](${bb});`],
  ["gym", `nwr["leisure"="fitness_centre"](${bb});`],
  ["cafe", `nwr["amenity"="cafe"](${bb});`],
  ["pharmacy", `nwr["amenity"="pharmacy"](${bb});`],
  ["library", `nwr["amenity"="library"](${bb});`],
  ["community", `nwr["amenity"="community_centre"](${bb});nwr["leisure"="sports_centre"]["name"](${bb});`],
  ["health", `nwr["amenity"~"^(hospital|clinic)$"](${bb});`],
  ["school", `nwr["amenity"="school"]["name"](${bb});`],
  ["transit", `node["highway"="bus_stop"](${bb});`],
];
const placesRaw = await overpass(`[out:json][timeout:240];(${CAT.map((c) => c[1]).join("")});out center tags;`);
await sleep(3000);
const catOf = (t) => {
  if (t.shop === "supermarket") return "grocery";
  if (t.leisure === "fitness_centre") return "gym";
  if (t.amenity === "cafe") return "cafe";
  if (t.amenity === "pharmacy") return "pharmacy";
  if (t.amenity === "library") return "library";
  if (t.amenity === "community_centre" || t.leisure === "sports_centre") return "community";
  if (t.amenity === "hospital" || t.amenity === "clinic") return "health";
  if (t.amenity === "school") return "school";
  if (t.highway === "bus_stop") return "transit";
  return null;
};
const districtOf = (pt) => districts.find((d) => inGeom(pt, d.geometry))?.id ?? null;
const places = [];
const seen = new Set();
for (const e of placesRaw.elements) {
  const t = e.tags || {}; const cat = catOf(t); if (!cat) continue;
  const lon = e.lon ?? e.center?.lon, lat = e.lat ?? e.center?.lat; if (lon == null) continue;
  const pt = [round(lon), round(lat)];
  const d = districtOf(pt); if (!d) continue; // outside the city
  const name = t.name || null;
  if (cat !== "transit" && !name) continue;
  const key = `${cat}|${name}|${pt[0].toFixed(3)}|${pt[1].toFixed(3)}`; if (seen.has(key)) continue; seen.add(key);
  const p = { id: `${e.type[0]}${e.id}`, cat, name, pt, d };
  if (cat === "school") { const op = t.operator || ""; p.note = /catholic/i.test(op) ? "Catholic board" : /thames valley/i.test(op) ? "Thames Valley board" : /conseil|catholique|viamonde/i.test(op) ? "French-language board" : t["isced:level"] ? undefined : undefined; }
  if (cat === "health") p.note = t.amenity === "hospital" ? "Hospital" : "Clinic";
  places.push(p);
}

// Parks and nature areas, with real mapped area so a pocket park isn't counted like a forest.
const greenRaw = await overpass(`[out:json][timeout:240];(way["leisure"="park"]["name"](${bb});relation["leisure"="park"]["name"](${bb});way["leisure"="nature_reserve"](${bb});relation["leisure"="nature_reserve"](${bb});way["boundary"="protected_area"]["name"](${bb});relation["boundary"="protected_area"]["name"](${bb}););out geom;`);
await sleep(3000);
const green = new Map();
for (const e of greenRaw.elements) {
  const t = e.tags || {}; if (!t.name || /storm ?water|\bSWM\b/i.test(t.name)) continue;
  let polys = [];
  if (e.type === "way" && e.geometry) polys = [[e.geometry.map((g) => [g.lon, g.lat])]];
  if (e.type === "relation" && e.members) polys = e.members.filter((m) => m.role === "outer" && m.geometry).map((m) => [m.geometry.map((g) => [g.lon, g.lat])]);
  polys = polys.filter((p) => p[0].length >= 4);
  if (!polys.length) continue;
  const g = { type: "MultiPolygon", coordinates: polys };
  const ha = geomArea(g) / 1e4;
  const ref = interiorPoint(g);
  const d = districtOf(ref); // the area's own centre must be inside the city
  if (!d) continue;
  const nature = t.leisure === "nature_reserve" || t.boundary === "protected_area" || /\b(ESA|woods?|forest|bog|valley|meadows?|ponds?)\b/i.test(t.name);
  const k = t.name.toLowerCase();
  const prev = green.get(k);
  const touched = districts.filter((dd) => polys.some((p) => p[0].some((pt, i) => i % 5 === 0 && inGeom(pt, dd.geometry)))).map((dd) => dd.id);
  if (prev) { prev.ha += ha; prev.ds = [...new Set([...prev.ds, ...touched, d])]; prev.nature ||= nature; continue; }
  green.set(k, { id: `${e.type[0]}${e.id}`, cat: nature ? "nature" : "park", name: t.name, pt: [round(ref[0]), round(ref[1])], d, ds: [...new Set([d, ...touched])], ha, nature, esa: /\bESA\b|environmentally significant/i.test(t.name + " " + (t.description || "")) });
}
for (const g of green.values()) {
  g.ha = Math.round(g.ha * 10) / 10;
  g.cat = g.nature && g.ha >= 5 ? "nature" : "park";
  if (g.ha < 0.2) continue;
  places.push({ id: g.id, cat: g.cat, name: g.name, pt: g.pt, d: g.d, ds: g.ds, ha: g.ha, ...(g.esa ? { esa: true } : {}) });
}

// Named trail routes, with the length that runs through the city.
const trailRaw = await overpass(`[out:json][timeout:240];relation["route"~"^(hiking|foot|bicycle)$"]["name"](${bb});out geom;`);
await sleep(3000);
const trails = [];
for (const r of trailRaw.elements) {
  const name = r.tags?.name; if (!name || !r.members) continue;
  let m = 0; const ds = new Set();
  for (const mem of r.members) {
    if (!mem.geometry) continue;
    const pts = mem.geometry.map((g) => [g.lon, g.lat]);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const d = districtOf(mid); if (!d) continue;
      m += haversine(a, b); if (i % 4 === 0) ds.add(d);
    }
  }
  if (m < 1000 || !ds.size) continue;
  trails.push({ id: `r${r.id}`, name, km: Math.round(m / 100) / 10, kind: r.tags.route, ds: [...ds] });
}
trails.sort((a, b) => b.km - a.km);

// ── 4. destinations + routing ───────────────────────────────────────────────
console.log("4/4 destinations and travel times (OpenStreetMap routing)…");
const DESTS = [
  { key: "downtown", label: "Downtown (City Hall)", q: "London City Hall, 300 Dufferin Avenue, London, Ontario" },
  { key: "western", label: "Western University", q: "Western University, London, Ontario" },
  { key: "fanshawe", label: "Fanshawe College (main campus)", q: "Fanshawe College, London, Ontario" },
  { key: "victoria", label: "Victoria Hospital", q: "Victoria Hospital, London, Ontario" },
  { key: "university-hospital", label: "University Hospital", q: "University Hospital, London, Ontario" },
  { key: "strathroy", label: "Strathroy (town centre)", q: "Strathroy, Ontario" },
];
for (const d of DESTS) {
  const r = await get(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ca&q=${encodeURIComponent(d.q)}`);
  if (!r[0]) throw new Error(`destination not found: ${d.q}`);
  d.pt = [round(+r[0].lon), round(+r[0].lat)]; d.found = r[0].display_name;
  console.log(`  ${d.label}: ${d.found.slice(0, 80)}`);
  await sleep(1100);
}

const MODES = [["drive", "routed-car"], ["bike", "routed-bike"], ["walk", "routed-foot"]];
const coords = [...districts.map((d) => d.ref), ...DESTS.map((d) => d.pt)].map((p) => p.join(",")).join(";");
const src = districts.map((_, i) => i).join(";"), dst = DESTS.map((_, i) => districts.length + i).join(";");
const commutes = {};
for (const [mode, profile] of MODES) {
  const r = await get(`https://routing.openstreetmap.de/${profile}/table/v1/driving/${coords}?sources=${src}&destinations=${dst}&annotations=duration,distance`);
  if (r.code !== "Ok") throw new Error(`routing ${mode}: ${r.code}`);
  districts.forEach((d, i) => {
    if (mode === "drive") { d.refLabel = r.sources[i].name ? `near ${r.sources[i].name}` : "inside the district"; d.refSnapM = Math.round(r.sources[i].distance); }
    commutes[d.id] ??= {};
    DESTS.forEach((dest, j) => {
      const s = r.durations[i][j], m = r.distances[i][j];
      commutes[d.id][dest.key] ??= {};
      commutes[d.id][dest.key][mode] = s == null ? null : { min: Math.max(1, Math.round(s / 60)), km: Math.round(m / 100) / 10 };
    });
  });
  await sleep(2000);
}

// ── write ────────────────────────────────────────────────────────────────────
const label = (pt) => proj(pt);
const districtsOut = {
  source: { url: DISTRICT_URL.split("?")[0], retrievedAt: now, attribution: "Planning districts: City of London, Open Government Licence – London" },
  view: { w: W, h: H },
  base: {
    attribution: "River and roads © OpenStreetMap contributors (ODbL)",
    river, roads,
    roadLabels: [...roadNames.values()].sort((a, b) => b.len - a.len).slice(0, 10).map((r) => ({ name: r.name, xy: label(r.at) })),
  },
  projection: { minX, maxY, lat0, k: K },
  districts: districts.map((d) => ({
    id: d.id, slug: d.slug, name: d.name, infoUrl: d.infoUrl, lastEdited: d.lastEdited, areaKm2: d.areaKm2,
    ref: d.ref, refLabel: d.refLabel, refXY: proj(d.ref),
    path: pathOf(d.display),
    labelXY: proj(d.ref),
  })),
};
fs.writeFileSync(path.join(OUT, "districts.json"), JSON.stringify(districtsOut));
fs.writeFileSync(path.join(OUT, "geometry.json"), JSON.stringify({ retrievedAt: now, districts: districts.map((d) => ({ id: d.id, geometry: d.geometry })) }));
fs.writeFileSync(path.join(OUT, "places.json"), JSON.stringify({
  source: { url: "https://overpass-api.de/", retrievedAt: now, attribution: "Places, parks and trails © OpenStreetMap contributors (ODbL)" },
  places, trails,
}));
fs.writeFileSync(path.join(OUT, "commutes.json"), JSON.stringify({
  source: { url: "https://routing.openstreetmap.de/", retrievedAt: now, attribution: "Routes: OSRM on OpenStreetMap data (FOSSGIS routing service)", note: "Typical travel time with no traffic, from each district's reference point. Not live. Bus times aren't included." },
  destinations: DESTS.map(({ key, label, pt, found }) => ({ key, label, pt, xy: proj(pt), found })),
  times: commutes,
}));
// Map layers for the browser (projected, compact).
const layer = (cat) => places.filter((p) => p.cat === cat).map((p) => [...proj(p.pt), p.name ?? ""]);
fs.writeFileSync(path.join(PUB, "layers.json"), JSON.stringify({
  retrievedAt: now,
  grocery: layer("grocery"), gym: layer("gym"), cafe: layer("cafe"), transit: places.filter((p) => p.cat === "transit").map((p) => proj(p.pt)),
  nature: places.filter((p) => p.cat === "nature" || (p.cat === "park" && p.ha >= 10)).map((p) => [...proj(p.pt), p.name]),
}));

const count = (c) => places.filter((p) => p.cat === c).length;
console.log(`done: ${districts.length} districts, ${places.length} places (grocery ${count("grocery")}, gym ${count("gym")}, cafe ${count("cafe")}, transit ${count("transit")}, park ${count("park")}, nature ${count("nature")}), ${trails.length} trails`);
