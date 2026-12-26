// Point-in-polygon and distance helpers. GeoJSON order: [longitude, latitude].

type Ring = [number, number][];
export interface MultiPolygon { type: "MultiPolygon"; coordinates: Ring[][] }

function inRing(pt: [number, number], ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export const inGeom = (pt: [number, number], g: MultiPolygon) =>
  g.coordinates.some((poly) => inRing(pt, poly[0]) && !poly.slice(1).some((h) => inRing(pt, h)));

export function metres(a: [number, number], b: [number, number]) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b[1] - a[1]) / 2) ** 2 + Math.cos(r(a[1])) * Math.cos(r(b[1])) * Math.sin(r(b[0] - a[0]) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

/** Same projection the build script used, so points land on the drawn map. */
export function project(pt: [number, number], p: { minX: number; maxY: number; lat0: number; k: number }): [number, number] {
  return [Math.round((pt[0] - p.minX) * Math.cos(p.lat0) * p.k * 10) / 10, Math.round((p.maxY - pt[1]) * p.k * 10) / 10];
}
