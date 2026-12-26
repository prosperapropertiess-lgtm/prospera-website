import { db, loadEngagement, logEvent, type Engagement } from "./core";

// Google Drive filing. Drive holds organized copies of documents; the database holds status,
// verified facts and the audit trail, and the original bytes stay in the protected store.
// Uses the drive.file scope: the app can only see the folders and files it created itself, so it
// can never move or read anyone's other Drive records. Every create is checked first, so a retry
// never makes a second folder or file.

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
const FOLDER = "application/vnd.google-apps.folder";
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

export const CATEGORY: Record<string, string> = {
  agreement: "01 Management Agreement",
  ownership: "02 Ownership and Insurance",
  property: "03 Property and Units",
  tenancy: "04 Tenancies",
  money: "05 Rent and Deposits",
  bills: "06 Bills and Property Tax",
  maintenance: "07 Maintenance and Upgrades",
  permits: "08 Permits and Inspections",
  services: "09 Contractors and Utilities",
  handover: "10 Handover",
  review: "90 Needs Review",
};
const OWNER_LEVEL = new Set(["agreement", "ownership", "review"]);

/** Which folder each document type goes in. Anything unknown waits in Needs Review. */
export const DOC_CATEGORY: Record<string, keyof typeof CATEGORY> = {
  lease: "tenancy", lease_amendment: "tenancy", tenant_notice: "tenancy", ltb_or_court: "tenancy", tenant_contact_list: "tenancy",
  rent_roll: "money", rent_ledger: "money", deposit_record: "money", owner_statement: "money", bank_or_payment_record: "money",
  property_tax_bill: "bills", utility_bill: "bills", invoice: "bills", mortgage_statement: "bills",
  repair_record: "maintenance", warranty_or_manual: "maintenance", appliance_record: "maintenance", upgrade_record: "maintenance",
  permit: "permits", inspection_report: "permits", municipal_notice: "permits",
  service_contract: "services", contractor_list: "services",
  insurance: "ownership", ownership_or_authority: "ownership",
  photo: "property", floor_plan: "property", property_info: "property", condo_rules: "property",
  key_or_access_list: "handover", manager_handover: "handover",
};

async function setting(key: string): Promise<string | null> {
  const { data } = await db().from("settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as string) ?? null;
}

export async function saveSetting(key: string, value: string) {
  await db().from("settings").upsert({ key, value }, { onConflict: "key" });
}

export async function driveConnected(): Promise<boolean> {
  return !!(await setting("drive_refresh_token")) && !!(await setting("drive_root_id"));
}

let cached: { token: string; exp: number } | null = null;
export async function driveToken(): Promise<string | null> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const refresh = await setting("drive_refresh_token");
  if (!refresh) return null;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_OAUTH_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? "", refresh_token: refresh, grant_type: "refresh_token" }),
  });
  if (!res.ok) { console.error("[drive] token refresh failed", await res.text()); return null; }
  const j = await res.json();
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3000) * 1000 };
  return cached.token;
}

async function g<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await driveToken();
  if (!token) throw new Error("Google Drive isn't connected");
  const res = await fetch(path.startsWith("http") ? path : `${API}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`Drive ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json() as Promise<T>;
}

