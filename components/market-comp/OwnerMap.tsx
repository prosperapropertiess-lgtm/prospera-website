"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

// The owner's home in the middle, rings at 1 km and 5 km, and every home for
// rent near it as a price tag. Tap a price to open the ad.
export interface MapComp { lat: number; lng: number; rent: number; address: string; url?: string | null; n: number }

const money = (n: number) => `$${n.toLocaleString("en-CA")}`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export default function OwnerMap({ home, comps }: { home: [number, number]; comps: MapComp[] }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | null = null;
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false, zoomControl: true, attributionControl: true }).setView(home, 13);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      // Rings at 1 km and 5 km, labelled on their top edge.
      const ring = { color: "#1F2F3A", weight: 1.2, opacity: 0.55, dashArray: "4 6", fill: false, interactive: false };
      for (const [m, label] of [[1000, "1 km"], [5000, "5 km"]] as const) {
        L.circle(home, { radius: m, ...ring }).addTo(map);
        L.marker([home[0] + m / 111320, home[1]], { interactive: false, icon: L.divIcon({ className: "", html: `<div class="om-ring">${label}</div>`, iconSize: undefined }) }).addTo(map);
      }

      L.marker(home, {
        icon: L.divIcon({ className: "", html: '<div class="om-home">Your home</div>', iconSize: undefined }),
        zIndexOffset: 1000,
      }).addTo(map);

      for (const c of comps) {
        const m = L.marker([c.lat, c.lng], {
          icon: L.divIcon({ className: "", html: `<div class="om-pin"><b>${c.n}</b> ${money(c.rent)}</div>`, iconSize: undefined }),
        }).addTo(map);
        m.bindPopup(`<div style="font:14px/1.4 var(--font-dm-sans),sans-serif"><b>${money(c.rent)}/month</b><br>${esc(c.address)}${c.url ? `<br><a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">See the ad ↗</a>` : ""}</div>`);
      }

      const near = comps.filter((c) => map!.distance(home, [c.lat, c.lng]) <= 8000);
      // Show the 1 km ring plus every nearby pin (the 5 km ring can run off the edge).
      const bounds = L.latLng(home).toBounds(2400);
      for (const c of near) bounds.extend([c.lat, c.lng]);
      map.fitBounds(bounds, { padding: [16, 16] });
    })();
    return () => { cancelled = true; map?.remove(); };
  }, [home, comps]);

  return (
    <>
      <style>{`
        .om-home { transform: translate(-50%, -50%); background: #1F2F3A; color: #FAF8F5; font: 600 13px var(--font-dm-sans), sans-serif; padding: 6px 10px; border-radius: 999px; white-space: nowrap; box-shadow: 0 2px 8px rgba(0,0,0,.25); }
        .om-pin { transform: translate(-50%, -50%); background: #fff; color: #222; font: 600 13px var(--font-dm-sans), sans-serif; padding: 4px 9px; border-radius: 999px; white-space: nowrap; border: 1px solid #D8D2C8; box-shadow: 0 2px 6px rgba(0,0,0,.12); cursor: pointer; }
        .om-pin b { color: #666; font-weight: 600; margin-right: 2px; }
        .om-ring { transform: translate(-50%, -50%); background: #F7F5F2; color: #666; font: 600 11px var(--font-dm-sans), sans-serif; padding: 1px 6px; border-radius: 6px; white-space: nowrap; }
        .om-map .leaflet-tile-pane { filter: grayscale(1) brightness(1.06) contrast(0.92); }
      `}</style>
      <div ref={el} className="om-map" style={{ height: 380, width: "100%", borderRadius: 14, overflow: "hidden", border: "1px solid #D8D2C8", background: "#EEE" }} />
    </>
  );
}
