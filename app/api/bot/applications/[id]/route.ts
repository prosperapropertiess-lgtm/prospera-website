import { NextRequest, NextResponse } from "next/server";
import { verifyApiKey, logApiKeyActivity } from "@/lib/api-key-auth";
import { loadApplicationFile } from "@/lib/application-file";

// Bot API: one full application — answers, AI summary, documents (1-hour
// download links), viewing-form answers, and other applicants for the same home.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyApiKey(req, "applications");
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const file = await loadApplicationFile(id);
  if (!file) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  logApiKeyActivity(auth.keyId, "read_application", `Opened ${file.tenant_name}'s application (${file.documents.length} document(s))`, file.property_id ?? undefined, id);
  return NextResponse.json({
    ...file,
    _note: "Document links expire after 1 hour. Request this application again for fresh ones. The AI summary advises; Ebin makes every leasing decision.",
  });
}
