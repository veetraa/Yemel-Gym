/**
 * Proveedor propio de COACH: programa Policía Nacional (marcas, fase), rachas sin consumo y agua.
 * Todo local (IndexedDB, almacén kv) y dentro de la copia de seguridad.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { registerBackup } from '../../shared/lib/backupRegistry'
import { dbGet, dbPut } from '../../shared/lib/db'
import { dateKey, uid } from '../../shared/lib/utils'
import { lapse, startSobriety } from './services/habitService'
import { applyQueued, mergeCoachImport } from './services/backupService'
import type { CoachData, HabitDay, PoliceMark, PoliceState, SobrietyState, Substance } from './types'

export const DEFAULT_COACH: CoachData = {
  police: { phase: 1, targetPoints: 6 },
  marks: [],
  sobriety: {},
  habits: [],
  waterGoalMl: 2500,
  program: 'both',
}

/** Marcas previas que el propio usuario declaró (aproximadas, no medidas). Se cargan una sola vez. */
const SEED_MARKS = (): PoliceMark[] => [{ id: 'seed-pullups', ts: Date.now(), test: 'pullups', value: 4, approx: true, note: 'Marca previa aproximada declarada por ti' }]

interface CoachStore extends CoachData {
  ready: boolean
  updatePolice: (p: Partial<PoliceState>) => void
  addMark: (m: Omit<PoliceMark, 'id' | 'ts'> & { ts?: number }) => void
  deleteMark: (id: string) => void
  startClean: (s: Substance, daysAgo?: number) => void
  relapse: (s: Substance) => void
  resetClean: (s: Substance) => void
  addWater: (ml: number, id?: string) => void
  setWaterGoal: (ml: number) => void
  setProgram: (p: CoachData['program']) => void
  setHealthNotes: (t: string) => void
}

const Ctx = createContext<CoachStore>(null as unknown as CoachStore)
export const useCoach = () => useContext(Ctx)
const KEY = 'coach'

export function CoachProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<CoachData>(DEFAULT_COACH)
  const [ready, setReady] = useState(false)
  const loaded = useRef(false)
  /** Cambios pedidos antes de terminar de cargar: se aplican sobre lo guardado, nunca sobre los valores por defecto */
  const pending = useRef<((d: CoachData) => CoachData)[]>([])

  useEffect(() => {
    void dbGet<CoachData>('kv', KEY).then((d) => {
      const base = d ? { ...DEFAULT_COACH, ...d, police: { ...DEFAULT_COACH.police, ...d.police } } : { ...DEFAULT_COACH, marks: SEED_MARKS() }
      loaded.current = true
      const final = applyQueued(base, pending.current); pending.current = []
      setData(final)
      if (!d || final !== base) void dbPut('kv', KEY, final)
      setReady(true)
    })
  }, [])

  const commit = useCallback((fn: (d: CoachData) => CoachData) => {
    if (!loaded.current) { pending.current.push(fn); return }
    setData((cur) => { const n = fn(cur); void dbPut('kv', KEY, n); return n })
  }, [])

  const updatePolice = useCallback((p: Partial<PoliceState>) => commit((d) => ({ ...d, police: { ...d.police, ...p } })), [commit])
  const addMark = useCallback((m: Omit<PoliceMark, 'id' | 'ts'> & { ts?: number }) => commit((d) => ({ ...d, marks: [...d.marks, { ...m, id: uid(), ts: m.ts ?? Date.now() }] })), [commit])
  const deleteMark = useCallback((id: string) => commit((d) => ({ ...d, marks: d.marks.filter((x) => x.id !== id) })), [commit])
  const startClean = useCallback((s: Substance, daysAgo = 0) => commit((d) => ({ ...d, sobriety: { ...d.sobriety, [s]: startSobriety(Date.now() - Math.max(0, daysAgo) * 86400000) } })), [commit])
  const relapse = useCallback((s: Substance) => commit((d) => ({ ...d, sobriety: { ...d.sobriety, [s]: lapse(d.sobriety[s] ?? startSobriety()) } })), [commit])
  const resetClean = useCallback((s: Substance) => commit((d) => { const { [s]: _x, ...rest } = d.sobriety; void _x; return { ...d, sobriety: rest as Record<string, SobrietyState> } }), [commit])
  const addWater = useCallback((ml: number, id = dateKey()) => commit((d) => {
    const cur = d.habits.find((h) => h.id === id)
    const next: HabitDay = { id, waterMl: Math.max(0, (cur?.waterMl ?? 0) + ml) }
    return { ...d, habits: [...d.habits.filter((h) => h.id !== id), next] }
  }), [commit])
  const setWaterGoal = useCallback((ml: number) => commit((d) => ({ ...d, waterGoalMl: ml })), [commit])
  const setProgram = useCallback((program: CoachData['program']) => commit((d) => ({ ...d, program })), [commit])

  const setHealthNotes = useCallback((t: string) => commit((d) => ({ ...d, healthNotes: t || undefined })), [commit])

  useEffect(() => registerBackup({
    key: 'coach',
    export: () => data,
    import: (inc, mode) => commit((cur) => mergeCoachImport(cur, inc, mode, DEFAULT_COACH)),
    reset: async () => { setData(DEFAULT_COACH); await dbPut('kv', KEY, DEFAULT_COACH) },
  }), [data, commit])

  const value = useMemo(() => ({ ...data, ready, updatePolice, addMark, deleteMark, startClean, relapse, resetClean, addWater, setWaterGoal, setProgram, setHealthNotes }),
    [data, ready, updatePolice, addMark, deleteMark, startClean, relapse, resetClean, addWater, setWaterGoal, setProgram, setHealthNotes])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
