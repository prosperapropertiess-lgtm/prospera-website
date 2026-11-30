"use client";
import { useState } from "react";

const field = "w-full rounded-lg border px-4 py-3 text-base bg-white";

export default function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = Object.fromEntries(fd.entries()) as Record<string, string>;
    if (!body.name?.trim() || !body.email?.includes("@") || !body.message?.trim()) {
      setError("Add your name, email and a message."); return;
    }
    setError(""); setState("sending");
    const res = await fetch("/api/contact", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, type: "tenant", traffic_source: "residents.prosperaproperties.co" }),
    }).catch(() => null);
    setState(res?.ok ? "sent" : "error");
  }

  if (state === "sent") {
    return (
      <div role="status" className="rounded-2xl border bg-white p-8 text-center" style={{ borderColor: "#D8D2C8" }}>
        <p className="text-2xl font-bold mb-2" style={{ color: "#1F2F3A" }}>Got it. Thanks.</p>
        <p className="text-base" style={{ color: "#333333" }}>We&apos;ll get back to you soon. If it&apos;s urgent, text (519) 697-1227.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border bg-white p-6 sm:p-8 space-y-4" style={{ borderColor: "#D8D2C8" }} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="block text-base font-semibold mb-1.5" style={{ color: "#1F2F3A" }}>Name</span>
          <input name="name" autoComplete="name" required className={field} style={{ borderColor: "#D8D2C8" }} /></label>
        <label className="block"><span className="block text-base font-semibold mb-1.5" style={{ color: "#1F2F3A" }}>Email</span>
          <input name="email" type="email" autoComplete="email" required className={field} style={{ borderColor: "#D8D2C8" }} /></label>
      </div>
      <label className="block"><span className="block text-base font-semibold mb-1.5" style={{ color: "#1F2F3A" }}>Phone <span className="font-normal" style={{ color: "#666666" }}>(optional)</span></span>
        <input name="phone" type="tel" autoComplete="tel" className={field} style={{ borderColor: "#D8D2C8" }} /></label>
      <label className="block"><span className="block text-base font-semibold mb-1.5" style={{ color: "#1F2F3A" }}>How can we help?</span>
        <textarea name="message" rows={5} required className={field} style={{ borderColor: "#D8D2C8" }} /></label>
      {/* Honeypot: hidden from people, filled by bots */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {error && <p role="alert" className="text-base font-semibold" style={{ color: "#AD2637" }}>{error}</p>}
      {state === "error" && <p role="alert" className="text-base font-semibold" style={{ color: "#AD2637" }}>That didn&apos;t send. Try again, or text (519) 697-1227.</p>}
      <button type="submit" disabled={state === "sending"} className="w-full sm:w-auto px-8 py-4 rounded-xl text-base font-semibold disabled:opacity-60" style={{ backgroundColor: "#8B2030", color: "#FAF8F5" }}>
        {state === "sending" ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
