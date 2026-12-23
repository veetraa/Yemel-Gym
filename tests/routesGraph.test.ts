import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { DEFAULT_OPTIONS, buildGraph, type BuildOptions } from '../src/modules/routes/graph/build'
import { STRIDE, edgeCoords, edgeCount, type GraphFile } from '../src/modules/routes/graph/codec'
import { distM, distToPolylineM, pointInRing, samples, type LL } from '../src/modules/routes/graph/geo'
import { emptyOsm, parseOsmXml, assembleRings } from '../src/modules/routes/graph/osm'
import { CLASS_CODE, judgeWay } from '../src/modules/routes/graph/rules'

const ROOT = join(__dirname, '..')
const GRAPH_PATH = join(ROOT, 'public/data/melilla/graph.json')
const EXCL_PATH = join(ROOT, 'src/modules/routes/graph/data/exclusions.json')
const CACHE = join(ROOT, 'src/modules/routes/graph/.cache')

// ───────── Reglas por etiquetas ─────────
describe('reglas de inclusión por etiquetas', () => {
  const j = (t: Record<string, string>) => judgeWay(t)
  const why = (t: Record<string, string>) => { const v = j(t); return v && !v.keep ? v.reason : v?.keep ? 'keep' : 'none' }
  it('excluye access=no/private y otros accesos restringidos', () => {
    for (const a of ['no', 'private', 'military', 'customers', 'delivery', 'permit']) expect(why({ highway: 'residential', access: a })).toBe('access')
  })
  it('es conservador: access=no sigue excluido aunque haya foot=yes', () => {
    expect(why({ highway: 'footway', access: 'no', foot: 'yes' })).toBe('access')
  })
  it('excluye foot=no', () => expect(why({ highway: 'primary', foot: 'no' })).toBe('foot-no'))
  it('excluye aparcamientos y accesos a garajes pero conserva el resto de service', () => {
    expect(why({ highway: 'service', service: 'parking_aisle' })).toBe('parking-or-driveway')
    expect(why({ highway: 'service', service: 'driveway' })).toBe('parking-or-driveway')
    expect(why({ highway: 'service', service: 'alley' })).toBe('keep')
    expect(why({ highway: 'service' })).toBe('keep')
  })
  it('las vías de servicio se conservan clasificadas como "service" (penalizables)', () => {
    const v = j({ highway: 'service' })
    expect(v && v.keep && v.cls).toBe('service')
  })
  it('excluye escaleras, autovías, pasillos y áreas', () => {
    for (const h of ['steps', 'motorway', 'trunk', 'corridor', 'construction']) expect(why({ highway: h })).toBe('not-runnable-type')
    expect(why({ highway: 'pedestrian', area: 'yes' })).toBe('area')
  })
  it('clasifica tipo, superficie, iluminación y puentes/túneles', () => {
    expect(j({ highway: 'footway', surface: 'asphalt', lit: 'yes', bridge: 'yes' })).toMatchObject({ keep: true, cls: 'pedestrian', surface: 'paved', lit: 'yes', flags: 1 })
    expect(j({ highway: 'track', surface: 'ground', lit: 'no', tunnel: 'yes' })).toMatchObject({ cls: 'track', surface: 'unpaved', lit: 'no', flags: 2 })
    expect(j({ highway: 'residential' })).toMatchObject({ surface: 'unknown', lit: 'unknown' })
    expect(j({ name: 'sin highway' })).toBeUndefined()
  })
})

