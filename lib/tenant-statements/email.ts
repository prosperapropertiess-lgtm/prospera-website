/**
 * The tenant statement email.
 *
 * Built for real inboxes: tables and inline styles (Gmail, Outlook, Apple Mail), 600px max,
 * fluid below. Light by default with a full dark theme: Apple Mail, iOS Mail, Outlook for Mac
 * and Outlook.com follow the classes below; Gmail's own dark mode inverts colours, so every
 * light colour here was picked to survive that too (no pure white text on cream, no thin greys).
 * Burgundy appears once: the portal button.
 */
import type { TenantStatementData, HistoryRow } from "./data";
import type { LocalEvent } from "./events";

// Light
const L = { bg: "#F4F1EC", card: "#FFFFFF", ink: "#1F2F3A", body: "#4A525A", muted: "#878C91", line: "#ECE7DF", soft: "#F7F5F2", navy: "#1F2F3A", dot: "#D8D2C8", onDark: "#FAF8F5", burgundy: "#8B2030" };
// Dark (applied by class in clients that support it)
const D = { bg: "#0E1317", card: "#161D23", ink: "#F2EEE8", body: "#B9BEC3", muted: "#8A9197", line: "#26303A", soft: "#1C252C", navy: "#1E2D39", navyLine: "#30404D", dot: "#3C4852", burgundy: "#A8303F" };

const SERIF = "'Outfit', Georgia, 'Times New Roman', serif";
const SANS = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const money = (n: number) => n.toLocaleString("en-CA", { style: "currency", currency: "CAD" }).replace("CA", "");
const at = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`);
const shortDay = (d: string) => at(d).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).replace(".", "");
const longDay = (d: string) => at(d).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });
const mon = (d: string) => at(d).toLocaleDateString("en-CA", { month: "short", timeZone: "UTC" }).replace(".", "").toUpperCase();
const dayNum = (d: string) => String(at(d).getUTCDate());
const weekday = (d: string) => at(d).toLocaleDateString("en-CA", { weekday: "short", timeZone: "UTC" }).replace(".", "");

export interface RenderInput {
  data: TenantStatementData;
  homeLines: string[];
  note: string | null;        // a personal line for this tenant
  monthNote: string | null;   // one note for every tenant this month
  tips: string[];
  events?: LocalEvent[];      // already filtered to this tenant's city
}

export function statementSubject(d: TenantStatementData): string {
  if (d.status === "paid" || d.status === "covered") return `Thanks for ${d.monthName}'s rent, ${d.greeting}. Here's your ${d.monthName} update`;
  return `Your ${d.monthName} update for ${d.home}`;
}

const OPENERS = [
  "Happy new year from Prospera.", "We hope February is treating you well.", "Spring is almost here.", "Happy spring.",
  "We hope you're enjoying the warmer days.", "Summer is here.", "We hope you're having a good summer.", "We hope you're enjoying the last of summer.",
  "Fall is on its way.", "We hope you're enjoying the fall colours.", "The cold weather is coming.", "Happy holidays from Prospera.",
];

function headline(d: TenantStatementData): { title: string; lede: string; preview: string } {
  const paidOn = d.datePaid ? ` on ${longDay(d.datePaid)}` : "";
  if (d.status === "paid") {
    const lede = d.balance < -0.005
      ? `Your ${d.monthName} rent of ${money(d.rentDue!)} arrived${paidOn}. You're all set for the month, with ${money(-d.balance)} in credit.`
      : `Your ${d.monthName} rent of ${money(d.rentDue!)} arrived${paidOn}. You're all set for the month.`;
    return { title: `Thank you, ${d.greeting}.`, lede, preview: `Rent received${paidOn}. Here's your ${d.monthName} update.` };
  }
  if (d.status === "covered") {
    return {
      title: `Thank you, ${d.greeting}.`,
      lede: d.balance < -0.005
        ? `We received ${money(d.rentPaid)}${paidOn}, and your credit with us covered the rest. You're all set for ${d.monthName}, with ${money(-d.balance)} still in credit.`
        : `We received ${money(d.rentPaid)}${paidOn}, and your credit with us covered the rest. You're all set for ${d.monthName}.`,
      preview: `Payment received${paidOn}. Here's your ${d.monthName} update.`,
    };
  }
  if (d.status === "partial") {
    return {
      title: `Hi ${d.greeting},`,
      lede: `Thank you for your ${d.monthName} payment of ${money(d.rentPaid)}${paidOn}. There's ${money(Math.max(d.balance, 0))} left on your account. If you've already sent it, thank you. It may still be on its way to us.`,
      preview: `Your ${d.monthName} update and balance.`,
    };
  }
  return {
    title: `Hi ${d.greeting},`,
    lede: `We haven't recorded your ${d.monthName} rent yet. If you've already sent it, thank you. It may still be on its way to us. If something's come up, just reply and let's talk.`,
    preview: `Your ${d.monthName} update and balance.`,
  };
}

