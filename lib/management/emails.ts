// Owner and staff emails for management onboarding. Short sentences, one button each.
// Never put bank numbers, entry codes, tenant money records or sign-in links meant for someone
// else in these. Sensitive detail lives behind the owner's code-protected page.

export const STAFF_INBOX = process.env.MGMT_STAFF_EMAIL || "prosperapropertiess@gmail.com";
export const FROM = "Prospera Properties <hello@prosperaproperties.co>";
export const STAFF_FROM = "Prospera Admin <hello@prosperaproperties.co>";

const NAVY = "#1F2F3A", BURGUNDY = "#8B2030", MUTED = "#666666", BORDER = "#E4DFD7";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export interface Mail { subject: string; html: string; text: string }

function layout(o: { preheader: string; heading: string; paras: string[]; button?: { label: string; href: string }; footnote?: string; facts?: [string, string][] }): { html: string; text: string } {
  const facts = o.facts?.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:4px 0 22px;border-top:1px solid ${BORDER}">${o.facts.map(([k, v]) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${BORDER};color:${MUTED};font-size:14px;width:40%;vertical-align:top">${esc(k)}</td><td style="padding:10px 0;border-bottom:1px solid ${BORDER};color:#222;font-size:15px;font-weight:600">${esc(v)}</td></tr>`).join("")}</table>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#F5F4F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Poppins,sans-serif;-webkit-font-smoothing:antialiased">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F4F1;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 6px 18px"><img src="https://www.prosperaproperties.co/logo.png" alt="Prospera Properties" height="30" style="display:block;height:30px"></td></tr>
<tr><td style="background:#fff;border-radius:20px;padding:36px 32px;box-shadow:0 1px 2px rgba(31,47,58,.04),0 8px 28px rgba(31,47,58,.06)">
<h1 style="margin:0 0 16px;color:${NAVY};font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-.01em">${esc(o.heading)}</h1>
${o.paras.map((p) => `<p style="margin:0 0 14px;color:#333;font-size:16px;line-height:1.6">${esc(p)}</p>`).join("")}
${facts}
${o.button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 6px"><tr><td style="background:${BURGUNDY};border-radius:999px"><a href="${esc(o.button.href)}" style="display:inline-block;padding:15px 28px;color:#FAF8F5;font-size:15px;font-weight:600;text-decoration:none">${esc(o.button.label)}</a></td></tr></table>` : ""}
</td></tr>
<tr><td style="padding:18px 8px 0;color:#999;font-size:13px;line-height:1.5">${esc(o.footnote ?? "Prospera Properties · London, St. Thomas and Strathroy, Ontario. Reply to this email if you need help.")}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [o.heading, "", ...o.paras, ...(o.facts ?? []).map(([k, v]) => `${k}: ${v}`), "", o.button ? `${o.button.label}: ${o.button.href}` : "", "", o.footnote ?? "Prospera Properties"].join("\n");
  return { html, text };
}

const hi = (first: string | null | undefined) => `Hi ${first?.trim() || "there"},`;

export interface MailCtx {
  first_name?: string | null;
  property_label: string;
  link: string;
  staff_name?: string;
  next_update?: string | null;
}

