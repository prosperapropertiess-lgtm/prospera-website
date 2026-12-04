// A group renting together is ONE application. Everyone on the lease shows their own
// income, and the AI review counts it all together.
//
// Two ways people end up in a group:
//  1. The lead applicant lists the other adults → each gets a private link to send
//     their photo ID and proof of income (no full application).
//  2. Roommates each applied on their own → Ebin joins them into one group in admin.
//     Their answers and documents move onto the lead's application.
import { after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { signId, verifyId } from "@/lib/fieldops/engine";
import { shell, p, h1, button, esc } from "@/lib/application-emails";
import { missingOptionDocs, type DocOption } from "@/lib/application-requirements";
import { sendEmail } from "@/lib/application-info-request";
import { screenAndSave } from "@/lib/application-screening";

const SITE = "https://www.prosperaproperties.co";
const EBIN = "prosperapropertiess@gmail.com";
const db = () => getSupabaseAdmin();

export const personLink = (id: string) => `${SITE}/apply/join/${signId("co_applicant", id)}`;
export const personIdFromToken = (token: string) => verifyId("co_applicant", token);

export interface Person {
  id: string; application_id: string; name: string; email: string | null; phone: string | null;
  income_source: string | null; monthly_income: number | null; doc_option: string | null;
  sent_at: string | null; opened_at: string | null; completed_at: string | null;
  from_application_id: string | null;
}

const firstName = (n: string) => n.trim().split(/\s+/)[0] || "there";
const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** Rows for every adult the lead listed (made once; safe to call again). */
export async function ensurePeople(applicationId: string): Promise<Person[]> {
  const { data: app } = await db().from("applications").select("co_applicants").eq("id", applicationId).maybeSingle();
  const listed = ((app?.co_applicants ?? []) as { name: string | null; email: string | null; phone: string | null }[]).filter((c) => c?.name);
  const { data: have } = await db().from("application_people").select("*").eq("application_id", applicationId).order("created_at");
  const rows = (have ?? []) as Person[];
  const same = (r: Person, c: { name: string | null; email: string | null }) =>
    (c.email && norm(r.email) === norm(c.email)) || norm(r.name) === norm(c.name);
  const missing = listed.filter((c) => !rows.some((r) => same(r, c)));
  if (missing.length) {
    const { data: added } = await db().from("application_people")
      .insert(missing.map((c) => ({ application_id: applicationId, name: c.name!.trim(), email: norm(c.email) || null, phone: c.phone?.trim() || null })))
      .select("*");
    rows.push(...((added ?? []) as Person[]));
  }
  return rows;
}

function inviteEmail(o: { first: string; lead: string; address: string; rent: number; url: string }) {
  return {
    subject: `${o.lead} added you to a rental application: ${o.address}`,
    html: shell("YOUR PART OF THE APPLICATION", `
${h1(`Hi ${esc(o.first)}, you're on the lease.`)}
${p(`${esc(o.lead)} applied for <b>${esc(o.address)}</b> ($${o.rent.toLocaleString()} a month) and listed you as an adult on the lease.`)}
${p(`Each adult sends their own photo ID and proof of income. It takes about 5 minutes. You don't need to fill out a full application. We look at everyone's income together.`)}
${button("Send my part", o.url)}
${p(`Everyone on the lease is responsible for the full rent, not just a share.`)}
${p(`Thanks,<br><b style="color:#222">Ebin</b><br>Prospera Properties`, "0 36px 26px")}
`),
  };
}

/** Email one person their link. */
export async function sendPersonLink(personId: string) {
  const { data: person } = await db().from("application_people").select("*, applications(tenant_name, monthly_rent, properties(address))").eq("id", personId).maybeSingle();
  if (!person) throw new Error("Person not found");
  if (!person.email) throw new Error(`${person.name} has no email address.`);
  if (person.completed_at) throw new Error(`${person.name} already sent theirs.`);
  const app = person.applications as unknown as { tenant_name: string; monthly_rent: number; properties: { address: string } | null };
  const { subject, html } = inviteEmail({ first: firstName(person.name), lead: app.tenant_name, address: app.properties?.address ?? "the home", rent: Number(app.monthly_rent), url: personLink(person.id) });
  await sendEmail(person.email, subject, html);
  await db().from("application_people").update({ sent_at: new Date().toISOString() }).eq("id", personId);
}

/** Email everyone who hasn't sent theirs yet. Returns how many were sent. */
export async function inviteEveryone(applicationId: string): Promise<number> {
  const people = await ensurePeople(applicationId);
  let n = 0;
  for (const x of people) {
    if (x.completed_at || !x.email) continue;
    try { await sendPersonLink(x.id); n++; } catch (e) { console.error("[people] invite failed", x.id, e); }
  }
  return n;
}

export async function loadPerson(token: string) {
  const id = personIdFromToken(token);
  if (!id) return null;
  const { data } = await db().from("application_people").select("*, applications(id, tenant_name, status, monthly_rent, properties(address, city))").eq("id", id).maybeSingle();
  if (!data) return null;
  if (!data.opened_at) await db().from("application_people").update({ opened_at: new Date().toISOString() }).eq("id", id);
  const app = data.applications as unknown as { id: string; tenant_name: string; status: string; monthly_rent: number; properties: { address: string; city: string } | null };
  return { person: data as Person, app };
}

const SOURCES = ["employed", "self_employed", "student", "retired", "other"];

/** They sent their part: save it, re-run the AI on the whole group, tell Ebin. */
export async function completePerson(id: string, o: { income_source: string; monthly_income: unknown; doc_option: string; files: { doc_type: string; path: string }[]; consent: boolean }) {
  const { data: person } = await db().from("application_people").select("*, applications(id, tenant_name, status, properties(address))").eq("id", id).maybeSingle();
  if (!person) throw new Error("This link isn't working.");
  if (person.completed_at) throw new Error("You've already sent yours. Thank you.");
  const app = person.applications as unknown as { id: string; tenant_name: string; status: string; properties: { address: string } | null };
  if (["approved", "rejected"].includes(app.status)) throw new Error("This application is closed.");
  if (!SOURCES.includes(o.income_source)) throw new Error("Tell us where your income comes from.");
  const income = Number(o.monthly_income);
  if (o.monthly_income === "" || o.monthly_income == null || !Number.isFinite(income) || income < 0) throw new Error("Enter your monthly income. Put 0 if you have none.");
  const option = o.doc_option === "bank" || o.doc_option === "stubs" ? (o.doc_option as DocOption) : null;
  const files = (o.files ?? []).filter((f) => typeof f?.path === "string" && f.path.startsWith(`applications/${app.id}/person-${id}-`));
  const missing = missingOptionDocs(option ?? "", files);
  if (missing) throw new Error(missing);
  if (!o.consent) throw new Error("Tick the box to send.");

  const { error } = await db().from("application_documents").insert(files.map((f) => ({ application_id: app.id, doc_type: f.doc_type, storage_path: f.path, person_id: id })));
  if (error) throw new Error("Couldn't save your documents. Try again.");
  const now = new Date().toISOString();
  await db().from("application_people").update({ income_source: o.income_source, monthly_income: income, doc_option: option, consent_at: now, completed_at: now }).eq("id", id);

  after(async () => {
    const { data: all } = await db().from("application_people").select("name, completed_at").eq("application_id", app.id);
    const waiting = (all ?? []).filter((x) => !x.completed_at).map((x) => x.name);
    const { summary } = await screenAndSave(app.id);
    await sendEmail(EBIN, `${person.name} sent their part of ${app.tenant_name}'s application${waiting.length ? ` (waiting on ${waiting.length} more)` : ". Everyone's in"}`,
      `<p style="font-family:Arial;font-size:15px">${esc(person.name)} sent their ID and proof of income for ${esc(app.properties?.address ?? "the application")}.</p>
<p style="font-family:Arial;font-size:15px">${waiting.length ? `Still waiting on: ${waiting.map(esc).join(", ")}.` : "Everyone on the lease has sent theirs."} ${summary ? "The AI read the whole group again." : "The AI couldn't re-run. Open the application and tap Run AI again."}</p>
<p style="font-family:Arial;font-size:15px"><a href="${SITE}/admin/applications/${app.id}">Open the application</a></p>`).catch((e) => console.error("[people] Ebin email failed:", e));
  });
}

