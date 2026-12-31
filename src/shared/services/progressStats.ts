/** Entrenos, rachas semanales, trofeos y calendario del mes, calculados solo con lo registrado. Puro. */
import type { Activity } from '../../types'

const DAY = 86400000
/** inicio (lunes 00:00 local) de la semana de `ts` */
export function weekStart(ts: number): number {
  const d = new Date(ts); d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}
export const dayKey = (ts: number) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export interface Workout { ts: number; sport: string; minutes: number; distanceKm?: number }
/** Todo lo que cuenta como entreno: sesiones de gimnasio y actividades (la recuperación activa no cuenta) */
export function workoutsOf(sessions: { endedAt: number; startedAt?: number; dayName?: string }[], activities: Pick<Activity, 'ts' | 'sport' | 'minutes' | 'kind' | 'distanceKm'>[]): Workout[] {
  const g = sessions.map((s) => ({ ts: s.endedAt, sport: 'Gimnasio', minutes: s.startedAt ? Math.round((s.endedAt - s.startedAt) / 60000) : 0 }))
  const a = activities.filter((x) => x.kind !== 'recovery').map((x) => ({ ts: x.ts, sport: x.sport, minutes: x.minutes, distanceKm: x.distanceKm }))
  return [...g, ...a].sort((x, y) => y.ts - x.ts)
}

/** Semanas seguidas con al menos un entreno. La semana en curso sin entrenos todavía no rompe la racha. */
export function weekStreak(ws: Workout[], now = Date.now()): number {
  const weeks = new Set(ws.map((w) => weekStart(w.ts)))
  let cur = weekStart(now), n = 0
  if (!weeks.has(cur)) cur = weekStart(cur - DAY)
  while (weeks.has(cur)) { n++; cur = weekStart(cur - DAY) }
  return n
}
export function bestWeekStreak(ws: Workout[]): number {
  const weeks = [...new Set(ws.map((w) => weekStart(w.ts)))].sort((a, b) => a - b)
  let best = 0, run = 0, prev = 0
  for (const w of weeks) { run = prev && weekStart(prev + 8 * DAY) === w ? run + 1 : 1; best = Math.max(best, run); prev = w }
  return best
}
export function weekTotals(ws: Workout[], now = Date.now()) {
  const s = weekStart(now), mine = ws.filter((w) => w.ts >= s && w.ts < s + 7 * DAY)
  return { count: mine.length, minutes: mine.reduce((a, w) => a + w.minutes, 0) }
}

export interface Trophy { id: string; title: string; how: string; earned: boolean }
export function trophiesOf(ws: Workout[], now = Date.now()): Trophy[] {
  const n = ws.length, best = Math.max(bestWeekStreak(ws), weekStreak(ws, now))
  const far = Math.max(0, ...ws.filter((w) => w.sport === 'Correr').map((w) => w.distanceKm ?? 0))
  const T = (id: string, title: string, how: string, earned: boolean): Trophy => ({ id, title, how, earned })
  return [
    T('w1', 'Primer entreno', 'Registra tu primer entreno', n >= 1),
    T('w10', '10 entrenos', 'Llega a 10 entrenos', n >= 10),
    T('w25', '25 entrenos', 'Llega a 25 entrenos', n >= 25),
    T('w50', '50 entrenos', 'Llega a 50 entrenos', n >= 50),
    T('w100', '100 entrenos', 'Llega a 100 entrenos', n >= 100),
    T('s4', '4 semanas seguidas', 'Entrena 4 semanas seguidas', best >= 4),
    T('s8', '8 semanas seguidas', 'Entrena 8 semanas seguidas', best >= 8),
    T('s12', '12 semanas seguidas', 'Entrena 12 semanas seguidas', best >= 12),
    T('r5', 'Tus primeros 5 km', 'Corre 5 km de una vez', far >= 5),
    T('r10', 'Tus primeros 10 km', 'Corre 10 km de una vez', far >= 10),
  ]
}

/** Cuadrícula del mes (lunes primero): null = hueco; número = día; `done` si hubo entreno ese día */
export function monthGrid(year: number, month: number, ws: Workout[]): ({ day: number; done: boolean } | null)[] {
  const days = new Set(ws.map((w) => dayKey(w.ts)))
  const first = new Date(year, month, 1), count = new Date(year, month + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const cells: ({ day: number; done: boolean } | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= count; d++) cells.push({ day: d, done: days.has(dayKey(new Date(year, month, d).getTime())) })
  return cells
}
