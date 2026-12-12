import { getSupabaseAdmin } from "@/lib/supabase";
import { cad, type Obs, type Override } from "@/lib/market/core";
import { editionWindow, listEditions, observations } from "@/lib/market/report";

// Weekly newsletter findings: "homes with X ask $Y more than homes without it".
// Worked out fresh from each scan. Medians of asking rents, compared side by side.
// These compare ads, not causes, and every card says so.

export interface Side { label: string; value: number; n: number }
export interface Finding {
  key: string;
  headline: string;
  a: Side;          // the higher one
  b: Side;
  gap: number;
  scope: string;    // which ads were compared
  caption: string;  // one line to paste under the image in the email
}
export interface Findings {
  edition: string; label: string; scanDate: string; totalAds: number;
  /** First and last day the compared ads were found. */
  fromDate: string | null; toDate: string | null;
  findings: Finding[];
}

const MIN_N = 15;
const median = (xs: number[]) => {
  const s = [...xs].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const rnd = (n: number) => Math.round(n / 5) * 5;

function side(label: string, obs: Obs[], min = MIN_N): Side | null {
  const prices = obs.map((o) => o.norm.price).filter((p): p is number => p != null && p >= 300 && p <= 8000);
  return prices.length >= min ? { label, value: rnd(median(prices)), n: prices.length } : null;
}

function pair(key: string, scope: string, x: Side | null, y: Side | null, headline: (gap: string, hi: Side, lo: Side) => string, caption: (gap: string, hi: Side, lo: Side) => string): Finding | null {
  if (!x || !y) return null;
  const [hi, lo] = x.value >= y.value ? [x, y] : [y, x];
  const gap = hi.value - lo.value;
  if (gap < 50) return null;
  return { key, scope, a: hi, b: lo, gap, headline: headline(cad(gap), hi, lo), caption: caption(cad(gap), hi, lo) };
}

export async function loadFindings(edition = "weekly"): Promise<Findings | null> {
  const { editions, snaps } = await listEditions();
  const weekly = editions.filter((e) => e.kind === "weekly").sort((a, b) => (a.key < b.key ? 1 : -1));
  const ed = edition === "weekly" ? weekly[0] : weekly.find((e) => e.key === edition);
  if (!ed) return null;
  const snap = snaps.find((s) => s.scan_date === ed.key);
  if (!snap) return null;
  const { data: ov } = await getSupabaseAdmin().from("market_overrides").select("listing_id, field, reviewed_value, snapshot_id, scope");
  // The last four weekly scans' new ads: enough to compare fairly, recent enough to matter.
  // (Every snapshot holds every ad ever found, so we pick by the day each ad was first found.)
  const start = new Date(`${ed.key}T12:00:00Z`); start.setUTCDate(start.getUTCDate() - 21);
  const from = start.toISOString().slice(0, 10), { to } = editionWindow(snaps, ed.key);
  const all = (await observations(snap.id, (ov ?? []) as Override[]))
    .filter((o) => !o.norm.first_seen || (o.norm.first_seen >= from && (!to || o.norm.first_seen < to)));
  const days = all.map((o) => o.norm.first_seen).filter((d): d is string => !!d).sort();
  const whole = all.filter((o) => o.cohort === "whole");
  const rooms = all.filter((o) => o.cohort === "room");
  const beds = (b: string) => whole.filter((o) => o.norm.beds_cat === b);
  const out: (Finding | null)[] = [];

  // In-suite laundry, 2-bed apartments.
  const apt2 = beds("2").filter((o) => o.norm.type === "apartment");
  out.push(pair("laundry", "2-bed apartments",
    side("In-suite laundry", apt2.filter((o) => o.norm.laundry === "in-unit")),
    side("Laundry in the building", apt2.filter((o) => o.norm.laundry === "in-building")),
    (g) => `In-suite laundry: ${g} more a month`,
    (g, hi, lo) => `2-bed apartments with in-suite laundry ask ${cad(hi.value)}. With laundry in the building, ${cad(lo.value)}. That's ${g} a month.`));

  // Pets, 2-beds.
  const b2 = beds("2");
  const petsStated = b2.filter((o) => o.norm.pets);
  const dogs = petsStated.filter((o) => /dog/i.test(o.norm.pets!));
  const share = petsStated.length ? Math.round((dogs.length / petsStated.length) * 100) : 0;
  out.push(pair("pets", "2-bed homes",
    side("Cats and dogs welcome", dogs),
    side("No pets", petsStated.filter((o) => /^no pets$/i.test(o.norm.pets!))),
    (g, hi) => hi.label.startsWith("Cats") ? `2-beds that allow pets ask ${g} more` : `2-beds with no pets ask ${g} more`,
    (g, hi, lo) => `2-beds that allow cats and dogs ask ${cad(hi.label.startsWith("Cats") ? hi.value : lo.value)}. No pets, ${cad(hi.label.startsWith("Cats") ? lo.value : hi.value)}. Only ${share}% of ads allow dogs.`));

  // Garage, 3-bed houses and townhouses.
  const h3 = beds("3").filter((o) => o.norm.type === "house" || o.norm.type === "townhouse");
  out.push(pair("garage", "3-bed houses and townhouses",
    side("Garage", h3.filter((o) => /garage/i.test(o.norm.parking ?? ""))),
    side("No garage mentioned", h3.filter((o) => !/garage/i.test(o.norm.parking ?? ""))),
    (g) => `A garage: ${g} more a month`,
    (g, hi, lo) => `3-bed houses with a garage ask ${cad(hi.value)}. Without one mentioned, ${cad(lo.value)}.`));

  // Basement vs apartment, 2-beds.
  out.push(pair("basement", "2-bed homes",
    side("Apartment", b2.filter((o) => o.norm.type === "apartment")),
    side("Basement", b2.filter((o) => o.norm.type === "basement")),
    (g, hi) => hi.label === "Apartment" ? `A basement 2-bed asks ${g} less` : `A basement 2-bed asks ${g} more`,
    (g, hi, lo) => `Basement 2-beds ask ${cad(hi.label === "Basement" ? hi.value : lo.value)}. Apartment 2-beds, ${cad(hi.label === "Apartment" ? hi.value : lo.value)}.`));

  // Same 2-bed, different area.
  const areas = new Map<string, Obs[]>();
  for (const o of b2) if (o.norm.area) areas.set(o.norm.area, [...(areas.get(o.norm.area) ?? []), o]);
  const areaSides = [...areas].map(([a, os]) => side(a, os, 8)).filter((s): s is Side => !!s).sort((x, y) => y.value - x.value);
  if (areaSides.length >= 2) out.push(pair("area", "2-bed homes, by area", areaSides[0], areaSides[areaSides.length - 1],
    (g) => `Same 2-bed, ${g} apart`,
    (g, hi, lo) => `A 2-bed in ${hi.label} asks ${cad(hi.value)}. In ${lo.label}, ${cad(lo.value)}.`));

  // Rooms vs whole home: four rooms in the priciest student area vs a whole 4-bed.
  const roomAreas = new Map<string, Obs[]>();
  for (const o of rooms) if (o.norm.area) roomAreas.set(o.norm.area, [...(roomAreas.get(o.norm.area) ?? []), o]);
  const topRoom = [...roomAreas].map(([a, os]) => side(a, os, 20)).filter((s): s is Side => !!s).sort((x, y) => y.value - x.value)[0];
  const whole4 = side("Whole 4-bed home", beds("4"));
  if (topRoom && whole4) {
    const four = { label: `4 rooms near ${topRoom.label}`, value: topRoom.value * 4, n: topRoom.n };
    out.push(pair("rooms", "Rooms vs a whole 4-bed", four, whole4,
      (g, hi) => hi === four ? `Renting by the room: ${g} more a month` : `A whole 4-bed asks ${g} more than 4 rooms`,
      (_g, hi, lo) => hi === four
        ? `A room near ${topRoom.label} asks ${cad(topRoom.value)}, so four come to ${cad(four.value)}. A whole 4-bed asks ${cad(lo.value)}. Rooms take more work: furnishing, utilities, more tenants.`
        : `Four rooms near ${topRoom.label} come to ${cad(four.value)}. A whole 4-bed asks ${cad(hi.value)}.`));
  }

  const findings = out.filter((f): f is Finding => !!f).sort((x, y) => y.gap - x.gap);
  return { edition: ed.key, label: ed.label, scanDate: ed.key, totalAds: whole.length + rooms.length, fromDate: days[0] ?? null, toDate: days[days.length - 1] ?? null, findings };
}