// ───────── Geometría ─────────
describe('geometría', () => {
  const sq: LL[] = [[0, 0], [0, 1], [1, 1], [1, 0]]
  it('punto en anillo', () => { expect(pointInRing([0.5, 0.5], sq)).toBe(true); expect(pointInRing([1.5, 0.5], sq)).toBe(false) })
  it('distancias en metros', () => {
    expect(distM([35.29, -2.94], [35.30, -2.94])).toBeCloseTo(1111, -1)
    expect(distToPolylineM([35.2905, -2.9395], [[35.29, -2.94], [35.30, -2.94]])).toBeCloseTo(distM([35.2905, -2.9395], [35.2905, -2.94]), 0)
  })
  it('samples incluye extremos y respeta el paso', () => {
    const s = samples([35.29, -2.94], [35.29, -2.93], 10)
    expect(s[0]).toEqual([35.29, -2.94]); expect(s.at(-1)).toEqual([35.29, -2.93])
    expect(distM(s[0], s[1])).toBeLessThanOrEqual(10.01)
  })
  it('assembleRings cierra anillos y detecta abiertos', () => {
    expect(assembleRings([[1, 2], [3, 2], [3, 1]]).rings).toEqual([[1, 2, 3, 1]])
    expect(assembleRings([[1, 2], [2, 3]]).open).toHaveLength(1)
  })
})

// ───────── Pipeline con datos sintéticos ─────────
// Cuadrícula: x = columna (lon), y = fila (lat), 1 unidad ≈ 91 m en lon y 111 m en lat. Los nodos se comparten por coordenada.
const LAT0 = 35.29, LON0 = -2.94, D = 0.001
let nid = 1, wid = 1000
const nodeXml: string[] = [], wayXml: string[] = []
const nodeAt = new Map<string, number>()
const node = (x: number, y: number) => {
  const key = `${x.toFixed(3)},${y.toFixed(3)}`
  let id = nodeAt.get(key)
  if (!id) { id = nid++; nodeAt.set(key, id); nodeXml.push(`<node id="${id}" lat="${LAT0 + y * D}" lon="${LON0 + x * D}"/>`) }
  return id
}
const tagsXml = (t: Record<string, string>) => Object.entries(t).map(([k, v]) => `<tag k="${k}" v="${v}"/>`).join('')
const way = (pts: [number, number][], tags: Record<string, string>) => { const id = wid++; wayXml.push(`<way id="${id}">${pts.map(([x, y]) => `<nd ref="${node(x, y)}"/>`).join('')}${tagsXml(tags)}</way>`); return id }
const row = (y: number, x0: number, x1: number, step = 1): [number, number][] => { const o: [number, number][] = []; for (let x = x0; x <= x1 + 1e-9; x += step) o.push([x, y]); return o }
const col = (x: number, y0: number, y1: number, step = 1): [number, number][] => { const o: [number, number][] = []; for (let y = y0; y <= y1 + 1e-9; y += step) o.push([x, y]); return o }

const MIL = { x0: -10, x1: -6, y0: -9, y1: -5 }
const AIR = { x0: -10, x1: -6, y0: 5, y1: 9 }
const PORT = { x0: 4, x1: 8, y0: -9, y1: -5 }
const box = (b: typeof MIL): [number, number][] => [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1], [b.x0, b.y0]]
const inBox = (p: LL, b: typeof MIL) => p[1] > LON0 + b.x0 * D && p[1] < LON0 + b.x1 * D && p[0] > LAT0 + b.y0 * D && p[0] < LAT0 + b.y1 * D

