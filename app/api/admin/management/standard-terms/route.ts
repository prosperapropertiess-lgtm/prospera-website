import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getStandardTerms, missingStandard, saveStandardTerms } from "@/lib/management/standard";
import { STANDARD_FIELDS } from "@/lib/management/terms";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const terms = await getStandardTerms();
  return NextResponse.json({ terms, fields: STANDARD_FIELDS(), missing: missingStandard(terms) });
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const terms = await saveStandardTerms(body.terms ?? {});
  return NextResponse.json({ terms, missing: missingStandard(terms) });
}