/**
 * Roommates who each applied on their own → one group under `leadId`.
 * Each other application becomes a person on the lead's application (their income
 * and documents move over) and is hidden from the lists (merged_into = lead).
 */
export async function joinApplications(leadId: string, otherIds: string[]) {
  const ids = [...new Set(otherIds)].filter((x) => x !== leadId);
  if (!ids.length) throw new Error("Pick at least one other application.");
  const { data: lead } = await db().from("applications").select("id, property_id, merged_into, co_applicants").eq("id", leadId).maybeSingle();
  if (!lead || lead.merged_into) throw new Error("Lead application not found.");
  const { data: others } = await db().from("applications").select("*").in("id", ids);
  if (!others?.length) throw new Error("Applications not found.");
  if (others.some((o) => o.property_id !== lead.property_id)) throw new Error("They have to be for the same home.");

  const existing = await ensurePeople(leadId);
  const coApps = [...((lead.co_applicants ?? []) as { name: string; email: string | null; phone: string | null }[])];
  for (const o of others) {
    if (o.merged_into) continue;
    const match = existing.find((r) => (o.tenant_email && norm(r.email) === norm(o.tenant_email)) || norm(r.name) === norm(o.tenant_name));
    const row = {
      application_id: leadId, name: o.tenant_name, email: norm(o.tenant_email) || null, phone: o.tenant_phone,
      income_source: o.income_source, monthly_income: o.monthly_income, doc_option: o.doc_option,
      consent_at: o.consent_at, completed_at: o.created_at, from_application_id: o.id,
    };
    const { data: person, error } = match
      ? await db().from("application_people").update(row).eq("id", match.id).select("id").single()
      : await db().from("application_people").insert(row).select("id").single();
    if (error || !person) throw new Error(`Couldn't add ${o.tenant_name}.`);
    // Their documents now belong to the group (files stay where they are).
    await db().from("application_documents").update({ application_id: leadId, person_id: person.id }).eq("application_id", o.id);
    await db().from("applications").update({ merged_into: leadId }).eq("id", o.id);
    if (!coApps.some((c) => (o.tenant_email && norm(c.email) === norm(o.tenant_email)) || norm(c.name) === norm(o.tenant_name))) {
      coApps.push({ name: o.tenant_name, email: o.tenant_email, phone: o.tenant_phone });
    }
  }
  const { data: people } = await db().from("application_people").select("id").eq("application_id", leadId);
  const { data: leadRow } = await db().from("applications").select("occupants").eq("id", leadId).maybeSingle();
  await db().from("applications").update({
    co_applicants: coApps,
    occupants: Math.max(Number(leadRow?.occupants ?? 1), 1 + (people?.length ?? 0)),
  }).eq("id", leadId);
  after(async () => { await screenAndSave(leadId); });
}

