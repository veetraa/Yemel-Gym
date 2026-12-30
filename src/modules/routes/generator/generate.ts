/**
 * Generador de rutas sobre el grafo local. Puro y determinista (misma semilla → mismo resultado).
 * Una ruta generada NO está verificada ni es "segura": solo cumple distancia y preferencias sobre datos de OSM.
 */
import { distM, type LL } from '../graph/geo.ts'
import { edgeCoords, STRIDE } from '../graph/codec.ts'
import { CLASS_CODE, LIT_CODE, SURFACE_CODE, nearestNode, type Network } from './network.ts'

export interface Prefs {
  /** penaliza tramos sin pavimento (y pistas) */
  preferPaved: boolean
  /** penaliza tramos que OSM marca como no iluminados (lo desconocido no se penaliza) */
  preferLit: boolean
  /** penaliza vías de servicio, pistas y vías principales; quita peso a las peatonales */
  avoidService: boolean
}
export const DEFAULT_PREFS: Prefs = { preferPaved: true, preferLit: false, avoidService: true }

export type RouteShape = 'loop' | 'out-and-back'
export interface GenOptions {
  start: LL
  targetKm: number
  shape?: RouteShape
  prefs?: Partial<Prefs>
  /** tolerancia sobre la distancia objetivo (0.08 = ±8 %) */
  tolerance?: number
  count?: number
  seed?: number
  /** el punto de salida debe estar a menos de estos metros de un nodo de la red */
  maxSnapM?: number
}

export interface RouteStats {
  km: number
  pavedPct: number
  unpavedPct: number
  surfaceUnknownPct: number
  litPct: number
  unlitPct: number
  litUnknownPct: number
  servicePct: number
  pedestrianPct: number
  mainPct: number
  /** % del recorrido que repite tramos ya recorridos (en un ida y vuelta es 50 % por definición: la vuelta) */
  repeatedPct: number
  turns: number
}
export interface Route {
  shape: RouteShape
  /** nodos visitados en orden */
  nodes: number[]
  /** aristas en orden, con el sentido recorrido */
  edges: { id: number; rev: boolean }[]
  distanceM: number
  coords: LL[]
  stats: RouteStats
  /** coste ponderado por km: menor = mejor encaje con las preferencias */
  score: number
  /** siempre 'unverified': validar sobre el terreno antes de considerarla segura */
  status: 'unverified'
  /** puntos de paso usados por el generador */
  via: number[]
}
export type GenResult = { ok: true; routes: Route[]; startNode: number; snappedM: number } | { ok: false; reason: 'start-too-far' | 'no-route'; snappedM?: number }

// ── utilidades ──
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const rad = (d: number) => (d * Math.PI) / 180
const offset = (p: LL, bearing: number, m: number): LL => [p[0] + (m * Math.cos(bearing)) / 111195, p[1] + (m * Math.sin(bearing)) / (111195 * Math.cos(rad(p[0])))]

class Heap {
  private k: number[] = []; private v: number[] = []
  get size() { return this.k.length }
  push(key: number, val: number) { const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val); while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p } k[i] = key; v[i] = val }
  pop(): [number, number] {
    const k = this.k, v = this.v, top: [number, number] = [k[0], v[0]], lk = k.pop()!, lv = v.pop()!
    if (k.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= k.length) break; if (c + 1 < k.length && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c } k[i] = lk; v[i] = lv }
    return top
  }
}

/** Multiplicador de coste de una arista según preferencias (1 = neutro). */
export function edgeFactor(net: Network, e: number, p: Prefs): number {
  let f = 1
  const c = net.cls[e]
  if (p.avoidService) { if (c === CLASS_CODE.service) f *= 1.7; else if (c === CLASS_CODE.track) f *= 1.8; else if (c === CLASS_CODE.main) f *= 1.35; else if (c === CLASS_CODE.pedestrian) f *= 0.92 }
  if (p.preferPaved && (net.surf[e] === SURFACE_CODE.unpaved || c === CLASS_CODE.track)) f *= 2
  if (p.preferLit && net.lit[e] === LIT_CODE.no) f *= 1.6
  return f
}

