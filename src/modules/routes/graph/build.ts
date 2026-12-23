import { COORD_SCALE, STRIDE, toInt, type GraphFile, type GraphMeta } from './codec.ts'
import { distM, distToPolylineM, inBBox, pointInRing, ringBBox, samples, type BBox, type LL } from './geo.ts'
import { assembleRings, type OsmData, type OsmRelation } from './osm.ts'
import { CLASS_CODE, LIT_CODE, RULES_VERSION, SURFACE_CODE, judgeWay, type RoadClass, type WayReason } from './rules.ts'

export interface BuildOptions {
  extractedAt: string
  bbox: [number, number, number, number]
  cells: number
  /** Margen (m) junto a la frontera terrestre. PROPUESTO: pendiente de revisión */
  borderMarginM: number
  /** Margen (m) alrededor de recintos militares y del aeropuerto, para absorber el error de trazado de OSM */
  polygonBufferM: number
  /** Margen (m) alrededor de pistas, calles de rodaje y similares */
  airportLineBufferM: number
  sampleStepM: number
}
export const DEFAULT_OPTIONS = { borderMarginM: 100, polygonBufferM: 5, airportLineBufferM: 30, sampleStepM: 10 } as const

export type Zone = { kind: 'military' | 'airport' | 'port'; id: number; name?: string; detail?: string; ring: LL[] }
type ZoneX = Zone & { box: BBox; box0: BBox }
export type SegReason = 'outside' | 'military' | 'airport' | 'port' | 'border'

export interface Stats {
  /** metros por etapa */
  m: Record<string, number>
  byClassAfterTags: Record<string, number>
  byClassFinal: Record<string, number>
  bySurfaceFinal: Record<string, number>
  byLitFinal: Record<string, number>
  borderSensitivity: { marginM: number; removedKm: number }[]
  bufferSensitivity: { exactKm: number; withBufferKm: number }
  components: { kept: { km: number; edges: number }; isolated: { km: number; edges: number; centre: LL }[] }
  zones: { kind: string; id: number; name?: string; detail?: string; vertices: number }[]
  counts: { nodes: number; edges: number; ways: number }
  serviceKm: number
  /** Elementos que parecen restringidos pero OSM no lo dice: NO se excluyen, quedan para revisión humana */
  review: { id: number; name: string; what: string; keptKm: number }[]
  /** tramos con algún nodo fuera de la zona descargada (deberían ser 0) */
  missingSegments: number
}

export interface BuildResult {
  graph: GraphFile
  exclusions: { municipality: LL[][]; border: LL[][]; zones: Zone[]; params: Pick<BuildOptions, 'borderMarginM' | 'polygonBufferM' | 'airportLineBufferM'>; lines: { id: number; kind: string; line: LL[] }[] }
  stats: Stats
  /** Tramos descartados por geometría (para el mapa de exclusiones) */
  removed: { reason: SegReason; a: LL; b: LL }[]
  isolated: { a: LL; b: LL }[]
}

/** Recinto del puerto de mercancías. OSM no dice que su acceso esté restringido: se excluye por decisión expresa del usuario */
const PORT_NAME = /^puerto de mercanc/i
/** Viales del dique del puerto (se excluyen con el puerto) */
const PORT_ROAD = /dique/i
const REL_ROLES = new Set(['outer', ''])
const ll = (d: OsmData, id: number): LL | undefined => d.nodes.get(id)
const ringLL = (d: OsmData, ids: number[]): LL[] => ids.map((i) => ll(d, i)).filter((p): p is LL => !!p)

function relRings(d: OsmData, r: OsmRelation): number[][] {
  const segs = r.members.filter((m) => m.type === 'way' && REL_ROLES.has(m.role)).map((m) => d.ways.get(m.ref)?.refs).filter((x): x is number[] => !!x)
  return assembleRings(segs).rings
}

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0)
const lenOf = (pts: LL[]) => { let s = 0; for (let i = 0; i < pts.length - 1; i++) s += distM(pts[i], pts[i + 1]); return s }

