"use client";

import type { CSSProperties, ReactNode } from "react";

// The owner-facing look for management onboarding. Same family as the owner portal and the
// placement onboarding (warm background, Poppins, navy type, burgundy only on the one main
// button), with machined "double-bezel" cards, concentric radii and quiet, interruptible motion.

export const T = {
  bg: "#F5F4F1",
  navy: "#1F2F3A",
  ink: "#222222",
  body: "#333333",
  muted: "#666666",
  faint: "#999999",
  line: "#E4DFD7",
  lineStrong: "#D8D2C8",
  burgundy: "#8B2030",
  cream: "#FAF8F5",
  error: "#A12A2A",
  errorBg: "#FBEAEA",
  ease: "cubic-bezier(0.32, 0.72, 0, 1)",
  shadow: "0 1px 1px rgba(31,47,58,0.03), 0 2px 6px rgba(31,47,58,0.04), 0 16px 40px -12px rgba(31,47,58,0.10)",
};

export const GLOBAL_CSS = `
.pm-root { color: ${T.ink}; }
.pm-root h1, .pm-root h2, .pm-root h3 { text-wrap: balance; letter-spacing: -0.015em; }
.pm-root p { text-wrap: pretty; }
.pm-num { font-variant-numeric: tabular-nums; }
.pm-press { transition-property: transform, opacity, background-color, box-shadow; transition-duration: 160ms; transition-timing-function: ${T.ease}; }
.pm-press:active:not(:disabled) { transform: scale(0.96); }
.pm-link { color: ${T.navy}; font-weight: 600; text-decoration: none; border-bottom: 1px solid rgba(31,47,58,0.22); padding-bottom: 1px; transition: border-color 160ms ${T.ease}, opacity 160ms ${T.ease}; background: none; border-top: 0; border-left: 0; border-right: 0; cursor: pointer; font: inherit; font-weight: 600; }
.pm-link:hover { border-bottom-color: ${T.navy}; }
.pm-input { width: 100%; box-sizing: border-box; background: #F7F5F2; border: 1px solid ${T.lineStrong}; border-radius: 14px; padding: 14px 16px; font: inherit; font-size: 16px; color: ${T.ink}; transition: border-color 160ms ${T.ease}, box-shadow 160ms ${T.ease}, background-color 160ms ${T.ease}; }
.pm-input:focus { outline: none; background: #fff; border-color: ${T.navy}; box-shadow: 0 0 0 4px rgba(31,47,58,0.10); }
.pm-focus:focus-visible { outline: 3px solid rgba(31,47,58,0.35); outline-offset: 3px; }
.pm-rise { animation: pmRise 520ms ${T.ease} both; }
.pm-rise-2 { animation: pmRise 520ms ${T.ease} 90ms both; }
.pm-rise-3 { animation: pmRise 520ms ${T.ease} 180ms both; }
.pm-rise-4 { animation: pmRise 520ms ${T.ease} 270ms both; }
@keyframes pmRise { from { opacity: 0; transform: translateY(12px); filter: blur(4px); } to { opacity: 1; transform: none; filter: none; } }
.pm-md h3 { font-size: 17px; font-weight: 700; color: ${T.navy}; margin: 28px 0 10px; }
.pm-md p, .pm-md li { font-size: 15.5px; line-height: 1.7; color: ${T.body}; }
.pm-md ul { padding-left: 20px; margin: 8px 0 14px; }
.pm-md li { margin: 4px 0; }
.pm-md li::marker { color: ${T.lineStrong}; }
.pm-md blockquote { margin: 14px 0; padding: 2px 0 2px 16px; border-left: 3px solid ${T.lineStrong}; }
.pm-md table { width: 100%; border-collapse: collapse; margin: 12px 0 18px; font-size: 14.5px; }
.pm-md th { text-align: left; font-weight: 600; color: ${T.muted}; font-size: 13px; padding: 10px 12px 10px 0; border-bottom: 1px solid ${T.line}; }
.pm-md td { padding: 11px 12px 11px 0; border-bottom: 1px solid ${T.line}; vertical-align: top; color: ${T.ink}; line-height: 1.5; }
.pm-md td:first-child { color: ${T.muted}; width: 42%; }
.pm-md strong { color: ${T.ink}; }
@media (prefers-reduced-motion: reduce) { .pm-rise, .pm-rise-2, .pm-rise-3, .pm-rise-4 { animation: none; } .pm-press, .pm-input { transition: none; } }
@media print { .pm-noprint { display: none !important; } .pm-root { background: #fff; } .pm-shell { box-shadow: none !important; background: none !important; padding: 0 !important; } }
`;