/** Camino de coste mínimo entre dos nodos; los tramos ya usados cuestan más para evitar repeticiones. */
function shortest(net: Network, a: number, b: number, factor: Float64Array, used: Uint8Array, repeatPenalty: number): { nodes: number[]; edges: { id: number; rev: boolean }[] } | undefined {
  const dist = new Float64Array(net.nodeCount).fill(Infinity), prevE = new Int32Array(net.nodeCount).fill(-1), prevN = new Int32Array(net.nodeCount).fill(-1)
  const h = new Heap(); dist[a] = 0; h.push(0, a)
  while (h.size) {
    const [d, u] = h.pop(); if (d > dist[u]) continue; if (u === b) break
    const adj = net.adj[u]
    for (let i = 0; i < adj.length; i += 2) {
      const e = adj[i], w = adj[i + 1]
      const nd = d + net.len[e] * factor[e] * (1 + repeatPenalty * used[e])
      if (nd < dist[w]) { dist[w] = nd; prevE[w] = e; prevN[w] = u; h.push(nd, w) }
    }
  }
  if (!isFinite(dist[b])) return undefined
  const nodes = [b], edges: { id: number; rev: boolean }[] = []
  for (let n = b; n !== a;) { const e = prevE[n], p = prevN[n]; edges.push({ id: e, rev: net.graph.e[e * STRIDE] !== p }); nodes.push(p); n = p }
  return { nodes: nodes.reverse(), edges: edges.reverse() }
}

function measure(net: Network, nodes: number[], edges: { id: number; rev: boolean }[], factor: Float64Array, via: number[], shape: RouteShape): Route {
  let m = 0, cost = 0
  const seen = new Map<number, number>()
  const by = { paved: 0, unpaved: 0, sUnk: 0, lit: 0, unlit: 0, lUnk: 0, service: 0, ped: 0, main: 0, rep: 0 }
  const coords: LL[] = []
  for (const { id, rev } of edges) {
    const l = net.len[id]; m += l; cost += l * factor[id]
    const s = net.surf[id], li = net.lit[id], c = net.cls[id]
    if (s === SURFACE_CODE.paved) by.paved += l; else if (s === SURFACE_CODE.unpaved) by.unpaved += l; else by.sUnk += l
    if (li === LIT_CODE.yes) by.lit += l; else if (li === LIT_CODE.no) by.unlit += l; else by.lUnk += l
    if (c === CLASS_CODE.service) by.service += l; else if (c === CLASS_CODE.pedestrian) by.ped += l; else if (c === CLASS_CODE.main) by.main += l
    if (seen.has(id)) by.rep += l; seen.set(id, 1)
    let pts = edgeCoords(net.graph, id); if (rev) pts = [...pts].reverse()
    for (let i = coords.length ? 1 : 0; i < pts.length; i++) coords.push(pts[i])
  }
  // giros: cambios de rumbo > 60° entre aristas consecutivas
  let turns = 0
  for (let i = 1; i < edges.length; i++) {
    const a = endBearing(net, edges[i - 1]), b = startBearing(net, edges[i])
    const d = Math.abs(((b - a + 540) % 360) - 180)
    if (d > 60 && d < 175) turns++
  }
  const pct = (x: number) => (m ? Math.round((x / m) * 1000) / 10 : 0)
  return {
    shape, nodes, edges, distanceM: m, coords, via, status: 'unverified', score: m ? cost / m : 0,
    stats: { km: Math.round(m / 10) / 100, pavedPct: pct(by.paved), unpavedPct: pct(by.unpaved), surfaceUnknownPct: pct(by.sUnk), litPct: pct(by.lit), unlitPct: pct(by.unlit), litUnknownPct: pct(by.lUnk), servicePct: pct(by.service), pedestrianPct: pct(by.ped), mainPct: pct(by.main), repeatedPct: pct(by.rep), turns },
  }
}
function bearing(a: LL, b: LL) { const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0])), x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1])); return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360 }
function endBearing(net: Network, e: { id: number; rev: boolean }) { let p = edgeCoords(net.graph, e.id); if (e.rev) p = [...p].reverse(); return bearing(p[p.length - 2], p[p.length - 1]) }
function startBearing(net: Network, e: { id: number; rev: boolean }) { let p = edgeCoords(net.graph, e.id); if (e.rev) p = [...p].reverse(); return bearing(p[0], p[1]) }

