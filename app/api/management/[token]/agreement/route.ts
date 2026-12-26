import { NextRequest, NextResponse } from "next/server";
import { authedSigner } from "@/lib/management/auth";
import { withSignatures } from "@/lib/management/contract";
import { db, liveAgreement, logEvent, signersFor } from "@/lib/management/core";
import { buildAgreementPdf } from "@/lib/management/pdf";

export const dynamic = "force-dynamic";

// The owner's copy: the signed PDF once it exists, otherwise a clearly marked unsigned preview
// built from the exact frozen version they're being asked to sign.
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const s = await authedSigner(req, token);
  if (!s) return NextResponse.json({ error: "Please confirm your email code again." }, { status: 401 });
  const a = await liveAgreement(s.engagement_id);
  if (!a) return NextResponse.json({ error: "No agreement yet." }, { status: 404 });

  if (a.status === "executed") {
    if (a.pdf_status !== "ready" || !a.pdf_path) return NextResponse.json({ error: "We are preparing your signed copy. Try again in a few minutes." }, { status: 409 });
    const { data } = await db().storage.from("management-files").download(a.pdf_path);
    if (!data) return NextResponse.json({ error: "We couldn't load your copy. Try again." }, { status: 502 });
    await logEvent(s.engagement_id, `owner:${s.id}`, "signed_copy_downloaded", {});
    return new NextResponse(new Uint8Array(await data.arrayBuffer()), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="Prospera-management-agreement-v${a.version}-signed.pdf"`, "Cache-Control": "no-store" } });
  }

  const signers = await signersFor(a.id);
  const body = withSignatures(a.body_md, signers.map((x) => ({ email: x.email, record: x.signed_at ? `Signed electronically as "${x.typed_name}"` : null, at: null })));
  const pdf = await buildAgreementPdf({ body, agreementId: a.id, version: a.version, digest: a.content_digest, executedAt: null, preview: true, signers: [], events: [] });
  await logEvent(s.engagement_id, `owner:${s.id}`, "agreement_downloaded", { version: a.version });
  return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="Prospera-management-agreement-v${a.version}-preview.pdf"`, "Cache-Control": "no-store" } });
}
