import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { torontoDateTime } from "./core";

// The agreement PDF (preview or signed) and its signing record. Built from the frozen body and
// the recorded signature rows only. The signing record lists what our system observed; it never
// claims an outside certification.

const W = 612, H = 792, M = 56;
const NAVY = rgb(0x1f / 255, 0x2f / 255, 0x3a / 255);
const TEXT = rgb(0.13, 0.13, 0.13);
const GREY = rgb(0.4, 0.4, 0.4);
const RULE = rgb(0.85, 0.82, 0.78);

const WIN_ANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const clean = (s: string) => Array.from(s.replace(/ /g, " ")).map((c) => (c.charCodeAt(0) < 256 || WIN_ANSI_EXTRA.includes(c) ? c : "?")).join("");

interface Ctx { doc: PDFDocument; page: PDFPage; font: PDFFont; bold: PDFFont; y: number; footer: string }

function addPage(c: Ctx) {
  c.page = c.doc.addPage([W, H]);
  c.y = H - M;
  c.page.drawText(clean(c.footer), { x: M, y: 28, size: 8, font: c.font, color: GREY });
}

function need(c: Ctx, h: number) { if (c.y - h < M + 10) addPage(c); }

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of clean(text).split("\n")) {
    let line = "";
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const t = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(t, size) > width && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}

/** Draw a line of markdown-ish text with **bold** runs. */
function rich(c: Ctx, text: string, size: number, x: number, width: number, gap = 4) {
  const tokens: { t: string; b: boolean }[] = [];
  clean(text).split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    const b = part.startsWith("**") && part.endsWith("**");
    const body = b ? part.slice(2, -2) : part;
    body.split(/(\s+)/).filter((s) => s.length).forEach((t) => tokens.push({ t, b }));
  });
  let line: { t: string; b: boolean }[] = [];
  let lw = 0;
  const flush = () => {
    need(c, size + gap);
    let cx = x;
    for (const tk of line) {
      const f = tk.b ? c.bold : c.font;
      c.page.drawText(tk.t, { x: cx, y: c.y - size, size, font: f, color: TEXT });
      cx += f.widthOfTextAtSize(tk.t, size);
    }
    c.y -= size + gap;
    line = []; lw = 0;
  };
  for (const tk of tokens) {
    const f = tk.b ? c.bold : c.font;
    const tw = f.widthOfTextAtSize(tk.t, size);
    if (/^\s+$/.test(tk.t)) { if (line.length) { line.push(tk); lw += tw; } continue; }
    if (lw + tw > width && line.length) {
      while (line.length && /^\s+$/.test(line[line.length - 1].t)) line.pop();
      flush();
    }
    line.push(tk); lw += tw;
  }
  if (line.length) flush();
}

function drawMarkdown(c: Ctx, md: string) {
  const lines = md.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim()) { c.y -= 6; continue; }
    if (l.startsWith("### ")) {
      need(c, 34);
      c.y -= 8;
      c.page.drawText(clean(l.slice(4)), { x: M, y: c.y - 13, size: 13, font: c.bold, color: NAVY });
      c.y -= 22;
      continue;
    }
    if (l.startsWith("| ")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        const cells = lines[i].split("|").slice(1, -1).map((x) => x.trim());
        if (!cells.every((x) => /^-+$/.test(x))) rows.push(cells);
        i++;
      }
      i--;
      const [head, ...body] = rows;
      const cols = head.length;
      const colW = (W - 2 * M) / cols;
      const widths = cols === 2 ? [(W - 2 * M) * 0.4, (W - 2 * M) * 0.6] : Array(cols).fill(colW);
      const drawRow = (cells: string[], bold: boolean) => {
        const wrapped = cells.map((t, k) => wrap(t.replace(/\*\*/g, ""), bold ? c.bold : c.font, 9, widths[k] - 8));
        const h = Math.max(...wrapped.map((w) => w.length)) * 11.5 + 8;
        need(c, h);
        let x = M;
        wrapped.forEach((w, k) => {
          w.forEach((ln, j) => c.page.drawText(ln, { x: x + 4, y: c.y - 12 - j * 11.5, size: 9, font: bold || k === 0 && cols === 2 ? (bold ? c.bold : c.font) : c.font, color: k === 0 && cols === 2 && !bold ? GREY : TEXT }));
          x += widths[k];
        });
        c.y -= h;
        c.page.drawLine({ start: { x: M, y: c.y }, end: { x: W - M, y: c.y }, thickness: 0.5, color: RULE });
      };
      drawRow(head, true);
      body.forEach((r) => drawRow(r, false));
      c.y -= 6;
      continue;
    }
    if (l.startsWith("- ")) {
      need(c, 14);
      c.page.drawText("•", { x: M + 4, y: c.y - 10.5, size: 10.5, font: c.font, color: GREY });
      rich(c, l.slice(2), 10.5, M + 16, W - 2 * M - 16);
      continue;
    }
    if (l.startsWith("> ")) {
      const top = c.y;
      rich(c, l.slice(2), 10.5, M + 14, W - 2 * M - 14);
      c.page.drawLine({ start: { x: M + 3, y: top }, end: { x: M + 3, y: c.y + 2 }, thickness: 2, color: RULE });
      continue;
    }
    rich(c, l.replace(/\s{2}$/, ""), 10.5, M, W - 2 * M);
  }
}

