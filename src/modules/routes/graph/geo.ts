/** Geometría mínima sobre [lat, lon] (grados). Proyección local equirrectangular: suficiente para una ciudad. */
export type LL = [number, number]

const R = 6371008.8
const rad = (d: number) => (d * Math.PI) / 180

export function distM(a: LL, b: LL): number {
  const x = rad(b[1] - a[1]) * Math.cos(rad((a[0] + b[0]) / 2))
  const y = rad(b[0] - a[0])
  return R * Math.hypot(x, y)
}

/** Ray casting en el plano lon/lat. El anillo puede venir abierto o cerrado. */
export function pointInRing(p: LL, ring: LL[]): boolean {
  let inside = false
  const x = p[1], y = p[0]
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][1], yi = ring[i][0], xj = ring[j][1], yj = ring[j][0]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Distancia en metros de un punto a un segmento a-b. */
export function distToSegM(p: LL, a: LL, b: LL): number {
  const k = Math.cos(rad(p[0])) * R * (Math.PI / 180)
  const m = R * (Math.PI / 180)
  const ax = (a[1] - p[1]) * k, ay = (a[0] - p[0]) * m
  const bx = (b[1] - p[1]) * k, by = (b[0] - p[0]) * m
  const dx = bx - ax, dy = by - ay
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2))
  return Math.hypot(ax + t * dx, ay + t * dy)
}

export function distToPolylineM(p: LL, line: LL[]): number {
  let best = Infinity
  for (let i = 0; i < line.length - 1; i++) best = Math.min(best, distToSegM(p, line[i], line[i + 1]))
  return best
}

/** Puntos del segmento a-b separados como mucho `stepM` metros (incluye ambos extremos). */
export function samples(a: LL, b: LL, stepM: number): LL[] {
  const n = Math.max(1, Math.ceil(distM(a, b) / stepM))
  const out: LL[] = []
  for (let i = 0; i <= n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])
  return out
}

export interface BBox { minLat: number; minLon: number; maxLat: number; maxLon: number }
export function ringBBox(ring: LL[], padM = 0): BBox {
  let minLat = Infinity, minLon = Infinity, maxLat = -Infinity, maxLon = -Infinity
  for (const [la, lo] of ring) { minLat = Math.min(minLat, la); maxLat = Math.max(maxLat, la); minLon = Math.min(minLon, lo); maxLon = Math.max(maxLon, lo) }
  const dLat = padM / 111320, dLon = padM / (111320 * Math.cos(rad((minLat + maxLat) / 2)))
  return { minLat: minLat - dLat, maxLat: maxLat + dLat, minLon: minLon - dLon, maxLon: maxLon + dLon }
}
export const inBBox = (p: LL, b: BBox) => p[0] >= b.minLat && p[0] <= b.maxLat && p[1] >= b.minLon && p[1] <= b.maxLon