export function buildGraph(d: OsmData, o: BuildOptions): BuildResult {
  // ── Municipio y frontera ──
  const munis = [...d.relations.values()].filter((r) => r.tags.boundary === 'administrative' && r.tags.admin_level === '8' && r.tags.name === 'Melilla')
  if (munis.length !== 1) throw new Error(`Se esperaba 1 relación administrativa de Melilla y hay ${munis.length}`)
  const muniRings = relRings(d, munis[0])
  if (!muniRings.length) throw new Error('El límite municipal no forma ningún anillo cerrado')
  // Anillo principal + islotes (p. ej. un pequeño islote de 11 puntos en el puerto)
  const muni = muniRings.map((r) => ringLL(d, r)).sort((a, b) => b.length - a.length)
  const insideMuni = (p: LL) => muni.some((r) => pointInRing(p, r))
  const border: LL[][] = munis[0].members.filter((m) => m.type === 'way').map((m) => d.ways.get(m.ref)).filter((w) => w && w.tags.boundary === 'administrative' && w.tags.admin_level === '2').map((w) => ringLL(d, w!.refs))
  if (!border.length) throw new Error('No se encontró la frontera terrestre (admin_level=2) en el límite de Melilla')

  // ── Zonas restringidas: recintos militares y aeropuerto ──
  const zones: Zone[] = []
  const lines: { id: number; kind: string; line: LL[] }[] = []
  for (const w of [...d.ways.values()].sort((a, b) => a.id - b.id)) {
    const closed = w.refs.length > 3 && w.refs[0] === w.refs[w.refs.length - 1]
    const t = w.tags
    if (closed && (t.landuse === 'military' || t.military)) zones.push({ kind: 'military', id: w.id, name: t.name, detail: [t.landuse, t.military].filter(Boolean).join('/'), ring: ringLL(d, w.refs) })
    else if (closed && ['aerodrome', 'apron', 'terminal', 'hangar', 'helipad'].includes(t.aeroway)) zones.push({ kind: 'airport', id: w.id, name: t.name, detail: t.aeroway, ring: ringLL(d, w.refs) })
    else if (closed && t.landuse === 'commercial' && PORT_NAME.test(t.name ?? '')) zones.push({ kind: 'port', id: w.id, name: t.name, detail: 'recinto portuario (decisión del usuario: excluido)', ring: ringLL(d, w.refs) })
    else if (['runway', 'taxiway', 'stopway'].includes(t.aeroway)) lines.push({ id: w.id, kind: t.aeroway, line: ringLL(d, w.refs) })
  }
  for (const r of [...d.relations.values()].sort((a, b) => a.id - b.id)) {
    if (r.tags.type !== 'multipolygon') continue
    const kind = r.tags.landuse === 'military' || r.tags.military ? 'military' : r.tags.aeroway === 'aerodrome' ? 'airport' : null
    if (!kind) continue
    for (const ring of relRings(d, r)) zones.push({ kind, id: r.id, name: r.tags.name, detail: r.tags.aeroway ?? r.tags.landuse ?? 'multipolygon', ring: ringLL(d, ring) })
  }
  const zx: ZoneX[] = zones.map((z) => ({ ...z, box: ringBBox(z.ring, o.polygonBufferM), box0: ringBBox(z.ring) }))
  const lineBoxes = lines.map((l) => ringBBox(l.line, o.airportLineBufferM))

  const inZone = (p: LL, kind: Zone['kind'], buffer: number) => {
    for (const z of zx) {
      if (z.kind !== kind) continue
      if (!inBBox(p, buffer === 0 ? z.box0 : z.box)) continue
      if (pointInRing(p, z.ring) || (buffer > 0 && distToPolylineM(p, z.ring) <= buffer)) return true
    }
    return false
  }
  const nearAirportLine = (p: LL) => lines.some((l, i) => inBBox(p, lineBoxes[i]) && distToPolylineM(p, l.line) <= o.airportLineBufferM)
  const muniBox = ringBBox(muni[0])

  // ── Segmentos ──
  const M: Record<string, number> = { totalHighway: 0, outside: 0, notRunnableType: 0, area: 0, access: 0, footNo: 0, parkingOrDriveway: 0, military: 0, airport: 0, port: 0, border: 0, disconnected: 0 }
  const tagReasonKey: Record<WayReason, string> = { 'not-runnable-type': 'notRunnableType', area: 'area', access: 'access', 'foot-no': 'footNo', 'parking-or-driveway': 'parkingOrDriveway' }
  const byClassAfterTags: Record<string, number> = {}
  const removed: BuildResult['removed'] = []
  const survivors: { len: number; minBorder: number }[] = []
  let militaryExact = 0
  let missingSegments = 0
  type Run = { wayId: number; refs: number[]; cls: RoadClass; surface: number; lit: number; flags: number }
  const runs: Run[] = []

  for (const w of [...d.ways.values()].sort((a, b) => a.id - b.id)) {
    const v = judgeWay(w.tags)
    if (!v) continue
    let cur: Run | null = null
    const flush = () => { if (cur && cur.refs.length > 1) runs.push(cur); cur = null }
    for (let i = 0; i < w.refs.length - 1; i++) {
      const A = ll(d, w.refs[i]), B = ll(d, w.refs[i + 1])
      if (!A || !B) { missingSegments++; flush(); continue }
      const len = distM(A, B)
      M.totalHighway += len
      const pts = samples(A, B, o.sampleStepM)
      const drop = (reason: SegReason | null, key: string) => { M[key] += len; if (reason) removed.push({ reason, a: A, b: B }); flush() }
      // 1) fuera del municipio (Marruecos, mar…)
      if (!inBBox(A, muniBox) || pts.some((p) => !insideMuni(p))) { drop(null, 'outside'); continue }
      // 2) reglas por etiquetas
      if (!v.keep) { drop(null, tagReasonKey[v.reason]); continue }
      byClassAfterTags[v.cls] = (byClassAfterTags[v.cls] ?? 0) + len
      // 3) recintos militares y aeropuerto (por geometría, con o sin etiquetas de acceso)
      if (pts.some((p) => inZone(p, 'military', 0))) militaryExact += len
      if (pts.some((p) => inZone(p, 'military', o.polygonBufferM))) { drop('military', 'military'); continue }
      if (pts.some((p) => inZone(p, 'airport', o.polygonBufferM) || nearAirportLine(p))) { drop('airport', 'airport'); continue }
      if (PORT_ROAD.test(w.tags.name ?? '') || pts.some((p) => inZone(p, 'port', o.polygonBufferM))) { drop('port', 'port'); continue }
      // 4) margen fronterizo
      const minBorder = Math.min(...pts.map((p) => Math.min(...border.map((b) => distToPolylineM(p, b)))))
      survivors.push({ len, minBorder })
      if (minBorder < o.borderMarginM) { drop('border', 'border'); continue }
      if (!cur) cur = { wayId: w.id, refs: [w.refs[i]], cls: v.cls, surface: SURFACE_CODE[v.surface], lit: LIT_CODE[v.lit], flags: v.flags }
      cur.refs.push(w.refs[i + 1])
    }
    flush()
  }

  // ── Topología: se corta en cruces y extremos ──
  const use = new Map<number, number>()
  for (const r of runs) for (const id of r.refs) use.set(id, (use.get(id) ?? 0) + 1)
  type Edge = { from: number; to: number; pts: LL[]; lenM: number; run: Run }
  const edges: Edge[] = []
  for (const r of runs) {
    let start = 0
    for (let i = 1; i < r.refs.length; i++) {
      if (i === r.refs.length - 1 || (use.get(r.refs[i]) ?? 0) > 1) {
        const ids = r.refs.slice(start, i + 1)
        const pts = ringLL(d, ids)
        const lenM = lenOf(pts)
        if (lenM > 0) edges.push({ from: ids[0], to: ids[ids.length - 1], pts, lenM, run: r })
        start = i
      }
    }
  }

  // ── Conectividad: solo se conserva la componente mayor ──
  const par = new Map<number, number>()
  const find = (a: number): number => { let r = a; while ((par.get(r) ?? r) !== r) r = par.get(r)!; par.set(a, r); return r }
  for (const e of edges) { const a = find(e.from), b = find(e.to); if (a !== b) par.set(a, b) }
  const compLen = new Map<number, number>()
  for (const e of edges) compLen.set(find(e.from), (compLen.get(find(e.from)) ?? 0) + e.lenM)
  const main = [...compLen.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0]
  const kept = edges.filter((e) => find(e.from) === main)
  const lost = edges.filter((e) => find(e.from) !== main)
  M.disconnected = sum(lost.map((e) => e.lenM))
  const isolatedByComp = new Map<number, Edge[]>()
  for (const e of lost) { const k = find(e.from); isolatedByComp.set(k, [...(isolatedByComp.get(k) ?? []), e]) }
  const isolatedList = [...isolatedByComp.values()].map((es) => {
    const all = es.flatMap((e) => e.pts)
    return { km: sum(es.map((e) => e.lenM)) / 1000, edges: es.length, centre: [sum(all.map((p) => p[0])) / all.length, sum(all.map((p) => p[1])) / all.length] as LL }
  }).sort((a, b) => b.km - a.km)

  // ── Codificación ──
  const nodeIds = [...new Set(kept.flatMap((e) => [e.from, e.to]))].sort((a, b) => a - b)
  const idx = new Map(nodeIds.map((id, i) => [id, i]))
  const n: number[] = []
  for (const id of nodeIds) { const p = ll(d, id)!; n.push(toInt(p[0]), toInt(p[1])) }
  const e: number[] = [], w: number[] = [], gp: number[] = [], go: number[] = [0]
  kept.sort((a, b) => a.run.wayId - b.run.wayId || a.from - b.from || a.to - b.to)
  const finalByClass: Record<string, number> = {}, finalBySurface: Record<string, number> = {}, finalByLit: Record<string, number> = {}
  const clsName = Object.keys(CLASS_CODE), surfName = Object.keys(SURFACE_CODE), litName = Object.keys(LIT_CODE)
  for (const ed of kept) {
    e.push(idx.get(ed.from)!, idx.get(ed.to)!, Math.round(ed.lenM * 10), CLASS_CODE[ed.run.cls], ed.run.surface, ed.run.lit, ed.run.flags)
    w.push(ed.run.wayId)
    let pla = toInt(ed.pts[0][0]), plo = toInt(ed.pts[0][1])
    for (let k = 1; k < ed.pts.length - 1; k++) { const la = toInt(ed.pts[k][0]), lo = toInt(ed.pts[k][1]); gp.push(la - pla, lo - plo); pla = la; plo = lo }
    go.push(gp.length)
    finalByClass[ed.run.cls] = (finalByClass[ed.run.cls] ?? 0) + ed.lenM
    finalBySurface[surfName[ed.run.surface]] = (finalBySurface[surfName[ed.run.surface]] ?? 0) + ed.lenM
    finalByLit[litName[ed.run.lit]] = (finalByLit[litName[ed.run.lit]] ?? 0) + ed.lenM
  }
  const lengthKm = sum(kept.map((x) => x.lenM)) / 1000
  // Revisión: puerto de mercancías (polígono comercial con "puerto" en el nombre) y calles de dique/muelle. Solo se informa.
  const review: Stats['review'] = []
  const portZones = [...d.ways.values()].filter((x) => x.refs[0] === x.refs[x.refs.length - 1] && x.tags.landuse === 'commercial' && /puerto/i.test(x.tags.name ?? '') && !x.tags.aeroway)
  for (const z of portZones) {
    const ring = ringLL(d, z.refs), box = ringBBox(ring)
    const km = sum(kept.filter((e) => { const m = e.pts[Math.floor(e.pts.length / 2)]; return inBBox(m, box) && pointInRing(m, ring) }).map((e) => e.lenM)) / 1000
    review.push({ id: z.id, name: z.tags.name, what: 'Recinto portuario (landuse=commercial); OSM no indica acceso restringido', keptKm: km })
  }
  const pierNames = new Map<string, number>()
  for (const e of kept) { const nm = d.ways.get(e.run.wayId)?.tags.name; if (nm && /dique|espig[oó]n|muelle/i.test(nm)) pierNames.set(nm, (pierNames.get(nm) ?? 0) + e.lenM) }
  for (const [nm, m] of [...pierNames].sort()) review.push({ id: 0, name: nm, what: 'Vía de dique o muelle', keptKm: m / 1000 })
  const meta: GraphMeta = {
    schema: 1, area: 'Melilla', extractedAt: o.extractedAt,
    source: { name: 'OpenStreetMap', api: 'https://api.openstreetmap.org/api/0.6/map', bbox: o.bbox, cells: o.cells },
    license: {
      name: 'Open Database License (ODbL) 1.0', url: 'https://opendatacommons.org/licenses/odbl/1-0/', attribution: '© OpenStreetMap contributors',
      notice: 'Base de datos derivada de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL 1.0, https://www.openstreetmap.org/copyright). Si la modificas o la redistribuyes, debes mantener la atribución y compartirla bajo la misma licencia.',
    },
    rules: { version: RULES_VERSION, borderMarginM: o.borderMarginM, borderMarginStatus: 'confirmed', polygonBufferM: o.polygonBufferM, airportLineBufferM: o.airportLineBufferM, sampleStepM: o.sampleStepM },
    safety: 'unverified',
    units: { coords: `enteros de 1/${COORD_SCALE} de grado (lat, lon)`, length: 'decímetros' },
    counts: { nodes: nodeIds.length, edges: kept.length, lengthKm: Math.round(lengthKm * 10) / 10 },
    classes: clsName, surfaces: surfName, lit: litName,
  }
  const graph: GraphFile = { meta, n, e, w, g: { o: go, p: gp } }
  if (e.length !== kept.length * STRIDE) throw new Error('Codificación inconsistente')

  const margins = [0, 25, 50, 75, 100, 150, 200, 300]
  const stats: Stats = {
    m: M, byClassAfterTags, byClassFinal: finalByClass, bySurfaceFinal: finalBySurface, byLitFinal: finalByLit,
    borderSensitivity: margins.map((mg) => ({ marginM: mg, removedKm: sum(survivors.filter((s) => s.minBorder < mg).map((s) => s.len)) / 1000 })),
    bufferSensitivity: { exactKm: militaryExact / 1000, withBufferKm: M.military / 1000 },
    components: { kept: { km: lengthKm, edges: kept.length }, isolated: isolatedList },
    zones: zones.map((z) => ({ kind: z.kind, id: z.id, name: z.name, detail: z.detail, vertices: z.ring.length })),
    counts: { nodes: nodeIds.length, edges: kept.length, ways: new Set(kept.map((x) => x.run.wayId)).size },
    serviceKm: (finalByClass.service ?? 0) / 1000,
    missingSegments,
    review,
  }
  return {
    graph, stats, removed,
    isolated: lost.flatMap((x) => x.pts.slice(0, -1).map((p, i) => ({ a: p, b: x.pts[i + 1] }))),
    exclusions: { municipality: muni, border, zones, lines, params: { borderMarginM: o.borderMarginM, polygonBufferM: o.polygonBufferM, airportLineBufferM: o.airportLineBufferM } },
  }
}
