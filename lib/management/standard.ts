import { db } from "./core";
import { STANDARD_FIELDS, defaultTerms, termText, type Terms } from "./terms";

// Prospera's standard management terms, set once in admin and copied into every new agreement.
// An owner-specific change is made on that owner's agreement and never changes the standard.

const KEY = "mgmt_standard_terms";

export async function getStandardTerms(): Promise<Terms> {
  const { data } = await db().from("settings").select("value").eq("key", KEY).maybeSingle();
  let saved: Terms = {};
  try { saved = data?.value ? (typeof data.value === "string" ? JSON.parse(data.value) : data.value) : {}; } catch { saved = {}; }
  const out: Terms = { ...defaultTerms() };
  for (const f of STANDARD_FIELDS()) {
    if (saved[f.key] != null) out[f.key] = saved[f.key];
    if (saved[`${f.key}_custom`] != null) out[`${f.key}_custom`] = saved[`${f.key}_custom`];
  }
  return out;
}

export async function saveStandardTerms(input: Record<string, unknown>): Promise<Terms> {
  const clean: Terms = {};
  for (const f of STANDARD_FIELDS()) {
    if (input[f.key] != null) clean[f.key] = String(input[f.key]);
    if (input[`${f.key}_custom`] != null) clean[`${f.key}_custom`] = String(input[`${f.key}_custom`]);
  }
  await db().from("settings").upsert({ key: KEY, value: JSON.stringify(clean) }, { onConflict: "key" });
  return getStandardTerms();
}

export function missingStandard(t: Terms): string[] {
  return STANDARD_FIELDS().filter((f) => termText(t, f.key) == null).map((f) => f.label);
}

/** Standard fields this owner's terms differ on. */
export function differsFromStandard(t: Terms, std: Terms): string[] {
  return STANDARD_FIELDS().filter((f) => (t[f.key] ?? "") !== (std[f.key] ?? "") || (t[f.key] === "custom" && (t[`${f.key}_custom`] ?? "") !== (std[`${f.key}_custom`] ?? ""))).map((f) => f.label);
}
