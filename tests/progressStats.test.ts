import { describe, expect, it } from 'vitest'
import { bestWeekStreak, monthGrid, trophiesOf, weekStreak, weekStart, weekTotals, workoutsOf, type Workout } from '../src/shared/services/progressStats'

const D = 86400000
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()
const W = (ts: number, sport = 'Correr', minutes = 30, distanceKm?: number): Workout => ({ ts, sport, minutes, distanceKm })
const NOW = at(2026, 12, 30) // miércoles

describe('semanas', () => {
  it('la semana empieza el lunes', () => { expect(new Date(weekStart(at(2026, 12, 30))).getDay()).toBe(1); expect(weekStart(at(2026, 12, 27))).toBe(weekStart(at(2026, 12, 21))) })
  it('racha: cuenta semanas seguidas y la semana en curso vacía no la rompe', () => {
    const ws = [W(at(2026, 12, 22)), W(at(2026, 12, 15)), W(at(2026, 12, 8))]
    expect(weekStreak(ws, NOW)).toBe(3)
  })
  it('un hueco de una semana la rompe', () => {
    expect(weekStreak([W(at(2026, 12, 29)), W(at(2026, 12, 8))], NOW)).toBe(1)
    expect(weekStreak([W(at(2026, 12, 8))], NOW)).toBe(0)
  })
  it('mejor racha histórica', () => { expect(bestWeekStreak([W(at(2026, 1, 5)), W(at(2026, 1, 12)), W(at(2026, 1, 19)), W(at(2026, 3, 2))])).toBe(3) })
  it('totales de la semana actual', () => { expect(weekTotals([W(at(2026, 12, 28), 'x', 40), W(at(2026, 12, 30), 'x', 20), W(at(2026, 12, 20))], NOW)).toEqual({ count: 2, minutes: 60 }) })
})

describe('entrenos y trofeos', () => {
  it('la recuperación activa no cuenta; las sesiones de gimnasio sí', () => {
    const w = workoutsOf([{ endedAt: 5, startedAt: 5 - 45 * 60000 }], [{ ts: 1, sport: 'Movilidad', minutes: 10, kind: 'recovery' }, { ts: 2, sport: 'Correr', minutes: 30, kind: 'other', distanceKm: 5 }])
    expect(w.map((x) => x.sport)).toEqual(['Gimnasio', 'Correr']); expect(w[0].minutes).toBe(45)
  })
  it('no hay trofeos sin datos', () => { expect(trophiesOf([], NOW).filter((t) => t.earned)).toEqual([]) })
  it('se ganan solo con lo registrado', () => {
    const ws = Array.from({ length: 10 }, (_, i) => W(at(2026, 12, 29) - i * 7 * D, 'Correr', 30, i === 0 ? 5.2 : 3))
    const earned = trophiesOf(ws, NOW).filter((t) => t.earned).map((t) => t.id)
    expect(earned).toEqual(expect.arrayContaining(['w1', 'w10', 's4', 's8', 'r5'])); expect(earned).not.toContain('r10'); expect(earned).not.toContain('w25'); expect(earned).not.toContain('s12')
  })
  it('los 5 km no se ganan caminando', () => { expect(trophiesOf([W(NOW, 'Andar', 60, 6)], NOW).find((t) => t.id === 'r5')!.earned).toBe(false) })
})

describe('calendario del mes', () => {
  it('diciembre 2026 empieza en martes y marca los días con entreno', () => {
    const g = monthGrid(2026, 11, [W(at(2026, 12, 3)), W(at(2026, 12, 28))])
    expect(g.length).toBe(1 + 31); expect(g[0]).toBeNull(); expect(g[1]).toEqual({ day: 1, done: false })
    expect(g.filter((c) => c?.done).map((c) => c!.day)).toEqual([3, 28])
  })
})
