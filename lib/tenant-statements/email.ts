/**
 * The tenant statement email.
 *
 * Built for real inboxes: tables and inline styles only (Gmail, Outlook, Apple Mail),
 * 600px max and fluid below it, with a hidden preview line. Brand fonts load where
 * the client allows (Apple Mail, iOS) and fall back to Georgia + system sans elsewhere.
 * Palette: navy, warm cream, hairline borders. Burgundy appears once: the portal button.
 */
import type { TenantStatementData, HistoryRow } from "./data";

const NAVY = "#1F2F3A", CREAM = "#F7F5F2", LINE = "#E6E0D6", BORDER = "#D8D2C8", INK = "#222222", BODY = "#4A4F55", MUTED = "#8A8F94", BURGUNDY = "#8B2030", ON_DARK = "#FAF8F5";
const SERIF = "'Outfit', Georgia, 'Times New Roman', serif";
const SANS = "'Inter', -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const money = (n: number) => n.toLocaleString("en-CA", { style: "currency", currency: "CAD" }).replace("CA", "");
const shortDay = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).replace(".", "");
const longDay = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });

export interface RenderInput {
  data: TenantStatementData;
  homeLines: string[];
  note: string | null;        // a personal line for this tenant
  monthNote: string | null;   // one note for every tenant this month
  tips: string[];
}

export function statementSubject(d: TenantStatementData): string {
  if (d.status === "paid") return `Thanks for ${d.monthName}'s rent, ${d.greeting}. Here's your statement`;
  return `Your ${d.monthName} statement, ${d.home}`;
}

function headline(d: TenantStatementData): { title: string; lede: string; preview: string } {
  const paidOn = d.datePaid ? ` on ${longDay(d.datePaid)}` : "";
  if (d.status === "paid") {
    const lede = d.balance < -0.005
      ? `Your ${d.monthName} rent of ${money(d.rentDue!)} came in${paidOn}. You also have ${money(-d.balance)} in credit with us.`
      : `Your ${d.monthName} rent of ${money(d.rentDue!)} came in${paidOn}. You're all caught up.`;
    return { title: `Thank you, ${d.greeting}.`, lede, preview: `Rent received${paidOn}. Here's your ${d.monthName} statement and what's happening at home.` };
  }
  if (d.status === "partial") {
    return {
      title: `Hi ${d.greeting},`,
      lede: `Thank you for your ${d.monthName} payment of ${money(d.rentPaid)}${paidOn}. There's ${money(Math.max(d.balance, 0))} left on your account. If you've already sent it, thank you. It may still be on its way to us.`,
      preview: `Your ${d.monthName} statement and balance.`,
    };
  }
  return {
    title: `Hi ${d.greeting},`,
    lede: `We haven't recorded your ${d.monthName} rent yet. If you've already sent it, thank you. It may still be on its way to us. If something's come up, reply to this email and let's talk.`,
    preview: `Your ${d.monthName} statement and balance.`,
  };
}

function balanceBlock(d: TenantStatementData): string {
  const owing = d.balance > 0.005, credit = d.balance < -0.005;
  const label = owing ? "Balance owing" : credit ? "Credit on your account" : "Your balance";
  const chip = owing ? "Due now" : credit ? "In credit" : "All caught up";
  const value = money(Math.abs(d.balance));
  return `
  <tr><td style="padding:0 40px" class="px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${NAVY};border-radius:16px">
      <tr><td style="padding:28px 28px 26px" class="pad-s">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="font-family:${SANS};font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:rgba(250,248,245,.62)">${label}</td>
          <td align="right" style="font-family:${SANS};font-size:12px;color:${ON_DARK}">
            <span style="display:inline-block;border:1px solid rgba(250,248,245,.28);border-radius:999px;padding:5px 12px;letter-spacing:.02em">${chip}</span>
          </td>
        </tr></table>
        <div style="font-family:${SERIF};font-size:52px;line-height:1.05;font-weight:600;color:${ON_DARK};letter-spacing:-.02em;padding-top:14px" class="big">${value}</div>
        <div style="height:1px;background:rgba(250,248,245,.14);margin:22px 0 18px;line-height:1px;font-size:1px">&nbsp;</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="stack"><tr>
          ${stat(`${d.monthName} rent`, d.rentDue == null ? "—" : money(d.rentDue))}
          ${stat("You paid", d.rentPaid ? `${money(d.rentPaid)}${d.datePaid ? ` <span style="color:rgba(250,248,245,.55);font-weight:400">· ${shortDay(d.datePaid)}</span>` : ""}` : "—")}
          ${stat("Next rent", `${shortDay(d.nextDue.date)}${d.nextDue.amount ? ` <span style="color:rgba(250,248,245,.55);font-weight:400">· ${money(d.nextDue.amount)}</span>` : ""}`)}
        </tr></table>
      </td></tr>
    </table>
  </td></tr>`;
}

