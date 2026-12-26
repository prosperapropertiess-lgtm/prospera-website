// The scheduled refresh: look up new addresses, publish rents, log the run, tell staff if it fails.
import { Resend } from "resend";
import { getSupabaseAdmin } from "@/lib/supabase";
import { geocodeBacklog, publishRents } from "./publish";

export const STAFF = process.env.STAFF_INBOX || "prosperapropertiess@gmail.com";

export async function staffEmail(subject: string, text: string) {
  const key = process.env.RESEND_API_KEY; if (!key) return;
  await new Resend(key).emails.send({ from: "Prospera Properties <hello@prosperaproperties.co>", to: STAFF, subject, text }).catch(() => {});
}

export async function refresh(opts: { budgetMs: number; geocode?: boolean; snapshotId?: string }) {
  const db = getSupabaseAdmin();
  const started = Date.now();
  const { data: run } = await db.from("nx_job_runs").insert({}).select("id").single();
  const log: Record<string, unknown> = {};
  let ok = true;
  try {
    if (opts.geocode !== false) log.geocode = await geocodeBacklog(started + opts.budgetMs - 25000);
    log.publish = await publishRents({ snapshotId: opts.snapshotId });
  } catch (e) {
    ok = false; log.error = e instanceof Error ? e.message : String(e);
    await staffEmail("Neighbourhood rents didn't update", `The neighbourhood refresh failed: ${log.error}\n\nThe site keeps showing the last good numbers. Check /admin/neighbourhoods.`);
  }
  if (run) await db.from("nx_job_runs").update({ finished_at: new Date().toISOString(), ok, log }).eq("id", run.id);
  return { ok, ...log };
}
