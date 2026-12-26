"use client";
import { useState } from "react";

export default function ReportForm({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [contact, setContact] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  if (state === "done") return <p role="status" className="pt-2" style={{ color: "#333333" }}>Thanks. A person will check it.</p>;
  if (!open) return <button onClick={() => setOpen(true)} className="pt-2 underline underline-offset-4" style={{ color: "#1F2F3A" }}>Report incorrect information</button>;
  return (
    <form className="pt-3 grid gap-2 max-w-lg" onSubmit={async (e) => {
      e.preventDefault(); setState("sending");
      const r = await fetch("/api/nx/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, message: msg, contact }) }).catch(() => null);
      setState(r?.ok ? "done" : "error");
    }}>
      <label className="text-sm font-semibold" style={{ color: "#333333" }} htmlFor="nx-report">What&apos;s wrong?</label>
      <textarea id="nx-report" required minLength={5} rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} className="rounded-lg border p-3 text-base" style={{ borderColor: "#D8D2C8", backgroundColor: "#F7F5F2", color: "#222222" }} />
      <label className="text-sm font-semibold" style={{ color: "#333333" }} htmlFor="nx-contact">Email, if you&apos;d like a reply (optional)</label>
      <input id="nx-contact" type="email" value={contact} onChange={(e) => setContact(e.target.value)} className="rounded-lg border p-3 text-base" style={{ borderColor: "#D8D2C8", backgroundColor: "#F7F5F2", color: "#222222" }} />
      <div className="flex items-center gap-3">
        <button disabled={state === "sending"} className="px-5 py-2.5 rounded border text-sm font-semibold" style={{ borderColor: "#1F2F3A", color: "#1F2F3A" }}>{state === "sending" ? "Sending…" : "Send"}</button>
        {state === "error" && <span style={{ color: "#333333" }}>That didn&apos;t send. Try again.</span>}
      </div>
    </form>
  );
}