const q = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
const safeName = (s: string) => s.replace(/[\\/:*?"<>|#]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 120);

export async function findOrCreateFolder(name: string, parent: string | null): Promise<string> {
  const clause = [`name='${q(name)}'`, `mimeType='${FOLDER}'`, "trashed=false", parent ? `'${parent}' in parents` : "'root' in parents"].join(" and ");
  const found = await g<{ files: { id: string }[] }>(`/files?q=${encodeURIComponent(clause)}&fields=files(id)&pageSize=1`);
  if (found.files?.[0]) return found.files[0].id;
  const made = await g<{ id: string }>("/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, mimeType: FOLDER, ...(parent ? { parents: [parent] } : {}) }) });
  return made.id;
}

export function ownerCode(e: Pick<Engagement, "id">) { return `M-${e.id.slice(0, 6).toUpperCase()}`; }
export function propertyCode(key: string) { return key.toUpperCase(); }

async function folderFor(e: Engagement, propertyKey: string | null, category: keyof typeof CATEGORY): Promise<string> {
  const root = await setting("drive_root_id");
  if (!root) throw new Error("Google Drive isn't connected");
  const cache = { ...(e.drive_folders ?? {}) };
  const ensure = async (cacheKey: string, name: string, parent: string) => {
    if (cache[cacheKey]) return cache[cacheKey];
    cache[cacheKey] = await findOrCreateFolder(name, parent);
    return cache[cacheKey];
  };
  const owner = await ensure("owner", safeName(`${ownerCode(e)} - ${e.owner_label}`), root);
  let target: string;
  const useOwnerLevel = OWNER_LEVEL.has(category) || !propertyKey;
  if (useOwnerLevel) {
    target = await ensure(`owner:${category}`, CATEGORY[category], owner);
  } else {
    const p = e.properties.find((x) => x.key === propertyKey);
    const prop = await ensure(`prop:${propertyKey}`, safeName(`${propertyCode(propertyKey)} - ${p ? `${p.address}${p.unit ? ` ${p.unit}` : ""}` : propertyKey}`), owner);
    target = await ensure(`prop:${propertyKey}:${category}`, CATEGORY[category], prop);
  }
  if (JSON.stringify(cache) !== JSON.stringify(e.drive_folders ?? {})) {
    await db().from("mgmt_engagements").update({ drive_folders: cache, drive_root_id: owner, drive_status: "ok" }).eq("id", e.id);
    e.drive_folders = cache;
  }
  return target;
}

async function uploadOnce(parent: string, name: string, mime: string, bytes: Buffer, docKey: string): Promise<string> {
  const clause = `appProperties has { key='prosperaDoc' and value='${q(docKey)}' } and trashed=false`;
  const found = await g<{ files: { id: string }[] }>(`/files?q=${encodeURIComponent(clause)}&fields=files(id)&pageSize=1`);
  if (found.files?.[0]) return found.files[0].id;
  const boundary = `prospera${Date.now()}`;
  const meta = JSON.stringify({ name, parents: [parent], appProperties: { prosperaDoc: docKey } });
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`),
    bytes,
    Buffer.from(`\r\n--${boundary}--`),
  ]);
  const made = await g<{ id: string }>(`${UPLOAD}?uploadType=multipart&fields=id`, { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body: new Uint8Array(body) });
  return made.id;
}

export function driveFileName(o: { propertyKey: string | null; unit: string | null; docType: string | null; docDate: string | null; docId: string; originalName: string }) {
  const ext = (o.originalName.match(/\.([a-z0-9]{1,6})$/i)?.[1] ?? "bin").toLowerCase();
  const date = o.docDate && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(o.docDate) ? o.docDate : "date-unknown";
  const type = (o.docType ?? "Unsorted").split("_").map((w) => w[0]?.toUpperCase() + w.slice(1)).join("");
  const unit = o.unit?.replace(/[^a-z0-9]+/gi, "") || "Building";
  return `${o.propertyKey ? propertyCode(o.propertyKey) : "ALL"}_${unit}_${type}_${date}_${o.docId.slice(0, 8)}.${ext}`;
}

/** Put one received document into its Drive folder. Unsure ones go to Needs Review. */
export async function fileDocument(docId: string): Promise<void> {
  const { data: d } = await db().from("mgmt_documents").select("*").eq("id", docId).maybeSingle();
  if (!d || d.upload_status !== "received" || d.drive_status === "filed" || d.read_status === "rejected") return;
  if (!(await driveConnected())) { await db().from("mgmt_documents").update({ drive_status: "pending", drive_error: "Drive not connected yet" }).eq("id", docId); return; }
  const e = await loadEngagement(d.engagement_id);
  if (!e) return;
  try {
    const cat = d.doc_type ? DOC_CATEGORY[d.doc_type] : undefined;
    const sure = !!cat && d.property_match === "matched" && ["read", "partial"].includes(d.read_status);
    const category = sure ? cat! : "review";
    const parent = await folderFor(e, sure && !OWNER_LEVEL.has(cat!) ? d.property_key : null, category);
    const { data: file, error } = await db().storage.from("management-files").download(d.storage_path);
    if (error || !file) throw new Error(error?.message ?? "original missing");
    const p = e.properties.find((x) => x.key === d.property_key);
    const name = driveFileName({ propertyKey: sure ? d.property_key : null, unit: p?.unit ?? null, docType: d.doc_type, docDate: d.doc_date, docId: d.id, originalName: d.original_name });
    const id = await uploadOnce(parent, name, d.claimed_mime || "application/octet-stream", Buffer.from(await file.arrayBuffer()), d.id);
    await db().from("mgmt_documents").update({ drive_status: sure ? "filed" : "needs_review", drive_file_id: id, drive_name: name, drive_error: null }).eq("id", docId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db().from("mgmt_documents").update({ drive_status: "failed", drive_error: msg.slice(0, 400) }).eq("id", docId);
    await db().from("mgmt_engagements").update({ drive_status: "failed" }).eq("id", e.id);
  }
}

export async function fileSignedAgreement(engagementId: string, path: string, version: number) {
  if (!(await driveConnected())) return;
  const e = await loadEngagement(engagementId);
  if (!e) return;
  const parent = await folderFor(e, null, "agreement");
  const { data: file } = await db().storage.from("management-files").download(path);
  if (!file) return;
  await uploadOnce(parent, `${ownerCode(e)}_ManagementAgreement_v${version}_signed.pdf`, "application/pdf", Buffer.from(await file.arrayBuffer()), `agreement:${engagementId}:v${version}`);
  await logEvent(engagementId, "system", "drive_agreement_filed", { version });
}

export function driveFolderUrl(id: string | null | undefined) {
  return id ? `https://drive.google.com/drive/folders/${id}` : null;
}
