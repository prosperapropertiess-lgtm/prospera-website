"use client";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";

// Saved homes live on the renter's own device. No account needed.
export const SAVED_KEY = "prospera_saved_homes";
export const SAVED_EVENT = "prospera-saved-change";

export function readSaved(): string[] {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) ?? "[]"); } catch { return []; }
}

export function toggleSaved(id: string): boolean {
  const cur = readSaved();
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(SAVED_EVENT));
  return next.includes(id);
}

export function useSaved(): string[] {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setIds(readSaved());
    sync();
    window.addEventListener(SAVED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(SAVED_EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return ids;
}

export default function SaveButton({ id, label }: { id: string; label: string }) {
  const saved = useSaved().includes(id);
  const [pop, setPop] = useState(false);
  return (
    <button type="button" aria-pressed={saved} aria-label={saved ? `Remove ${label} from saved homes` : `Save ${label}`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (toggleSaved(id)) { setPop(true); setTimeout(() => setPop(false), 300); } }}
      className="absolute top-3 right-3 z-10 w-11 h-11 rounded-full flex items-center justify-center transition-transform active:scale-90"
      style={{ backgroundColor: "rgba(255,255,255,0.94)", boxShadow: "0 1px 4px rgba(0,0,0,0.15)", transform: pop ? "scale(1.15)" : undefined }}>
      <Heart size={20} strokeWidth={2.25} fill={saved ? "#8B2030" : "none"} style={{ color: saved ? "#8B2030" : "#1F2F3A" }} />
    </button>
  );
}
