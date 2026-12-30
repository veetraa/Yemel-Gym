import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { COORD_SCALE, STRIDE, type GraphFile } from '../src/modules/routes/graph/codec'
import { distM, type LL } from '../src/modules/routes/graph/geo'
import { CLASS_CODE, LIT_CODE, SURFACE_CODE } from '../src/modules/routes/graph/rules'
import { buildNetwork, nearestNode, type Network } from '../src/modules/routes/generator/network'
import { DEFAULT_PREFS, edgeFactor, generateRoutes, type Route } from '../src/modules/routes/generator/generate'

// ── Red mínima hecha a mano: dos caminos entre A y B (calle asfaltada iluminada vs. servicio sin pavimentar) ──
function tiny(): Network {
  const pts: LL[] = [[35.29, -2.94], [35.29, -2.938], [35.291, -2.939]] // A, B, M (punto medio del desvío)
  const n = pts.flatMap(([a, b]) => [Math.round(a * COORD_SCALE), Math.round(b * COORD_SCALE)])
  const len = (a: LL, b: LL) => Math.round(distM(a, b) * 10)
  // aristas: 0 A-B directa (servicio, sin pavimentar), 1 A-M (calle), 2 M-B (calle)
  const e = [
    0, 1, len(pts[0], pts[1]), CLASS_CODE.service, SURFACE_CODE.unpaved, LIT_CODE.no, 0,
    0, 2, len(pts[0], pts[2]), CLASS_CODE.street, SURFACE_CODE.paved, LIT_CODE.yes, 0,
    2, 1, len(pts[2], pts[1]), CLASS_CODE.street, SURFACE_CODE.paved, LIT_CODE.yes, 0,
  ]
  const g: GraphFile = { meta: {} as GraphFile['meta'], n, e, w: [1, 2, 3], g: { o: [0, 0, 0, 0], p: [] } }
  return buildNetwork(g)
}

describe('preferencias de coste', () => {
  const net = tiny()
  it('penaliza servicio, sin pavimentar y sin iluminar; premia lo peatonal', () => {
    expect(edgeFactor(net, 0, { preferPaved: false, preferLit: false, avoidService: false })).toBe(1)
    expect(edgeFactor(net, 0, { preferPaved: true, preferLit: false, avoidService: true })).toBeGreaterThan(3)
    expect(edgeFactor(net, 0, { preferPaved: false, preferLit: true, avoidService: false })).toBeGreaterThan(1)
    expect(edgeFactor(net, 1, DEFAULT_PREFS)).toBe(1)
  })
  it('lo desconocido no se penaliza (no se inventa que sea malo)', () => {
    const n2 = tiny(); n2.surf[1] = SURFACE_CODE.unknown; n2.lit[1] = LIT_CODE.unknown
    expect(edgeFactor(n2, 1, { preferPaved: true, preferLit: true, avoidService: true })).toBe(1)
  })
  it('el nodo más cercano se localiza y mide la distancia', () => {
    const r = nearestNode(net, [35.2901, -2.9399]); expect(r.node).toBe(0); expect(r.distM).toBeLessThan(20)
  })
})

