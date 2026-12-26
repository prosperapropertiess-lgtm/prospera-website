"use client";

import { C, Field as KitField, inputStyle } from "@/components/admin/kit";
import type { Field } from "./shared";

const GROUPS: [string, string][] = [["parties", "Who"], ["term", "How long"], ["money", "Money"], ["care", "Care and contact"]];

/** The term fields, grouped. Used for the standard terms and for one owner's exceptions. */
export default function TermsEditor({ fields, terms, onChange, highlight = [] }: { fields: Field[]; terms: Record<string, string>; onChange: (k: string, v: string) => void; highlight?: string[] }) {
  const t = (k: string) => terms[k] ?? "";
  return (
    <div style={{ display: "grid", gap: 26 }}>
      {GROUPS.map(([g, title]) => {
        const list = fields.filter((f) => f.group === g);
        if (!list.length) return null;
        return (
          <div key={g}>
            <p style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: C.muted, margin: "0 0 12px" }}>{title}</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
              {list.map((f) => (
                <div key={f.key} style={{ gridColumn: f.kind === "longtext" || f.kind === "choice" ? "1 / -1" : undefined, ...(highlight.includes(f.label) ? { boxShadow: `inset 3px 0 0 ${C.amber}`, paddingLeft: 10 } : {}) }}>
                  <KitField label={f.label} hint={f.help}>
                    {f.kind === "choice" ? (
                      <div style={{ display: "grid", gap: 8 }}>
                        {[...(f.options ?? []), ...(f.allowCustom ? [{ value: "custom", label: "Write our own words", text: "" }] : [])].map((o) => (
                          <label key={o.value} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 12px", borderRadius: 10, border: `1px solid ${t(f.key) === o.value ? C.navy : C.borderStrong}`, background: t(f.key) === o.value ? "#F7F5F2" : C.surface, cursor: "pointer" }}>
                            <input type="radio" name={f.key} checked={t(f.key) === o.value} onChange={() => onChange(f.key, o.value)} style={{ marginTop: 4 }} />
                            <span><span style={{ fontWeight: 600, color: C.navy, fontSize: 14 }}>{o.label}</span>{o.text && <span style={{ display: "block", fontSize: 13.5, color: C.muted, marginTop: 2 }}>{o.text}</span>}</span>
                          </label>
                        ))}
                        {t(f.key) === "custom" && <textarea rows={2} value={t(`${f.key}_custom`)} onChange={(ev) => onChange(`${f.key}_custom`, ev.target.value)} style={{ ...inputStyle, resize: "vertical" }} placeholder="The exact words the owner will sign" />}
                      </div>
                    ) : f.kind === "longtext" ? (
                      <textarea rows={2} value={t(f.key)} onChange={(ev) => onChange(f.key, ev.target.value)} style={{ ...inputStyle, resize: "vertical" }} />
                    ) : (
                      <input type={f.kind === "date" ? "date" : f.kind === "email" ? "email" : "text"} inputMode={["money", "percent", "int"].includes(f.kind) ? "decimal" : undefined} value={t(f.key)} onChange={(ev) => onChange(f.key, ev.target.value)} style={inputStyle} />
                    )}
                  </KitField>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
