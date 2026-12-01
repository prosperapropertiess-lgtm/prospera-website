"use client";

import { useEffect, useRef, useState } from "react";

// Lead magnet pop-up: the monthly London Rent Report (PDF).
// Opens after a visitor has spent ~25 seconds on the site (counted across pages),
// or on exit intent on desktop. A cookie shared by www and residents means each
// visitor sees it once, ever.

const COOKIE = "prospera_rr_popup";
const DELAY_MS = 25_000;
const ELAPSED_KEY = "prospera_rr_elapsed";
const PDF = "/api/rent-report/pdf";

function seen() {
  return document.cookie.split("; ").some((c) => c.startsWith(`${COOKIE}=`));
}
function markSeen() {
  const domain = location.hostname.endsWith("prosperaproperties.co") ? "; domain=.prosperaproperties.co" : "";
  document.cookie = `${COOKIE}=1; max-age=${60 * 60 * 24 * 365 * 2}; path=/; SameSite=Lax${domain}`;
}

type Who = "renter" | "owner";

export default function RentReportPopup({ source = "rent-report-popup" }: { source?: string }) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState<Who | null>(null);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");
  const shown = useRef(false);

  useEffect(() => {
    if (seen()) return;
    const show = () => {
      if (shown.current || seen()) return;
      shown.current = true;
      markSeen();
      setOpen(true);
    };
    // Time counts across page views in this visit.
    const start = Date.now();
    const before = Number(sessionStorage.getItem(ELAPSED_KEY) || 0);
    const t = setTimeout(show, Math.max(1000, DELAY_MS - before));
    const save = () => sessionStorage.setItem(ELAPSED_KEY, String(before + Date.now() - start));
    const exit = (e: MouseEvent) => { if (e.clientY <= 0 && before + Date.now() - start > 8000) show(); };
    const desktop = window.matchMedia("(min-width: 768px)").matches;
    if (desktop) document.addEventListener("mouseout", exit);
    window.addEventListener("pagehide", save);
    return () => { clearTimeout(t); save(); window.removeEventListener("pagehide", save); document.removeEventListener("mouseout", exit); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@") || !who) { setState("error"); return; }
    setState("saving");
    const res = await fetch("/api/subscribe", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, type: who === "renter" ? "tenant" : "landlord", source }),
    }).catch(() => null);
    setState(res?.ok ? "done" : "error");
  };

  const navy = "#1F2F3A", burg = "#8B2030", cream = "#FAF8F5";

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="rr-title">
      <button aria-label="Close" className="absolute inset-0 w-full h-full cursor-default" style={{ backgroundColor: "rgba(31,47,58,0.55)" }} onClick={() => setOpen(false)} />
      <div className="relative w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl" style={{ backgroundColor: "#FFFFFF", fontFamily: "var(--font-dm-sans)" }}>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full flex items-center justify-center text-2xl leading-none" style={{ color: cream }}>×</button>

        <div className="px-6 pt-7 pb-6 sm:px-8" style={{ backgroundColor: navy }}>
          <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "rgba(250,248,245,0.6)" }}>Free · New every month</p>
          <h2 id="rr-title" className="text-[28px] sm:text-3xl font-bold leading-tight" style={{ color: cream, fontFamily: "var(--font-cormorant)" }}>
            Download the London Rent Report.
          </h2>
          <p className="text-lg mt-1.5" style={{ color: "rgba(250,248,245,0.85)" }}>You might find it surprising.</p>
          <ul className="mt-4 space-y-1.5 text-[15px]" style={{ color: "rgba(250,248,245,0.85)" }}>
            <li>✓ What every size of home really rents for</li>
            <li>✓ Which way rents are moving</li>
            <li>✓ Built from real London rental ads, with sources</li>
          </ul>
        </div>

        <div className="px-6 py-6 sm:px-8">
          {state === "done" ? (
            <div role="status">
              <p className="text-xl font-bold" style={{ color: navy }}>It&apos;s yours.</p>
              <p className="text-base mt-1 mb-5" style={{ color: "#333333" }}>We also emailed you a copy{who === "renter" ? ", and you're in RentMatch, our free weekly email for renters" : ""}.</p>
              <a href={PDF} target="_blank" rel="noopener" onClick={() => setOpen(false)}
                className="block text-center rounded-xl px-6 py-4 text-base font-semibold" style={{ backgroundColor: burg, color: cream }}>
                Open the report
              </a>
            </div>
          ) : !who ? (
            <>
              <p className="text-base font-semibold mb-3" style={{ color: navy }}>First, which one are you?</p>
              <div className="grid grid-cols-2 gap-3">
                {([["renter", "I'm looking to rent"], ["owner", "I own a rental"]] as const).map(([k, label]) => (
                  <button key={k} type="button" onClick={() => setWho(k)}
                    className="rounded-xl border-2 px-3 py-4 text-base font-semibold transition-colors hover:bg-[#F7F5F2]" style={{ borderColor: "#D8D2C8", color: navy }}>
                    {label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <form onSubmit={submit}>
              <label htmlFor="rr-email" className="block text-base font-semibold mb-3" style={{ color: navy }}>Where should we send it?</label>
              <input id="rr-email" type="email" required autoFocus autoComplete="email" inputMode="email" placeholder="you@email.com"
                value={email} onChange={(e) => { setEmail(e.target.value); if (state === "error") setState("idle"); }}
                className="w-full rounded-xl border px-4 py-3.5 text-lg outline-none focus:ring-2" style={{ backgroundColor: "#F7F5F2", borderColor: "#D8D2C8", color: "#222222" }} />
              <button type="submit" disabled={state === "saving"} className="mt-3 w-full rounded-xl px-6 py-4 text-base font-semibold disabled:opacity-60" style={{ backgroundColor: burg, color: cream }}>
                {state === "saving" ? "Sending…" : "Get the free report"}
              </button>
              {state === "error" && <p className="mt-2 text-sm" style={{ color: burg }}>That didn&apos;t work. Check your email and try again.</p>}
              <p className="mt-3 text-sm" style={{ color: "#666666" }}>
                {who === "renter" ? "You'll also get RentMatch, our free weekly email for renters." : "You'll get each new monthly report by email."} No spam. Stop any time.
              </p>
              <button type="button" onClick={() => setWho(null)} className="mt-2 text-sm underline underline-offset-2" style={{ color: "#666666" }}>← Back</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
