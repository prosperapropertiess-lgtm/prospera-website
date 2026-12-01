import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ReportData, PublicDot } from "@/lib/market/report";

// The monthly London Rent Report as a PDF: the lead magnet behind the site pop-up.
// Every number comes from the market scan (ReportData). Where a comparison isn't
// possible yet, the report says so instead of inventing one.

const NAVY = rgb(0x1f / 255, 0x2f / 255, 0x3a / 255);
const BURG = rgb(0x8b / 255, 0x20 / 255, 0x30 / 255);
const TEXT = rgb(0x22 / 255, 0x22 / 255, 0x22 / 255);
const MUTED = rgb(0x66 / 255, 0x66 / 255, 0x66 / 255);
const LINE = rgb(0xd8 / 255, 0xd2 / 255, 0xc8 / 255);
const CREAM = rgb(0xfa / 255, 0xf8 / 255, 0xf5 / 255);
const WARM = rgb(0xf7 / 255, 0xf5 / 255, 0xf2 / 255);

const W = 612, H = 792, M = 54;
const money = (n: number | null | undefined) => (n == null ? "-" : `$${Math.round(n).toLocaleString("en-CA")}`);
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const dayLabel = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
const BEDS: [string, string][] = [["0", "Studio"], ["1", "1 bedroom"], ["2", "2 bedrooms"], ["3", "3 bedrooms"], ["4", "4 bedrooms"], ["5+", "5+ bedrooms"]];

function q(sorted: number[], p: number) {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}
function bedStats(dots: PublicDot[], b: string) {
  const ps = dots.filter((d) => d.c === "whole" && d.b === b).map((d) => d.p).sort((x, y) => x - y);
  return { n: ps.length, median: q(ps, 0.5), p25: q(ps, 0.25), p75: q(ps, 0.75) };
}

function sittingGap(s: ReportData["sitting"]): boolean {
  if (!s || s.above.n < 20 || s.below.n < 20) return false;
  return pct(s.above.still, s.above.n) - pct(s.below.still, s.below.n) >= 8;
}

export interface Finding { headline: string; body: string }

/** The one "you might find it surprising" fact, picked from what the data actually shows. */
export function surprisingFinding(month: ReportData, week: ReportData | null): Finding | null {
  const s = week?.sitting ?? month.sitting;
  if (sittingGap(s)) {
    const a = pct(s!.above.still, s!.above.n), b = pct(s!.below.still, s!.below.n);
    return {
      headline: `${a}% of homes priced above the typical rent were still advertised two weeks later.`,
      body: `For homes priced at or below it, it was ${b}%. Same city, same two weeks (${dayLabel(s!.from)} to ${dayLabel(s!.to)}). Overpricing costs landlords weeks, and gives renters room to ask.`,
    };
  }
  const c = week?.changes ?? month.changes;
  if (c && c.pairs >= 50 && c.reduced >= 5) {
    return {
      headline: `1 in ${Math.max(2, Math.round(c.pairs / c.reduced))} landlords who kept their ad up cut the price.`,
      body: `${c.reduced} of ${c.pairs} ads we saw in back-to-back scans dropped their rent${c.medianCutPct != null ? `, usually by about ${Math.abs(Math.round(c.medianCutPct))}%` : ""}. Asking rent is a starting point, not the final number.`,
    };
  }
  const pets = month.amenities.find((a) => a.label.startsWith("Pets"));
  if (pets && pets.stated >= 100 && pct(pets.yes, pets.stated) <= 40) {
    const no = pets.stated - pets.yes;
    return {
      headline: `${no >= pets.stated * 0.6 ? "2 out of 3" : `${pct(no, pets.stated)}% of`} London rentals that mention pets say no.`,
      body: `Of ${pets.stated.toLocaleString("en-CA")} ads that mention pets, only ${pets.yes.toLocaleString("en-CA")} allow them. If you rent with a pet, you're choosing from about a third of the market. If you own a rental and allow pets, you stand out from most of it.`,
    };
  }
  const r1 = bedStats(month.dots, "1").median, room = month.room.median;
  if (r1 && room && month.room.n >= 30) return {
    headline: `A whole 1-bedroom costs ${money(r1 - room)} a month more than a room.`,
    body: `Typical room in a shared home: ${money(room)}. Typical 1-bedroom: ${money(r1)}. Over a 12-month lease, that's ${money((r1 - room) * 12)}.`,
  };
  return null;
}