// ── Con el grafo real ──
const GRAPH = join(__dirname, '..', 'public/data/melilla/graph.json')
const have = existsSync(GRAPH)
describe.skipIf(!have)('generador con el grafo de Melilla', () => {
  const net = buildNetwork(JSON.parse(have ? readFileSync(GRAPH, 'utf8') : '{}'))
  const START: LL = [35.2923, -2.9381]
  const run = (o: Partial<Parameters<typeof generateRoutes>[1]> = {}) => generateRoutes(net, { start: START, targetKm: 5, seed: 7, ...o })
  const okRoutes = (o = {}) => { const r = run(o); expect(r.ok).toBe(true); return r.ok ? r.routes : [] }

  it.each([1, 3, 5, 8])('circuito de %s km dentro de la tolerancia (±8 %)', (km) => {
    const rs = okRoutes({ targetKm: km })
    expect(rs.length).toBeGreaterThan(0)
    for (const r of rs) expect(Math.abs(r.distanceM - km * 1000) / (km * 1000)).toBeLessThanOrEqual(0.08)
  })
  it('es determinista con la misma semilla y varía con otra', () => {
    const a = okRoutes(), b = okRoutes(), c = okRoutes({ seed: 99 })
    expect(JSON.stringify(a.map((r) => r.edges))).toBe(JSON.stringify(b.map((r) => r.edges)))
    expect(JSON.stringify(a.map((r) => r.edges))).not.toBe(JSON.stringify(c.map((r) => r.edges)))
  })
  const contiguous = (r: Route) => {
    const E = net.graph.e
    for (let i = 0; i < r.edges.length; i++) {
      const { id, rev } = r.edges[i], from = E[id * STRIDE + (rev ? 1 : 0)], to = E[id * STRIDE + (rev ? 0 : 1)]
      expect(from).toBe(r.nodes[i]); expect(to).toBe(r.nodes[i + 1])
    }
  }
  it('los circuitos salen y vuelven al punto de partida, son continuos y repiten poco', () => {
    for (const r of okRoutes({ targetKm: 5 })) {
      expect(r.nodes[0]).toBe(r.nodes.at(-1)); contiguous(r)
      expect(r.stats.repeatedPct).toBeLessThanOrEqual(25)
      expect(r.coords.length).toBeGreaterThan(10)
    }
  })
  it('ida y vuelta: vuelve por el mismo camino, ≈50 % repetido', () => {
    for (const r of okRoutes({ shape: 'out-and-back', targetKm: 3 })) {
      expect(r.shape).toBe('out-and-back'); expect(r.nodes[0]).toBe(r.nodes.at(-1)); contiguous(r)
      expect(r.stats.repeatedPct).toBeGreaterThan(45); expect(r.stats.repeatedPct).toBeLessThan(55)
    }
  })
  it('solo usa aristas del grafo (ya filtrado: sin militar, aeropuerto, puerto ni frontera)', () => {
    for (const r of okRoutes()) for (const e of r.edges) { expect(e.id).toBeGreaterThanOrEqual(0); expect(e.id).toBeLessThan(net.edgeCount) }
  })
  it('las estadísticas suman 100 % por categoría', () => {
    for (const r of okRoutes()) {
      const s = r.stats
      expect(s.pavedPct + s.unpavedPct + s.surfaceUnknownPct).toBeGreaterThan(99.5); expect(s.pavedPct + s.unpavedPct + s.surfaceUnknownPct).toBeLessThan(100.6)
      expect(s.litPct + s.unlitPct + s.litUnknownPct).toBeGreaterThan(99.5); expect(s.litPct + s.unlitPct + s.litUnknownPct).toBeLessThan(100.6)
    }
  })
  it('ninguna ruta se marca como verificada o segura', () => {
    for (const r of okRoutes()) { expect(r.status).toBe('unverified'); expect(Object.keys(r).join(',')).not.toMatch(/verif|safe/i) }
  })
  it('evitar servicio reduce su proporción en conjunto', () => {
    const share = (avoidService: boolean) => { let m = 0, s = 0; for (const seed of [1, 2, 3, 4, 5, 6]) for (const r of okRoutes({ seed, prefs: { avoidService, preferPaved: false } })) { m += r.stats.km; s += (r.stats.servicePct / 100) * r.stats.km } return s / m }
    expect(share(true)).toBeLessThanOrEqual(share(false))
  })
  it('rechaza una salida lejos de la red (mar o Marruecos)', () => {
    const r = generateRoutes(net, { start: [35.31, -2.90], targetKm: 3 })
    expect(r.ok).toBe(false); if (!r.ok) expect(r.reason).toBe('start-too-far')
  })
  it('tarda poco (<1,5 s por circuito de 8 km)', () => {
    const t = performance.now(); run({ targetKm: 8 }); expect(performance.now() - t).toBeLessThan(1500)
  })
})
