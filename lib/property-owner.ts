// Who owns a home. Owner details live in a few places, so look in order:
// the home's leasing campaign (edited on the move-in), its onboarding form,
// its applications, then Notion (matched by street address).
import { unstable_cache } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase";
import { fetchAllOwners, fetchAllProperties } from "@/lib/notion";

export interface OwnerInfo { name: string | null; email: string | null; phone: string | null }

// "550 Second Street Unit 51 London" and "550 second street" → "550 second"
function streetKey(address: string | null | undefined): string | null {
  const m = (address ?? "").toLowerCase().replace(/[.,#-]/g, " ").match(/^\s*(\d+)\s+([a-z]+)/);
  return m ? `${m[1]} ${m[2]}` : null;
}

const notionOwners = unstable_cache(async (): Promise<Record<string, OwnerInfo>> => {
  try {
    const [owners, props] = await Promise.all([fetchAllOwners(), fetchAllProperties()]);
    const out: Record<string, OwnerInfo> = {};
    for (const p of props) {
      const key = streetKey(p.address) ?? streetKey(p.name);
      const o = owners.find((x) => x.propertyIds.includes(p.id));
      if (key && o && !out[key]) out[key] = { name: o.name || null, email: o.email || null, phone: o.phone || null };
    }
    return out;
  } catch (e) {
    console.error("[property-owner] notion lookup failed:", e);
    return {};
  }
}, ["notion-owners-by-street"], { revalidate: 600 });

const pick = (...vals: (string | null | undefined)[]) => vals.find((v) => v && v.trim())?.trim() ?? null;

/** Owner for each property id. */
export async function ownersForProperties(props: { id: string; address: string | null }[]): Promise<Record<string, OwnerInfo>> {
  if (!props.length) return {};
  const db = getSupabaseAdmin();
  const ids = props.map((p) => p.id);
  const [{ data: camps }, { data: obs }, { data: apps }, notion] = await Promise.all([
    db.from("leasing_properties").select("property_id, owner_name, owner_email, owner_phone, created_at").in("property_id", ids).order("created_at", { ascending: false }),
    db.from("onboarding_sessions").select("property_id, owner_name, owner_email, owner_phone, created_at").in("property_id", ids).order("created_at", { ascending: false }),
    db.from("applications").select("property_id, owner_name, owner_email, created_at").in("property_id", ids).not("owner_email", "is", null).order("created_at", { ascending: false }),
    notionOwners(),
  ]);
  const out: Record<string, OwnerInfo> = {};
  for (const p of props) {
    const c = (camps ?? []).find((x) => x.property_id === p.id && (x.owner_name || x.owner_email));
    const o = (obs ?? []).find((x) => x.property_id === p.id);
    const a = (apps ?? []).find((x) => x.property_id === p.id);
    const k = streetKey(p.address);
    const n = k ? notion[k] : undefined;
    out[p.id] = {
      name: pick(c?.owner_name, o?.owner_name, a?.owner_name, n?.name),
      email: pick(c?.owner_email, o?.owner_email, a?.owner_email, n?.email),
      phone: pick(c?.owner_phone, o?.owner_phone, n?.phone),
    };
  }
  return out;
}