export async function buildRentReportPdf(month: ReportData, week: ReportData | null): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const monthName = month.edition.label.replace(" (so far)", "");
  doc.setTitle(`London Rent Report - ${monthName}`);
  doc.setAuthor("Prospera Properties");

  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  let pageNo = 1;

  const footer = (p: PDFPage, n: number) => {
    p.drawLine({ start: { x: M, y: 40 }, end: { x: W - M, y: 40 }, thickness: 0.5, color: LINE });
    p.drawText(`London Rent Report - ${monthName} - prosperaproperties.co/rent-report`, { x: M, y: 26, size: 8, font: reg, color: MUTED });
    p.drawText(String(n), { x: W - M - 6, y: 26, size: 8, font: reg, color: MUTED });
  };
  const newPage = () => { footer(page, pageNo); page = doc.addPage([W, H]); pageNo++; y = H - M; };
  const need = (h: number) => { if (y - h < 60) newPage(); };

  const wrap = (text: string, font: PDFFont, size: number, width: number) => {
    const lines: string[] = [];
    for (const para of text.split("\n")) {
      let line = "";
      for (const word of para.split(" ")) {
        const t = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(t, size) > width && line) { lines.push(line); line = word; } else line = t;
      }
      lines.push(line);
    }
    return lines;
  };
  const para = (text: string, o: { size?: number; font?: PDFFont; color?: typeof TEXT; x?: number; width?: number; gap?: number } = {}) => {
    const size = o.size ?? 10.5, font = o.font ?? reg, x = o.x ?? M, width = o.width ?? W - 2 * M, lh = size * 1.45;
    const lines = wrap(text, font, size, width);
    need(lines.length * lh);
    for (const l of lines) { page.drawText(l, { x, y: y - size, size, font, color: o.color ?? TEXT }); y -= lh; }
    y -= o.gap ?? 8;
  };
  const eyebrow = (t: string) => { need(60); page.drawText(t.toUpperCase(), { x: M, y: y - 8, size: 8, font: bold, color: MUTED }); y -= 18; };
  const h2 = (t: string) => para(t, { size: 17, font: bold, color: NAVY, gap: 6 });

  // ── Cover band ──
  page.drawRectangle({ x: 0, y: H - 250, width: W, height: 250, color: NAVY });
  page.drawText("PROSPERA PROPERTIES", { x: M, y: H - 70, size: 9, font: bold, color: rgb(0.8, 0.8, 0.8) });
  page.drawText("London Rent Report", { x: M, y: H - 120, size: 34, font: bold, color: CREAM });
  page.drawText(monthName, { x: M, y: H - 152, size: 20, font: reg, color: CREAM });
  const sub = `What ${month.counted.toLocaleString("en-CA")} real rental ads in London, Ontario say about rent right now. Last scan: ${dayLabel(month.scanDate)}.`;
  wrap(sub, reg, 11, W - 2 * M).forEach((l, i) => page.drawText(l, { x: M, y: H - 190 - i * 16, size: 11, font: reg, color: rgb(0.85, 0.85, 0.85) }));
  y = H - 280;

  // ── The surprising finding ──
  const f = surprisingFinding(month, week);
  if (f) {
    const lines = wrap(f.headline, bold, 15, W - 2 * M - 40);
    const body = wrap(f.body, reg, 10.5, W - 2 * M - 40);
    const boxH = 34 + lines.length * 20 + body.length * 15;
    page.drawRectangle({ x: M, y: y - boxH, width: W - 2 * M, height: boxH, color: WARM, borderColor: LINE, borderWidth: 0.8 });
    page.drawRectangle({ x: M, y: y - boxH, width: 3, height: boxH, color: BURG });
    page.drawText("THE SURPRISING PART", { x: M + 20, y: y - 20, size: 8, font: bold, color: MUTED });
    let yy = y - 40;
    for (const l of lines) { page.drawText(l, { x: M + 20, y: yy, size: 15, font: bold, color: NAVY }); yy -= 20; }
    yy -= 2;
    for (const l of body) { page.drawText(l, { x: M + 20, y: yy, size: 10.5, font: reg, color: TEXT }); yy -= 15; }
    y -= boxH + 26;
  }

  // ── 1. What rent costs right now ──
  eyebrow("1. What rent costs right now");
  h2("Typical asking rent for a whole home");
  para("\"Typical\" is the middle price: half the ads ask more, half ask less. The range is the middle half of ads, so a price below it is in the cheapest quarter and a price above it is in the most expensive quarter.", { color: MUTED, size: 9.5 });
  const cols = [M, M + 150, M + 270, M + 410];
  const row = (cells: string[], font: PDFFont, color = TEXT, size = 10.5) => {
    need(22);
    cells.forEach((c, i) => page.drawText(c, { x: cols[i], y: y - size, size, font, color }));
    y -= 20;
    page.drawLine({ start: { x: M, y: y + 5 }, end: { x: W - M, y: y + 5 }, thickness: 0.4, color: LINE });
  };
  row(["Home", "Typical rent", "Middle half of ads", "Ads counted"], bold, MUTED, 9);
  for (const [b, label] of BEDS) {
    const s = bedStats(month.dots, b);
    if (s.n < 8 || (s.p25 != null && s.median != null && s.p25 < s.median * 0.6)) continue;
    row([label, money(s.median), `${money(s.p25)} - ${money(s.p75)}`, String(s.n)], reg);
  }
  if (month.room.n >= 20) row(["Room in a shared home", money(month.room.median), `${money(month.room.p25)} - ${money(month.room.p75)}`, String(month.room.n)], reg);
  y -= 6;
  const b2 = bedStats(month.dots, "2").median, b3 = bedStats(month.dots, "3").median;
  if (b2 && b3) para(`Going from 2 to 3 bedrooms adds about ${money(b3 - b2)} a month. Splitting a 3-bedroom three ways works out to about ${money(b3 / 3)} each.`, { gap: 14 });

  // ── 2. What changed ──
  eyebrow("2. What changed");
  if (month.prev && month.prev.comparable) {
    h2(`Compared with ${month.prev.label}`);
    const d = (a: number | null, b: number | null) => (a != null && b != null ? `${a >= b ? "+" : "-"}${money(Math.abs(a - b))} (${a >= b ? "+" : "-"}${Math.abs(Math.round(((a - b) / b) * 1000) / 10)}%)` : "-");
    para(`Typical whole home: ${money(month.whole.median)}, ${d(month.whole.median, month.prev.whole.median)} from ${money(month.prev.whole.median)}.`);
    para(`Typical room: ${money(month.room.median)}, ${d(month.room.median, month.prev.room.median)} from ${money(month.prev.room.median)}.`);
  } else if (month.prev) {
    h2(`Compared with ${month.prev.label}`);
    para(`We don't compare these two months directly: ${month.prev.warnings.join(" ")}`, { color: MUTED });
  } else {
    h2("How rent moved through the month");
    para("This is our first monthly report, so there's no earlier month to compare with yet. Next month's edition will compare directly against this one. Here is how the typical rent moved across this month's scans:", { color: MUTED, size: 9.5 });
  }
  const hist = month.history.filter((h) => h.date.slice(0, 7) === month.scanDate.slice(0, 7));
  if (hist.length >= 2) {
    const hc = [M, M + 110, M + 200, M + 290, M + 380];
    need(22);
    ["Scan", "1 bed", "2 bed", "3 bed", "Ads seen"].forEach((c, i) => page.drawText(c, { x: hc[i], y: y - 9, size: 9, font: bold, color: MUTED }));
    y -= 20;
    for (const h of hist) {
      need(20);
      [dayLabel(h.date).replace(/, \d{4}$/, ""), money(h.byBeds["1"]?.median), money(h.byBeds["2"]?.median), money(h.byBeds["3"]?.median), h.ads.toLocaleString("en-CA")]
        .forEach((c, i) => page.drawText(c, { x: hc[i], y: y - 10, size: 10, font: reg, color: TEXT }));
      y -= 18;
    }
    y -= 4;
    if (hist[0].ads < hist[hist.length - 1].ads * 0.5) para(`Our first scan of the month found far fewer ads (${hist[0].ads.toLocaleString("en-CA")}), so treat its numbers with care.`, { color: MUTED, size: 9 });
  }
  const c = week?.changes;
  if (c && c.pairs >= 30 && c.reduced + c.increased > 0) {
    y -= 4;
    para(`Price changes: of ${c.pairs.toLocaleString("en-CA")} ads we saw in both of the last two scans, ${c.reduced} cut their price and ${c.increased} raised it${c.medianCutPct != null && c.reduced ? `. The usual cut was about ${Math.abs(Math.round(c.medianCutPct))}%` : ""}.`, { gap: 14 });
  } else y -= 10;

  // ── 3. What's in the ads ──
  const am = month.amenities.filter((a) => a.stated >= 30);
  if (am.length) {
    eyebrow("3. What landlords offer");
    h2("Features, among ads that mention them");
    para("Many ads don't say. These shares only count ads that mention the feature either way.", { color: MUTED, size: 9.5 });
    for (const a of am) {
      need(24);
      const share = pct(a.yes, a.stated);
      page.drawText(a.label, { x: M, y: y - 10, size: 10.5, font: reg, color: TEXT });
      page.drawRectangle({ x: M + 170, y: y - 12, width: 220, height: 9, color: WARM, borderColor: LINE, borderWidth: 0.5 });
      page.drawRectangle({ x: M + 170, y: y - 12, width: (220 * share) / 100, height: 9, color: NAVY });
      page.drawText(`${share}% (${a.yes} of ${a.stated})`, { x: M + 400, y: y - 10, size: 9.5, font: reg, color: MUTED });
      y -= 22;
    }
    y -= 10;
  }

  // ── 4. What it means for you ──
  eyebrow("4. What it means for you");
  h2("If you're renting");
  const two = bedStats(month.dots, "2");
  const util = month.amenities.find((a) => a.label.startsWith("All utilities"));
  const renter = [
    two.p25 ? `Use the ranges above to judge a price. A 2-bedroom under ${money(two.p25)} is in the cheapest quarter of ads, so ask why before you send money.` : null,
    c && c.reduced >= 5 ? `Prices do move. If a home has been advertised for a while, it's fair to ask whether the rent is flexible.` : null,
    util && util.stated >= 30 ? `Compare the full monthly cost, not just rent. Only ${pct(util.yes, util.stated)}% of ads that mention utilities include all of them.` : `Compare the full monthly cost, not just rent: ask which utilities are included.`,
  ].filter(Boolean) as string[];
  renter.forEach((t) => para(`-  ${t}`, { x: M + 6, width: W - 2 * M - 6, gap: 4 }));
  y -= 8;
  h2("If you own a rental");
  const s = week?.sitting ?? month.sitting;
  const laundry = month.amenities.find((a) => a.label.startsWith("In-suite"));
  const owner = [
    sittingGap(s) && s ? `Price near the middle. Homes priced above typical were still advertised two weeks later ${pct(s.above.still, s.above.n)}% of the time, against ${pct(s.below.still, s.below.n)}% for homes at or below it. Every empty week costs about a quarter of a month's rent.` : `Price near the middle of the range for your home's size. Every empty week costs about a quarter of a month's rent.`,
    laundry && laundry.stated >= 30 ? `Say what you offer. In-suite laundry shows up in ${pct(laundry.yes, laundry.stated)}% of ads that mention laundry, so if you have it, put it in the title.` : null,
    `Check where you sit. If your rent is above the middle half for your bedroom count, expect fewer inquiries.`,
  ].filter(Boolean) as string[];
  owner.forEach((t) => para(`-  ${t}`, { x: M + 6, width: W - 2 * M - 6, gap: 4 }));
  y -= 14;

  // ── Where the data comes from ──
  eyebrow("Where this data comes from");
  h2("Sources and method");
  const src = month.sources.slice(0, 5).map((x) => `${x.name} (${x.ads.toLocaleString("en-CA")} ${x.ads === 1 ? "ad" : "ads"})`).join(", ");
  para(`Prospera Properties scans public online rental ads for London, Ontario${month.method.radiusKm ? ` and the area within ${month.method.radiusKm} km` : ""} every week. This edition uses our scan from ${dayLabel(month.scanDate)}.`);
  if (src) para(`Where the ads came from: ${src}.`);
  const left = month.observed - month.counted;
  para(left > 0
    ? `We counted ${month.counted.toLocaleString("en-CA")} of ${month.observed.toLocaleString("en-CA")} ads collected. The other ${left.toLocaleString("en-CA")} were left out because the price was missing or unclear, or the same home was posted more than once. Rooms are counted separately from whole homes.`
    : `All ${month.counted.toLocaleString("en-CA")} ads had a clear price and were counted. Rooms are counted separately from whole homes.`);
  para("These are asking rents from ads, not signed leases, so the final rent can be lower. Ads that don't mention a feature are left out of that feature's share. This report is general information, not financial or legal advice.", { color: MUTED, size: 9.5 });
  y -= 6;
  para("See the live report, updated weekly: prosperaproperties.co/rent-report", { font: bold, color: NAVY, size: 10.5 });
  para("Questions or want a rent check on a specific home? Call or text (519) 697-1227.", { color: MUTED, size: 9.5 });

  footer(page, pageNo);
  return doc.save();
}