function fixture() {
  nid = 1; wid = 1000; nodeXml.length = 0; wayXml.length = 0; nodeAt.clear()
  // municipio: cuadrado x∈[-12,12], y∈[-12,12]; la frontera terrestre es el lado este (x=12)
  const sw = node(-12, -12), se = node(12, -12), ne = node(12, 12), nw = node(-12, 12)
  const seg = (a: number, b: number, t: Record<string, string>) => { const id = wid++; wayXml.push(`<way id="${id}"><nd ref="${a}"/><nd ref="${b}"/>${tagsXml(t)}</way>`); return id }
  const members = [seg(nw, sw, { natural: 'coastline' }), seg(sw, se, { natural: 'coastline' }), seg(nw, ne, { natural: 'coastline' }), seg(se, ne, { boundary: 'administrative', admin_level: '2', border_type: 'nation' })]
  const rel = `<relation id="1">${tagsXml({ boundary: 'administrative', admin_level: '8', name: 'Melilla' })}${members.map((w) => `<member type="way" ref="${w}" role="outer"/>`).join('')}</relation>`
  way(box(MIL), { landuse: 'military', name: 'Cuartel de prueba' })
  way(box(AIR), { aeroway: 'aerodrome' })
  way(box(PORT), { landuse: 'commercial', name: 'Puerto de Mercancias de Prueba' })
  const ids: Record<string, number> = {}
  // red principal que se cruza en (0,0)
  ids.main = way(row(0, -11, 9), { highway: 'residential', surface: 'asphalt', lit: 'yes' })
  ids.cross = way(col(0, -4, 4), { highway: 'residential' })
  ids.footway = way(row(1, -4, 2), { highway: 'footway', surface: 'paving_stones' })
  ids.service = way(row(-1, -4, 2), { highway: 'service' })
  // calles que atraviesan el recinto militar / el aeropuerto SIN etiquetas de acceso, conectadas con la red
  ids.inMilitary = way(row(-7, -9.5, 0, 0.5), { highway: 'residential' })
  way(col(0, -7, -4), { highway: 'residential' })
  ids.inAirport = way(row(7, -9.5, 0, 0.5), { highway: 'residential' })
  way(col(0, 4, 7), { highway: 'residential' })
  ids.inPort = way(row(-7, 0, 8.5, 0.5), { highway: 'service' }) // sale de la red y entra en el puerto
  ids.dike = way(col(5, -4, 0), { highway: 'service', name: 'Carretera del Dique Norte' })
  // calles que deben desaparecer por etiquetas (todas colgadas de la columna x=0 para que, si entraran, estarían conectadas)
  ids.private = way(row(2, -4, 0), { highway: 'residential', access: 'private' })
  ids.footNo = way(row(3, -4, 0), { highway: 'tertiary', foot: 'no' })
  ids.parking = way(row(-2, -4, 0), { highway: 'service', service: 'parking_aisle' })
  ids.driveway = way(row(-3, -4, 0), { highway: 'service', service: 'driveway' })
  ids.steps = way(row(4, -4, 0), { highway: 'steps' })
  // fuera del municipio (al otro lado de la frontera) y calles cerca de la frontera
  ids.outside = way(row(0, 12.5, 18), { highway: 'residential' })
  ids.farBorder = way(col(9, -4, 4), { highway: 'residential' }) // a ≈ 270 m de la frontera
  ids.connector = way([[9, 0], [10, 0], [11, 0], [11.6, 0]], { highway: 'residential' })
  ids.nearBorder = way(col(11.6, -4, 4), { highway: 'residential' }) // a ≈ 36 m de la frontera
  // isla desconectada
  ids.island = way(row(10, -3, 3), { highway: 'footway' })
  return { xml: `<osm>${nodeXml.join('')}${wayXml.join('')}${rel}</osm>`, ids }
}
const OPTS: BuildOptions = { ...DEFAULT_OPTIONS, extractedAt: '2026-01-01', bbox: [0, 0, 0, 0], cells: 1 }
const build = () => { const { xml, ids } = fixture(); const r = buildGraph(parseOsmXml(xml, emptyOsm()), OPTS); return { r, ids, ways: new Set(r.graph.w) } }