const stat = (k: string, v: string) => `
  <td valign="top" style="padding:4px 12px 4px 0;width:33%" class="cell">
    <div style="font-family:${SANS};font-size:12px;color:rgba(250,248,245,.55);padding-bottom:5px">${k}</div>
    <div style="font-family:${SANS};font-size:15px;font-weight:600;color:${ON_DARK}">${v}</div>
  </td>`;

const section = (eyebrow: string, inner: string) => `
  <tr><td style="padding:40px 40px 0" class="px">
    <div style="font-family:${SANS};font-size:11px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:${MUTED};padding-bottom:14px">${eyebrow}</div>
    ${inner}
  </td></tr>`;

const STATUS_TEXT: Record<HistoryRow["status"], string> = { paid: "Paid", partial: "Part paid", unpaid: "Not paid", credit: "Paid · credit" };

function historyBlock(rows: HistoryRow[]): string {
  if (rows.length < 2) return "";
  const body = rows.map((r, i) => `
    <tr>
      <td style="padding:13px 0;border-top:${i ? `1px solid ${LINE}` : "0"};font-family:${SANS};font-size:15px;color:${INK}">${esc(r.label)}</td>
      <td style="padding:13px 0;border-top:${i ? `1px solid ${LINE}` : "0"};font-family:${SANS};font-size:13px;color:${r.status === "paid" || r.status === "credit" ? MUTED : NAVY};font-weight:${r.status === "paid" || r.status === "credit" ? 400 : 600}" align="center">${STATUS_TEXT[r.status]}</td>
      <td style="padding:13px 0;border-top:${i ? `1px solid ${LINE}` : "0"};font-family:${SANS};font-size:15px;color:${INK};font-variant-numeric:tabular-nums" align="right">${money(r.paid)}<span style="color:${MUTED}"> / ${money(r.due)}</span></td>
    </tr>`).join("");
  return section("Your last few months", `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}</table>`);
}

function homeBlock(lines: string[], note: string | null, monthNote: string | null): string {
  const items = [...(monthNote?.trim() ? [monthNote.trim()] : []), ...lines.filter((l) => l.trim()), ...(note?.trim() ? [note.trim()] : [])];
  if (!items.length) return "";
  const body = items.map((t) => `
    <tr>
      <td valign="top" width="22" style="padding:3px 0 14px;font-size:1px;line-height:1px"><div style="width:7px;height:7px;border-radius:7px;background:${BORDER};margin-top:8px">&nbsp;</div></td>
      <td style="padding:0 0 14px;font-family:${SANS};font-size:15px;line-height:1.6;color:${BODY}">${esc(t).replace(/\n/g, "<br>")}</td>
    </tr>`).join("");
  return section("At your home this month", `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}</table>`);
}

function tipsBlock(tips: string[], monthName: string): string {
  const list = tips.filter((t) => t.trim()).slice(0, 4);
  if (!list.length) return "";
  const body = list.map((t, i) => `
    <tr>
      <td valign="top" width="52" style="padding:16px 0;border-top:${i ? `1px solid ${LINE}` : "0"};font-family:${SERIF};font-size:26px;font-weight:300;line-height:1;color:${NAVY};opacity:.5">${String(i + 1).padStart(2, "0")}</td>
      <td style="padding:16px 0;border-top:${i ? `1px solid ${LINE}` : "0"};font-family:${SANS};font-size:15px;line-height:1.6;color:${BODY}">${esc(t)}</td>
    </tr>`).join("");
  return section(`Good to know for ${monthName}`, `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${CREAM};border-radius:14px">
      <tr><td style="padding:6px 22px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}</table>
      </td></tr>
    </table>`);
}

