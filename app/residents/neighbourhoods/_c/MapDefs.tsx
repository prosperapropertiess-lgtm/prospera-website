// District shapes defined once per page, reused by every mini-map with <use>, so 42 cards don't repeat 42 copies of the city.
import type { DistrictLite } from "@/lib/nx/types";

export function MapDefs({ districts, w, h }: { districts: Pick<DistrictLite, "id" | "path">[]; w: number; h: number }) {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false" viewBox={`0 0 ${w} ${h}`}>
      <defs>
        {districts.map((d) => <path key={d.id} id={`nx-d-${d.id}`} d={d.path} />)}
        <g id="nx-city">{districts.map((d) => <use key={d.id} href={`#nx-d-${d.id}`} />)}</g>
        <pattern id="nx-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="#F7F5F2" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="#D8D2C8" strokeWidth="3" />
        </pattern>
      </defs>
    </svg>
  );
}

/** A true crop-free mini-map: the whole city in outline, this district filled. Same orientation everywhere. */
export function MiniMap({ id, w, h, size = 72, label }: { id: string; w: number; h: number; size?: number; label?: string }) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={size} height={Math.round((size * h) / w)} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className="shrink-0">
      <use href="#nx-city" fill="#F7F5F2" stroke="#D8D2C8" strokeWidth={6} />
      <use href={`#nx-d-${id}`} fill="#1F2F3A" stroke="#1F2F3A" strokeWidth={6} />
    </svg>
  );
}
