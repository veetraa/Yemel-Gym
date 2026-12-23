import type { LL } from './geo.ts'

/** Formato compacto del grafo. Coordenadas en enteros de 1e-5° (≈1,1 m). */
export const COORD_SCALE = 1e5
export const STRIDE = 7 // from, to, longitud (dm), clase, superficie, iluminación, flags

export interface GraphMeta {
  schema: 1
  area: string
  extractedAt: string
  source: { name: string; api: string; bbox: [number, number, number, number]; cells: number }
  license: { name: string; url: string; attribution: string; notice: string }
  rules: { version: number; borderMarginM: number; borderMarginStatus: 'proposed-pending-review' | 'confirmed'; polygonBufferM: number; airportLineBufferM: number; sampleStepM: number }
  /** Nada del grafo está verificado: las rutas deben validarse sobre el terreno antes de considerarse seguras */
  safety: 'unverified'
  units: { coords: string; length: string }
  counts: { nodes: number; edges: number; lengthKm: number }
  classes: string[]
  surfaces: string[]
  lit: string[]
}

export interface GraphFile {
  meta: GraphMeta
  /** nodos: lat,lon,lat,lon… (enteros) */
  n: number[]
  /** aristas: STRIDE enteros por arista */
  e: number[]
  /** id de la vía de OSM de cada arista (trazabilidad) */
  w: number[]
  /** geometría intermedia: o = desplazamientos (aristas+1), p = deltas lat,lon respecto al punto anterior (empezando en el nodo origen) */
  g: { o: number[]; p: number[] }
}

export const toInt = (v: number) => Math.round(v * COORD_SCALE)
export const nodeLL = (f: GraphFile, i: number): LL => [f.n[2 * i] / COORD_SCALE, f.n[2 * i + 1] / COORD_SCALE]

/** Puntos de una arista (origen, intermedios, destino) en grados. */
export function edgeCoords(f: GraphFile, i: number): LL[] {
  const from = f.e[i * STRIDE], to = f.e[i * STRIDE + 1]
  let la = f.n[2 * from], lo = f.n[2 * from + 1]
  const out: LL[] = [[la / COORD_SCALE, lo / COORD_SCALE]]
  for (let k = f.g.o[i]; k < f.g.o[i + 1]; k += 2) { la += f.g.p[k]; lo += f.g.p[k + 1]; out.push([la / COORD_SCALE, lo / COORD_SCALE]) }
  out.push(nodeLL(f, to))
  return out
}
export const edgeCount = (f: GraphFile) => f.e.length / STRIDE
