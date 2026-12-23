import type { LL } from './geo.ts'

export interface OsmWay { id: number; refs: number[]; tags: Record<string, string> }
export interface OsmMember { type: 'node' | 'way' | 'relation'; ref: number; role: string }
export interface OsmRelation { id: number; tags: Record<string, string>; members: OsmMember[] }
export interface OsmData { nodes: Map<number, LL>; ways: Map<number, OsmWay>; relations: Map<number, OsmRelation> }

export const emptyOsm = (): OsmData => ({ nodes: new Map(), ways: new Map(), relations: new Map() })

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const decode = (s: string) => (s.includes('&') ? s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-z]+);/g, (m, e: string) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m)) : s)
const attrs = (s: string) => { const o: Record<string, string> = {}; for (const m of s.matchAll(/([\w:.-]+)="([^"]*)"/g)) o[m[1]] = decode(m[2]); return o }

/** Lee un documento OSM XML 0.6 (el que devuelve la API /map) y lo añade a `into`. Sin dependencias. */
export function parseOsmXml(xml: string, into: OsmData = emptyOsm()): OsmData {
  let way: OsmWay | null = null
  let rel: OsmRelation | null = null
  for (const m of xml.matchAll(/<(\/?)(node|way|relation|nd|tag|member)\b([^>]*?)(\/?)>/g)) {
    const [, close, name, rest] = m
    if (close) { if (name === 'way' && way) { into.ways.set(way.id, way); way = null } else if (name === 'relation' && rel) { into.relations.set(rel.id, rel); rel = null } continue }
    const a = attrs(rest)
    if (name === 'node') { if (a.lat !== undefined && a.lon !== undefined) into.nodes.set(Number(a.id), [Number(a.lat), Number(a.lon)]) }
    else if (name === 'way') { way = { id: Number(a.id), refs: [], tags: {} }; if (m[4]) { into.ways.set(way.id, way); way = null } }
    else if (name === 'relation') { rel = { id: Number(a.id), tags: {}, members: [] }; if (m[4]) { into.relations.set(rel.id, rel); rel = null } }
    else if (name === 'nd') way?.refs.push(Number(a.ref))
    else if (name === 'member') rel?.members.push({ type: a.type as OsmMember['type'], ref: Number(a.ref), role: a.role ?? '' })
    else if (name === 'tag') { const t = way?.tags ?? rel?.tags; if (t) t[a.k] = a.v }
  }
  return into
}

/** Encadena segmentos (listas de ids de nodo) en anillos cerrados. Devuelve los anillos y los segmentos que no cerraron. */
export function assembleRings(segs: number[][]): { rings: number[][]; open: number[][] } {
  const pool = segs.filter((s) => s.length > 1).map((s) => s.slice())
  const rings: number[][] = []
  const open: number[][] = []
  while (pool.length) {
    let ring = pool.shift()!
    for (let progress = true; progress && ring[0] !== ring[ring.length - 1];) {
      progress = false
      for (let i = 0; i < pool.length; i++) {
        const s = pool[i], end = ring[ring.length - 1], start = ring[0]
        if (s[0] === end) ring = ring.concat(s.slice(1))
        else if (s[s.length - 1] === end) ring = ring.concat(s.slice().reverse().slice(1))
        else if (s[s.length - 1] === start) ring = s.slice(0, -1).concat(ring)
        else if (s[0] === start) ring = s.slice().reverse().slice(0, -1).concat(ring)
        else continue
        pool.splice(i, 1); progress = true; break
      }
    }
    ;(ring[0] === ring[ring.length - 1] ? rings : open).push(ring)
  }
  return { rings, open }
}
