/**
 * Tenant statements: drafts, review and sending.
 *
 * Drafts are built on the 5th for the current month (and on demand). Nothing goes
 * to a tenant until Ebin presses Send. Sending is one at a time or in batches that
 * stay under the email provider's rate limit, so it works the same at 5 tenants or 500.
 */
import { Resend } from "resend";
import { getSupabaseAdmin } from "@/lib/supabase";
import { buildFor, isActive, loadSource, type TenantStatementData, type Warning } from "./data";
import { statementHTML, statementSubject } from "./email";
import { tipsFor } from "./tips";
import { findEvents, type LocalEvent } from "./events";
import { draftEffort } from "./effort";

const EBIN = "prosperapropertiess@gmail.com";
const FROM = "Ebin at Prospera <hello@prosperaproperties.co>";
const db = () => getSupabaseAdmin();

export interface StatementRow {
  id: string; period: string; tenant_key: string; tenant_name: string; emails: string[]; property: string | null;
  data: TenantStatementData; warnings: Warning[]; home_lines: string[]; home_edited: boolean; note: string | null;
  status: "draft" | "sent" | "skipped"; sent_at: string | null; updated_at: string;
}


export interface MonthRow { period: string; note: string | null; tips: string[]; events: LocalEvent[]; events_found_at: string | null }

export function currentPeriod(now = new Date()): string {
  const t = new Date(now.toLocaleString("en-US", { timeZone: "America/Toronto" }));
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`;
}

export async function getMonth(period: string): Promise<MonthRow> {
  const { data } = await db().from("tenant_statement_months").select("period, note, tips, events, events_found_at").eq("period", period).maybeSingle();
  if (data) return data as MonthRow;
  const row = { period, note: null, tips: tipsFor(period) };
  await db().from("tenant_statement_months").upsert(row, { onConflict: "period", ignoreDuplicates: true });
  return { ...row, events: [], events_found_at: null };
}

export async function saveMonth(period: string, patch: { note?: string | null; tips?: string[]; events?: LocalEvent[] }) {
  const cur = await getMonth(period);
  const p: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.note !== undefined) p.note = patch.note?.trim() ? patch.note.trim().slice(0, 2000) : null;
  if (patch.tips) p.tips = patch.tips.map((t) => t.trim()).filter(Boolean).slice(0, 4);
  // Only switch events on/off or reword them; the found facts (date, link) can't be changed from the page.
  if (patch.events) {
    const edits = new Map(patch.events.map((e) => [e.id, e]));
    p.events = (cur.events ?? []).filter((e) => edits.has(e.id)).map((e) => {
      const x = edits.get(e.id)!;
      return { ...e, on: !!x.on, title: String(x.title ?? e.title).slice(0, 120), blurb: String(x.blurb ?? e.blurb).slice(0, 220) };
    });
  }
  await db().from("tenant_statement_months").update(p).eq("period", period);
}

async function portalTokens(): Promise<Map<string, string>> {
  const { data } = await db().from("tenant_access").select("token, notion_tenant_id");
  return new Map((data ?? []).filter((r) => r.notion_tenant_id && r.token).map((r) => [r.notion_tenant_id as string, r.token as string]));
}

// Runs at most `size` at a time, so 500 tenants don't fire 500 AI calls at once.
async function inPool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}

/** Build or rebuild a month's drafts from the books. Sent and skipped ones are left alone; Ebin's edits are kept. */
export async function saveDrafts(period: string): Promise<{ built: number; left: number }> {
  const [src, tokens, month] = await Promise.all([loadSource(), portalTokens(), getMonth(period)]);
  void month;
  const { data: existing } = await db().from("tenant_statements").select("tenant_key, status, home_edited, home_lines").eq("period", period);
  const prev = new Map((existing ?? []).map((r) => [r.tenant_key, r]));
  let left = 0;
  const rows = [];
  const built = await inPool(src.tenants.filter(isActive), 8, async (t) => {
    const p = prev.get(t.id);
    if (p && p.status !== "draft") return null;
    const token = tokens.get(t.id);
    const b = buildFor(t, src, period, token ? `https://www.prosperaproperties.co/tenants/${token}` : null);
    // Warm "what we took care of" lines from real records, unless Ebin already wrote his own.
    const drafted = p?.home_edited ? null : await draftEffort(b.effort, b.data.monthName);
    return { t, p, ...b, homeLines: drafted ?? b.homeLines };
  });
  left = built.filter((x) => x === null).length;
  for (const x of built) {
    if (!x) continue;
    const { t, p, data, warnings, homeLines } = x;
    rows.push({
      period, tenant_key: t.id, tenant_name: t.name, emails: t.email?.trim() ? [t.email.trim().toLowerCase()] : [], property: data.home || null,
      data, warnings, home_lines: p?.home_edited ? (p.home_lines ?? []) : homeLines, status: "draft", updated_at: new Date().toISOString(),
    });
  }
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db().from("tenant_statements").upsert(rows.slice(i, i + 200), { onConflict: "period,tenant_key" });
    if (error) throw new Error(error.message);
  }
  return { built: rows.length, left };
}