/** Undo a join: the application stands on its own again. */
export async function splitApplication(personId: string) {
  const { data: person } = await db().from("application_people").select("*").eq("id", personId).maybeSingle();
  if (!person?.from_application_id) throw new Error("Only people who applied on their own can be split off.");
  const back = person.from_application_id as string;
  await db().from("application_documents").update({ application_id: back, person_id: null }).eq("person_id", personId);
  await db().from("applications").update({ merged_into: null }).eq("id", back);
  const { data: lead } = await db().from("applications").select("co_applicants").eq("id", person.application_id).maybeSingle();
  await db().from("applications").update({
    co_applicants: ((lead?.co_applicants ?? []) as { name: string; email: string | null }[]).filter((c) => !((person.email && norm(c.email) === norm(person.email)) || norm(c.name) === norm(person.name))),
  }).eq("id", person.application_id);
  await db().from("application_people").delete().eq("id", personId);
  after(async () => { await screenAndSave(person.application_id); });
}

/** Other applications for the same home that look like the same group (they named each other). */
export async function likelyGroup(applicationId: string): Promise<{ id: string; tenant_name: string; monthly_income: number | null }[]> {
  const { data: app } = await db().from("applications").select("id, property_id, tenant_name, tenant_email, co_applicants, created_at").eq("id", applicationId).maybeSingle();
  if (!app) return [];
  const { data: others } = await db().from("applications")
    .select("id, tenant_name, tenant_email, monthly_income, co_applicants, status, created_at")
    .eq("property_id", app.property_id).neq("id", applicationId).is("merged_into", null)
    .not("status", "in", "(approved,rejected)");
  const names = (list: unknown) => ((list ?? []) as { name: string; email: string | null }[]);
  const named = (a: { co_applicants: unknown }, b: { tenant_name: string; tenant_email: string | null }) =>
    names(a.co_applicants).some((c) => (b.tenant_email && norm(c.email) === norm(b.tenant_email)) || norm(c.name) === norm(b.tenant_name));
  return (others ?? [])
    .filter((o) => named(app, o) || named(o, app))
    .map((o) => ({ id: o.id, tenant_name: o.tenant_name, monthly_income: o.monthly_income != null ? Number(o.monthly_income) : null }));
}
