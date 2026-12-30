/**
 * Importación desde Apple Salud, sin servidor ni cuenta. Un Atajo de iOS lee Salud y copia un texto al portapapeles;
 * la app lo interpreta aquí. Formato (una línea por dato, campos separados por `|`):
 *   entreno|<tipo>|<inicio ISO 8601>|<duración>|<distancia>|<kcal>
 *   peso|<fecha ISO 8601>|<kg>
 * También se acepta JSON `{ workouts: [...], weights: [...] }`. Nada se inventa: lo que falta queda vacío.
 */
import type { Activity, BodyEntry } from '../../types'

export interface HealthWorkout { sport: string; ts: number; minutes: number; distanceKm?: number; kcal?: number; extId: string }
export interface HealthWeight { ts: number; kg: number; extId: string }
export interface HealthParse { workouts: HealthWorkout[]; weights: HealthWeight[]; ignored: number }

const MAX_LINES = 500
const MAX_MIN = 24 * 60

/** Número con unidad opcional: "5,2 km", "1 h 5 min" no se admite; "45 min", "3200 m", "0.5 h", "2700 s" */
export function parseQuantity(raw: unknown): { n: number; unit: string } | undefined {
  if (typeof raw === 'number') return Number.isFinite(raw) ? { n: raw, unit: '' } : undefined
  if (typeof raw !== 'string') return undefined
  const m = raw.trim().replace(/\s+/g, ' ').match(/^(-?\d+(?:[.,]\d+)?)\s*([a-zA-Záéíóúñ.]*)$/)
  if (!m) return undefined
  return { n: Number(m[1].replace(',', '.')), unit: m[2].toLowerCase().replace(/\.$/, '') }
}

export function toMinutes(raw: unknown): number | undefined {
  const q = parseQuantity(raw); if (!q || !(q.n > 0)) return undefined
  const u = q.unit
  const min = ['h', 'hr', 'hrs', 'hora', 'horas', 'hour', 'hours'].includes(u) ? q.n * 60
    : ['s', 'seg', 'sec', 'segundos', 'seconds'].includes(u) ? q.n / 60 : q.n
  return min > 0 && min <= MAX_MIN ? Math.round(min * 10) / 10 : undefined
}
export function toKm(raw: unknown): number | undefined {
  const q = parseQuantity(raw); if (!q || !(q.n > 0)) return undefined
  const km = ['m', 'metros', 'meters'].includes(q.unit) ? q.n / 1000 : ['mi', 'mile', 'miles', 'millas'].includes(q.unit) ? q.n * 1.609344 : q.n
  return km > 0 && km < 500 ? Math.round(km * 100) / 100 : undefined
}
export function toKg(raw: unknown): number | undefined {
  const q = parseQuantity(raw); if (!q) return undefined
  const kg = ['lb', 'lbs', 'libras'].includes(q.unit) ? q.n * 0.45359237 : q.n
  return kg >= 25 && kg <= 300 ? Math.round(kg * 10) / 10 : undefined
}
const toKcal = (raw: unknown) => { const q = parseQuantity(raw); return q && q.n > 0 && q.n < 20000 ? Math.round(q.n) : undefined }
const toTs = (raw: unknown): number | undefined => {
  if (typeof raw === 'number') return raw > 1e11 ? raw : raw * 1000
  if (typeof raw !== 'string') return undefined
  const t = Date.parse(raw.trim()); return Number.isFinite(t) ? t : undefined
}

/** Nombre de deporte en español a partir del tipo de Salud (en inglés o español). Si no se reconoce, se conserva tal cual */
export function sportName(type: string): string {
  const t = type.trim().toLowerCase()
  const rules: [RegExp, string][] = [
    [/kickbox/, 'Kickboxing'], [/box/, 'Boxeo'], [/martial|artes marc/, 'Artes marciales'], [/wrestl|lucha/, 'Wrestling'],
    [/run|correr|carrera|trot/, 'Correr'], [/walk|andar|caminar|camin|senderis|hik/, 'Andar'],
    [/cycl|bike|bici|ciclis/, 'Bici'], [/swim|nata/, 'Natación'],
    [/strength|fuerza|weight|pesas/, 'Fuerza'], [/hiit|interval|funcional|functional|cross/, 'Funcional'],
    [/yoga|pilates|flex|stretch|estir|cooldown|enfriam/, 'Movilidad'], [/row|remo/, 'Remo'], [/ellip|el[ií]ptica/, 'Elíptica'], [/stair|escalera/, 'Escaleras'],
  ]
  for (const [re, n] of rules) if (re.test(t)) return n
  return type.trim().slice(0, 40) || 'Entreno'
}

const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, '').trim()