function whatsInside(d: TenantStatementData, hasWork: boolean, hasEvents: boolean): string {
  const opener = OPENERS[Number(d.period.slice(5, 7)) - 1] ?? "";
  const parts = ["your rent", hasWork ? "what we took care of at your home" : "", hasEvents ? `a few things happening around ${d.city}` : "a few tips for the month"].filter(Boolean);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return `${opener} Here's your update for ${d.monthName}: ${list}.`;
}

// ── Pieces ────────────────────────────────────────────────────────────────

const eyebrow = (t: string) =>
  `<div class="muted" style="font-family:${SANS};font-size:11px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:${L.muted};padding-bottom:16px">${t}</div>`;

const section = (title: string, inner: string) => `
  <tr><td class="px" style="padding:44px 44px 0">${eyebrow(title)}${inner}</td></tr>`;

function balanceBlock(d: TenantStatementData): string {
  const owing = d.balance > 0.005, credit = d.balance < -0.005;
  const label = owing ? "Balance owing" : credit ? "Credit on your account" : "Your balance";
  const chip = owing ? "Due now" : "&#10003;&nbsp; All caught up";
  const stat = (k: string, v: string, sub?: string) => `
    <td class="cell" valign="top" style="padding:0 14px 0 0;width:33%">
      <div style="font-family:${SANS};font-size:12px;color:#9DA9B3;padding-bottom:6px">${k}</div>
      <div style="font-family:${SANS};font-size:16px;font-weight:600;color:${L.onDark};letter-spacing:-.01em">${v}</div>
      ${sub ? `<div style="font-family:${SANS};font-size:12px;color:#9DA9B3;padding-top:3px">${sub}</div>` : ""}
    </td>`;
  return `
  <tr><td class="px" style="padding:0 44px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="navycard" style="background:${L.navy};border-radius:18px">
      <tr><td class="pad-s" style="padding:30px 30px 28px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="font-family:${SANS};font-size:11px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:#9DA9B3">${label}</td>
          <td align="right"><span style="display:inline-block;font-family:${SANS};font-size:12px;font-weight:600;color:${L.onDark};background:rgba(250,248,245,.1);border-radius:999px;padding:6px 13px">${chip}</span></td>
        </tr></table>
        <div class="big" style="font-family:${SERIF};font-size:56px;line-height:1;font-weight:600;letter-spacing:-.03em;color:${L.onDark};padding:18px 0 26px">${money(Math.abs(d.balance))}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid rgba(250,248,245,.14);font-size:1px;line-height:1px;height:1px">&nbsp;</td></tr></table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="stack" style="margin-top:20px"><tr>
          ${stat(`${d.monthName} rent`, d.rentDue == null ? "—" : money(d.rentDue))}
          ${stat("You paid", d.rentPaid ? money(d.rentPaid) : "—", d.datePaid ? shortDay(d.datePaid) : undefined)}
          ${stat("Next rent", shortDay(d.nextDue.date), d.nextDue.amount ? money(d.nextDue.amount) : undefined)}
        </tr></table>
      </td></tr>
    </table>
  </td></tr>`;
}

