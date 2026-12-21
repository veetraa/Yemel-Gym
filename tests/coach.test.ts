import { describe, expect, it } from 'vitest'
import { PHASES, formatMark, markForPoints, parseMark, pointsFor } from '../src/modules/coach/data/police'
import { compliance, daysClean, lapse, startSobriety, streakOf } from '../src/modules/coach/services/habitService'
import { phaseProgress, summarize, weeksToExam } from '../src/modules/coach/services/policeService'
import { recommend } from '../src/shared/services/safetyService'
import type { PoliceMark } from '../src/modules/coach/types'

const mk = (test: PoliceMark['test'], value: number, approx = false): PoliceMark => ({ id: test + value, ts: 1, test, value, approx })

describe('baremo oficial Policía Nacional (BOE-A-2025-16610, hombres)', () => {
  it('agilidad: 11,7 s elimina y 8,2 s da 10', () => {
    expect(pointsFor('agility', 11.7)).toBe(0)
    expect(pointsFor('agility', 11.6)).toBe(1)
    expect(pointsFor('agility', 10.5)).toBe(5)
    expect(pointsFor('agility', 10.2)).toBe(5)
    expect(pointsFor('agility', 10.1)).toBe(6)
    expect(pointsFor('agility', 8.9)).toBe(8)
    expect(pointsFor('agility', 8.2)).toBe(10)
  })
  it('dominadas: 0-4 elimina; 5=1; 8-9=4; 10-11=5; 17+=10', () => {
    expect([0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 30].map((n) => pointsFor('pullups', n))).toEqual([0, 0, 1, 2, 3, 4, 4, 5, 5, 6, 6, 7, 8, 9, 10, 10])
  })
  it('1.000 m: 3:49 elimina; 3:48=1; 3:24=5; 2:54=10', () => {
    expect(pointsFor('run1000', 229)).toBe(0)
    expect(pointsFor('run1000', 228)).toBe(1)
    expect(pointsFor('run1000', 204)).toBe(5)
    expect(pointsFor('run1000', 205)).toBe(4)
    expect(pointsFor('run1000', 175)).toBe(9)
    expect(pointsFor('run1000', 174)).toBe(10)
  })
  it('formato y lectura de marcas', () => {
    expect(formatMark('run1000', 225)).toBe('3:45')
    expect(parseMark('run1000', '3:45')).toBe(225)
    expect(parseMark('agility', '10,8')).toBe(10.8)
    expect(parseMark('pullups', '7')).toBe(7)
    expect(parseMark('pullups', 'abc')).toBeUndefined()
    expect(formatMark('agility', markForPoints('agility', 5))).toBe('10,5 s')
  })
})

describe('resumen del programa', () => {
  const st = { phase: 1, targetPoints: 6 }
  it('con 4 dominadas aproximadas elimina y no calcula media', () => {
    const s = summarize([mk('pullups', 4, true)], st)
    expect(s.eliminatedBy).toEqual(['pullups'])
    expect(s.average).toBeUndefined()
    expect(s.alerts.join(' ')).toMatch(/aproximada/)
    expect(s.tests.find((t) => t.test === 'pullups')!.gap).toBe('Faltan 8 dominadas')
  })
  it('media oficial con las tres pruebas y aprobado con ≥5 sin ceros', () => {
    const s = summarize([mk('agility', 10.5), mk('pullups', 10), mk('run1000', 204)], st)
    expect(s.average).toBe(5)
    expect(s.passing).toBe(true)
    const f = summarize([mk('agility', 8.2), mk('pullups', 4), mk('run1000', 174)], st)
    expect(f.average).toBeCloseTo(20 / 3)
    expect(f.passing).toBe(false)
  })
  it('semanas y fecha de examen solo si se introducen', () => {
    expect(weeksToExam(st)).toBeUndefined()
    expect(phaseProgress({ ...st, startDate: '2026-01-05' }, new Date('2026-02-02T10:00:00')).week).toBe(4)
    expect(PHASES).toHaveLength(5)
  })
})

describe('seguridad', () => {
  it('una señal de alarma médica detiene el entrenamiento', () => {
    const r = recommend({ id: 'x', symptoms: ['chest'], energy: 5, sleepHours: 8 }, 'good')
    expect(r.level).toBe('stop'); expect(r.medical).toBe(true); expect(r.volume).toBe(0)
  })
  it('poco sueño y estrés: reduce, nunca recomienda estimulantes ni fallo', () => {
    const r = recommend({ id: 'x', sleepHours: 4.5, energy: 2, stress: 5, fatigue: 4 }, 'low')
    expect(r.level).toBe('recover')
    expect(r.text).toMatch(/no compenses/i)
    expect(recommend(undefined, 'unknown').level).toBe('unknown')
    expect(recommend({ id: 'x', sleepHours: 8, energy: 5 }, 'good').text).toMatch(/sin|no busques el fallo/i)
  })
})

describe('hábitos', () => {
  it('racha sin consumo y recaída', () => {
    const now = Date.now()
    const s = startSobriety(now - 10 * 86400000)
    expect(daysClean(s, now)).toBe(10)
    const l = lapse(s, now)
    expect(daysClean(l, now)).toBe(0); expect(l.best).toBe(10); expect(l.lapses).toHaveLength(1)
  })
  it('cumplimiento semanal sin sesiones dobles', () => {
    expect(compliance(3, 3, 2).message).toMatch(/cumplida/)
    expect(compliance(3, 0, 1).message).toMatch(/No las dobles/)
    expect(compliance(3, 1, 4).message).toMatch(/sin dobles/)
  })
  it('racha de días consecutivos', () => {
    const key = (d: Date) => d.toISOString().slice(0, 10)
    const now = new Date('2026-03-10T12:00:00Z')
    const ok = (k: string) => ['2026-03-10', '2026-03-09', '2026-03-08'].includes(k)
    expect(streakOf(ok, key, now)).toBe(3)
  })
})