describe('pipeline de exclusiones (datos sintéticos)', () => {
  const { r, ids, ways } = build()
  it('conserva las calles normales, peatonales y de servicio', () => {
    for (const k of ['main', 'cross', 'footway', 'service', 'farBorder']) expect(ways.has(ids[k]), k).toBe(true)
  })
  it('excluye por etiquetas: access=private, foot=no, aparcamientos, garajes y escaleras', () => {
    for (const k of ['private', 'footNo', 'parking', 'driveway', 'steps']) expect(ways.has(ids[k]), k).toBe(false)
  })
  it('excluye por geometría los tramos dentro del recinto militar y del aeropuerto, aunque no tengan etiquetas de acceso', () => {
    expect(r.stats.m.military).toBeGreaterThan(0)
    expect(r.stats.m.airport).toBeGreaterThan(0)
    // las calles que los cruzan se conservan solo por fuera, y a más de 5 m del recinto
    for (const [way, zone] of [[ids.inMilitary, MIL], [ids.inAirport, AIR]] as const) {
      expect(ways.has(way)).toBe(true)
      for (let i = 0; i < r.graph.w.length; i++) if (r.graph.w[i] === way) for (const p of edgeCoords(r.graph, i)) {
        expect(inBox(p, zone), JSON.stringify(p)).toBe(false)
        expect(Math.min(...box(zone).map(([x, y]) => distM(p, [LAT0 + y * D, LON0 + x * D])))).toBeGreaterThan(5)
      }
    }
  })
  it('excluye el puerto (recinto y viales de dique) aunque OSM no lo marque como restringido', () => {
    expect(r.stats.m.port).toBeGreaterThan(0)
    expect(ways.has(ids.inPort)).toBe(true) // la parte exterior se conserva
    expect(ways.has(ids.dike)).toBe(false)
    for (let i = 0; i < r.graph.w.length; i++) if (r.graph.w[i] === ids.inPort) for (const p of edgeCoords(r.graph, i)) expect(inBox(p, PORT)).toBe(false)
  })
  it('excluye lo que queda fuera del municipio', () => {
    expect(ways.has(ids.outside)).toBe(false)
    expect(r.stats.m.outside).toBeGreaterThan(0)
  })
  it('aplica el margen fronterizo: quita la calle a 40 m y conserva la de 250 m', () => {
    expect(ways.has(ids.nearBorder)).toBe(false)
    expect(ways.has(ids.farBorder)).toBe(true)
    expect(r.stats.m.border).toBeGreaterThan(0)
  })
  it('sin margen fronterizo la calle cercana sí entra', () => {
    const { xml, ids: i2 } = fixture()
    const g = buildGraph(parseOsmXml(xml, emptyOsm()), { ...OPTS, borderMarginM: 0 })
    expect(new Set(g.graph.w).has(i2.nearBorder)).toBe(true)
  })
  it('descarta las zonas aisladas y las informa', () => {
    expect(ways.has(ids.island)).toBe(false)
    expect(r.stats.components.isolated.length).toBeGreaterThan(0)
    expect(r.stats.m.disconnected).toBeGreaterThan(0)
  })
  it('las vías de servicio quedan clasificadas como service', () => {
    const i = r.graph.w.indexOf(ids.service)
    expect(r.graph.e[i * STRIDE + 3]).toBe(CLASS_CODE.service)
  })
  it('el grafo resultante es una sola componente conexa', () => {
    expect(components(r.graph)).toBe(1)
  })
  it('la suma de etapas cuadra con la longitud total', () => {
    const m = r.stats.m
    let kept = 0; for (let i = 0; i < edgeCount(r.graph); i++) kept += r.graph.e[i * STRIDE + 2] / 10
    const sum = m.outside + m.notRunnableType + m.area + m.access + m.footNo + m.parkingOrDriveway + m.military + m.airport + m.port + m.border + m.disconnected + kept
    expect(Math.abs(sum - m.totalHighway)).toBeLessThan(Math.max(5, m.totalHighway * 0.001))
  })
  it('es determinista', () => {
    expect(JSON.stringify(build().r.graph)).toBe(JSON.stringify(r.graph))
  })
  it('no marca nada como verificado ni seguro', () => {
    expect(r.graph.meta.safety).toBe('unverified')
    expect(r.graph.meta.rules.borderMarginStatus).toBe('confirmed')
    expect(JSON.stringify(Object.keys(r.graph)).toLowerCase()).not.toMatch(/verif|safe/)
  })
})

