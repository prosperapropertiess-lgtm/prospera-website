"use client";
import { useEffect, useMemo, useState } from "react";
import BalloonBurst from "@/components/fit/BalloonBurst";
import { AnimatePresence, motion } from "framer-motion";
import {
  CITIES, RENT_RANGES, CONDITIONS, LAUNDRY, AIR, PARKING, HIGHLIGHT_GROUPS, CONCERN_GROUPS, noneFor, isNone,
  RENT_SOURCE, RENT_UTILITIES, LAST_RENTED, RENT_FLEXIBILITY, UPDATES, RENTED_BEFORE, OCCUPANCY, neededByOptions, SERVICES, TIMELINES,
} from "@/lib/fit-form";

const BG = "#F7F5F2";
const SURFACE = "#FFFFFF";
const BORDER = "#D8D2C8";
const TEXT = "#222222";
const MUTED = "#666666";
const NAVY = "#1F2F3A";
const ACCENT = "#8B2030";

interface Answers {
  name: string; email: string; phone: string; numProps: string;
  address: string; city: string;
  condition: string; laundry: string; air: string; parking: string;
  highlights: string[]; highlightsNote: string; concerns: string[]; concernsNote: string;
  rentRange: string; rentUtilities: string; rentSource: string; lastRented: string; rentFlex: string;
  updates: string; occupancy: string; neededBy: string;
  rentedBefore: string; pastNote: string;
  service: string; timeline: string; notes: string;
}

const BLANK: Answers = {
  name: "", email: "", phone: "", numProps: "", address: "", city: "",
  condition: "", laundry: "", air: "", parking: "",
  highlights: [], highlightsNote: "", concerns: [], concernsNote: "",
  rentRange: "", rentUtilities: "", rentSource: "", lastRented: "", rentFlex: "", updates: "", occupancy: "", neededBy: "",
  rentedBefore: "", pastNote: "", service: "", timeline: "", notes: "",
};

const spring = { type: "spring" as const, stiffness: 380, damping: 30 };

function Icon({ name, size = 22, color }: { name: string; size?: number; color?: string }) {
  return <span className="material-symbols-outlined" style={{ fontSize: size, color }}>{name}</span>;
}

function Question({ title, sub }: { title: string; sub?: string }) {
  return (
    <div style={{ marginBottom: 26 }}>
      <h2 style={{ fontFamily: "var(--font-cormorant)", fontSize: 32, lineHeight: 1.15, fontWeight: 700, color: NAVY, margin: 0 }}>{title}</h2>
      {sub && <p style={{ fontSize: 16, color: MUTED, margin: "8px 0 0", lineHeight: 1.5 }}>{sub}</p>}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: 14, fontWeight: 600, color: TEXT, margin: "0 0 10px" }}>{children}</p>;
}

function Choice({
  selected, onClick, title, hint, icon,
}: { selected: boolean; onClick: () => void; title: string; hint?: string; icon?: string }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      transition={spring}
      className="w-full text-left flex items-center gap-4"
      style={{
        padding: "16px 18px", borderRadius: 16, cursor: "pointer",
        backgroundColor: selected ? NAVY : SURFACE,
        border: `1.5px solid ${selected ? NAVY : BORDER}`,
        boxShadow: selected ? "0 8px 22px rgba(31,47,58,0.22)" : "0 1px 3px rgba(0,0,0,0.04)",
        transition: "background-color .2s, border-color .2s, box-shadow .2s",
      }}
    >
      {icon && (
        <span style={{
          width: 42, height: 42, borderRadius: 12, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
          backgroundColor: selected ? "rgba(250,248,245,0.12)" : "#F0EDE8",
        }}>
          <Icon name={icon} color={selected ? "#FAF8F5" : NAVY} />
        </span>
      )}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 16, fontWeight: 600, color: selected ? "#FAF8F5" : TEXT }}>{title}</span>
        {hint && <span style={{ display: "block", fontSize: 13.5, marginTop: 2, color: selected ? "rgba(250,248,245,0.7)" : MUTED }}>{hint}</span>}
      </span>
      <AnimatePresence>
        {selected && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring}>
            <Icon name="check_circle" color="#FAF8F5" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

