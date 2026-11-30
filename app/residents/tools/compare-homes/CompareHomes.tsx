"use client";
import { useEffect, useState } from "react";
import { housingTotal, money, fromCents } from "@/lib/renter-calc";
import { C, CostRowEditor, MoneyInput, SaveBar, num, toCostRow, type RowInput } from "../_ui";

const KEY = "prospera-compare-homes-v1";

interface Scenario { id: string; name: string; rent: string; rows: RowInput[]; note: string }

const rowsFor = (id: string): RowInput[] => [
  { key: `${id}-electricity`, label: "Electricity (hydro)", state: "unknown", amount: "", low: "", high: "" },
  { key: `${id}-heating`, label: "Heating (gas)", state: "unknown", amount: "", low: "", high: "" },
  { key: `${id}-water`, label: "Water", state: "unknown", amount: "", low: "", high: "" },
  { key: `${id}-internet`, label: "Internet", state: "known", amount: "", low: "", high: "" },
  { key: `${id}-parking`, label: "Parking", state: "none", amount: "", low: "", high: "" },
  { key: `${id}-insurance`, label: "Tenant insurance", state: "unknown", amount: "", low: "", high: "" },
  { key: `${id}-transport`, label: "Getting to work or school", state: "none", amount: "", low: "", high: "" },
];
const blank = (id: string, name: string): Scenario => ({ id, name, rent: "", rows: rowsFor(id), note: "" });

export default function CompareHomes() {
  const [homes, setHomes] = useState<Scenario[]>(() => [blank("a", "Home A"), blank("b", "Home B")]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (Array.isArray(s) && s.length) setHomes(s); } catch { /* none */ }
  }, []);

  const set = (id: string, patch: Partial<Scenario>) => { setSaved(false); setHomes((hs) => hs.map((h) => (h.id === id ? { ...h, ...patch } : h))); };
  const totals = homes.map((h) => ({ h, t: housingTotal(num(h.rent), h.rows.map(toCostRow)) }));
  const ready = totals.filter((x) => num(x.h.rent) > 0);

  // One plain sentence. Only call a winner when both totals are complete and don't overlap.
  let summary = "Enter the rent for at least two homes.";
  if (ready.length >= 2) {
    const incomplete = ready.filter((x) => !x.t.complete);
    if (incomplete.length) {
      summary = `Can't compare fairly yet. Still missing: ${incomplete.map((x) => `${x.h.name} (${x.t.missing.join(", ").toLowerCase()})`).join("; ")}.`;
    } else {
      const sorted = [...ready].sort((a, b) => a.t.highCents - b.t.highCents);
      const [lo, next] = sorted;
      if (lo.t.highCents > next.t.lowCents && (lo.t.hasRange || next.t.hasRange)) {
        summary = `The ranges overlap, so it's not clear which costs less. Narrow the ranges to know for sure.`;
      } else {
        const diff = next.t.lowCents - lo.t.highCents;
        const rentDiff = num(lo.h.rent) - num(next.h.rent);
        summary = diff === 0
          ? `${lo.h.name} and ${next.h.name} cost the same per month with these numbers.`
          : `${lo.h.name} costs ${money(fromCents(diff))} less per month than ${next.h.name} (${money(fromCents(diff * 12))} a year)` +
            (rentDiff > 0 ? `, even though its base rent is ${money(rentDiff)} higher.` : ".");
      }
    }
  }

  return (
    <>
      <div className="rounded-2xl p-6 mb-8 print:mb-4" style={{ backgroundColor: "#EEF2F4" }} aria-live="polite">
        <p className="text-sm font-semibold mb-1" style={{ color: C.muted }}>The short answer</p>
        <p className="text-xl font-semibold" style={{ color: C.navy }}>{summary}</p>
        <p className="text-sm mt-2" style={{ color: C.muted }}>Cost isn&apos;t everything. Space, location and how the place feels matter too.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3" role="region" aria-label="Homes being compared">
        {totals.map(({ h, t }) => (
          <div key={h.id} className="rounded-2xl border bg-white p-5" style={{ borderColor: C.border }}>
            <div className="flex items-center gap-2 mb-4">
              <label className="sr-only" htmlFor={`name-${h.id}`}>Nickname</label>
              <input id={`name-${h.id}`} value={h.name} onChange={(e) => set(h.id, { name: e.target.value.slice(0, 40) })}
                className="flex-1 text-xl font-bold rounded-lg border px-3 py-2" style={{ borderColor: C.border, color: C.navy }} />
              {homes.length > 2 && (
                <button type="button" onClick={() => setHomes((hs) => hs.filter((x) => x.id !== h.id))} aria-label={`Remove ${h.name}`}
                  className="w-11 h-11 rounded-lg text-xl print:hidden" style={{ color: C.muted }}>✕</button>
              )}
            </div>

            <div className="rounded-xl p-4 mb-4" style={{ backgroundColor: "#F7F5F2" }}>
              <p className="text-sm font-semibold" style={{ color: C.muted }}>Per month</p>
              {num(h.rent) <= 0 ? <p className="text-base" style={{ color: C.sec }}>Add the rent</p>
                : t.complete
                  ? <p className="text-3xl font-bold" style={{ color: C.navy }}>{t.hasRange ? `${money(fromCents(t.lowCents))}–${money(fromCents(t.highCents))}` : money(fromCents(t.highCents))}</p>
                  : <p className="text-3xl font-bold" style={{ color: C.navy }}>{money(fromCents(t.knownCents))} <span className="text-base font-semibold" style={{ color: C.amber }}>+ {t.missing.length} unknown</span></p>}
            </div>

            <div className="space-y-3 print:hidden">
              <MoneyInput id={`rent-${h.id}`} label="Base rent" value={h.rent} onChange={(v) => set(h.id, { rent: v })} />
              {h.rows.map((r) => (
                <CostRowEditor key={r.key} r={r} onChange={(nr) => set(h.id, { rows: h.rows.map((x) => (x.key === nr.key ? nr : x)) })} />
              ))}
              <label className="block">
                <span className="block text-base font-semibold mb-1" style={{ color: C.navy }}>Notes</span>
                <textarea value={h.note} onChange={(e) => set(h.id, { note: e.target.value.slice(0, 400) })} rows={2} placeholder="Close to work, small kitchen…"
                  className="w-full rounded-lg border px-3 py-2.5 text-base" style={{ borderColor: C.border }} />
              </label>
            </div>
          </div>
        ))}
      </div>

      {homes.length < 3 && (
        <button type="button" onClick={() => setHomes((hs) => [...hs, blank("c", "Home C")])}
          className="mt-6 px-5 py-3.5 rounded-xl border-2 border-dashed text-base font-semibold print:hidden" style={{ borderColor: C.border, color: C.navy }}>
          + Add a third home
        </button>
      )}
      <SaveBar saved={saved}
        onSave={() => { localStorage.setItem(KEY, JSON.stringify(homes)); setSaved(true); }}
        onReset={() => { localStorage.removeItem(KEY); setHomes([blank("a", "Home A"), blank("b", "Home B")]); setSaved(false); }} />
    </>
  );
}