function components(g: GraphFile): number {
  const n = g.n.length / 2
  const p = Array.from({ length: n }, (_, i) => i)
  const f = (a: number): number => (p[a] === a ? a : (p[a] = f(p[a])))
  for (let i = 0; i < edgeCount(g); i++) p[f(g.e[i * STRIDE])] = f(g.e[i * STRIDE + 1])
  return new Set(p.map((_, i) => f(i))).size
}

// ───────── El grafo real generado (public/data/melilla/graph.json) ─────────
const have = existsSync(GRAPH_PATH) && existsSync(EXCL_PATH)
describe.skipIf(!have)('grafo real de Melilla', () => {
  const raw = have ? readFileSync(GRAPH_PATH, 'utf8') : '{}'
  const g = JSON.parse(raw) as GraphFile
  const ex = (have ? JSON.parse(readFileSync(EXCL_PATH, 'utf8')) : {}) as { municipality: LL[][]; border: LL[][]; zones: { kind: string; ring: LL[] }[]; lines: { line: LL[] }[]; params: { borderMarginM: number; polygonBufferM: number; airportLineBufferM: number } }
  const pointsOf = () => Array.from({ length: edgeCount(g) }, (_, i) => edgeCoords(g, i))

  it('metadatos: licencia ODbL, atribución, fecha de extracción y estado no verificado', () => {
    expect(g.meta.license.name).toMatch(/ODbL/)
    expect(g.meta.license.attribution).toBe('© OpenStreetMap contributors')
    expect(g.meta.license.notice).toMatch(/OpenStreetMap/)
    expect(g.meta.extractedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(g.meta.source.api).toMatch(/api\.openstreetmap\.org/)
    expect(g.meta.safety).toBe('unverified')
    expect(g.meta.rules.borderMarginStatus).toBe('confirmed')
    expect(g.meta.rules.borderMarginM).toBe(100)
  })
  it('estructura coherente', () => {
    expect(g.e.length % STRIDE).toBe(0)
    expect(g.w.length).toBe(edgeCount(g))
    expect(g.g.o.length).toBe(edgeCount(g) + 1)
    expect(g.meta.counts.edges).toBe(edgeCount(g))
    expect(g.meta.counts.nodes).toBe(g.n.length / 2)
    for (let i = 0; i < edgeCount(g); i++) { expect(g.e[i * STRIDE]).toBeLessThan(g.meta.counts.nodes); expect(g.e[i * STRIDE + 1]).toBeLessThan(g.meta.counts.nodes) }
  })
  it('es una sola componente conexa y no hay nodos sueltos', () => {
    expect(components(g)).toBe(1)
    const used = new Set<number>(); for (let i = 0; i < edgeCount(g); i++) { used.add(g.e[i * STRIDE]); used.add(g.e[i * STRIDE + 1]) }
    expect(used.size).toBe(g.meta.counts.nodes)
  })
  it('longitud total plausible y vías de servicio conservadas y clasificadas', () => {
    expect(g.meta.counts.lengthKm).toBeGreaterThan(200)
    let service = 0, total = 0
    for (let i = 0; i < edgeCount(g); i++) { total += g.e[i * STRIDE + 2]; if (g.e[i * STRIDE + 3] === CLASS_CODE.service) service += g.e[i * STRIDE + 2] }
    expect(service / total).toBeGreaterThan(0.05)
    expect(service / total).toBeLessThan(0.4)
  })
  it('las longitudes guardadas coinciden con la geometría', () => {
    for (let i = 0; i < edgeCount(g); i += 37) {
      const pts = edgeCoords(g, i); let l = 0; for (let k = 0; k < pts.length - 1; k++) l += distM(pts[k], pts[k + 1])
      expect(Math.abs(l - g.e[i * STRIDE + 2] / 10)).toBeLessThan(Math.max(3, l * 0.03))
    }
  })
  it('todo el grafo está dentro del municipio de Melilla', () => {
    for (const pts of pointsOf()) for (const p of pts) expect(ex.municipality.some((r) => pointInRing(p, r)), JSON.stringify(p)).toBe(true)
  })
  it('ningún punto cae dentro de un recinto militar ni del aeropuerto', () => {
    const zones = ex.zones
    expect(zones.filter((z) => z.kind === 'military').length).toBeGreaterThanOrEqual(10)
    expect(zones.some((z) => z.kind === 'airport')).toBe(true)
    expect(zones.some((z) => z.kind === 'port' && /Puerto de Mercanc/i.test((z as { name?: string }).name ?? ''))).toBe(true)
    for (const pts of pointsOf()) for (const p of pts) for (const z of zones) expect(pointInRing(p, z.ring), `${z.kind} ${JSON.stringify(p)}`).toBe(false)
  })
  it('nada a menos del margen fronterizo (tolerancia 2 m por redondeo)', () => {
    const m = ex.params.borderMarginM
    for (const pts of pointsOf()) for (const p of pts) for (const b of ex.border) expect(distToPolylineM(p, b)).toBeGreaterThanOrEqual(m - 2)
  })
  it('nada pegado a pistas y calles de rodaje del aeropuerto', () => {
    const b = ex.params.airportLineBufferM
    for (const pts of pointsOf()) for (const p of pts) for (const l of ex.lines) expect(distToPolylineM(p, l.line)).toBeGreaterThanOrEqual(b - 2)
  })
  it('tamaño compacto: <500 KB sin comprimir y <150 KB comprimido', () => {
    expect(raw.length).toBeLessThan(500 * 1024)
    expect(gzipSync(raw).length).toBeLessThan(150 * 1024)
  })
  it('el fichero NOTICE de licencia existe', () => {
    expect(readFileSync(join(ROOT, 'public/data/melilla/NOTICE.txt'), 'utf8')).toMatch(/ODbL/)
  })
})

// ───────── Reproducibilidad y etiquetas (solo si la caché local está presente) ─────────
const haveCache = have && existsSync(join(CACHE, 'manifest.json'))
describe.skipIf(!haveCache)('con la caché local de OSM', () => {
  const load = () => {
    const osm = emptyOsm()
    for (const f of readdirSync(CACHE).filter((x) => x.endsWith('.xml')).sort()) parseOsmXml(readFileSync(join(CACHE, f), 'utf8'), osm)
    return osm
  }
  it('reconstruir produce exactamente el grafo publicado (reproducible)', () => {
    const g = JSON.parse(readFileSync(GRAPH_PATH, 'utf8')) as GraphFile
    const r = buildGraph(load(), { ...DEFAULT_OPTIONS, borderMarginM: g.meta.rules.borderMarginM, polygonBufferM: g.meta.rules.polygonBufferM, extractedAt: g.meta.extractedAt, bbox: g.meta.source.bbox, cells: g.meta.source.cells })
    expect(JSON.stringify(r.graph)).toBe(readFileSync(GRAPH_PATH, 'utf8'))
  })
  it('ninguna vía del grafo tiene etiquetas de acceso restringido, foot=no, aparcamiento o garaje', () => {
    const osm = load()
    const g = JSON.parse(readFileSync(GRAPH_PATH, 'utf8')) as GraphFile
    for (const id of new Set(g.w)) {
      const t = osm.ways.get(id)!.tags
      expect(judgeWay(t)?.keep, `way ${id}`).toBe(true)
      expect(['no', 'private', 'military']).not.toContain(t.access)
      expect(t.foot).not.toBe('no')
      expect(['parking_aisle', 'driveway']).not.toContain(t.service)
    }
  })
})
