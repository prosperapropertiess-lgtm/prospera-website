"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { housingTotal, monthlyIncomeCents, budget, money, fromCents, toCents, PAY_FREQUENCIES, type PayFrequency } from "@/lib/renter-calc";
import { C, CostRowEditor, MoneyInput, SaveBar, num, toCostRow, type RowInput } from "../_ui";

const KEY = "prospera-rental-cost-v1";

const blankRows = (): RowInput[] => [
  { key: "electricity", label: "Electricity (hydro)", hint: "In Ontario, \"hydro\" means your electricity bill.", state: "unknown", amount: "", low: "", high: "" },
  { key: "heating", label: "Heating (gas)", hint: "Skip this if the home is heated by electricity. It's already in your hydro bill.", state: "unknown", amount: "", low: "", high: "" },
  { key: "water", label: "Water", state: "unknown", amount: "", low: "", high: "" },
  { key: "internet", label: "Internet", state: "known", amount: "", low: "", high: "" },
  { key: "parking", label: "Parking", state: "none", amount: "", low: "", high: "" },
  { key: "laundry", label: "Laundry", hint: "If it's coin laundry: loads a week × cost per load × 4.33.", state: "none", amount: "", low: "", high: "" },
  { key: "insurance", label: "Tenant insurance", hint: "Most leases ask for it. Get a quote from an insurer for your real number.", state: "unknown", amount: "", low: "", high: "" },
  { key: "other", label: "Anything else", state: "none", amount: "", low: "", high: "" },
];

interface Saved { rent: string; rows: RowInput[]; income: string; freq: PayFrequency; other: string; savings: string; electricHeat: boolean }

