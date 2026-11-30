"use client";
import type { CostRow, CostState } from "@/lib/renter-calc";

export const C = { navy: "#1F2F3A", burgundy: "#8B2030", border: "#D8D2C8", sec: "#333333", muted: "#666666", green: "#2D7A4F", amber: "#8A5A00" };

export function MoneyInput({ id, label, value, onChange, hint, placeholder = "0" }: {
  id: string; label: string; value: string; onChange: (v: string) => void; hint?: string; placeholder?: string;
}) {
  const bad = value !== "" && (!/^\d*\.?\d{0,2}$/.test(value) || Number(value) < 0);
  return (
    <label htmlFor={id} className="block">
      <span className="block text-base font-semibold mb-1" style={{ color: C.navy }}>{label}</span>
      {hint && <span className="block text-sm mb-1.5" style={{ color: C.muted }}>{hint}</span>}
      <span className="flex items-center rounded-lg border bg-white focus-within:ring-2 focus-within:ring-[#1F2F3A]" style={{ borderColor: bad ? "#AD2637" : C.border }}>
        <span className="pl-3.5 text-base" style={{ color: C.muted }}>$</span>
        <input id={id} inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ""))}
          aria-invalid={bad} className="w-full px-2 py-3 text-base bg-transparent outline-none" />
      </span>
      {bad && <span role="alert" className="block text-sm mt-1" style={{ color: "#AD2637" }}>Enter an amount like 95 or 95.50</span>}
    </label>
  );
}

export const num = (v: string) => (v === "" || isNaN(Number(v)) ? 0 : Number(v));

export interface RowInput { key: string; label: string; hint?: string; state: CostState; amount: string; low: string; high: string }

export const toCostRow = (r: RowInput): CostRow => ({ key: r.key, label: r.label, state: r.state, amount: num(r.amount), low: num(r.low), high: num(r.high) });

const STATES: { value: CostState; label: string }[] = [
  { value: "included", label: "Included in rent" },
  { value: "known", label: "I know the amount" },
  { value: "range", label: "A rough range" },
  { value: "unknown", label: "Don't know yet" },
  { value: "none", label: "Not needed" },
];

/** One monthly cost: included, an amount, a range, unknown, or not needed. Unknown is never counted as $0. */
export function CostRowEditor({ r, onChange }: { r: RowInput; onChange: (r: RowInput) => void }) {
  const id = `row-${r.key}`;
  return (
    <fieldset className="rounded-xl border bg-white p-4" style={{ borderColor: C.border }}>
      <legend className="sr-only">{r.label}</legend>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-base font-semibold" style={{ color: C.navy }}>{r.label}</span>
        <select aria-label={`${r.label}: how much?`} value={r.state} onChange={(e) => onChange({ ...r, state: e.target.value as CostState })}
          className="rounded-lg border px-3 py-2.5 text-[15px] bg-white" style={{ borderColor: C.border }}>
          {STATES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>
      {r.hint && <p className="text-sm mb-2" style={{ color: C.muted }}>{r.hint}</p>}
      {r.state === "known" && <MoneyInput id={id} label="Per month" value={r.amount} onChange={(v) => onChange({ ...r, amount: v })} />}
      {r.state === "range" && (
        <div className="grid grid-cols-2 gap-3">
          <MoneyInput id={`${id}-lo`} label="Low" value={r.low} onChange={(v) => onChange({ ...r, low: v })} />
          <MoneyInput id={`${id}-hi`} label="High" value={r.high} onChange={(v) => onChange({ ...r, high: v })} />
        </div>
      )}
      {r.state === "unknown" && <p className="text-sm font-semibold" style={{ color: C.amber }}>Left out of the total until you add an amount. Ask the landlord what it usually costs.</p>}
    </fieldset>
  );
}

export function ToolShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <>
      <section className="px-5 sm:px-8 pt-10 pb-10 sm:pt-14 print:hidden" style={{ backgroundColor: C.navy }}>
        <div className="max-w-6xl mx-auto">
          <a href="/tools" className="text-sm font-semibold" style={{ color: "rgba(250,248,245,0.7)" }}>← All tools</a>
          <h1 className="text-3xl sm:text-5xl font-bold leading-tight mt-4" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>{title}</h1>
          <p className="text-base sm:text-lg mt-3 max-w-2xl" style={{ color: "rgba(250,248,245,0.78)" }}>{sub}</p>
        </div>
      </section>
      <section className="px-5 sm:px-8 py-10">
        <div className="max-w-6xl mx-auto">{children}</div>
      </section>
      <p className="max-w-6xl mx-auto px-5 sm:px-8 pb-12 text-sm" style={{ color: C.muted }}>
        This is a planning tool. It doesn&apos;t decide whether you can rent a home, and it isn&apos;t financial advice. Your numbers stay in your browser unless you choose to save them on this device.
      </p>
    </>
  );
}

export function SaveBar({ onSave, onReset, saved }: { onSave: () => void; onReset: () => void; saved: boolean }) {
  return (
    <div className="flex flex-wrap gap-3 mt-5 print:hidden">
      <button type="button" onClick={() => window.print()} className="px-4 py-3 rounded-lg border text-[15px] font-semibold bg-white" style={{ borderColor: C.border, color: C.navy }}>Print</button>
      <button type="button" onClick={onSave} className="px-4 py-3 rounded-lg border text-[15px] font-semibold bg-white" style={{ borderColor: C.border, color: C.navy }}>
        {saved ? "✓ Saved on this device" : "Save on this device"}
      </button>
      <button type="button" onClick={onReset} className="px-4 py-3 rounded-lg text-[15px] font-semibold underline underline-offset-4" style={{ color: C.muted }}>Clear everything</button>
    </div>
  );
}
