import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";

// Bot API: list tenant applications with their AI verdict.
// Needs an API key with the "applications" scope. See docs/AGENT_APPLICATIONS_API.md.
export async function GET(req: NextRequest) {
  const auth = await verifyApiKey(req, "applications");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const propertyId = url.searchParams.get("property_id");
  const since = url.searchParams.get("since");
  const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? "50") || 50, 1), 200);

  let q = supabaseAdmin
    .from("applications")
    .select("id, tenant_name, tenant_email, tenant_phone, status, stage, monthly_rent, monthly_income, income_source, move_in_date, ai_score, ai_summary, ai_completed_at, property_id, created_at, updated_at, properties(address, city, price)")
    .is("merged_into", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (status) q = q.eq("status", status);
  if (propertyId) q = q.eq("property_id", propertyId);
  if (since) q = q.gte("created_at", since);

  const { data, error } = await q;
  if (error) {
    console.error("[bot/applications] list failed:", error);
    return NextResponse.json({ error: "Failed to load applications" }, { status: 500 });
  }

  // Keep the list light: verdict + headline here, the full summary on /applications/:id.
  const applications = (data ?? []).map(({ ai_summary, ...a }) => {
    const s = ai_summary as { verdict?: string; headline?: string } | null;
    return { ...a, ai_verdict: s?.verdict ?? null, ai_headline: s?.headline ?? null };
  });

  logApiKeyActivity(auth.keyId, "list_applications", `Listed ${applications.length} application(s)`);
  return NextResponse.json({ applications });
}
