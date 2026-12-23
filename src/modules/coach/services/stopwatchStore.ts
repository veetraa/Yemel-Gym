/**
 * Almacén de cronómetros independientes (uno por clave: 'free', 'run1000', 'agility'…).
 * Cada uno guarda su propio estado en localStorage. El tiempo se calcula con marcas de tiempo
 * (no con contadores), así que sigue siendo exacto con la pantalla bloqueada o al cambiar de pantalla.
 */
export interface SWState { startedAt?: number; base: number; laps: number[] }
type Storage_ = Pick<Storage, 'getItem' | 'setItem'>

export const PREFIX = 'yemel-stopwatch:'
const LEGACY = 'yemel-stopwatch'
const EMPTY: SWState = { base: 0, laps: [] }

export const elapsedMs = (s: SWState, now: number) => s.base + (s.startedAt !== undefined ? Math.max(0, now - s.startedAt) : 0)

function parse(raw: string | null): SWState {
  if (!raw) return EMPTY
  try {
    const o = JSON.parse(raw) as Partial<SWState>
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
    return { startedAt: num(o.startedAt), base: Math.max(0, num(o.base) ?? 0), laps: Array.isArray(o.laps) ? o.laps.filter((x) => typeof x === 'number') : [] }
  } catch { return EMPTY }
}

export function createStopwatchStore(storage: Storage_, now: () => number = Date.now) {
  const cache = new Map<string, SWState>()
  const listeners = new Set<() => void>()
  const read = (key: string): SWState => {
    let raw = storage.getItem(PREFIX + key)
    // Migración: el cronómetro antiguo (único) pasa a ser el libre
    if (raw === null && key === 'free') raw = storage.getItem(LEGACY)
    return parse(raw)
  }
  const get = (key: string): SWState => {
    let s = cache.get(key)
    if (!s) { s = read(key); cache.set(key, s) }
    return s
  }
  const set = (key: string, s: SWState) => {
    cache.set(key, s)
    try { storage.setItem(PREFIX + key, JSON.stringify(s)) } catch { /* sin espacio */ }
    listeners.forEach((l) => l())
  }
  return {
    get,
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } },
    start(key: string) { const s = get(key); if (s.startedAt === undefined) set(key, { ...s, startedAt: now() }) },
    stop(key: string) { const s = get(key); if (s.startedAt !== undefined) set(key, { ...s, base: s.base + (now() - s.startedAt), startedAt: undefined }) },
    lap(key: string) { const s = get(key); if (s.startedAt !== undefined) set(key, { ...s, laps: [...s.laps, elapsedMs(s, now())] }) },
    reset(key: string) { set(key, EMPTY) },
  }
}

export type StopwatchStore = ReturnType<typeof createStopwatchStore>
