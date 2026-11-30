"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { useSaved } from "../_components/SaveButton";

// Shows only the cards the renter has saved on this device.
export default function SavedList({ cards }: { cards: { id: string; node: ReactNode }[] }) {
  const ids = useSaved();
  const mine = cards.filter((c) => ids.includes(c.id));
  if (mine.length === 0) {
    return (
      <div className="rounded-2xl border bg-white p-8 sm:p-12 text-center" style={{ borderColor: "#D8D2C8" }}>
        <p className="text-2xl font-bold mb-2" style={{ color: "#1F2F3A", fontFamily: "var(--font-cormorant)" }}>Nothing saved yet.</p>
        <p className="text-base mb-6" style={{ color: "#333333" }}>Tap the ♥ on any home to keep it here.</p>
        <Link href="/homes" className="inline-block px-7 py-3.5 rounded-xl text-base font-semibold" style={{ backgroundColor: "#8B2030", color: "#FAF8F5" }}>See the homes</Link>
      </div>
    );
  }
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{mine.map((c) => <div key={c.id}>{c.node}</div>)}</div>;
}
