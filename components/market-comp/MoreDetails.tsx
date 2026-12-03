"use client";

import { useState } from "react";

// The old, longer report: hidden until the owner asks for every number.
export default function MoreDetails({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ background: "#F7F5F2" }}>
      {!open && (
        <div className="px-5 sm:px-8 pb-16 text-center">
          <button type="button" onClick={() => setOpen(true)}
            className="text-sm font-semibold border-b pb-px transition-opacity hover:opacity-60"
            style={{ color: "#1F2F3A", borderColor: "#D8D2C8", fontFamily: "var(--font-dm-sans)", background: "none", cursor: "pointer" }}>
            See all the numbers ↓
          </button>
        </div>
      )}
      {open && children}
    </div>
  );
}
