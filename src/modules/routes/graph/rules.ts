/**
 * Reglas de qué vías entran en el grafo y cómo se clasifican.
 * Una vía que pasa estas reglas NO es "segura" ni "verificada": solo es transitable según sus etiquetas de OpenStreetMap.
 */
export const RULES_VERSION = 1

export type RoadClass = 'pedestrian' | 'street' | 'main' | 'service' | 'track'
export const CLASS_CODE: Record<RoadClass, number> = { pedestrian: 0, street: 1, main: 2, service: 3, track: 4 }
export type Surface = 'paved' | 'unpaved' | 'unknown'
export const SURFACE_CODE: Record<Surface, number> = { paved: 0, unpaved: 1, unknown: 2 }
export type Lit = 'yes' | 'no' | 'unknown'
export const LIT_CODE: Record<Lit, number> = { yes: 0, no: 1, unknown: 2 }
/** Bits de `flags` en cada arista */
export const FLAG = { bridge: 1, tunnel: 2 } as const

export type WayReason = 'not-runnable-type' | 'area' | 'access' | 'foot-no' | 'parking-or-driveway'

const CLASS_OF: Record<string, RoadClass> = {
  footway: 'pedestrian', pedestrian: 'pedestrian', path: 'pedestrian', cycleway: 'pedestrian',
  residential: 'street', living_street: 'street', unclassified: 'street', tertiary: 'street', tertiary_link: 'street',
  secondary: 'main', secondary_link: 'main', primary: 'main', primary_link: 'main',
  service: 'service', track: 'track',
}
/** access que impide a un peatón usar la vía (conservador: se excluye aunque haya foot=yes) */
const RESTRICTED_ACCESS = new Set(['no', 'private', 'military', 'customers', 'delivery', 'permit', 'restricted', 'emergency', 'agricultural', 'forestry'])
/** Subtipos de service que se excluyen: aparcamientos, accesos a garajes y similares */
const EXCLUDED_SERVICE = new Set(['parking_aisle', 'driveway', 'drive-through', 'emergency_access'])

const PAVED = new Set(['asphalt', 'paved', 'concrete', 'concrete:plates', 'concrete:lanes', 'paving_stones', 'sett', 'cobblestone', 'cobblestone:flattened', 'bricks', 'brick', 'metal', 'wood', 'tartan', 'rubber'])
const UNPAVED = new Set(['unpaved', 'gravel', 'fine_gravel', 'dirt', 'ground', 'earth', 'sand', 'grass', 'compacted', 'mud', 'pebblestone', 'rock', 'dirt/sand'])

export const surfaceOf = (t: Record<string, string>): Surface => (PAVED.has(t.surface) ? 'paved' : UNPAVED.has(t.surface) ? 'unpaved' : 'unknown')
export const litOf = (t: Record<string, string>): Lit => (['yes', 'automatic', '24/7', 'sunset-sunrise'].includes(t.lit) ? 'yes' : t.lit === 'no' ? 'no' : 'unknown')

export type Verdict = { keep: true; cls: RoadClass; surface: Surface; lit: Lit; flags: number } | { keep: false; reason: WayReason }

/** Decide por etiquetas (sin geometría) si una vía entra y con qué clase. Devuelve undefined si no es una vía (`highway`). */
export function judgeWay(t: Record<string, string>): Verdict | undefined {
  const h = t.highway
  if (!h) return undefined
  const cls = CLASS_OF[h]
  if (!cls) return { keep: false, reason: 'not-runnable-type' }
  if (t.area === 'yes') return { keep: false, reason: 'area' }
  if (RESTRICTED_ACCESS.has(t.access)) return { keep: false, reason: 'access' }
  if (t.foot === 'no') return { keep: false, reason: 'foot-no' }
  if (h === 'service' && EXCLUDED_SERVICE.has(t.service)) return { keep: false, reason: 'parking-or-driveway' }
  const flags = (t.bridge && t.bridge !== 'no' ? FLAG.bridge : 0) | (t.tunnel && t.tunnel !== 'no' ? FLAG.tunnel : 0)
  return { keep: true, cls, surface: surfaceOf(t), lit: litOf(t), flags }
}
