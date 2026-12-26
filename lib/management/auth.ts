import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { db, SIGNER_PUBLIC, type Signer } from "./core";

// Owner access: an expiring invite link tied to one signer, then a 6-digit code sent to that
// signer's email, then a short session cookie. A forwarded link alone can't see or sign anything.

export const SESSION_COOKIE = "pm_mgmt_session";
const SESSION_HOURS = 12;
const OTP_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_PER_HOUR = 5;

export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");

const eq = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

type SignerRow = Signer & { otp_hash: string | null; otp_expires_at: string | null; otp_attempts: number; otp_sent_count: number; otp_last_sent_at: string | null; session_hash: string | null; session_expires_at: string | null };

/** The signer an invite link belongs to, if the link is real, not expired and not replaced. */
export async function signerForInvite(token: string): Promise<SignerRow | null> {
  if (!token || token.length < 30) return null;
  const { data } = await db().from("mgmt_signers")
    .select(`${SIGNER_PUBLIC}, otp_hash, otp_expires_at, otp_attempts, otp_sent_count, otp_last_sent_at, session_hash, session_expires_at`)
    .eq("invite_hash", sha(token)).maybeSingle();
  const s = data as SignerRow | null;
  if (!s || s.kind !== "owner" || s.invite_revoked_at) return null;
  if (s.invite_expires_at && new Date(s.invite_expires_at) < new Date()) return null;
  return s;
}

export function maskEmail(email: string): string {
  const [u, d] = email.split("@");
  if (!d) return email;
  return `${u.slice(0, 2)}${"•".repeat(Math.max(2, Math.min(6, u.length - 2)))}@${d}`;
}

export async function issueOtp(s: SignerRow): Promise<{ code: string } | { error: string }> {
  const now = Date.now();
  const last = s.otp_last_sent_at ? new Date(s.otp_last_sent_at).getTime() : 0;
  if (now - last < 45_000) return { error: "We just sent a code. Wait a moment before asking again." };
  const withinHour = now - last < 3_600_000;
  const count = withinHour ? s.otp_sent_count : 0;
  if (count >= OTP_MAX_PER_HOUR) return { error: "Too many codes asked for. Try again in an hour, or contact us." };
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db().from("mgmt_signers").update({
    otp_hash: sha(`${s.id}:${code}`),
    otp_expires_at: new Date(now + OTP_MINUTES * 60_000).toISOString(),
    otp_attempts: 0,
    otp_sent_count: count + 1,
    otp_last_sent_at: new Date(now).toISOString(),
  }).eq("id", s.id);
  return { code };
}

export async function verifyOtp(s: SignerRow, code: string): Promise<{ session: string } | { error: string }> {
  if (!s.otp_hash || !s.otp_expires_at || new Date(s.otp_expires_at) < new Date()) return { error: "That code has expired. Ask for a new one." };
  if (s.otp_attempts >= OTP_MAX_ATTEMPTS) return { error: "Too many tries. Ask for a new code." };
  const ok = eq(sha(`${s.id}:${code.replace(/\D/g, "")}`), s.otp_hash);
  if (!ok) {
    await db().from("mgmt_signers").update({ otp_attempts: s.otp_attempts + 1 }).eq("id", s.id);
    return { error: "That code doesn't match. Check the email and try again." };
  }
  const session = newToken();
  await db().from("mgmt_signers").update({
    otp_hash: null,
    otp_expires_at: null,
    email_verified_at: new Date().toISOString(),
    session_hash: sha(session),
    session_expires_at: new Date(Date.now() + SESSION_HOURS * 3_600_000).toISOString(),
  }).eq("id", s.id);
  return { session };
}

export function sessionCookie(session: string) {
  return { name: SESSION_COOKIE, value: session, httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: SESSION_HOURS * 3600 };
}

/** The signer for this request: invite link + a live session cookie that belongs to that same signer. */
export async function authedSigner(req: NextRequest, token: string): Promise<SignerRow | null> {
  const s = await signerForInvite(token);
  if (!s) return null;
  const cookie = req.cookies.get(SESSION_COOKIE)?.value;
  if (!cookie || !s.session_hash || !s.session_expires_at) return null;
  if (new Date(s.session_expires_at) < new Date()) return null;
  return eq(sha(cookie), s.session_hash) ? s : null;
}

/** Same-site check for state-changing owner requests (on top of the SameSite=Lax cookie). */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const o = new URL(origin).host;
    return o === req.nextUrl.host || o.endsWith("prosperaproperties.co") || o.startsWith("localhost");
  } catch { return false; }
}

export function clientIp(req: NextRequest): string | null {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;
}