function effortBlock(lines: string[], note: string | null): string {
  const items = [...lines.filter((l) => l.trim()), ...(note?.trim() ? [note.trim()] : [])];
  if (!items.length) return "";
  const rows = items.map((t, i) => `
    <tr>
      <td valign="top" width="38" style="padding:${i ? 16 : 0}px 0 0">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="soft ink" align="center" valign="middle" style="width:26px;height:26px;border-radius:26px;background:${L.soft};font-family:${SANS};font-size:13px;font-weight:700;line-height:26px;color:${L.ink}">&#10003;</td></tr></table>
      </td>
      <td class="body" style="padding:${i ? 16 : 0}px 0 0;font-family:${SANS};font-size:16px;line-height:1.6;color:${L.body}">${esc(t).replace(/\n/g, "<br>")}</td>
    </tr>`).join("");
  return section("What we took care of", `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`);
}

function noteCallout(monthNote: string | null): string {
  if (!monthNote?.trim()) return "";
  return `
  <tr><td class="px" style="padding:0 44px 30px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="soft" style="background:${L.soft};border-radius:14px">
      <tr><td style="padding:16px 18px">
        <div class="ink" style="font-family:${SANS};font-size:13px;font-weight:700;color:${L.ink};padding-bottom:4px">A quick note</div>
        <div class="body" style="font-family:${SANS};font-size:15px;line-height:1.6;color:${L.body}">${esc(monthNote.trim()).replace(/\n/g, "<br>")}</div>
      </td></tr>
    </table>
  </td></tr>`;
}

