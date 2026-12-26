import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { withSignatures } from "@/lib/management/contract";
import { db, liveAgreement, logEvent, signersFor } from "@/lib/management/core";
import { buildAgreementPdf } from "@/lib/management/pdf";

export const dynamic = "force-dynamic";

// Staff file access: an original upload (short signed link), a signed agreement, or a preview of the live version.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const docId = req.nextUrl.searchParams.get("doc");
  const agreementId = req.nextUrl.searchParams.get("agreement");

  if (docId) {
    const { data: d } = await db().from("mgmt_documents").select("storage_path, original_name").eq("id", docId).eq("engagement_id", id).maybeSingle();
    if (!d) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const { data } = await db().storage.from("management-files").createSignedUrl(d.storage_path, 300, { download: req.nextUrl.searchParams.get("download") ? d.original_name : undefined });
    if (!data?.signedUrl) return NextResponse.json({ error: "Couldn't open it" }, { status: 502 });
    await logEvent(id, "staff:admin", "original_opened", { doc: docId });
    return NextResponse.redirect(data.signedUrl);
  }

  if (agreementId) {
    const { data: a } = await db().from("mgmt_agreements").select("*").eq("id", agreementId).eq("engagement_id", id).maybeSingle();
    if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (a.status === "executed" && a.pdf_status === "ready" && a.pdf_path) {
      const { data } = await db().storage.from("management-files").download(a.pdf_path);
      if (data) return new NextResponse(new Uint8Array(await data.arrayBuffer()), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="agreement-v${a.version}-signed.pdf"` } });
    }
    const signers = await signersFor(a.id);
    const body = withSignatures(a.body_md, signers.map((s) => ({ email: s.email, record: s.signed_at ? `Signed electronically as "${s.typed_name}"` : null, at: null })));
    const pdf = await buildAgreementPdf({ body, agreementId: a.id, version: a.version, digest: a.content_digest, executedAt: null, preview: true, signers: [], events: [] });
    return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="agreement-v${a.version}-preview.pdf"` } });
  }

  const live = await liveAgreement(id);
  if (!live) return NextResponse.json({ error: "Nothing to show" }, { status: 404 });
  return NextResponse.redirect(new URL(`/api/admin/management/${id}/file?agreement=${live.id}`, req.url));
}
