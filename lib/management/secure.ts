import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Payout details and door/alarm codes are encrypted before they touch the database, and never go
// into Drive or email. The key lives only in the server environment (MGMT_ENCRYPTION_KEY, 32 bytes base64).

function key(): Buffer {
  const raw = process.env.MGMT_ENCRYPTION_KEY;
  if (!raw) throw new Error("MGMT_ENCRYPTION_KEY is not set");
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new Error("MGMT_ENCRYPTION_KEY must be 32 bytes, base64");
  return k;
}

export function secureReady(): boolean {
  try { key(); return true; } catch { return false; }
}

export function seal(value: unknown): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), body.toString("base64")].join(".");
}

export function open<T = unknown>(sealed: string): T {
  const [v, iv, tag, body] = sealed.split(".");
  if (v !== "v1") throw new Error("Unknown format");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(body, "base64")), d.final()]).toString("utf8")) as T;
}

/** Last 3 digits only, for showing staff which record this is without revealing it. */
export const lastDigits = (s: string, n = 3) => (s.replace(/\D/g, "").slice(-n) || "").padStart(n, "•");
