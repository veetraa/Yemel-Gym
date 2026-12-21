/** Evaluación de marcas frente al baremo oficial: puntos, media, qué falta y prioridad. */
import { PHASES, TESTS, formatMark, markForPoints, pointsFor, testById } from '../data/police'
import type { PoliceMark, PoliceState, PoliceTest } from '../types'

/** Mejor marca por prueba (la que más puntos da). */
export function bestMarks(marks: PoliceMark[]): Partial<Record<PoliceTest, PoliceMark>> {
  const out: Partial<Record<PoliceTest, PoliceMark>> = {}
  for (const m of marks) {
    const cur = out[m.test]
    if (!cur || pointsFor(m.test, m.value) > pointsFor(m.test, cur.value) || (pointsFor(m.test, m.value) === pointsFor(m.test, cur.value) && better(m.test, m.value, cur.value))) out[m.test] = m
  }
  return out
}
const better = (t: PoliceTest, a: number, b: number) => (testById(t).lowerIsBetter ? a < b : a > b)

/** Última marca por prueba (estado actual). */
export function latestMarks(marks: PoliceMark[]): Partial<Record<PoliceTest, PoliceMark>> {
  const out: Partial<Record<PoliceTest, PoliceMark>> = {}
  for (const m of [...marks].sort((a, b) => a.ts - b.ts)) out[m.test] = m
  return out
}

export interface TestStatus {
  test: PoliceTest
  mark?: PoliceMark
  points?: number
  eliminated: boolean
  /** Siguiente punto: marca necesaria */
  nextPoints?: number
  nextMark?: string
  /** Marca que da la puntuación objetivo y lo que falta */
  targetMark: string
  gap?: string
  /** 0-1 hacia la puntuación objetivo */
  pct: number
}

export function gapText(test: PoliceTest, current: number, target: number): string {
  const d = testById(test).lowerIsBetter ? current - target : target - current
  if (d <= 0) return 'Conseguido'
  if (test === 'pullups') return `Faltan ${Math.ceil(d)} dominada${Math.ceil(d) === 1 ? '' : 's'}`
  if (test === 'run1000') return `Faltan ${Math.ceil(d)} s`
  return `Faltan ${(Math.round(d * 10) / 10).toString().replace('.', ',')} s`
}

export function testStatus(test: PoliceTest, mark: PoliceMark | undefined, targetPoints: number): TestStatus {
  const target = markForPoints(test, targetPoints)
  if (!mark) return { test, eliminated: false, targetMark: formatMark(test, target), pct: 0 }
  const points = pointsFor(test, mark.value)
  const next = points < 10 ? points + 1 : undefined
  return {
    test, mark, points, eliminated: points === 0,
    nextPoints: next, nextMark: next ? formatMark(test, markForPoints(test, next)) : undefined,
    targetMark: formatMark(test, target), gap: gapText(test, mark.value, target),
    pct: Math.min(1, points / Math.max(1, targetPoints)),
  }
}

export interface PoliceSummary {
  tests: TestStatus[]
  measured: number
  /** Media oficial (solo con las tres pruebas medidas) */
  average?: number
  passing?: boolean
  eliminatedBy: PoliceTest[]
  /** Prueba con mejor relación esfuerzo/punto: la de menos puntos entre las medidas */
  priority?: PoliceTest
  alerts: string[]
}

export function summarize(marks: PoliceMark[], state: PoliceState): PoliceSummary {
  const latest = latestMarks(marks)
  const tests = TESTS.map((t) => testStatus(t.id, latest[t.id], state.targetPoints))
  const measured = tests.filter((t) => t.mark).length
  const eliminatedBy = tests.filter((t) => t.eliminated).map((t) => t.test)
  const average = measured === 3 ? tests.reduce((a, t) => a + (t.points ?? 0), 0) / 3 : undefined
  const passing = average === undefined ? undefined : eliminatedBy.length === 0 && average >= 5
  const sorted = tests.filter((t) => t.mark).sort((a, b) => (a.points ?? 0) - (b.points ?? 0))
  const alerts: string[] = []
  for (const t of tests) if (t.eliminated) alerts.push(`${testById(t.test).name}: ${formatMark(t.test, t.mark!.value)} da 0 puntos y elimina (${testById(t.test).eliminates}).`)
  for (const t of tests) if (t.mark?.approx) alerts.push(`${testById(t.test).name}: es una marca aproximada. Mídela en un simulacro con las reglas oficiales.`)
  for (const t of TESTS) if (!latest[t.id]) alerts.push(`${t.name}: sin medir todavía.`)
  return { tests, measured, average, passing, eliminatedBy, priority: sorted[0]?.test, alerts }
}

/** Semanas transcurridas desde el inicio del programa. */
export function weeksSince(startDate: string | undefined, now = new Date()): number {
  if (!startDate) return 0
  const d = new Date(`${startDate}T00:00:00`)
  return Math.max(0, Math.floor((now.getTime() - d.getTime()) / (7 * 86400000)))
}

/** Fase sugerida por semanas de programa; el criterio de paso lo confirma el usuario. */
export function phaseProgress(state: PoliceState, now = new Date()) {
  const phase = PHASES.find((p) => p.n === state.phase) ?? PHASES[0]
  const week = weeksSince(state.startDate, now)
  const before = PHASES.filter((p) => p.n < phase.n).reduce((a, p) => a + p.weeks[0], 0)
  const inPhase = Math.max(0, week - before)
  return { phase, week, inPhase, minReached: inPhase >= phase.weeks[0], maxExceeded: inPhase > phase.weeks[1] }
}

/** Semanas hasta el examen, solo si el usuario ha introducido la fecha. */
export function weeksToExam(state: PoliceState, now = new Date()): number | undefined {
  if (!state.examDate) return undefined
  const d = new Date(`${state.examDate}T00:00:00`)
  return Math.max(0, Math.ceil((d.getTime() - now.getTime()) / (7 * 86400000)))
}
