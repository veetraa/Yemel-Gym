import type { BuildResult } from './build.ts'
import { edgeCoords, edgeCount } from './codec.ts'
import type { LL } from './geo.ts'
import { ringBBox } from './geo.ts'

const COLOR = { pedestrian: '#ffffff', street: '#9fb3c8', main: '#c9d3de', service: '#ff6a1f', track: '#b08a5a' } as const
const ZC: Record<string, string> = { military: '#ff4d5e', airport: '#5bb8ff', port: '#ff8fc2' }
const CLS = ['pedestrian', 'street', 'main', 'service', 'track'] as const

/** Mapa SVG de lo conservado y lo excluido (frontera, recintos militares, aeropuerto…). Solo para revisión humana. */
export function renderExclusionSvg(r: BuildResult, width = 1500): string {
  const box = ringBBox(r.exclusions.municipality[0], 150)
  const lat0 = (box.minLat + box.maxLat) / 2, k = Math.cos((lat0 * Math.PI) / 180)
  const wDeg = (box.maxLon - box.minLon) * k, hDeg = box.maxLat - box.minLat
  const s = width / wDeg, height = Math.round(hDeg * s)
  const mPerPx = (wDeg * 111320) / width // metros por píxel
  const X = (p: LL) => ((p[1] - box.minLon) * k * s).toFixed(1)
  const Y = (p: LL) => ((box.maxLat - p[0]) * s).toFixed(1)
  const path = (pts: LL[], close = false) => 'M' + pts.map((p) => `${X(p)} ${Y(p)}`).join('L') + (close ? 'Z' : '')
  const out: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height + 190}" width="${width}" height="${height + 190}" font-family="-apple-system,Helvetica,Arial,sans-serif">`, `<rect width="100%" height="100%" fill="#0a0e13"/>`]
  for (const ring of r.exclusions.municipality) out.push(`<path d="${path(ring, true)}" fill="#121923" stroke="#5b6b7d" stroke-width="2"/>`)
  const bandPx = (2 * r.exclusions.params.borderMarginM) / mPerPx
  for (const b of r.exclusions.border) out.push(`<path d="${path(b)}" fill="none" stroke="#f5c451" stroke-opacity=".22" stroke-width="${bandPx.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`)
  for (const z of r.exclusions.zones) out.push(`<path d="${path(z.ring, true)}" fill="${ZC[z.kind]}" fill-opacity=".30" stroke="${ZC[z.kind]}" stroke-width="1.5"/>`)
  for (const l of r.exclusions.lines) out.push(`<path d="${path(l.line)}" fill="none" stroke="#5bb8ff" stroke-width="2.5" stroke-opacity=".8"/>`)
  for (const b of r.exclusions.border) out.push(`<path d="${path(b)}" fill="none" stroke="#f5c451" stroke-width="2.5" stroke-dasharray="7 4"/>`)
  const rem: Record<string, string[]> = { military: [], airport: [], port: [], border: [] }
  for (const x of r.removed) rem[x.reason]?.push(`M${X(x.a)} ${Y(x.a)}L${X(x.b)} ${Y(x.b)}`)
  const remColor: Record<string, string> = { ...ZC, border: '#f5c451' }
  for (const [k2, v] of Object.entries(rem)) if (v.length) out.push(`<path d="${v.join('')}" fill="none" stroke="${remColor[k2]}" stroke-width="2.6" stroke-linecap="round"/>`)
  const iso = r.isolated.map((x) => `M${X(x.a)} ${Y(x.a)}L${X(x.b)} ${Y(x.b)}`)
  if (iso.length) out.push(`<path d="${iso.join('')}" fill="none" stroke="#d17bff" stroke-width="2.4"/>`)
  const g = r.graph
  for (let c = 0; c < 5; c++) {
    const d: string[] = []
    for (let i = 0; i < edgeCount(g); i++) if (g.e[i * 7 + 3] === c) d.push(path(edgeCoords(g, i)))
    if (d.length) out.push(`<path d="${d.join('')}" fill="none" stroke="${COLOR[CLS[c]]}" stroke-width="${c === 0 ? 1.8 : 1.3}" stroke-opacity=".92" stroke-linecap="round" stroke-linejoin="round"/>`)
  }
  const ly = height + 30
  const items: [string, string, string][] = [
    ['line', '#ffffff', 'Peatonal (en el grafo)'], ['line', '#9fb3c8', 'Calle'], ['line', '#c9d3de', 'Vía principal'], ['line', '#ff6a1f', 'Servicio (penalizable)'], ['line', '#b08a5a', 'Pista'],
    ['rect', '#ff4d5e', 'Recinto militar / tramos quitados'], ['rect', '#5bb8ff', 'Aeropuerto / tramos quitados'], ['rect', '#ff8fc2', 'Puerto de mercancías / dique (excluido)'], ['rect', '#f5c451', `Margen fronterizo ${r.exclusions.params.borderMarginM} m (confirmado)`], ['line', '#d17bff', 'Aislado (fuera de la red principal)'],
  ]
  items.forEach(([t, c, label], i) => {
    const x = 30 + (i % 3) * 480, y = ly + Math.floor(i / 3) * 34
    out.push(t === 'line' ? `<rect x="${x}" y="${y - 5}" width="30" height="5" rx="2" fill="${c}"/>` : `<rect x="${x}" y="${y - 12}" width="30" height="14" rx="3" fill="${c}" fill-opacity=".5" stroke="${c}"/>`, `<text x="${x + 42}" y="${y}" fill="#e8edf3" font-size="18">${label}</text>`)
  })
  out.push(`<text x="30" y="${height + 180}" fill="#7d8b9a" font-size="14">© OpenStreetMap contributors (ODbL 1.0). Revisión visual; ningún tramo está verificado como seguro.</text>`, '</svg>')
  return out.join('\n')
}
