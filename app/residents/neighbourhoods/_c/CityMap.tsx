"use client";

// The drawn city map: official district shapes, the Thames and main roads, optional layers.
// No outside map service. Zoom with the buttons; drag to move when zoomed. It never grabs the
// page scroll on phones unless you've zoomed in.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BAND_FILL, BAND_TEXT, bandOf, money } from "@/lib/nx/format";
import type { Destination, DistrictLite, ProsperaHomeLite } from "@/lib/nx/types";

export type Layer = "rent" | "homes" | "nature" | "grocery" | "gym" | "cafe" | "transit";
export const LAYER_LABEL: Record<Layer, string> = {
  rent: "Typical rent", homes: "Prospera homes", nature: "Large parks and woods", grocery: "Grocery stores", gym: "Gyms", cafe: "Cafés", transit: "Bus stops",
};
type Pt = [number, number, string?];
interface Layers { grocery: Pt[]; gym: Pt[]; cafe: Pt[]; nature: Pt[]; transit: [number, number][] }

export default function CityMap(props: {
  w: number; h: number;
  base: { river: string[]; roads: Record<string, string[]>; roadLabels: { name: string; xy: [number, number] }[] };
  districts: DistrictLite[];
  values: Record<string, number | null>; // district id -> median shown, null when not enough data
  cuts: number[];
  selected: string | null;
  onSelect: (id: string) => void;
  layers: Set<Layer>;
  homes: ProsperaHomeLite[];
  onHome: (id: string) => void;
  dest: Destination | null;
}) {
  const { w, h, districts, values, cuts, selected, layers } = props;
  const [hover, setHover] = useState<string | null>(null);
  const [z, setZ] = useState({ s: 1, x: 0, y: 0 });
  const [pts, setPts] = useState<Layers | null>(null);
  const [ptsErr, setPtsErr] = useState(false);
  const drag = useRef<{ x: number; y: number; zx: number; zy: number; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const needPts = ["nature", "grocery", "gym", "cafe", "transit"].some((l) => layers.has(l as Layer));
  useEffect(() => {
    if (!needPts || pts || ptsErr) return;
    let live = true;
    fetch("/nx/layers.json").then((r) => r.json()).then((d) => { if (live) setPts(d); }).catch(() => { if (live) setPtsErr(true); });
    return () => { live = false; };
  }, [needPts, pts, ptsErr]);

  const clamp = useCallback((s: number, x: number, y: number) => {
    const maxX = w * (s - 1), maxY = h * (s - 1);
    return { s, x: Math.min(0, Math.max(-maxX, x)), y: Math.min(0, Math.max(-maxY, y)) };
  }, [w, h]);
  const zoom = (f: number) => setZ((c) => {
    const s = Math.min(6, Math.max(1, c.s * f));
    const cx = w / 2, cy = h / 2; // keep the centre in place
    return clamp(s, cx - ((cx - c.x) / c.s) * s, cy - ((cy - c.y) / c.s) * s);
  });

  // Zoom to the selected district when it changes from outside the map (search, cards, URL).
  const sel = districts.find((d) => d.id === selected);
  const lastSel = useRef<string | null>(null);
  useEffect(() => {
    if (!sel || lastSel.current === sel.id) return;
    lastSel.current = sel.id;
    setZ((c) => (c.s > 1 ? clamp(c.s, w / 2 - sel.labelXY[0] * c.s, h / 2 - sel.labelXY[1] * c.s) : c));
  }, [sel, clamp, w, h]);

  const toSvg = (dx: number, dy: number) => {
    const r = svgRef.current?.getBoundingClientRect();
    return r ? [(dx * w) / r.width, (dy * h) / r.height] : [0, 0];
  };

  // Simple clustering for bus stops when zoomed out: one dot per grid cell, sized by count.
  const stops = useMemo(() => {
    if (!pts || !layers.has("transit")) return [];
    const cell = 26 / z.s;
    const m = new Map<string, { x: number; y: number; n: number }>();
    for (const [x, y] of pts.transit) {
      const k = `${Math.floor(x / cell)}|${Math.floor(y / cell)}`;
      const c = m.get(k); if (c) { c.n++; c.x += x; c.y += y; } else m.set(k, { x, y, n: 1 });
    }
    return [...m.values()].map((c) => ({ x: c.x / c.n, y: c.y / c.n, n: c.n }));
  }, [pts, layers, z.s]);

  const k = 1 / z.s; // keep strokes and markers the same on-screen size when zoomed
  const fillFor = (d: DistrictLite) => {
    if (!layers.has("rent")) return "#FFFFFF";
    const v = values[d.id];
    return v == null ? "url(#nx-hatch)" : BAND_FILL[bandOf(v, cuts)];
  };
  const textFor = (d: DistrictLite) => {
    const v = values[d.id];
    return layers.has("rent") && v != null ? BAND_TEXT[bandOf(v, cuts)] : "#222222";
  };
  const hv = districts.find((d) => d.id === hover);

  return (
    <div className="relative w-full h-full select-none" style={{ backgroundColor: "#F2EEE8" }}>
      <svg
        ref={svgRef} viewBox={`0 0 ${w} ${h}`} className="w-full h-full block" preserveAspectRatio="xMidYMid meet"
        style={{ touchAction: z.s > 1 ? "none" : "pan-y", cursor: z.s > 1 ? "grab" : "default" }}
        role="group" aria-label="Map of London's planning districts. Use the list to choose a district with the keyboard."
        onPointerDown={(e) => { if (z.s > 1) drag.current = { x: e.clientX, y: e.clientY, zx: z.x, zy: z.y, moved: false }; }}
        onPointerMove={(e) => {
          const d = drag.current; if (!d) return;
          const [dx, dy] = toSvg(e.clientX - d.x, e.clientY - d.y);
          if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
          if (d.moved) setZ((c) => clamp(c.s, d.zx + dx, d.zy + dy));
        }}
        onPointerUp={() => { setTimeout(() => { drag.current = null; }, 0); }}
        onPointerLeave={() => { drag.current = null; setHover(null); }}
      >
        <g transform={`translate(${z.x} ${z.y}) scale(${z.s})`}>
          {districts.map((d) => (
            <path
              key={d.id} d={d.path} fill={fillFor(d)}
              stroke="#FFFFFF" strokeWidth={2.2 * k} strokeLinejoin="round"
              style={{ cursor: "pointer", transition: "opacity 160ms cubic-bezier(0.2,0,0,1)" }}
              opacity={hover && hover !== d.id ? 0.82 : 1}
              onPointerEnter={() => setHover(d.id)}
              onClick={() => { if (!drag.current?.moved) props.onSelect(d.id); }}
              aria-hidden="true"
            />
          ))}
          {/* river and roads above fills, below outlines and labels */}
          <g pointerEvents="none" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {props.base.roads.primary.map((p, i) => <path key={`p${i}`} d={p} stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={1.6 * k} />)}
            {[...props.base.roads.trunk, ...props.base.roads.motorway].map((p, i) => <path key={`m${i}`} d={p} stroke="#FFFFFF" strokeWidth={3.2 * k} />)}
            {props.base.river.map((p, i) => <path key={`r${i}`} d={p} stroke="#8FA3B3" strokeWidth={3.6 * k} />)}
          </g>
          {hv && <path d={hv.path} fill="none" stroke="#1F2F3A" strokeWidth={2.4 * k} pointerEvents="none" />}
          {sel && <path d={sel.path} fill="none" stroke="#8B2030" strokeWidth={3.4 * k} pointerEvents="none" />}

          {/* layers */}
          <g pointerEvents="none">
            {stops.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={Math.min(7, 1.6 + Math.sqrt(s.n) * 0.9) * k} fill="#1F2F3A" fillOpacity={0.35} />)}
            {pts && layers.has("nature") && pts.nature.map(([x, y], i) => <rect key={i} x={x - 5 * k} y={y - 5 * k} width={10 * k} height={10 * k} transform={`rotate(45 ${x} ${y})`} fill="#FFFFFF" stroke="#1F2F3A" strokeWidth={1.4 * k} />)}
            {pts && layers.has("grocery") && pts.grocery.map(([x, y], i) => <rect key={i} x={x - 4.5 * k} y={y - 4.5 * k} width={9 * k} height={9 * k} fill="#1F2F3A" stroke="#FFFFFF" strokeWidth={1.2 * k} />)}
            {pts && layers.has("gym") && pts.gym.map(([x, y], i) => <path key={i} d={`M${x},${y - 6 * k}L${x + 5.5 * k},${y + 4 * k}L${x - 5.5 * k},${y + 4 * k}Z`} fill="#1F2F3A" stroke="#FFFFFF" strokeWidth={1.2 * k} />)}
            {pts && layers.has("cafe") && pts.cafe.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3.6 * k} fill="#FFFFFF" stroke="#1F2F3A" strokeWidth={1.6 * k} />)}
          </g>
          {props.dest && (
            <g pointerEvents="none">
              <circle cx={props.dest.xy[0]} cy={props.dest.xy[1]} r={9 * k} fill="#FFFFFF" stroke="#1F2F3A" strokeWidth={3 * k} />
              <circle cx={props.dest.xy[0]} cy={props.dest.xy[1]} r={3.5 * k} fill="#1F2F3A" />
            </g>
          )}
          {layers.has("homes") && props.homes.filter((hm) => hm.xy).map((hm) => (
            <g key={hm.id} style={{ cursor: "pointer" }} onClick={(e) => { e.stopPropagation(); props.onHome(hm.id); }}>
              <circle cx={hm.xy![0]} cy={hm.xy![1]} r={14 * k} fill="transparent" />
              <circle cx={hm.xy![0]} cy={hm.xy![1]} r={7.5 * k} fill="#1F2F3A" stroke="#FFFFFF" strokeWidth={2.5 * k} />
            </g>
          ))}

          {/* labels */}
          <g pointerEvents="none" fontFamily="var(--font-dm-sans)" textAnchor="middle">
            {districts.map((d) => {
              const v = values[d.id];
              const small = d.areaKm2 < 4 && z.s < 1.6;
              if (small && d.id !== selected && d.id !== hover) return null;
              return (
                <g key={d.id}>
                  <text x={d.labelXY[0]} y={d.labelXY[1]} fontSize={13 * k} fontWeight={600} fill={textFor(d)}>{d.name}</text>
                  {layers.has("rent") && v != null && (z.s >= 1.5 || d.areaKm2 > 9) && (
                    <text x={d.labelXY[0]} y={d.labelXY[1] + 15 * k} fontSize={11.5 * k} fill={textFor(d)} style={{ fontVariantNumeric: "tabular-nums" }}>{money(v)}</text>
                  )}
                </g>
              );
            })}
            {z.s >= 2 && props.base.roadLabels.map((r) => (
              <text key={r.name} x={r.xy[0]} y={r.xy[1]} fontSize={10 * k} fill="#666666" fontStyle="italic">{r.name}</text>
            ))}
          </g>
        </g>
      </svg>

      {/* controls */}
      <div className="absolute top-3 right-3 flex flex-col rounded-lg overflow-hidden bg-white" style={{ boxShadow: "0 1px 2px rgba(0,0,0,0.08), 0 0 0 1px #D8D2C8" }}>
        <MapBtn label="Zoom in" onClick={() => zoom(1.6)}>+</MapBtn>
        <MapBtn label="Zoom out" onClick={() => zoom(1 / 1.6)} disabled={z.s <= 1}>−</MapBtn>
        <MapBtn label="Show all of London" onClick={() => setZ({ s: 1, x: 0, y: 0 })} disabled={z.s <= 1}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" /></svg>
        </MapBtn>
      </div>
      {hv && (
        <div className="absolute left-3 top-3 rounded-lg bg-white px-3 py-2 text-sm pointer-events-none hidden md:block" style={{ boxShadow: "0 1px 2px rgba(0,0,0,0.08), 0 0 0 1px #D8D2C8" }}>
          <span className="font-semibold" style={{ color: "#1F2F3A" }}>{hv.name}</span>
          {layers.has("rent") && <span style={{ color: "#333333" }}> · {values[hv.id] != null ? money(values[hv.id]) : "Not enough listings"}</span>}
        </div>
      )}
      {ptsErr && <p className="absolute bottom-3 left-3 text-sm bg-white rounded px-2 py-1" style={{ color: "#666666" }}>Map layers didn&apos;t load. The list still works.</p>}
    </div>
  );
}

function MapBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className="w-11 h-11 flex items-center justify-center text-xl font-medium border-b last:border-b-0 disabled:opacity-35 transition-transform active:scale-[0.96]"
      style={{ color: "#1F2F3A", borderColor: "#D8D2C8" }}>
      {children}
    </button>
  );
}
