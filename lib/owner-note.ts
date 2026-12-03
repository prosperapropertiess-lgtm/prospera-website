import Anthropic from "@anthropic-ai/sdk";
import { getSupabaseAdmin } from "@/lib/supabase";

// The personal part of the owner's rental analysis: "What you told us" and
// "Our plan", written from Ebin's call notes in very simple words.
// Made once and saved; made again only if the call notes change.

export interface PersonalNote { for_notes: string; told_us: string[]; plan: string[] }

export async function personalNote(s: {
  token: string; owner_name: string | null; property_address: string | null; call_notes: string | null;
  personal_note: PersonalNote | null; rent_market: number | null; rent_low: number | null; rent_premium: number | null;
  bedrooms: number | null; property_type: string | null;
}): Promise<PersonalNote | null> {
  const notes = s.call_notes?.trim();
  if (!notes) return null;
  if (s.personal_note?.for_notes === notes) return s.personal_note;
  if (!process.env.ANTHROPIC_API_KEY) return null;
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const msg = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 800,
      messages: [{ role: "user", content: `You write part of a rental analysis for a home owner, from Ebin's notes of his phone call with them. Ebin runs Prospera Properties, a leasing company in London, Ontario.

Owner: ${s.owner_name ?? "the owner"}
Home: ${s.property_address ?? ""}${s.bedrooms ? `, ${s.bedrooms} bed` : ""}${s.property_type ? ` ${s.property_type}` : ""}
Price we suggest: ${s.rent_market ? `$${s.rent_market}/month` : "not set"}${s.rent_low && s.rent_premium ? ` (range $${s.rent_low} to $${s.rent_premium})` : ""}

CALL NOTES:
${notes}

Write two short lists:
1. "told_us": 2 to 4 things the owner told Ebin (their goals, worries, timing, price hopes). Talk to them as "you". Example: "You move to Toronto in March."
2. "plan": 3 to 4 steps for how we will handle it, tied to what they said. Example: "We check every renter's income, credit and references before you pick."

Rules:
- Use very simple words a 9-year-old can read. Short sentences. Max 14 words each.
- Only use facts from the notes. Never invent anything.
- Never promise results: no "guaranteed", no "we will rent it by", no promised rent. Say "aim to", "plan to".
- If they hoped for a higher price than we suggest, say it kindly and plainly.
- Never describe what kind of person should rent it. Screening is only income, credit and references.
- No hype words. No exclamation marks.

Return ONLY JSON: {"told_us": ["..."], "plan": ["..."]}` }],
    });
    const raw = msg.content.find((b) => b.type === "text")?.text ?? "";
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const out = JSON.parse(m[0]) as { told_us?: unknown; plan?: unknown };
    const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim()).slice(0, 4) : []);
    const note: PersonalNote = { for_notes: notes, told_us: list(out.told_us), plan: list(out.plan) };
    if (!note.told_us.length && !note.plan.length) return null;
    await getSupabaseAdmin().from("onboarding_sessions").update({ personal_note: note }).eq("token", s.token);
    return note;
  } catch (e) {
    console.error("[owner-note] failed:", (e as Error).message);
    return null;
  }
}
