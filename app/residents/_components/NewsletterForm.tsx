"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

// RentMatch sign-up (the weekly for renters). Saves to `subscribers` as type "tenant" via /api/subscribe,
// then opens the free guide.
export default function NewsletterForm({ source, dark = false, cta = "Join RentMatch free" }: { source: string; dark?: boolean; cta?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) { setState("error"); return; }
    setState("saving");
    const res = await fetch("/api/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, type: "tenant", source }),
    }).catch(() => null);
    setState(res?.ok ? "done" : "error");
    if (res?.ok) router.push("/guide/9-mistakes?joined=1");
  };

  if (state === "done") {
    return (
      <p className="text-lg font-semibold rounded-xl px-5 py-4" role="status"
        style={{ backgroundColor: dark ? "rgba(250,248,245,0.1)" : "#FFFFFF", color: dark ? "#FAF8F5" : "#1F2F3A" }}>
        You&apos;re in. Opening your free guide…
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex flex-col sm:flex-row gap-3">
        <label htmlFor={`nl-${source}`} className="sr-only">Your email</label>
        <input id={`nl-${source}`} type="email" required autoComplete="email" inputMode="email" placeholder="you@email.com"
          value={email} onChange={(e) => { setEmail(e.target.value); if (state === "error") setState("idle"); }}
          className="flex-1 min-w-0 rounded-xl border px-5 py-4 text-lg outline-none focus:ring-2"
          style={{ backgroundColor: "#FFFFFF", borderColor: "#D8D2C8", color: "#222222" }} />
        <button type="submit" disabled={state === "saving"}
          className="rounded-xl px-8 py-4 text-base font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
          style={{ backgroundColor: "#8B2030", color: "#FAF8F5" }}>
          {state === "saving" ? "Joining…" : cta}
        </button>
      </div>
      {state === "error" && <p className="mt-2 text-sm" style={{ color: dark ? "#FAF8F5" : "#8B2030" }}>That didn&apos;t work. Check your email and try again.</p>}
      <p className="mt-3 text-sm" style={{ color: dark ? "rgba(250,248,245,0.6)" : "#666666" }}>Free. One email a week. Unsubscribe any time.</p>
    </form>
  );
}