const edgeSet = (r: Route) => new Set(r.edges.map((x) => x.id))
function similarity(a: Route, b: Route) { const A = edgeSet(a), B = edgeSet(b); let both = 0; for (const x of A) if (B.has(x)) both++; return both / Math.min(A.size, B.size) }

export function generateRoutes(net: Network, o: GenOptions): GenResult {
  const prefs: Prefs = { ...DEFAULT_PREFS, ...o.prefs }
  const tol = o.tolerance ?? 0.08, want = o.count ?? 3, shape = o.shape ?? 'loop', target = o.targetKm * 1000
  const snap = nearestNode(net, o.start)
  if (snap.distM > (o.maxSnapM ?? 300)) return { ok: false, reason: 'start-too-far', snappedM: snap.distM }
  const factor = new Float64Array(net.edgeCount); for (let i = 0; i < net.edgeCount; i++) factor[i] = edgeFactor(net, i, prefs)
  const rand = rng(o.seed ?? 1), s = snap.node, startLL = net.ll[s]
  const found: Route[] = []

  if (shape === 'out-and-back') {
    // tramo de ida de ≈ target/2; se prueban varios rumbos y se vuelve por el mismo camino
    for (let k = 0; k < 24; k++) {
      const th = ((k + rand() * 0.5) / 24) * 2 * Math.PI
      let r = target / 2 / 1.25
      for (let it = 0; it < 5; it++) {
        const via = nearestNode(net, offset(startLL, th, r)).node
        if (via === s) break
        const leg = shortest(net, s, via, factor, new Uint8Array(net.edgeCount), 0); if (!leg) break
        const back = [...leg.edges].reverse().map((x) => ({ id: x.id, rev: !x.rev }))
        const nodes = [...leg.nodes, ...[...leg.nodes].reverse().slice(1)], edges = [...leg.edges, ...back]
        const rt = measure(net, nodes, edges, factor, [via], 'out-and-back')
        const err = (rt.distanceM - target) / target
        if (Math.abs(err) <= tol) { found.push(rt); break }
        r *= Math.max(0.6, Math.min(1.6, target / rt.distanceM))
      }
    }
  } else {
    for (let k = 0; k < 28; k++) {
      const th = ((k + rand() * 0.6) / 28) * 2 * Math.PI, spread = rad(55 + rand() * 25)
      let r = target / 3.9
      for (let it = 0; it < 6; it++) {
        const v1 = nearestNode(net, offset(startLL, th, r)).node, v2 = nearestNode(net, offset(startLL, th + spread, r * (0.9 + rand() * 0.2))).node
        if (v1 === s || v2 === s || v1 === v2) break
        const used = new Uint8Array(net.edgeCount)
        const legs = [[s, v1], [v1, v2], [v2, s]]
        const nodes: number[] = [s], edges: { id: number; rev: boolean }[] = []
        let ok = true
        for (const [a, b] of legs) {
          const leg = shortest(net, a, b, factor, used, 3); if (!leg) { ok = false; break }
          for (const e of leg.edges) used[e.id] = 1
          nodes.push(...leg.nodes.slice(1)); edges.push(...leg.edges)
        }
        if (!ok) break
        const rt = measure(net, nodes, edges, factor, [v1, v2], 'loop')
        const err = (rt.distanceM - target) / target
        if (Math.abs(err) <= tol && rt.stats.repeatedPct <= 25) { found.push(rt); break }
        r *= Math.max(0.6, Math.min(1.6, target / rt.distanceM))
      }
    }
  }
  if (!found.length) return { ok: false, reason: 'no-route', snappedM: snap.distM }
  // mejores primero (menos coste ponderado, menos repetición, menos giros) y sin rutas casi idénticas
  found.sort((a, b) => a.score + a.stats.repeatedPct / 400 + a.stats.turns / 400 - (b.score + b.stats.repeatedPct / 400 + b.stats.turns / 400))
  const picked: Route[] = []
  for (const r of found) if (picked.every((p) => similarity(p, r) < 0.6)) { picked.push(r); if (picked.length >= want) break }
  return { ok: true, routes: picked, startNode: s, snappedM: snap.distM }
}

export { distM }
