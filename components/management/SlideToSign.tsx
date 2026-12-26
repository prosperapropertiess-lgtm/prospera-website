"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Primary, Quiet, Spinner, T } from "./ui";

// Slide to sign. The signer has to drag the handle all the way to the end and let go there.
// Letting go early springs it back and signs nothing. Only the handle listens to the gesture
// (touch-action: none on it alone), so scrolling the page can't move it. A visible "Use a button
// instead" path gives the same legal act with a tap, keyboard or screen reader (WCAG 2.5.7).

type Phase = "idle" | "dragging" | "saving" | "signed";

export default function SlideToSign({ ready, onSign, saving, signed, notReadyText = "Tick the boxes above first" }: {
  ready: boolean;
  onSign: (method: "slide" | "button") => void;
  saving: boolean;
  signed: boolean;
  notReadyText?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; base: number } | null>(null);
  const [x, setX] = useState(0);
  const [max, setMax] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [useButton, setUseButton] = useState(false);
  const [reduced, setReduced] = useState(false);
  const HANDLE = 56, PAD = 5;

  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading a browser preference once on mount
    setReduced(m.matches);
    const measure = () => track.current && setMax(track.current.clientWidth - HANDLE - PAD * 2);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Spring back after a failed save; pin to the end once the server confirms.
  const [prev, setPrev] = useState({ saving, signed });
  if (prev.saving !== saving || prev.signed !== signed) {
    setPrev({ saving, signed });
    if (signed) setX(max);
    else if (!saving) setX(0);
  }

  const phase: Phase = signed ? "signed" : saving ? "saving" : dragging ? "dragging" : "idle";
  const progress = max > 0 ? x / max : 0;

  const down = useCallback((e: React.PointerEvent) => {
    if (!ready || saving || signed) return;
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, base: x };
    setDragging(true);
  }, [ready, saving, signed, x]);

  const move = useCallback((e: React.PointerEvent) => {
    if (!start.current) return;
    setX(Math.max(0, Math.min(max, start.current.base + e.clientX - start.current.x)));
  }, [max]);

  const up = useCallback(() => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    // Must be released at the very end. Anything short of that resets and signs nothing.
    if (max > 0 && x >= max - 2) { setX(max); onSign("slide"); }
    else setX(0);
  }, [max, x, onSign]);

  const label = phase === "signed" ? "Signed" : phase === "saving" ? "Saving your signature…" : ready ? "Slide to sign" : notReadyText;

  return (
    <div>
      <div
        ref={track}
        role="group"
        aria-label="Slide to sign the agreement. Drag the handle to the end and let go. Or use the Sign agreement button below."
        style={{
          position: "relative", height: HANDLE + PAD * 2, borderRadius: 999, overflow: "hidden", userSelect: "none",
          background: phase === "signed" ? T.navy : "rgba(31,47,58,0.06)",
          boxShadow: "inset 0 1px 2px rgba(31,47,58,0.10), inset 0 0 0 1px rgba(31,47,58,0.06)",
          transition: `background-color 300ms ${T.ease}`,
        }}
      >
        {/* Fill that follows the handle */}
        <div aria-hidden style={{ position: "absolute", inset: 0, transformOrigin: "left", transform: `scaleX(${phase === "signed" ? 1 : (x + HANDLE + PAD) / Math.max(1, max + HANDLE + PAD * 2)})`, background: "rgba(139,32,48,0.10)", transition: dragging || reduced ? "none" : `transform 380ms ${T.ease}`, opacity: ready ? 1 : 0 }} />
        <div aria-live="polite" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, paddingLeft: HANDLE, fontSize: 16, fontWeight: 600, letterSpacing: "0.01em", color: phase === "signed" ? T.cream : ready ? T.navy : T.faint, opacity: phase === "idle" || phase === "dragging" ? Math.max(0.15, 1 - progress * 1.4) : 1, transition: dragging ? "none" : `opacity 200ms ${T.ease}, color 200ms ${T.ease}` }}>
          {phase === "saving" && <Spinner />}
          {label}
          {phase === "idle" && ready && <Shimmer />}
        </div>
        <div
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-hidden
          style={{
            position: "absolute", top: PAD, left: PAD, width: HANDLE, height: HANDLE, borderRadius: 999, touchAction: "none",
            transform: `translate3d(${x}px,0,0)`,
            transition: dragging || reduced ? "none" : `transform 420ms ${T.ease}, background-color 200ms ${T.ease}`,
            background: phase === "signed" ? T.cream : ready ? T.burgundy : "#fff",
            color: phase === "signed" ? T.navy : ready ? T.cream : T.faint,
            cursor: ready && !saving && !signed ? (dragging ? "grabbing" : "grab") : "default",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: ready ? "0 1px 2px rgba(31,47,58,0.2), 0 6px 16px -4px rgba(31,47,58,0.35)" : "0 1px 2px rgba(31,47,58,0.12)",
            willChange: dragging ? "transform" : undefined,
          }}
        >
          {phase === "signed" ? (
            <svg width="20" height="20" viewBox="0 0 20 20"><path d="M4.5 10.5l3.6 3.6 7.4-8" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          ) : phase === "saving" ? <Spinner size={18} /> : (
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M5 10h10m0 0l-4.5-4.5M15 10l-4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          )}
        </div>
      </div>

      {!signed && (
        <div className="pm-noprint" style={{ marginTop: 14, textAlign: "center" }}>
          {useButton ? (
            <div style={{ display: "grid", justifyItems: "center", gap: 10 }}>
              <p style={{ fontSize: 14, color: T.muted, margin: 0 }}>This button signs the agreement. It’s the same as sliding.</p>
              <Primary onClick={() => onSign("button")} disabled={!ready} busy={saving}>Sign agreement</Primary>
            </div>
          ) : (
            <Quiet onClick={() => setUseButton(true)}>Use a button instead</Quiet>
          )}
        </div>
      )}
    </div>
  );
}

function Shimmer() {
  return (
    <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden style={{ opacity: 0.55 }}>
      <style>{"@keyframes pmNudge{0%,60%,100%{transform:translateX(0)}30%{transform:translateX(4px)}} @media (prefers-reduced-motion: reduce){.pmn{animation:none!important}}"}</style>
      <g className="pmn" style={{ animation: "pmNudge 2.4s cubic-bezier(0.32,0.72,0,1) infinite" }}>
        <path d="M1 6h13m0 0l-4-4m4 4l-4 4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
