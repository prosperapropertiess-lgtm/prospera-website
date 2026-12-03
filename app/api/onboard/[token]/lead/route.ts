import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isAdminAuthenticated } from "@/lib/admin-auth";

// Follow-up state for a landlord who hasn't signed yet.
//   followed_up → we reached out again today (resets the "cold" clock)
//   lost        → they said no; hide them
//   back        → undo lost
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { token } = await params;
  const { action } = await req.json().catch(() => ({}));
  const patch =
    action === "followed_up" ? { followed_up_at: new Date().toISOString(), lead_status: null } :
    action === "lost" ? { lead_status: "lost" } :
    action === "back" ? { lead_status: null } : null;
  if (!patch) return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  const { data, error } = await getSupabaseAdmin().from("onboarding_sessions").update(patch).eq("token", token).select("lead_status, followed_up_at").maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, ...data });
}
