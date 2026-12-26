"use client";

// Prospera's standard management terms. Set once; every new owner's agreement starts from these.
// Changing them here doesn't touch agreements already sent or signed.

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, C, Card, ErrorNote, Loading, Page, PageHeader, SuccessNote } from "@/components/admin/kit";
import TermsEditor from "@/components/management/admin/TermsEditor";
import type { Field } from "@/components/management/admin/shared";

export default function StandardTerms() {
  const [fields, setFields] = useState<Field[] | null>(null);
  const [terms, setTerms] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/management/standard-terms").then((r) => r.json()).then((d) => { setFields(d.fields); setTerms(d.terms); setMissing(d.missing); }).catch(() => setErr("Couldn't load."));
  }, []);

  async function save() {
    setBusy(true); setErr(null); setMsg(null);
    const r = await fetch("/api/admin/management/standard-terms", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ terms }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErr(d.error ?? "Didn't save."); return; }
    setTerms(d.terms); setMissing(d.missing); setDirty(false);
    setMsg(d.missing.length ? `Saved. Still blank: ${d.missing.join(", ")}.` : "Saved. New owners start with these terms.");
  }

  if (!fields) return err ? <Page><ErrorNote>{err}</ErrorNote></Page> : <Loading />;
  return (
    <Page width={960}>
      <Link href="/admin/management" style={{ fontSize: 14, color: C.muted, textDecoration: "none" }}>← Management onboarding</Link>
      <div style={{ height: 10 }} />
      <PageHeader title="Your standard terms" subtitle="Fill these in once. Every new owner's agreement starts with them, so sending one takes a minute. You can still change any term for one owner." />
      {missing.length > 0 && (
        <div style={{ background: C.amberBg, color: C.amber, borderRadius: 12, padding: "12px 16px", marginBottom: 16, fontSize: 14 }}>
          Still blank: {missing.join(", ")}. Agreements can&apos;t go out until these are filled (here, or for that owner).
        </div>
      )}
      <Card padding={28}>
        <TermsEditor fields={fields} terms={terms} onChange={(k, v) => { setTerms((t) => ({ ...t, [k]: v })); setDirty(true); }} />
        <div style={{ marginTop: 24, display: "flex", gap: 12, alignItems: "center" }}>
          <Button variant="primary" onClick={save} disabled={busy || !dirty}>{busy ? "Saving…" : dirty ? "Save standard terms" : "Saved"}</Button>
          <span style={{ fontSize: 13, color: C.muted }}>Agreements already sent or signed don&apos;t change.</span>
        </div>
        {msg && <SuccessNote>{msg}</SuccessNote>}
        {err && <div style={{ marginTop: 12 }}><ErrorNote>{err}</ErrorNote></div>}
      </Card>
    </Page>
  );
}
