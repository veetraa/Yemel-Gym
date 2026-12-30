/** Red navegable construida a partir del grafo compacto: adyacencia, coordenadas y atributos por arista. */
import { edgeCoords, edgeCount, nodeLL, STRIDE, type GraphFile } from '../graph/codec.ts'
import { distM, type LL } from '../graph/geo.ts'
import { CLASS_CODE, LIT_CODE, SURFACE_CODE } from '../graph/rules.ts'

export interface Network {
  graph: GraphFile
  nodeCount: number
  edgeCount: number
  /** coordenadas de nodos [lat, lon] */
  ll: LL[]
  /** metros de cada arista */
  len: Float64Array
  cls: Uint8Array
  surf: Uint8Array
  lit: Uint8Array
  /** adyacencia: por nodo, lista de [arista, nodoVecino] aplanada */
  adj: Int32Array[]
}

export function buildNetwork(graph: GraphFile): Network {
  const nodeCount = graph.n.length / 2, m = edgeCount(graph)
  const ll: LL[] = Array.from({ length: nodeCount }, (_, i) => nodeLL(graph, i))
  const len = new Float64Array(m), cls = new Uint8Array(m), surf = new Uint8Array(m), lit = new Uint8Array(m)
  const tmp: number[][] = Array.from({ length: nodeCount }, () => [])
  for (let i = 0; i < m; i++) {
    const a = graph.e[i * STRIDE], b = graph.e[i * STRIDE + 1]
    len[i] = graph.e[i * STRIDE + 2] / 10; cls[i] = graph.e[i * STRIDE + 3]; surf[i] = graph.e[i * STRIDE + 4]; lit[i] = graph.e[i * STRIDE + 5]
    tmp[a].push(i, b); if (a !== b) tmp[b].push(i, a)
  }
  return { graph, nodeCount, edgeCount: m, ll, len, cls, surf, lit, adj: tmp.map((x) => Int32Array.from(x)) }
}

/** Nodo más cercano a un punto (búsqueda lineal: 5.000 nodos). Devuelve también la distancia en metros. */
export function nearestNode(net: Network, p: LL): { node: number; distM: number } {
  let best = -1, bd = Infinity
  for (let i = 0; i < net.nodeCount; i++) { const d = distM(p, net.ll[i]); if (d < bd) { bd = d; best = i } }
  return { node: best, distM: bd }
}

export { CLASS_CODE, SURFACE_CODE, LIT_CODE, edgeCoords }
