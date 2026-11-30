"use client";
import { useEffect, useState } from "react";
import { moveInCash, money, fromCents, type MoveInKind } from "@/lib/renter-calc";
import { C, MoneyInput, SaveBar, num } from "../_ui";

const KEY = "prospera-move-in-budget-v1";

interface Row { key: string; label: string; hint: string; kind: MoveInKind; amount: string; paid: string; enabled: boolean }

const KIND_LABEL: Record<MoveInKind, string> = {
  upfront: "Rent paid upfront",
  prepaid: "Deposits you get back or that cover later rent",
  one_time: "One-time moving costs",
};

const blankRows = (): Row[] => [
  { key: "first", label: "First month's rent", hint: "Usually paid when you sign or on move-in day.", kind: "upfront", amount: "", paid: "", enabled: true },
  { key: "last", label: "Last month's rent deposit", hint: "Prepaid rent that covers your final month. Not every lease asks for it.", kind: "prepaid", amount: "", paid: "", enabled: true },
  { key: "key", label: "Key deposit", hint: "Only if your landlord has confirmed one. It's refundable when keys come back.", kind: "prepaid", amount: "", paid: "", enabled: false },
  { key: "movers", label: "Movers or truck rental", hint: "", kind: "one_time", amount: "", paid: "", enabled: true },
  { key: "setup", label: "Utility and internet setup", hint: "Connection or activation fees.", kind: "one_time", amount: "", paid: "", enabled: true },
  { key: "cleaning", label: "Cleaning", hint: "", kind: "one_time", amount: "", paid: "", enabled: false },
  { key: "essentials", label: "Furniture and essentials", hint: "Bed, kitchen basics, curtains, cleaning supplies.", kind: "one_time", amount: "", paid: "", enabled: true },
  { key: "contingency", label: "Cushion for surprises", hint: "Pick an amount you'd feel OK with.", kind: "one_time", amount: "", paid: "", enabled: true },
];

export default function MoveInBudget() {
  const [rows, setRows] = useState<Row[]>(blankRows);
  const [savingsAvail, setSavingsAvail] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (s?.rows) { setRows(s.rows); setSavingsAvail(s.savingsAvail ?? ""); } } catch { /* none */ }
  }, []);

  const set = (key: string, patch: Partial<Row>) => { setSaved(false); setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r))); };
  const r = moveInCash(rows.map((x) => ({ key: x.key, label: x.label, kind: x.kind, amount: num(x.amount), paid: num(x.paid), enabled: x.enabled })), num(savingsAvail));
  const any = r.totalCents > 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] items-start">
      <div className="space-y-3 print:hidden">
        {rows.map((x) => (
          <div key={x.key} className="rounded-xl border bg-white p-4" style={{ borderColor: C.border, opacity: x.enabled ? 1 : 0.7 }}>
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" checked={x.enabled} onChange={(e) => set(x.key, { enabled: e.target.checked })} className="w-5 h-5 mt-1 accent-[#1F2F3A]" />
              <span>
                <span className="block text-base font-semibold" style={{ color: C.navy }}>{x.label}</span>
                {x.hint && <span className="block text-sm" style={{ color: C.muted }}>{x.hint}</span>}
              </span>
            </label>
            {x.enabled && (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <MoneyInput id={`amt-${x.key}`} label="Amount" value={x.amount} onChange={(v) => set(x.key, { amount: v })} />
                <MoneyInput id={`paid-${x.key}`} label="Already paid" value={x.paid} onChange={(v) => set(x.key, { paid: v })} />
              </div>
            )}
            {x.enabled && num(x.paid) > num(x.amount) && (
              <p role="alert" className="text-sm mt-2 font-semibold" style={{ color: "#AD2637" }}>Paid is more than the amount. Check this one.</p>
            )}
          </div>
        ))}
        <div className="rounded-xl border bg-white p-4" style={{ borderColor: C.border }}>
          <MoneyInput id="savings-avail" label="Savings you can put toward the move" value={savingsAvail} onChange={(v) => { setSavingsAvail(v); setSaved(false); }} />
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 rounded-2xl border bg-white p-6 sm:p-7" style={{ borderColor: C.border }} aria-live="polite">
        <p className="text-sm font-semibold mb-1" style={{ color: C.muted }}>Cash you need for the move</p>
        <p className="text-4xl font-bold" style={{ color: C.navy }}>{money(fromCents(r.totalCents))}</p>
        {any && (
          <>
            <dl className="mt-5 border-t pt-4 space-y-2 text-base" style={{ borderColor: "#EEEAE4" }}>
              {(Object.keys(KIND_LABEL) as MoveInKind[]).filter((k) => r.byKind[k] > 0).map((k) => (
                <div key={k} className="flex justify-between gap-3"><dt style={{ color: C.sec }}>{KIND_LABEL[k]}</dt><dd className="font-semibold">{money(fromCents(r.byKind[k]))}</dd></div>
              ))}
            </dl>
            <dl className="mt-4 border-t pt-4 space-y-2 text-base" style={{ borderColor: "#EEEAE4" }}>
              <div className="flex justify-between"><dt style={{ color: C.sec }}>Already paid</dt><dd className="font-semibold">{money(fromCents(r.paidCents))}</dd></div>
              <div className="flex justify-between"><dt style={{ color: C.sec }}>Still to pay</dt><dd className="font-bold" style={{ color: C.navy }}>{money(fromCents(r.remainingCents))}</dd></div>
              {num(savingsAvail) > 0 && (
                <div className="flex justify-between"><dt style={{ color: C.sec }}>Still to save</dt><dd className="font-bold" style={{ color: r.extraSavingsNeededCents ? "#AD2637" : C.green }}>{money(fromCents(r.extraSavingsNeededCents))}</dd></div>
              )}
            </dl>
            <p className="text-sm mt-4" style={{ color: C.muted }}>Last month&apos;s rent deposit is rent paid early, not an extra monthly cost.</p>
          </>
        )}
        <SaveBar saved={saved}
          onSave={() => { localStorage.setItem(KEY, JSON.stringify({ rows, savingsAvail })); setSaved(true); }}
          onReset={() => { localStorage.removeItem(KEY); setRows(blankRows()); setSavingsAvail(""); setSaved(false); }} />
      </aside>
    </div>
  );
}
