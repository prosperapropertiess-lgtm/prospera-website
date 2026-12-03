import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { createCompRequest, getCompRequest } from "@/lib/comp-requests";
import { getSupabaseAdmin } from "@/lib/supabase";

// Admin: ask Muse for Facebook Marketplace comps (POST), check on it (GET ?id=), cancel (DELETE ?id=).
export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "JSON body required" }, { status: 400 });
  const result = await createCompRequest(body);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(result, { status: 201 });
}

export async function GET(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const request = await getCompRequest(id);
  if (!request) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ request });
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await getSupabaseAdmin().from("comp_requests").update({ status: "cancelled" }).eq("id", id).neq("status", "done");
  return NextResponse.json({ ok: true });
}