export interface PdfSigner { name: string; email: string; role_label: string; represents: string; kind: string; status: string; signed_at: string | null; email_verified_at: string | null; signing_method: string | null; signed_ip: string | null; signed_user_agent: string | null; statement_text: string | null; signed_digest: string | null }
export interface PdfEvent { at: string; actor: string; action: string }

export async function buildAgreementPdf(o: {
  body: string; agreementId: string; version: number; digest: string; executedAt: string | null; preview: boolean;
  signers: PdfSigner[]; events: PdfEvent[];
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Prospera property management agreement ${o.agreementId.slice(0, 8)} v${o.version}`);
  doc.setAuthor("Prospera Properties");
  doc.setCreator("Prospera Properties");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const footer = `Agreement ${o.agreementId} · Version ${o.version} · Content digest ${o.digest.slice(0, 16)}…${o.preview ? " · PREVIEW, NOT SIGNED" : ""}`;
  const c: Ctx = { doc, page: undefined as unknown as PDFPage, font, bold, y: 0, footer };
  addPage(c);

  c.page.drawText("Prospera property management agreement", { x: M, y: c.y - 20, size: 20, font: bold, color: NAVY });
  c.y -= 34;
  c.page.drawText(clean(o.preview ? "Preview copy. This is not signed." : `Signed by everyone on ${torontoDateTime(o.executedAt)}`), { x: M, y: c.y - 11, size: 11, font, color: GREY });
  c.y -= 26;
  c.page.drawLine({ start: { x: M, y: c.y }, end: { x: W - M, y: c.y }, thickness: 1, color: RULE });
  c.y -= 10;
  drawMarkdown(c, o.body);

  if (!o.preview) {
    addPage(c);
    c.page.drawText("Signing record", { x: M, y: c.y - 18, size: 18, font: bold, color: NAVY });
    c.y -= 30;
    for (const line of [
      "This record lists what Prospera's signing system observed. It is not a certificate from an outside authority.",
      `Agreement ID: ${o.agreementId}`,
      `Version: ${o.version}`,
      `Content digest (SHA-256) every signature below is bound to: ${o.digest}`,
      `Fully signed: ${torontoDateTime(o.executedAt)}`,
    ]) rich(c, line, 9.5, M, W - 2 * M, 5);
    c.y -= 8;
    for (const s of o.signers) {
      need(c, 120);
      c.page.drawText(clean(`${s.name} — ${s.role_label} for ${s.represents}`), { x: M, y: c.y - 12, size: 11.5, font: bold, color: TEXT });
      c.y -= 20;
      const rows: string[] = [
        `Email: ${s.email}`,
        `Identity check: ${s.email_verified_at ? (s.kind === "manager" ? `Signed in to Prospera admin, ${torontoDateTime(s.email_verified_at)}` : `One-time code sent to this email and entered, ${torontoDateTime(s.email_verified_at)}`) : "Not recorded"}`,
        `Signed: ${s.signed_at ? `${torontoDateTime(s.signed_at)} (${new Date(s.signed_at).toISOString()})` : "Not signed"}`,
        `How: ${s.signing_method === "slide" ? "Slide to sign" : s.signing_method === "button" ? "Sign agreement button" : "—"}`,
        `Digest at signing: ${s.signed_digest ?? "—"}`,
        ...(s.signed_ip ? [`Network address: ${s.signed_ip}`] : []),
        ...(s.signed_user_agent ? [`Device: ${s.signed_user_agent.slice(0, 140)}`] : []),
        ...(s.statement_text ? [`Statement accepted: "${s.statement_text}"`] : []),
      ];
      for (const r of rows) rich(c, r, 9, M + 10, W - 2 * M - 10, 4);
      c.y -= 10;
    }
    need(c, 40);
    c.page.drawText("Events", { x: M, y: c.y - 12, size: 11.5, font: bold, color: TEXT });
    c.y -= 20;
    for (const e of o.events) rich(c, `${torontoDateTime(e.at)} — ${e.action.replace(/_/g, " ")} (${e.actor})`, 9, M + 10, W - 2 * M - 10, 4);
  }
  return doc.save();
}
