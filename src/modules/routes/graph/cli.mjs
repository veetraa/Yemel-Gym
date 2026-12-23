#!/usr/bin/env node
/**
 * Construye el grafo local de Melilla a partir de la API oficial de OpenStreetMap.
 *
 *   node src/modules/routes/graph/cli.mjs            usa la caché y descarga solo lo que falte
 *   node src/modules/routes/graph/cli.mjs --offline  falla si falta algo en la caché (reproducible)
 *   node src/modules/routes/graph/cli.mjs --margin=100   margen fronterizo en metros (confirmado: 100)
 *   node src/modules/routes/graph/cli.mjs --buffer=10    margen alrededor de recintos militares y aeropuerto (m)
 *   node src/modules/routes/graph/cli.mjs --dry          calcula e imprime sin escribir archivos
 *
 * Política de uso: la API es para uso ligero. Son 9 celdas de ~0,02°, con 2 s entre peticiones; la caché evita repetirlas.
 * Requiere Node 22.18+ (ejecuta TypeScript directamente). No tiene dependencias.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { DEFAULT_OPTIONS, buildGraph } from './build.ts'
import { emptyOsm, parseOsmXml } from './osm.ts'
import { renderExclusionSvg } from './svg.ts'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..', '..', '..')
const CACHE = join(HERE, '.cache')
const UA = 'yemel-gym-graph-build/1.0 (proyecto personal de código abierto; uso ligero y manual)'
const LONS = [-2.975, -2.955, -2.935, -2.915]
const LATS = [35.265, 35.285, 35.305, 35.325]
const BBOX = [LONS[0], LATS[0], LONS[3], LATS[3]]
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1]
const OFFLINE = process.argv.includes('--offline')
const margin = arg('margin') ? Number(arg('margin')) : DEFAULT_OPTIONS.borderMarginM
const buffer = arg('buffer') ? Number(arg('buffer')) : DEFAULT_OPTIONS.polygonBufferM
const DRY = process.argv.includes('--dry') // no escribe nada, solo imprime estadísticas
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const f4 = (x) => x.toFixed(4)

mkdirSync(CACHE, { recursive: true })
const manifestPath = join(CACHE, 'manifest.json')
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}
const saveManifest = () => writeFileSync(manifestPath, JSON.stringify(manifest, null, 1))

async function fetchCell(w, s, e, n, depth = 0) {
  const name = `cell_${f4(w)}_${f4(s)}_${f4(e)}_${f4(n)}.xml`
  const file = join(CACHE, name)
  if (existsSync(file)) return [name]
  if (OFFLINE) throw new Error(`Falta en la caché (modo --offline): ${name}`)
  const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${f4(w)},${f4(s)},${f4(e)},${f4(n)}`
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } })
    if (res.status === 400 && depth < 2) { // demasiados nodos: se divide la celda en 4
      const mx = (w + e) / 2, my = (s + n) / 2
      const parts = []
      for (const b of [[w, s, mx, my], [mx, s, e, my], [w, my, mx, n], [mx, my, e, n]]) parts.push(...(await fetchCell(...b, depth + 1)))
      return parts
    }
    if (res.ok) { writeFileSync(file, Buffer.from(await res.arrayBuffer())); manifest[name] = new Date().toISOString(); saveManifest(); console.log('descargada', name); await sleep(2000); return [name] }
    if (res.status < 500 && res.status !== 429) throw new Error(`HTTP ${res.status} en ${url}`)
    await sleep(5000 * attempt)
  }
  throw new Error(`No se pudo descargar ${url}`)
}

const files = []
for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) files.push(...(await fetchCell(LONS[i], LATS[j], LONS[i + 1], LATS[j + 1])))
const osm = emptyOsm()
for (const f of files.sort()) parseOsmXml(readFileSync(join(CACHE, f), 'utf8'), osm)
const dates = files.map((f) => manifest[f]).filter(Boolean).sort()
if (!dates.length) throw new Error('La caché no tiene manifest.json con las fechas de descarga')
const extractedAt = dates[0].slice(0, 10)
console.log(`OSM: ${osm.nodes.size} nodos, ${osm.ways.size} vías, ${osm.relations.size} relaciones. Extracción: ${extractedAt}`)

const result = buildGraph(osm, { ...DEFAULT_OPTIONS, borderMarginM: margin, polygonBufferM: buffer, extractedAt, bbox: BBOX, cells: files.length })
const out = (p, content) => { if (DRY) return; mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, content) }
const graphJson = JSON.stringify(result.graph)
out(join(ROOT, 'public/data/melilla/graph.json'), graphJson)
const r5 = (p) => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5]
const ex = result.exclusions
out(join(HERE, 'data/exclusions.json'), JSON.stringify({
  extractedAt, params: ex.params, municipality: ex.municipality.map((r) => r.map(r5)), border: ex.border.map((b) => b.map(r5)),
  zones: ex.zones.map((z) => ({ ...z, ring: z.ring.map(r5) })), lines: ex.lines.map((l) => ({ ...l, line: l.line.map(r5) })),
}))
out(join(HERE, 'report/exclusions.svg'), renderExclusionSvg(result))
const size = { graphJsonKB: Math.round(graphJson.length / 102.4) / 10, graphGzipKB: Math.round(gzipSync(graphJson).length / 102.4) / 10 }
out(join(HERE, 'report/stats.json'), JSON.stringify({ extractedAt, options: ex.params, size, ...result.stats }, null, 1))
out(join(ROOT, 'public/data/melilla/NOTICE.txt'), `${result.graph.meta.license.notice}\n\nExtraído de ${result.graph.meta.source.api} el ${extractedAt}.\nLicencia: ${result.graph.meta.license.name} — ${result.graph.meta.license.url}\n`)
console.log(JSON.stringify({ size, counts: result.graph.meta.counts, m: Object.fromEntries(Object.entries(result.stats.m).map(([k, v]) => [k, Math.round(v) / 1000])) }, null, 1))