/** Search the web for events in every city this month's tenants live in. Replaces the month's list. */
export async function findMonthEvents(period: string): Promise<{ found: number; cities: string[] }> {
  const { data } = await db().from("tenant_statements").select("data").eq("period", period);
  const cities = [...new Set((data ?? []).map((r) => String((r.data as { city?: string })?.city ?? "").trim()).filter(Boolean))];
  // No statements built yet: use the cities of every active tenant's home.
  if (!cities.length) {
    const src = await loadSource();
    for (const t of src.tenants.filter(isActive)) { const c = src.homes.get(t.propertyId)?.city?.trim(); if (c && !cities.includes(c)) cities.push(c); }
  }
  const list = cities.length ? cities : ["London"];
  const events = await findEvents(period, list);
  await getMonth(period);
  await db().from("tenant_statement_months").update({ events, events_found_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("period", period);
  return { found: events.length, cities: list };
}

// "St. Thomas" and "St Thomas" are the same place.
const cityKey = (c: string) => c.toLowerCase().replace(/[^a-z]/g, "").replace(/^saint/, "st");
const sameCity = (a: string, b: string) => cityKey(a) === cityKey(b);

export async function render(row: StatementRow, month?: MonthRow) {
  const m = month ?? await getMonth(row.period);
  const events = (m.events ?? []).filter((e) => e.on && sameCity(e.city, row.data.city || "London")).slice(0, 3);
  const data = row.data;
  return {
    subject: statementSubject(data),
    html: statementHTML({ data, homeLines: row.home_lines ?? [], note: row.note, monthNote: m.note, tips: m.tips ?? [], events }),
  };
}

const blocked = (r: StatementRow) => r.warnings.some((w) => w.level === "red") || !r.emails.length;

/** Send one. Claims the row first so a double press or an overlapping batch can't send twice. */
export async function sendOne(id: string, month?: MonthRow): Promise<void> {
  const { data: row } = await db().from("tenant_statements").select("*").eq("id", id).single();
  if (!row) throw new Error("Statement not found.");
  const r = row as StatementRow;
  if (r.status !== "draft") throw new Error("This one isn't a draft any more.");
  if (blocked(r)) throw new Error("Fix the red items first.");
  const { subject, html } = await render(r, month);
  const { data: claimed } = await db().from("tenant_statements").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", id).eq("status", "draft").select("id");
  if (!claimed?.length) throw new Error("This one isn't a draft any more.");
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    // Ebin gets a copy of every statement while the system is new.
    from: FROM, replyTo: EBIN, to: r.emails, cc: [EBIN], subject, html,
    headers: { "X-Entity-Ref-ID": `tenant-statement-${r.period}-${r.tenant_key}` },
  });
  if (error) {
    await db().from("tenant_statements").update({ status: "draft", sent_at: null }).eq("id", id);
    throw new Error(error.message);
  }
}

/** Send every ready draft in a month, a batch at a time. Call again while `remaining` > 0. */
export async function sendReady(period: string, limit = 25): Promise<{ sent: number; failed: { name: string; error: string }[]; remaining: number }> {
  const { data } = await db().from("tenant_statements").select("*").eq("period", period).eq("status", "draft").order("tenant_name");
  const ready = ((data ?? []) as StatementRow[]).filter((r) => !blocked(r));
  const month = await getMonth(period);
  let sent = 0;
  const failed: { name: string; error: string }[] = [];
  for (const r of ready.slice(0, limit)) {
    try { await sendOne(r.id, month); sent++; }
    catch (e) { failed.push({ name: r.tenant_name, error: e instanceof Error ? e.message : String(e) }); }
    await new Promise((res) => setTimeout(res, 550)); // stay under 2 emails a second
  }
  return { sent, failed, remaining: Math.max(ready.length - limit, 0) };
}

/** Tells Ebin the month's drafts are ready. Tenants get nothing from this. */
export async function notifyEbin(period: string): Promise<void> {
  const { data } = await db().from("tenant_statements").select("warnings").eq("period", period).eq("status", "draft");
  if (!data?.length) return;
  const flagged = data.filter((r) => (r.warnings as Warning[]).some((w) => w.level === "red")).length;
  const [y, m] = period.split("-").map(Number);
  const label = new Date(y, m - 1, 1).toLocaleDateString("en-CA", { month: "long", year: "numeric" });
  await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: "Prospera Admin <hello@prosperaproperties.co>", to: [EBIN],
    subject: `${data.length} tenant statement${data.length === 1 ? "" : "s"} ready to check (${label})`,
    html: `<p>Tenant statements for ${label} are drafted. Nothing has gone to any tenant.</p>
<p>${flagged ? `${flagged} need a fix before they can go. ` : ""}Check the month's tips and note, then send: <a href="https://www.prosperaproperties.co/admin/tenant-statements">Tenant Statements</a></p>`,
  });
}