function fromLines(text: string, out: HealthParse) {
  const lines = text.split(/\r?\n/).map(clean).filter(Boolean).slice(0, MAX_LINES)
  for (const line of lines) {
    const f = line.split('|').map((x) => x.trim())
    const kind = f[0].toLowerCase()
    if (/^(entreno|workout|entrenamiento)$/.test(kind)) {
      const ts = toTs(f[2]), minutes = toMinutes(f[3])
      if (!f[1] || ts === undefined || minutes === undefined) { out.ignored++; continue }
      const sport = sportName(f[1])
      out.workouts.push({ sport, ts, minutes, distanceKm: toKm(f[4]), kcal: toKcal(f[5]), extId: `health:${Math.round(ts / 1000)}:${sport}` })
    } else if (/^(peso|weight)$/.test(kind)) {
      const ts = toTs(f[1]), kg = toKg(f[2])
      if (ts === undefined || kg === undefined) { out.ignored++; continue }
      out.weights.push({ ts, kg, extId: `health-w:${new Date(ts).toISOString().slice(0, 10)}` })
    } else out.ignored++
  }
}

function fromJson(data: unknown, out: HealthParse) {
  const d = (data && typeof data === 'object' ? data : {}) as { workouts?: unknown; weights?: unknown }
  const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, MAX_LINES) : [])
  for (const w of list(d.workouts)) {
    const o = (w ?? {}) as Record<string, unknown>
    const ts = toTs(o.start ?? o.ts), minutes = toMinutes(o.minutes ?? o.duration), type = typeof o.type === 'string' ? o.type : typeof o.sport === 'string' ? o.sport : ''
    if (!type || ts === undefined || minutes === undefined) { out.ignored++; continue }
    const sport = sportName(type)
    out.workouts.push({ sport, ts, minutes, distanceKm: toKm(o.distance ?? o.km), kcal: toKcal(o.kcal ?? o.energy), extId: `health:${Math.round(ts / 1000)}:${sport}` })
  }
  for (const w of list(d.weights)) {
    const o = (w ?? {}) as Record<string, unknown>
    const ts = toTs(o.date ?? o.ts), kg = toKg(o.kg ?? o.weight)
    if (ts === undefined || kg === undefined) { out.ignored++; continue }
    out.weights.push({ ts, kg, extId: `health-w:${new Date(ts).toISOString().slice(0, 10)}` })
  }
}

export function parseHealthText(text: string, now = Date.now()): HealthParse {
  const out: HealthParse = { workouts: [], weights: [], ignored: 0 }
  const t = text.trim()
  if (t.startsWith('{')) { try { fromJson(JSON.parse(t), out) } catch { out.ignored++ } } else fromLines(t, out)
  // No se aceptan fechas futuras (más de un día) ni anteriores a 2000, y se eliminan duplicados dentro del propio texto
  const okTs = (ts: number) => ts <= now + 86400000 && ts >= Date.UTC(2000, 0, 1)
  const seen = new Set<string>()
  const keep = <T extends { ts: number; extId: string }>(a: T[]) => a.filter((x) => { if (!okTs(x.ts) || seen.has(x.extId)) { if (!seen.has(x.extId)) out.ignored++; return false } seen.add(x.extId); return true })
  out.workouts = keep(out.workouts).sort((a, b) => b.ts - a.ts)
  out.weights = keep(out.weights).sort((a, b) => b.ts - a.ts)
  return out
}

export interface HealthPlan { activities: Omit<Activity, 'id'>[]; bodies: BodyEntry[]; duplicates: number }

/** Qué se añadiría: lo ya importado antes (mismo `extId`) se omite. RPE neutro (5): el reloj no lo mide y no se inventa más */
export function planHealthImport(p: HealthParse, activities: Activity[], body: BodyEntry[]): HealthPlan {
  const have = new Set(activities.map((a) => a.extId).filter(Boolean))
  const haveW = new Set(body.map((b) => b.id))
  let duplicates = 0
  const acts: Omit<Activity, 'id'>[] = []
  for (const w of p.workouts) {
    if (have.has(w.extId)) { duplicates++; continue }
    acts.push({ ts: w.ts, sport: w.sport, minutes: Math.max(1, Math.round(w.minutes)), rpe: 5, kind: 'other', source: 'health', extId: w.extId, distanceKm: w.distanceKm, kcal: w.kcal, note: 'Importado de Apple Salud' })
  }
  const bodies: BodyEntry[] = []
  for (const w of p.weights) {
    const id = w.extId
    if (haveW.has(id)) { duplicates++; continue }
    bodies.push({ id, ts: w.ts, weight: w.kg })
  }
  return { activities: acts, bodies, duplicates }
}