export default function RentalCost() {
  const sp = useSearchParams();
  const [rent, setRent] = useState("");
  const [rows, setRows] = useState<RowInput[]>(blankRows);
  const [electricHeat, setElectricHeat] = useState(false);
  const [income, setIncome] = useState("");
  const [freq, setFreq] = useState<PayFrequency>("biweekly");
  const [other, setOther] = useState("");
  const [savings, setSavings] = useState("");
  const [saved, setSaved] = useState(false);

  // Values from a listing link (?rent=1495&utilities=included) win; otherwise anything saved on this device.
  useEffect(() => {
    const r = sp.get("rent");
    if (r && /^\d+(\.\d+)?$/.test(r)) {
      setRent(r);
      if (sp.get("utilities") === "included") {
        setRows((rs) => rs.map((x) => (["electricity", "heating", "water"].includes(x.key) ? { ...x, state: "included" } : x)));
      }
      return;
    }
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
      if (s) { setRent(s.rent); setRows(s.rows); setIncome(s.income); setFreq(s.freq); setOther(s.other); setSavings(s.savings); setElectricHeat(s.electricHeat); }
    } catch { /* nothing saved */ }
  }, [sp]);

  const activeRows = rows.filter((r) => !(electricHeat && r.key === "heating"));
  const total = useMemo(() => housingTotal(num(rent), activeRows.map(toCostRow)), [rent, activeRows]);
  const incomeC = monthlyIncomeCents(num(income), freq);
  const b = budget(total.highCents, incomeC, toCents(num(other)), toCents(num(savings)));
  const hasRent = num(rent) > 0;

  const update = (r: RowInput) => { setSaved(false); setRows((rs) => rs.map((x) => (x.key === r.key ? r : x))); };
  const save = () => { localStorage.setItem(KEY, JSON.stringify({ rent, rows, income, freq, other, savings, electricHeat } satisfies Saved)); setSaved(true); };
  const reset = () => { localStorage.removeItem(KEY); setRent(""); setRows(blankRows()); setIncome(""); setOther(""); setSavings(""); setElectricHeat(false); setSaved(false); };

  const lineFor = (r: RowInput) =>
    r.state === "included" ? "Included" : r.state === "none" ? null : r.state === "unknown" ? "Not known yet"
      : r.state === "range" ? `${money(num(r.low))} to ${money(num(r.high))}` : money(num(r.amount));

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] items-start">
      {/* Inputs */}
      <div className="space-y-8 print:hidden">
        <div>
          <h2 className="text-2xl font-bold mb-4" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>1. The home</h2>
          <MoneyInput id="rent" label="Base rent per month" value={rent} onChange={(v) => { setRent(v); setSaved(false); }} placeholder="e.g. 1700" />
          <label className="flex items-center gap-3 mt-4 text-base cursor-pointer" style={{ color: C.sec }}>
            <input type="checkbox" checked={electricHeat} onChange={(e) => setElectricHeat(e.target.checked)} className="w-5 h-5 accent-[#1F2F3A]" />
            The home is heated by electricity
          </label>
          <div className="grid gap-3 mt-4 sm:grid-cols-2">
            {activeRows.map((r) => <CostRowEditor key={r.key} r={r} onChange={update} />)}
          </div>
        </div>

        <div>
          <h2 className="text-2xl font-bold mb-1" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>2. Your budget <span className="text-base font-normal" style={{ color: C.muted }}>(optional)</span></h2>
          <p className="text-base mb-4" style={{ color: C.muted }}>Skip this if you only want the cost of the home.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput id="income" label="Take-home pay" hint="After tax, everyone paying rent combined." value={income} onChange={setIncome} />
            <label className="block">
              <span className="block text-base font-semibold mb-1" style={{ color: C.navy }}>How often</span>
              <span className="block text-sm mb-1.5" style={{ color: C.muted }}>&nbsp;</span>
              <select value={freq} onChange={(e) => setFreq(e.target.value as PayFrequency)} className="w-full rounded-lg border px-3.5 py-3 text-base bg-white" style={{ borderColor: C.border }}>
                {PAY_FREQUENCIES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
            </label>
            <MoneyInput id="other" label="Other monthly spending" hint="Food, transport, phone, debt payments." value={other} onChange={setOther} />
            <MoneyInput id="savings" label="Monthly savings goal" value={savings} onChange={setSavings} />
          </div>
        </div>
      </div>

      {/* Result */}
      <aside className="lg:sticky lg:top-24 rounded-2xl border bg-white p-6 sm:p-7" style={{ borderColor: C.border }} aria-live="polite">
        <p className="text-sm font-semibold mb-1" style={{ color: C.muted }}>Monthly housing cost</p>
        {!hasRent ? (
          <p className="text-lg" style={{ color: C.sec }}>Enter the base rent to start.</p>
        ) : total.complete ? (
          <>
            <p className="text-4xl font-bold" style={{ color: C.navy }}>
              {total.hasRange ? `${money(fromCents(total.lowCents))} to ${money(fromCents(total.highCents))}` : money(fromCents(total.highCents))}
            </p>
            <p className="text-base mt-1" style={{ color: C.muted }}>
              {total.hasRange ? `${money(fromCents(total.lowCents * 12))} to ${money(fromCents(total.highCents * 12))}` : money(fromCents(total.highCents * 12))} a year
            </p>
          </>
        ) : (
          <>
            <p className="text-4xl font-bold" style={{ color: C.navy }}>{money(fromCents(total.knownCents))}<span className="text-xl"> +</span></p>
            <p className="text-base mt-1 font-semibold" style={{ color: C.amber }}>
              Not a full total yet. Still missing: {total.missing.join(", ").toLowerCase()}.
            </p>
          </>
        )}

        {hasRent && (
          <dl className="mt-5 border-t pt-4 space-y-2 text-base" style={{ borderColor: "#EEEAE4" }}>
            <div className="flex justify-between gap-3"><dt style={{ color: C.sec }}>Base rent</dt><dd className="font-semibold">{money(num(rent))}</dd></div>
            {activeRows.map((r) => { const v = lineFor(r); return v && (
              <div key={r.key} className="flex justify-between gap-3"><dt style={{ color: C.sec }}>{r.label}</dt><dd className="font-semibold text-right" style={{ color: r.state === "unknown" ? C.amber : undefined }}>{v}</dd></div>
            ); })}
          </dl>
        )}

        {hasRent && incomeC > 0 && (
          <div className="mt-5 border-t pt-4 space-y-2 text-base" style={{ borderColor: "#EEEAE4" }}>
            <p className="flex justify-between"><span style={{ color: C.sec }}>Monthly take-home</span><b>{money(fromCents(Math.round(incomeC)))}</b></p>
            <p className="flex justify-between"><span style={{ color: C.sec }}>Left after housing</span><b>{money(fromCents(Math.round(b.remainingAfterHousingCents)))}</b></p>
            {(num(other) > 0 || num(savings) > 0) && (
              <p className="flex justify-between"><span style={{ color: C.sec }}>Left after everything</span><b>{money(fromCents(Math.round(b.remainingAfterPlanCents)))}</b></p>
            )}
            {b.housingSharePercent != null && <p className="text-sm pt-1" style={{ color: C.muted }}>Housing is {b.housingSharePercent.toFixed(1)}% of your take-home pay{total.hasRange ? " (using the high end)" : ""}.</p>}
            {b.remainingAfterPlanCents < 0 && (
              <p className="text-sm font-semibold pt-1" style={{ color: "#AD2637" }}>
                Your planned spending is more than your take-home pay by {money(fromCents(Math.round(-b.remainingAfterPlanCents)))}.
              </p>
            )}
            {!total.complete && <p className="text-sm" style={{ color: C.amber }}>These use the costs you&apos;ve entered so far.</p>}
          </div>
        )}

        {hasRent && (
          <div className="mt-6 grid gap-2 print:hidden">
            <a href="/tools/compare-homes" className="text-center px-4 py-3 rounded-lg text-base font-semibold" style={{ backgroundColor: C.navy, color: "#FAF8F5" }}>Compare another home</a>
            <a href="/tools/move-in-budget" className="text-center px-4 py-3 rounded-lg text-base font-semibold border" style={{ borderColor: C.border, color: C.navy }}>Plan my move-in costs</a>
          </div>
        )}
        <SaveBar onSave={save} onReset={reset} saved={saved} />
      </aside>
    </div>
  );
}