/** Outer tray + inner plate. Radii are concentric: outer = inner + padding. */
export function Bezel({ children, pad = 28, style, className, id }: { children: ReactNode; pad?: number; style?: CSSProperties; className?: string; id?: string }) {
  return (
    <section id={id} className={`pm-shell ${className ?? ""}`} style={{ background: "rgba(31,47,58,0.035)", borderRadius: 30, padding: 6, boxShadow: "inset 0 0 0 1px rgba(31,47,58,0.05)", ...style }}>
      <div style={{ background: "#fff", borderRadius: 24, padding: pad, boxShadow: `${T.shadow}, inset 0 1px 0 rgba(255,255,255,0.9)` }}>{children}</div>
    </section>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, borderRadius: 999, padding: "6px 12px", background: "rgba(31,47,58,0.05)", color: T.muted, fontSize: 12, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase" }}>
      {children}
    </span>
  );
}

export function H2({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <h2 style={{ fontSize: 21, fontWeight: 700, color: T.navy, margin: 0, lineHeight: 1.3 }}>{children}</h2>
      {sub && <p style={{ fontSize: 15, color: T.muted, margin: "6px 0 0", lineHeight: 1.55 }}>{sub}</p>}
    </div>
  );
}

/** The one main button: burgundy pill with a nested arrow island. */
export function Primary({ children, onClick, disabled, type = "button", busy, wide }: { children: ReactNode; onClick?: () => void; disabled?: boolean; type?: "button" | "submit"; busy?: boolean; wide?: boolean }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled || busy} className="pm-press pm-focus"
      style={{ display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: 14, minHeight: 54, padding: "8px 8px 8px 24px", width: wide ? "100%" : undefined, borderRadius: 999, border: "none", background: T.burgundy, color: T.cream, fontSize: 16, fontWeight: 600, cursor: disabled || busy ? "default" : "pointer", opacity: disabled ? 0.45 : 1, boxShadow: "0 1px 2px rgba(139,32,48,0.25), 0 8px 20px -8px rgba(139,32,48,0.45)" }}>
      <span>{busy ? "One moment…" : children}</span>
      <span aria-hidden style={{ width: 38, height: 38, borderRadius: 999, background: "rgba(250,248,245,0.16)", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3.5 8h9m0 0L8.5 4m4 4l-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
    </button>
  );
}

export function Quiet({ children, onClick, href, download }: { children: ReactNode; onClick?: () => void; href?: string; download?: boolean }) {
  if (href) return <a href={href} className="pm-link pm-focus" style={{ fontSize: 15 }} {...(download ? { download: true } : { target: "_blank", rel: "noopener" })}>{children}</a>;
  return <button type="button" onClick={onClick} className="pm-link pm-focus" style={{ fontSize: 15, padding: "0 0 1px" }}>{children}</button>;
}

export function Check({ checked, onChange, children, id }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; id: string }) {
  return (
    <label htmlFor={id} style={{ display: "flex", gap: 14, alignItems: "flex-start", cursor: "pointer", padding: "14px 0", borderTop: `1px solid ${T.line}` }}>
      <span style={{ position: "relative", width: 24, height: 24, flexShrink: 0, marginTop: 1 }}>
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="pm-focus" style={{ position: "absolute", inset: 0, opacity: 0, margin: 0, cursor: "pointer" }} />
        <span aria-hidden style={{ position: "absolute", inset: 0, borderRadius: 8, border: `1.5px solid ${checked ? T.navy : T.lineStrong}`, background: checked ? T.navy : "#fff", display: "flex", alignItems: "center", justifyContent: "center", transition: `background-color 160ms ${T.ease}, border-color 160ms ${T.ease}` }}>
          <svg width="13" height="13" viewBox="0 0 13 13" style={{ opacity: checked ? 1 : 0, transform: checked ? "scale(1)" : "scale(0.25)", transition: `opacity 180ms ${T.ease}, transform 180ms ${T.ease}` }}><path d="M2.5 6.8l2.6 2.6 5.4-5.8" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </span>
      <span style={{ fontSize: 15.5, lineHeight: 1.55, color: T.body }}>{children}</span>
    </label>
  );
}

export function Note({ tone = "plain", children }: { tone?: "plain" | "error"; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} style={{ borderRadius: 16, padding: "14px 16px", fontSize: 15, lineHeight: 1.55, background: tone === "error" ? T.errorBg : "#F7F5F2", color: tone === "error" ? T.error : T.body, boxShadow: `inset 0 0 0 1px ${tone === "error" ? "rgba(161,42,42,0.15)" : T.line}` }}>
      {children}
    </div>
  );
}

export function Pill({ children, tone = "grey" }: { children: ReactNode; tone?: "grey" | "navy" | "warn" | "error" }) {
  const map = { grey: ["#F1EEE9", T.muted], navy: ["rgba(31,47,58,0.08)", T.navy], warn: ["#FBF1DC", "#8A5A00"], error: [T.errorBg, T.error] } as const;
  const [bg, fg] = map[tone];
  return <span style={{ display: "inline-block", borderRadius: 999, padding: "4px 10px", background: bg, color: fg, fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}>{children}</span>;
}

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ animation: "pmSpin 0.9s linear infinite" }}>
      <style>{"@keyframes pmSpin{to{transform:rotate(360deg)}}"}</style>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2.5" fill="none" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export const bytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