export function renderTemplate(template: string, ctx: MailCtx & Record<string, unknown>): Mail {
  const p = ctx.property_label;
  const upd = ctx.next_update ? `We will update you by ${ctx.next_update}.` : "We will update you as soon as there's news.";
  const staff = ctx.staff_name || "Ebin";
  const make = (subject: string, l: Parameters<typeof layout>[0]): Mail => ({ subject, ...layout(l) });

  switch (template) {
    case "agreement_issued":
      return make("Your management agreement is ready", {
        preheader: `Your agreement for ${p} is ready to read and sign.`,
        heading: "Your management agreement is ready",
        paras: [hi(ctx.first_name), `Your management agreement for ${p} is ready.`, "Once it's signed, your tenants, rent, repairs and emergency calls come to us instead of you. You stay in charge of the big decisions.", "Read it, check the terms and sign when you're ready. Need a change? Tell us before you sign.", "For your security, we'll email you a short code when you open it."],
        button: { label: "Review my agreement", href: ctx.link },
      });
    case "otp":
      return make(`Your Prospera code: ${ctx.code}`, {
        preheader: `Your code is ${ctx.code}. It works for 10 minutes.`,
        heading: `Your code is ${ctx.code}`,
        paras: ["Type this code on the page you have open. It works for 10 minutes.", "Didn't ask for it? You can ignore this email. Nobody can get in without the code."],
        footnote: "Prospera Properties. We will never ask you to read this code out on the phone.",
      });
    case "signature_saved":
      return make("Your signature is saved", {
        preheader: `We have your signature. We're waiting for ${ctx.remaining}.`,
        heading: "Your signature is saved",
        paras: [hi(ctx.first_name), `We have your signature on the agreement for ${p}. We are waiting for ${ctx.remaining}.`, "We'll let you know the moment it's fully signed. Then you can add your property files."],
        button: { label: "View status", href: ctx.link },
      });
    case "executed":
      return make("You're signed. Let's set up your property.", {
        preheader: "Your management agreement is signed. Next, add the files you have.",
        heading: "You're signed. Let's set up your property.",
        paras: [
          hi(ctx.first_name),
          `Your management agreement for ${p} is signed by everyone.`,
          ctx.pdf_attached ? "Your signed copy is attached. You can also save it from your page any time." : "We are preparing your signed copy. It will be on your page and we'll email it as soon as it's ready.",
          "Next, add the property files you have. Leases, rent lists, bills, photos, repair records. You don't need to sort or rename them. Add what you have now and come back later for the rest.",
          "Signing starts the setup. It doesn't start rent collection or contact your tenants. We agree on the start date with you first.",
        ],
        button: { label: "Add my files", href: ctx.link },
      });
    case "copy_ready":
      return make("Your signed agreement", {
        preheader: "Your signed management agreement is attached.",
        heading: "Here's your signed copy",
        paras: [hi(ctx.first_name), `Your signed agreement for ${p} and its signing record are attached. They're on your page too.`],
        button: { label: "Open my page", href: ctx.link },
      });
    case "batch_received":
      return make("We have your files", {
        preheader: `We received ${ctx.file_count} files for ${p}.`,
        heading: "We have your files",
        paras: [
          hi(ctx.first_name),
          `We received ${ctx.file_count} ${Number(ctx.file_count) === 1 ? "file" : "files"} for ${p}. We are checking them now.`,
          ...(Number(ctx.failed_count) > 0 ? [`${ctx.failed_count} ${Number(ctx.failed_count) === 1 ? "file" : "files"} did not upload. You can try those again from your page.`] : []),
          "You can add more any time.",
        ],
        button: { label: "View my files", href: ctx.link },
      });
    case "review_started":
      return make("We are checking your property records", {
        preheader: `${staff} is checking your files. ${upd}`,
        heading: "We are checking your property records",
        paras: [hi(ctx.first_name), "We are sorting your files and checking the details.", `${staff} is handling this step. ${upd}`],
        button: { label: "See progress", href: ctx.link },
      });
    case "gaps_ready":
      return make("A few details are missing", {
        preheader: `We still need ${ctx.gap_count} ${Number(ctx.gap_count) === 1 ? "thing" : "things"} for ${p}.`,
        heading: "A few details are missing",
        paras: [
          hi(ctx.first_name),
          ctx.done_summary ? `We have ${ctx.done_summary}.` : "We have started on your property record.",
          `We still need ${ctx.gap_summary}.`,
          "Open your checklist to answer. If you don't have something, just say so. That's an answer too.",
        ],
        button: { label: "Finish these items", href: ctx.link },
      });
    case "reminder":
      return make(String(ctx.subject || "A quick reminder about your property setup"), {
        preheader: String(ctx.line),
        heading: String(ctx.heading || "A quick reminder"),
        paras: [hi(ctx.first_name), String(ctx.line), "If you're stuck or don't have something, reply to this email. We'll help."],
        button: { label: String(ctx.button || "Open my checklist"), href: ctx.link },
      });
    case "answers_received":
      return make("Thanks. We are reviewing your answers.", {
        preheader: `Your answers are saved. ${upd}`,
        heading: "Thanks. We are reviewing your answers.",
        paras: [hi(ctx.first_name), "Your answers are saved.", `${staff} will check them. ${upd}`],
        button: { label: "See progress", href: ctx.link },
      });
    case "handover_set":
      return make("Your property handover is set", {
        preheader: `We've agreed on ${ctx.handover_date}.`,
        heading: "Your property handover is set",
        paras: [hi(ctx.first_name), `We have agreed on ${ctx.handover_date} for ${p}.`, "Your checklist shows the keys, records and next steps.", String(ctx.owner_action || "There's nothing you need to do right now.")],
        button: { label: "View handover", href: ctx.link },
      });
    case "delay_update":
      return make("An update on your property setup", {
        preheader: String(ctx.reason),
        heading: "An update on your property setup",
        paras: [hi(ctx.first_name), `We are waiting on ${ctx.reason}.`, `${ctx.responsible || staff} is handling it. ${upd}`, ...(ctx.owner_action ? [String(ctx.owner_action)] : [])],
        button: { label: "See progress", href: ctx.link },
      });
    case "active":
      return make(`Management has started for ${p}`, {
        preheader: `We started on ${ctx.effective_date}.`,
        heading: `Management has started for ${p}`,
        paras: [hi(ctx.first_name), `We started managing ${p} on ${ctx.effective_date}.`],
        facts: [["Your contact", String(ctx.contact || staff)], ...(ctx.statement_date ? [["First statement", String(ctx.statement_date)] as [string, string]] : []), ...(ctx.check_in_date ? [["We check in on", String(ctx.check_in_date)] as [string, string]] : [])],
        button: { label: "Open my property", href: ctx.link },
      });
    case "paused":
    case "cancelled":
      return make(`Your property setup has been ${template}`, {
        preheader: String(ctx.reason || ""),
        heading: `Your property setup has been ${template}`,
        paras: [hi(ctx.first_name), String(ctx.reason || ""), template === "paused" ? "Your files and signed agreement stay saved on your page." : "You can still see your signed agreement and files on your page.", "Contact us if you need help."],
        button: { label: "Open my page", href: ctx.link },
      });
    case "staff_alert":
      return make(`[Management] ${ctx.title}`, {
        preheader: String(ctx.title),
        heading: String(ctx.title),
        paras: [String(ctx.body || ""), `Owner: ${ctx.owner_label ?? ""}`, `Property: ${p}`],
        button: { label: "Open in admin", href: ctx.link },
        footnote: "Internal. Management onboarding.",
      });
    default:
      throw new Error(`Unknown template ${template}`);
  }
}