function helpBlock(portalUrl: string | null): string {
  const row = (title: string, body: string, i: number) => `
    <tr>
      <td class="line" style="padding:14px 0;${i ? `border-top:1px solid ${L.line};` : ""}">
        <div class="ink" style="font-family:${SANS};font-size:15px;font-weight:600;color:${L.ink}">${title}</div>
        <div class="body" style="font-family:${SANS};font-size:14px;line-height:1.55;color:${L.body};padding-top:2px">${body}</div>
      </td>
    </tr>`;
  const rows = [
    row("Something needs fixing?", portalUrl ? "Send a repair request from your tenant portal. Photos help us send the right person." : "Reply to this email with what's going on. Photos help us send the right person.", 0),
    row("Urgent, like a leak or no heat?", `Call us at <a href="tel:+15196971227" class="ink" style="color:${L.ink};font-weight:600;text-decoration:none">(519) 697-1227</a>.`, 1),
    row("A question about rent or your lease?", "Just reply to this email. It comes straight to me.", 2),
  ].join("");
  const button = portalUrl ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px"><tr>
        <td class="cta" style="background:${L.burgundy};border-radius:12px">
          <a href="${esc(portalUrl)}" style="display:inline-block;padding:15px 26px;font-family:${SANS};font-size:15px;font-weight:600;color:${L.onDark};text-decoration:none">Open your tenant portal &nbsp;&rarr;</a>
        </td>
      </tr></table>` : "";
  return section("Need anything?", `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>${button}`);
}

function eventsBlock(events: LocalEvent[], city: string): string {
  if (!events.length) return "";
  const rows = events.map((e, i) => {
    const when = [e.endDate ? `${weekday(e.date)} ${shortDay(e.date)} – ${shortDay(e.endDate)}` : `${weekday(e.date)} ${shortDay(e.date)}`, e.time].filter(Boolean).join(" · ");
    return `
    <tr><td style="padding:${i ? 12 : 0}px 0 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="soft line" style="background:${L.soft};border:1px solid ${L.line};border-radius:14px">
        <tr>
          <td valign="top" width="64" style="padding:16px 0 16px 16px">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="tile" style="width:52px;background:${L.card};border:1px solid ${L.line};border-radius:11px">
              <tr><td align="center" class="muted" style="font-family:${SANS};font-size:10px;font-weight:600;letter-spacing:.14em;color:${L.muted};padding:8px 0 0">${mon(e.date)}</td></tr>
              <tr><td align="center" class="ink" style="font-family:${SERIF};font-size:24px;font-weight:600;line-height:1;color:${L.ink};padding:2px 0 9px">${dayNum(e.date)}</td></tr>
            </table>
          </td>
          <td valign="top" style="padding:15px 18px 16px 14px">
            <div class="ink" style="font-family:${SANS};font-size:16px;font-weight:600;line-height:1.35;color:${L.ink}">${esc(e.title)}${e.free ? ` <span class="muted" style="font-size:12px;font-weight:600;color:${L.muted};letter-spacing:.04em">&nbsp;FREE</span>` : ""}</div>
            <div class="muted" style="font-family:${SANS};font-size:13px;color:${L.muted};padding-top:3px">${esc(when)}${e.place ? ` · ${esc(e.place)}` : ""}</div>
            ${e.blurb ? `<div class="body" style="font-family:${SANS};font-size:14px;line-height:1.55;color:${L.body};padding-top:7px">${esc(e.blurb)}</div>` : ""}
            <div style="padding-top:8px"><a href="${esc(e.url)}" class="ink" style="font-family:${SANS};font-size:13px;font-weight:600;color:${L.ink};text-decoration:none;border-bottom:1px solid ${L.dot}">Details &rarr;</a></div>
          </td>
        </tr>
      </table>
    </td></tr>`;
  }).join("");
  return section(`Around ${esc(city)}`, `<div class="body" style="font-family:${SANS};font-size:15px;line-height:1.6;color:${L.body};padding:0 0 14px">A few things happening near you. We picked ones that are easy to get to and fun for most people.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>
    <div class="muted" style="font-family:${SANS};font-size:12px;color:${L.muted};padding-top:10px">Dates can change. Check the event page before you go.</div>`);
}

function tipsBlock(tips: string[], monthName: string): string {
  const list = tips.filter((t) => t.trim()).slice(0, 4);
  if (!list.length) return "";
  const rows = list.map((t, i) => `
    <tr>
      <td valign="top" width="48" class="line ink" style="padding:18px 0;${i ? `border-top:1px solid ${L.line};` : ""}font-family:${SERIF};font-size:22px;font-weight:300;line-height:1.1;color:${L.ink}">${String(i + 1).padStart(2, "0")}</td>
      <td class="line body" style="padding:18px 0;${i ? `border-top:1px solid ${L.line};` : ""}font-family:${SANS};font-size:15px;line-height:1.6;color:${L.body}">${esc(t)}</td>
    </tr>`).join("");
  return section(`A few tips for ${monthName}`, `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`);
}

const STATUS_TEXT: Record<HistoryRow["status"], string> = { paid: "Paid", partial: "Part paid", unpaid: "Not paid", credit: "Paid" };

function historyBlock(rows: HistoryRow[]): string {
  if (rows.length < 2) return "";
  const body = rows.map((r, i) => {
    const ok = r.status === "paid" || r.status === "credit";
    const b = i ? `border-top:1px solid ${L.line};` : "";
    return `
    <tr>
      <td class="line ink" style="padding:13px 0;${b}font-family:${SANS};font-size:15px;color:${L.ink}">${esc(r.label)}</td>
      <td class="line ${ok ? "muted" : "ink"}" align="center" style="padding:13px 8px;${b}font-family:${SANS};font-size:13px;font-weight:${ok ? 400 : 600};color:${ok ? L.muted : L.ink}">${ok ? "&#10003; " : ""}${STATUS_TEXT[r.status]}</td>
      <td class="line ink" align="right" style="padding:13px 0;${b}font-family:${SANS};font-size:15px;color:${L.ink};font-variant-numeric:tabular-nums">${money(r.paid)}</td>
    </tr>`;
  }).join("");
  return section("Your payment record", `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}</table>`);
}

// ── The email ─────────────────────────────────────────────────────────────

const DARK_RULES: [string, string][] = [
  ["bg", `background:${D.bg}!important`],
  ["card", `background:${D.card}!important;border-color:${D.line}!important`],
  ["soft", `background:${D.soft}!important`],
  ["tile", `background:${D.card}!important;border-color:${D.line}!important`],
  ["dot", `background:${D.dot}!important`],
  ["hair", `background:${D.line}!important`],
  ["navycard", `background:${D.navy}!important;border:1px solid ${D.navyLine}!important`],
  ["cta", `background:${D.burgundy}!important`],
  ["ink", `color:${D.ink}!important`],
  ["body", `color:${D.body}!important`],
  ["muted", `color:${D.muted}!important`],
  ["line", `border-color:${D.line}!important`],
];
const TEXT = new Set(["ink", "body", "muted", "line"]);
const darkCss = (prefix: string, only?: (k: string) => boolean) =>
  DARK_RULES.filter(([k]) => !only || only(k)).map(([k, v]) => `${prefix}.${k}{${v}}`).join("\n  ");

export function statementHTML(input: RenderInput): string {
  const { data: d } = input;
  const h = headline(d);
  const events = input.events ?? [];
  const work = [...input.homeLines.filter((l) => l.trim()), ...(input.note?.trim() ? [input.note] : [])];
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${esc(d.monthLabel)} statement</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Outfit:wght@300;600&display=swap" rel="stylesheet">
<style>
  :root{color-scheme:light dark;supported-color-schemes:light dark}
  body{margin:0;padding:0;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
  @media (prefers-color-scheme:dark){
  ${darkCss("")}
  }
  ${darkCss("[data-ogsc] ", (k) => TEXT.has(k))}
  ${darkCss("[data-ogsb] ", (k) => !TEXT.has(k))}
  @media (max-width:620px){
    .px{padding-left:24px!important;padding-right:24px!important}
    .pad-s{padding:24px!important}
    .big{font-size:46px!important}
    .h1{font-size:32px!important}
    .stack .cell{display:block!important;width:100%!important;padding:0 0 16px!important}
  }
</style>
</head>
<body class="bg" style="margin:0;padding:0;background:${L.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all">${esc(h.preview)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg" style="background:${L.bg}">
<tr><td align="center" style="padding:40px 12px 52px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">

    <tr><td style="padding:0 10px 24px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td class="ink" style="font-family:${SERIF};font-size:15px;font-weight:600;letter-spacing:.34em;color:${L.ink}">PROSPERA</td>
        <td align="right" class="muted" style="font-family:${SANS};font-size:12px;font-weight:600;letter-spacing:.14em;color:${L.muted}">${esc(d.monthLabel.toUpperCase())}</td>
      </tr></table>
    </td></tr>

    <tr><td class="card" style="background:${L.card};border:1px solid ${L.line};border-radius:24px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">

        <tr><td class="px" style="padding:48px 44px 0">
          ${eyebrow(`Your ${esc(d.monthName)} update${d.home ? ` &nbsp;·&nbsp; ${esc(d.home)}` : ""}`)}
          <h1 class="h1 ink" style="margin:0;font-family:${SERIF};font-size:40px;line-height:1.1;font-weight:600;letter-spacing:-.025em;color:${L.ink}">${esc(h.title)}</h1>
          <p class="body" style="margin:16px 0 0;font-family:${SANS};font-size:17px;line-height:1.65;color:${L.body}">${esc(h.lede)}</p>
          <p class="body" style="margin:12px 0 32px;font-family:${SANS};font-size:16px;line-height:1.65;color:${L.body}">${esc(whatsInside(d, work.length > 0, events.length > 0))}</p>
        </td></tr>

        ${noteCallout(input.monthNote)}
        ${balanceBlock(d)}
        ${effortBlock(input.homeLines, input.note)}
        ${eventsBlock(events, d.city || "town")}
        ${tipsBlock(input.tips, d.monthName)}
        ${helpBlock(d.portalUrl)}
        ${historyBlock(d.history)}

        <tr><td class="px" style="padding:48px 44px 46px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="hair" style="background:${L.line};height:1px;font-size:1px;line-height:1px">&nbsp;</td></tr></table>
          <p class="body" style="margin:30px 0 0;font-family:${SANS};font-size:16px;line-height:1.65;color:${L.body}">Thank you for renting with us, ${esc(d.greeting)}. I'll write again next month.</p>
          <p class="ink" style="margin:22px 0 0;font-family:${SERIF};font-size:19px;font-weight:600;color:${L.ink}">Ebin Jaison</p>
          <p class="muted" style="margin:3px 0 0;font-family:${SANS};font-size:13px;color:${L.muted}">Prospera Properties &nbsp;·&nbsp; <a href="tel:+15196971227" class="muted" style="color:${L.muted};text-decoration:none">(519) 697-1227</a></p>
        </td></tr>

      </table>
    </td></tr>

    <tr><td align="center" class="muted" style="padding:28px 24px 0;font-family:${SANS};font-size:12px;line-height:1.7;color:${L.muted}">
      You're getting this because you rent ${d.home ? esc(d.home) : "a home"}, managed by Prospera Properties.<br>London, Ontario
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`;
}