function Pill({ selected, onClick, children, small }: { selected: boolean; onClick: () => void; children: React.ReactNode; small?: boolean }) {
  return (
    <motion.button
      type="button" onClick={onClick} whileTap={{ scale: 0.95 }} transition={spring}
      style={{
        padding: small ? "9px 13px" : "12px 18px", borderRadius: 999, fontSize: small ? 14 : 15, fontWeight: 600, cursor: "pointer",
        backgroundColor: selected ? NAVY : SURFACE, color: selected ? "#FAF8F5" : MUTED,
        border: `1.5px solid ${selected ? NAVY : BORDER}`, transition: "background-color .2s, color .2s, border-color .2s",
      }}
    >{children}</motion.button>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "16px 18px", borderRadius: 14, fontSize: 17, outline: "none",
  border: `1.5px solid ${BORDER}`, backgroundColor: SURFACE, color: TEXT, transition: "border-color .2s, box-shadow .2s",
};
function Input(props: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, ...rest } = props;
  return (
    <div style={{ marginBottom: 18 }}>
      <Label>{label}</Label>
      <input {...rest} style={inputStyle}
        onFocus={(e) => { e.target.style.borderColor = NAVY; e.target.style.boxShadow = "0 0 0 4px rgba(31,47,58,0.08)"; }}
        onBlur={(e) => { e.target.style.borderColor = BORDER; e.target.style.boxShadow = "none"; }} />
    </div>
  );
}

function AnimatedCheck() {
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" fill="none">
      <motion.circle cx="48" cy="48" r="44" stroke={NAVY} strokeWidth="4" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease: "easeOut" }} />
      <motion.path d="M28 49l14 14 27-30" stroke={ACCENT} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.55, ease: "easeOut" }} />
    </svg>
  );
}

type Group = { title: string; icon: string; options: string[] };
// Each box needs a tap: at least one option, or its "None of these".
const everyGroupAnswered = (groups: Group[], picked: string[]) =>
  groups.every((g) => picked.includes(noneFor(g.title)) || g.options.some((o) => picked.includes(o)));
const listPicks = (picked: string[], note: string) => [...picked.filter((x) => !isNone(x)), note.trim()].filter(Boolean).join(", ") || "None";

const DRAFT_KEY = "prospera_fit_draft_v4";