export function statementHTML(input: RenderInput): string {
  const { data: d } = input;
  const h = headline(d);
  const portal = d.portalUrl ? `
    <tr><td style="padding:40px 40px 0" class="px">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="background:${BURGUNDY};border-radius:10px">
          <a href="${esc(d.portalUrl)}" style="display:inline-block;padding:15px 26px;font-family:${SANS};font-size:14px;font-weight:600;letter-spacing:.02em;color:${ON_DARK};text-decoration:none">Open your tenant portal &rarr;</a>
        </td>
      </tr></table>
      <div style="font-family:${SANS};font-size:13px;color:${MUTED};padding-top:10px">Payments, documents and repair requests, all in one place.</div>
    </td></tr>` : "";

  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${esc(d.monthLabel)} statement</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Outfit:wght@300;600&display=swap" rel="stylesheet">
<style>
  body{margin:0;padding:0;background:${CREAM};-webkit-font-smoothing:antialiased}
  a{color:${NAVY}}
  @media (max-width:620px){
    .px{padding-left:22px!important;padding-right:22px!important}
    .pad-s{padding:22px!important}
    .big{font-size:42px!important}
    .h1{font-size:30px!important}
    .stack .cell{display:block!important;width:100%!important;padding:0 0 14px!important}
  }
</style>
</head>
<body style="margin:0;padding:0;background:${CREAM}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(h.preview)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${CREAM}">
<tr><td align="center" style="padding:36px 12px 48px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">

    <tr><td style="padding:0 8px 22px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="font-family:${SERIF};font-size:15px;font-weight:600;letter-spacing:.32em;color:${NAVY}">PROSPERA</td>
        <td align="right" style="font-family:${SANS};font-size:12px;letter-spacing:.08em;color:${MUTED}">${esc(d.monthLabel.toUpperCase())}</td>
      </tr></table>
    </td></tr>

    <tr><td style="background:#FFFFFF;border:1px solid ${LINE};border-radius:22px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">

        <tr><td style="padding:44px 40px 0" class="px">
          <div style="font-family:${SANS};font-size:11px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:${MUTED}">Monthly statement${d.home ? ` · ${esc(d.home)}` : ""}</div>
          <h1 class="h1" style="margin:16px 0 0;font-family:${SERIF};font-size:38px;line-height:1.12;font-weight:600;letter-spacing:-.02em;color:${NAVY}">${esc(h.title)}</h1>
          <p style="margin:14px 0 30px;font-family:${SANS};font-size:16px;line-height:1.65;color:${BODY}">${esc(h.lede)}</p>
        </td></tr>

        ${balanceBlock(d)}
        ${homeBlock(input.homeLines, input.note, input.monthNote)}
        ${tipsBlock(input.tips, d.monthName)}
        ${historyBlock(d.history)}
        ${portal}

        <tr><td style="padding:44px 40px 44px" class="px">
          <div style="height:1px;background:${LINE};line-height:1px;font-size:1px;margin-bottom:28px">&nbsp;</div>
          <p style="margin:0;font-family:${SANS};font-size:15px;line-height:1.65;color:${BODY}">Questions about anything here? Just reply. It comes straight to me.</p>
          <p style="margin:22px 0 0;font-family:${SERIF};font-size:18px;font-weight:600;color:${NAVY}">Ebin Jaison</p>
          <p style="margin:2px 0 0;font-family:${SANS};font-size:13px;color:${MUTED}">Prospera Properties &nbsp;·&nbsp; <a href="tel:+15196971227" style="color:${MUTED};text-decoration:none">(519) 697-1227</a></p>
        </td></tr>

      </table>
    </td></tr>

    <tr><td align="center" style="padding:26px 24px 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${MUTED}">
      You're getting this because you rent ${d.home ? esc(d.home) : "a home"}, managed by Prospera Properties.<br>London, Ontario
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`;
}