export default function FitForm({ token }: { token?: string }) {
  const [state, setState] = useState<"loading" | "form" | "done" | "missing">(token ? "loading" : "form");
  const [a, setA] = useState<Answers>(BLANK);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [website, setWebsite] = useState(""); // honeypot
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showBalloons, setShowBalloons] = useState(false);
  const [celebrate, setCelebrate] = useState(false); // only after a fresh submit, not on a revisit
  const draftKey = `${DRAFT_KEY}:${token ?? "open"}`;

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((p) => ({ ...p, [k]: v }));

  // Load invite details (personalised link) and any saved draft
  useEffect(() => {
    let draft: Answers | null = null;
    try { const raw = localStorage.getItem(draftKey); if (raw) draft = JSON.parse(raw); } catch {}
    if (draft) setA({ ...BLANK, ...draft });
    if (!token) return;
    fetch(`/api/fit/${token}`)
      .then(async (r) => {
        if (!r.ok) return setState("missing");
        const d = await r.json();
        setA((p) => ({ ...p, name: p.name || d.name || "", phone: p.phone || d.phone || "", address: p.address || d.address || "" }));
        setState(d.submitted ? "done" : "form");
      })
      .catch(() => setState("missing"));
  }, [token, draftKey]);

  useEffect(() => {
    if (state !== "form") return;
    try { localStorage.setItem(draftKey, JSON.stringify(a)); } catch {}
  }, [a, state, draftKey]);

  useEffect(() => {
    if (state !== "done" || !celebrate) return;
    const t = setTimeout(() => setShowBalloons(true), 150);
    return () => clearTimeout(t);
  }, [state, celebrate]);

  const rented = a.rentSource === "I've rented it for that";
  const steps = useMemo(() => [
    { key: "you", valid: !!a.name.trim() && (!!token || /\S+@\S+\.\S+/.test(a.email)) && !!a.address.trim() && !!a.city },
    { key: "place", valid: !!a.laundry && !!a.air && !!a.parking },
    { key: "good", valid: everyGroupAnswered(HIGHLIGHT_GROUPS, a.highlights) },
    { key: "bad", valid: everyGroupAnswered(CONCERN_GROUPS, a.concerns) },
    { key: "rent", valid: !!a.rentRange && !!a.rentUtilities && !!a.rentSource && (!rented || !!a.lastRented) && !!a.rentFlex },
    { key: "updates", valid: !!a.updates },
    { key: "now", valid: a.occupancy === "It's empty" ? !!a.condition : a.occupancy === "Someone lives there now" ? !!a.neededBy : false },
    { key: "history", valid: !!a.rentedBefore },
    { key: "want", valid: true },
    { key: "review", valid: true },
  ], [a, token, rented]);

  const last = steps.length - 1;
  const pct = Math.round(((step + (step === last ? 1 : 0)) / steps.length) * 100);
  const minsLeft = Math.max(1, Math.ceil(((last - step) * 20) / 60));

  function go(n: number) {
    setDir(n > step ? 1 : -1);
    setStep(Math.max(0, Math.min(last, n)));
    window.scrollTo({ top: 0 });
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Enter" && !(e.target instanceof HTMLTextAreaElement) && steps[step].valid && step < last) { e.preventDefault(); go(step + 1); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, steps]);

  async function submit() {
    setSaving(true); setError("");
    const range = RENT_RANGES.find((r) => r.label === a.rentRange);
    try {
      const res = await fetch(token ? `/api/fit/${token}` : "/api/fit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          landlord_name: a.name, landlord_email: a.email, website, landlord_phone: a.phone,
          num_properties_owned: a.numProps ? Number(a.numProps) : null,
          property_address: a.address, property_city: a.city === "Somewhere else" ? "" : a.city,
          property_condition: a.occupancy === "It's empty" ? a.condition : "", laundry: a.laundry, air_conditioning: a.air, parking_spots: a.parking,
          highlights: a.highlights, highlights_note: a.highlightsNote, concerns: a.concerns, concerns_note: a.concernsNote,
          rent_expectation: a.rentRange, rent_utilities: a.rentUtilities, rent_basis: a.rentSource, rent_last_rented: rented ? a.lastRented : "",
          rent_flexibility: a.rentFlex, approx_monthly_rent: range?.mid ?? null,
          update_frequency: a.updates,
          occupancy_status: a.occupancy,
          tenant_needed_by: a.occupancy === "Someone lives there now" ? a.neededBy : "",
          rented_before: a.rentedBefore, past_manager_note: a.rentedBefore === "Yes, with another company" ? a.pastNote : "",
          service_type: a.service === "Not sure yet" ? "" : a.service, timeline: a.timeline, condition_notes: a.notes,
        }),
      });
      if (res.ok) { try { localStorage.removeItem(draftKey); } catch {} setCelebrate(true); setState("done"); }
      else setError((await res.json().catch(() => ({}))).error ?? "Something went wrong, please try again.");
    } catch { setError("No connection. Please try again."); }
    setSaving(false);
  }

  if (state === "loading") return <div style={{ minHeight: "100vh", backgroundColor: BG }} />;

  if (state === "missing") {
    return (
      <div style={{ minHeight: "100vh", backgroundColor: BG, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <p style={{ color: MUTED, fontSize: 16, textAlign: "center" }}>This link isn&apos;t valid. Call Ebin at (519) 697-1227 and we&apos;ll sort it out.</p>
      </div>
    );
  }

  if (state === "done") {
    return (
      <div style={{ minHeight: "100vh", backgroundColor: BG, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        {showBalloons && <BalloonBurst />}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} style={{ maxWidth: 460, textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 24 }}><AnimatedCheck /></div>
          <h1 style={{ fontFamily: "var(--font-cormorant)", fontSize: 36, fontWeight: 700, color: NAVY, margin: "0 0 24px" }}>Got it, thank you.</h1>
          <motion.ol initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.1, delayChildren: 0.4 } } }}
            style={{ listStyle: "none", margin: 0, textAlign: "left", backgroundColor: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 18, padding: "8px 20px" }}>
            {["We review your property", "You get a call from us", "We get your home rented"].map((t, i) => (
              <motion.li key={t} variants={{ hidden: { opacity: 0, x: -12 }, show: { opacity: 1, x: 0 } }} className="flex gap-4 items-center" style={{ padding: "14px 0", borderBottom: i < 2 ? `1px solid ${BORDER}` : "none" }}>
                <span style={{ width: 30, height: 30, borderRadius: "50%", backgroundColor: "#F0EDE8", color: NAVY, fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</span>
                <span style={{ fontWeight: 600, color: TEXT, fontSize: 16 }}>{t}</span>
              </motion.li>
            ))}
          </motion.ol>
        </motion.div>
      </div>
    );
  }

  const first = a.name.trim().split(" ")[0];
  // Within one box, "None of these" and the real options cancel each other out.
  const toggle = (k: "highlights" | "concerns", g: Group, v: string) => setA((p) => {
    const cur = p[k];
    const none = noneFor(g.title);
    if (cur.includes(v)) return { ...p, [k]: cur.filter((x) => x !== v) };
    const cleared = v === none ? cur.filter((x) => !g.options.includes(x)) : cur.filter((x) => x !== none);
    return { ...p, [k]: [...cleared, v] };
  });
  const pills = (opts: readonly string[], value: string, k: keyof Answers) => (
    <div className="flex gap-2 flex-wrap" style={{ marginBottom: 24 }}>{opts.map((x) => <Pill key={x} selected={value === x} onClick={() => set(k, x as never)}>{x}</Pill>)}</div>
  );
  const note = (label: string, value: string, k: "highlightsNote" | "concernsNote" | "pastNote" | "notes") => (<>
    <Label>{label}</Label>
    <textarea rows={3} value={value} onChange={(e) => set(k, e.target.value)} style={{ ...inputStyle, resize: "vertical" }} />
  </>);

  const summary: [string, string][] = [
    ["Property", `${a.address}${a.city ? `, ${a.city}` : ""}`],
    ["The place", `Laundry: ${a.laundry.toLowerCase()}. AC: ${a.air.toLowerCase()}. Parking: ${a.parking}`],
    ["The good", listPicks(a.highlights, a.highlightsNote)],
    ["The not so good", listPicks(a.concerns, a.concernsNote)],
    ["Rent", `${a.rentRange}, utilities ${a.rentUtilities.toLowerCase()}. ${a.rentSource}${rented ? ` (${a.lastRented.toLowerCase()})` : ""}. ${a.rentFlex}`],
    ["Updates", a.updates],
    ["Right now", a.occupancy === "It's empty" ? `Empty. Move-in ready: ${a.condition.toLowerCase()}` : `Occupied. New tenant needed: ${a.neededBy.toLowerCase()}`],
    ["Rented before", a.rentedBefore],
  ];
  const groups = (list: Group[], k: "highlights" | "concerns") => (<>
    {list.map((g) => (
      <div key={g.title} style={{ backgroundColor: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 18, padding: "14px 14px 16px", marginBottom: 12 }}>
        <div className="flex items-center gap-2" style={{ marginBottom: 12 }}>
          <Icon name={g.icon} size={20} color={NAVY} />
          <p style={{ fontSize: 15, fontWeight: 700, color: NAVY, margin: 0 }}>{g.title}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {g.options.map((x) => <Pill small key={x} selected={a[k].includes(x)} onClick={() => toggle(k, g, x)}>{x}</Pill>)}
          <Pill small selected={a[k].includes(noneFor(g.title))} onClick={() => toggle(k, g, noneFor(g.title))}>None of these</Pill>
        </div>
      </div>
    ))}
    <div style={{ height: 12 }} />
  </>);
  // One-question screens move on by themselves, after a beat so the tap registers.
  const pickAndGo = <K extends keyof Answers>(k: K, v: Answers[K]) => {
    set(k, v);
    setTimeout(() => { setDir(1); setStep((s) => Math.min(last, s + 1)); window.scrollTo({ top: 0 }); }, 220);
  };

  const body: Record<string, React.ReactNode> = {
    you: (<>
      <Question title="Let's start with you" sub="About 3 minutes. No wrong answers. We just want to see if we're a good match." />
      <Input label="Your name" value={a.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" autoFocus />
      {!token && <Input label="Email" type="email" inputMode="email" value={a.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" />}
      <Input label="Phone (optional)" inputMode="tel" value={a.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" />
      <Input label="Property address" value={a.address} onChange={(e) => set("address", e.target.value)} autoComplete="street-address" />
      <Label>City</Label>
      {pills(CITIES, a.city, "city")}
      <Input label="How many rentals do you own? (optional)" inputMode="numeric" value={a.numProps} onChange={(e) => set("numProps", e.target.value.replace(/\D/g, ""))} />
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} style={{ position: "absolute", left: "-9999px", width: 0, height: 0, opacity: 0 }} />
    </>),
    place: (<>
      <Question title={first ? `${first}, tell us about the place` : "Tell us about the place"} />
      <Label>Laundry</Label>
      {pills(LAUNDRY, a.laundry, "laundry")}
      <Label>Air conditioning</Label>
      {pills(AIR, a.air, "air")}
      <Label>Parking spots</Label>
      {pills(PARKING, a.parking, "parking")}
    </>),
    good: (<>
      <Question title="What's good about it?" sub="Tap everything that fits, or None of these." />
      {groups(HIGHLIGHT_GROUPS, "highlights")}
      {note("Anything else? (optional)", a.highlightsNote, "highlightsNote")}
    </>),
    bad: (<>
      <Question title="What's not so good?" sub="Every place has something. Tap what fits, or None of these." />
      {groups(CONCERN_GROUPS, "concerns")}
      {note("Anything else? (optional)", a.concernsNote, "concernsNote")}
    </>),
    rent: (<>
      <Question title="What rent do you have in mind?" sub="A rough range is fine." />
      <div className="grid grid-cols-2 gap-2" style={{ marginBottom: 24 }}>
        {RENT_RANGES.map((r) => {
          const sel = a.rentRange === r.label;
          return (
            <motion.button key={r.label} type="button" onClick={() => set("rentRange", r.label)} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} transition={spring}
              style={{ padding: "16px 10px", borderRadius: 14, fontSize: 16, fontWeight: 700, cursor: "pointer", backgroundColor: sel ? NAVY : SURFACE, color: sel ? "#FAF8F5" : NAVY, border: `1.5px solid ${sel ? NAVY : BORDER}`, boxShadow: sel ? "0 8px 22px rgba(31,47,58,0.22)" : "none" }}>
              {r.label}
            </motion.button>
          );
        })}
      </div>
      <Label>Does that include utilities?</Label>
      <p style={{ fontSize: 14, color: MUTED, margin: "-4px 0 10px" }}>Hydro, gas and water.</p>
      {pills(RENT_UTILITIES, a.rentUtilities, "rentUtilities")}
      <Label>Where does that number come from?</Label>
      {pills(RENT_SOURCE, a.rentSource, "rentSource")}
      <AnimatePresence>
        {rented && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.15 }} style={{ overflow: "hidden" }}>
            <Label>When was that?</Label>
            {pills(LAST_RENTED, a.lastRented, "lastRented")}
          </motion.div>
        )}
      </AnimatePresence>
      <Label>How firm is that number?</Label>
      <div className="grid gap-3">{RENT_FLEXIBILITY.map((x) => <Choice key={x.label} selected={a.rentFlex === x.label} onClick={() => set("rentFlex", x.label)} title={x.label} icon={x.icon} />)}</div>
    </>),
    updates: (<>
      <Question title="How often do you want to hear from us?" />
      <div className="grid gap-3">{UPDATES.map((x) => <Choice key={x.label} selected={a.updates === x.label} onClick={() => pickAndGo("updates", x.label)} title={x.label} icon={x.icon} />)}</div>
    </>),
    now: (<>
      <Question title="Is anyone living there now?" />
      <div className="grid gap-3" style={{ marginBottom: 24 }}>{OCCUPANCY.map((x) => <Choice key={x.label} selected={a.occupancy === x.label} onClick={() => set("occupancy", x.label)} title={x.label} icon={x.icon} />)}</div>
      <AnimatePresence mode="wait">
        {a.occupancy === "It's empty" && (
          <motion.div key="empty" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.15 }} style={{ overflow: "hidden" }}>
            <Label>Is it move-in ready?</Label>
            <div className="grid gap-3">{CONDITIONS.map((c) => <Choice key={c.label} selected={a.condition === c.label} onClick={() => set("condition", c.label)} title={c.label} hint={c.hint} icon={c.icon} />)}</div>
          </motion.div>
        )}
        {a.occupancy === "Someone lives there now" && (
          <motion.div key="occupied" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.15 }} style={{ overflow: "hidden" }}>
            <Label>When do you need a new tenant in?</Label>
            {pills(neededByOptions(), a.neededBy, "neededBy")}
          </motion.div>
        )}
      </AnimatePresence>
    </>),
    history: (<>
      <Question title="Has it been rented before?" />
      <div className="grid gap-3" style={{ marginBottom: 24 }}>{RENTED_BEFORE.map((x) => <Choice key={x.label} selected={a.rentedBefore === x.label} onClick={() => set("rentedBefore", x.label)} title={x.label} icon={x.icon} />)}</div>
      <AnimatePresence>
        {a.rentedBefore === "Yes, with another company" && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.15 }} style={{ overflow: "hidden", marginBottom: 24 }}>
            {note("What didn't work? (optional)", a.pastNote, "pastNote")}
          </motion.div>
        )}
      </AnimatePresence>
    </>),
    want: (<>
      <Question title="What are you looking for?" sub="Skip anything you're unsure about." />
      <Label>Help you want</Label>
      {pills(SERVICES, a.service, "service")}
      <Label>When do you want to start?</Label>
      {pills(TIMELINES, a.timeline, "timeline")}
      {note("Anything else? (optional)", a.notes, "notes")}
    </>),
    review: (<>
      <Question title="Look good?" sub="Tap Back to change anything. Then send it to Ebin." />
      <div style={{ backgroundColor: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 18, padding: "6px 20px" }}>
        {summary.map(([k, v], i) => (
          <motion.div key={k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03, duration: 0.15 }}
            style={{ padding: "14px 0", borderBottom: i < summary.length - 1 ? `1px solid ${BORDER}` : "none" }}>
            <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: "#999999", margin: "0 0 2px" }}>{k}</p>
            <p style={{ fontSize: 16, color: TEXT, margin: 0, fontWeight: 500 }}>{v}</p>
          </motion.div>
        ))}
      </div>
      {error && <p style={{ color: ACCENT, fontSize: 14, marginTop: 14 }}>{error}</p>}
    </>),
  };

  const key = steps[step].key;
  const showContinue = step < last && key !== "updates";

  return (
    <div style={{ minHeight: "100vh", backgroundColor: BG, display: "flex", flexDirection: "column" }}>
      {/* Header + progress */}
      <header style={{ position: "sticky", top: 0, zIndex: 20, backgroundColor: "rgba(247,245,242,0.92)", backdropFilter: "blur(10px)", borderBottom: `1px solid ${BORDER}` }}>
        <div style={{ maxWidth: 600, margin: "0 auto", padding: "14px 20px 12px" }}>
          <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
            <motion.button type="button" onClick={() => go(step - 1)} animate={{ opacity: step === 0 ? 0 : 1 }} disabled={step === 0}
              style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 14, fontWeight: 600, color: MUTED, cursor: step === 0 ? "default" : "pointer" }} aria-label="Back">
              <Icon name="arrow_back" size={18} /> Back
            </motion.button>
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", color: NAVY }}>Prospera Properties</span>
            <span style={{ fontSize: 13, color: MUTED, minWidth: 56, textAlign: "right" }}>{step === last ? "Last step" : `~${minsLeft} min`}</span>
          </div>
          <div style={{ height: 6, borderRadius: 999, backgroundColor: "#E7E2DA", overflow: "hidden" }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <motion.div initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 260, damping: 28 }} style={{ height: "100%", borderRadius: 999, backgroundColor: NAVY }} />
          </div>
          <p style={{ fontSize: 12, color: "#999999", margin: "6px 0 0" }}>Step {step + 1} of {steps.length}</p>
        </div>
      </header>

      {/* Step body */}
      <div style={{ flex: 1, maxWidth: 600, width: "100%", margin: "0 auto", padding: "32px 20px 140px", position: "relative", overflowX: "hidden" }}>
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div key={key} custom={dir}
            variants={{ enter: (d: number) => ({ opacity: 0, x: 24 * d }), center: { opacity: 1, x: 0 }, exit: (d: number) => ({ opacity: 0, x: -24 * d }) }}
            initial="enter" animate="center" exit="exit" transition={{ duration: 0.14, ease: "easeOut" }}>
            {body[key]}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Sticky action bar */}
      {(showContinue || step === last) && (
        <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 20, padding: "14px 20px calc(14px + env(safe-area-inset-bottom))", background: "linear-gradient(to top, #F7F5F2 70%, rgba(247,245,242,0))" }}>
          <div style={{ maxWidth: 600, margin: "0 auto" }}>
            <motion.button
              type="button"
              onClick={() => (step === last ? submit() : go(step + 1))}
              disabled={!steps[step].valid || saving}
              whileHover={steps[step].valid ? { scale: 1.01 } : undefined}
              whileTap={steps[step].valid ? { scale: 0.98 } : undefined}
              animate={{ opacity: steps[step].valid && !saving ? 1 : 0.45 }}
              className="w-full uppercase"
              style={{ backgroundColor: ACCENT, color: "#FAF8F5", padding: "18px 24px", borderRadius: 12, fontSize: 13, fontWeight: 700, letterSpacing: 2, cursor: steps[step].valid ? "pointer" : "not-allowed", boxShadow: "0 10px 24px rgba(139,32,48,0.25)" }}
            >
              {step === last ? (saving ? "Sending…" : "Send to Ebin") : "Continue"}
            </motion.button>
            {key === "want" && <p style={{ fontSize: 13, color: "#999999", textAlign: "center", margin: "8px 0 0" }}>Everything on this screen is optional</p>}
          </div>
        </div>
      )}
    </div>
  );
}
