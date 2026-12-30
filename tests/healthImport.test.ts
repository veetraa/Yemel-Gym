import { describe, expect, it } from 'vitest'
import { parseHealthText, planHealthImport, sportName, toKg, toKm, toMinutes } from '../src/shared/services/healthImport'
import type { Activity } from '../src/types'

const NOW = Date.parse('2026-12-30T12:00:00Z')
const P = (t: string) => parseHealthText(t, NOW)

describe('unidades', () => {
  it('duración: minutos, horas y segundos', () => {
    expect(toMinutes('45 min')).toBe(45); expect(toMinutes('45')).toBe(45); expect(toMinutes('0,5 h')).toBe(30); expect(toMinutes('2700 s')).toBe(45)
    expect(toMinutes('0')).toBeUndefined(); expect(toMinutes('abc')).toBeUndefined(); expect(toMinutes('5000')).toBeUndefined()
  })
  it('distancia: km, m y millas, con coma decimal', () => {
    expect(toKm('5,2 km')).toBe(5.2); expect(toKm('3200 m')).toBe(3.2); expect(toKm('1 mi')).toBe(1.61); expect(toKm('0')).toBeUndefined()
  })
  it('peso: kg y libras; descarta valores imposibles', () => {
    expect(toKg('61,5 kg')).toBe(61.5); expect(toKg('135 lb')).toBe(61.2); expect(toKg('6')).toBeUndefined(); expect(toKg('900')).toBeUndefined()
  })
})

describe('tipos de entreno', () => {
  it('reconoce nombres en inglés y español', () => {
    expect(sportName('Running')).toBe('Correr'); expect(sportName('Correr')).toBe('Correr'); expect(sportName('Walking')).toBe('Andar')
    expect(sportName('Ciclismo')).toBe('Bici'); expect(sportName('Traditional Strength Training')).toBe('Fuerza'); expect(sportName('Kickboxing')).toBe('Kickboxing')
    expect(sportName('Entrenamiento de fuerza tradicional')).toBe('Fuerza'); expect(sportName('Pickleball')).toBe('Pickleball')
  })
})

describe('lectura del texto del Atajo', () => {
  const txt = `entreno|Running|2026-12-28T08:00:00+01:00|32 min|5,1 km|310 kcal
entreno|Walking|2026-12-29T18:30:00+01:00|1 h|4.2 km|
peso|2026-12-29T07:00:00+01:00|61,5 kg
basura|x
entreno|Running|fecha-mala|30|5|`
  const r = P(txt)
  it('lee entrenos y pesos y cuenta lo ignorado', () => {
    expect(r.workouts.map((w) => [w.sport, w.minutes, w.distanceKm, w.kcal])).toEqual([['Andar', 60, 4.2, undefined], ['Correr', 32, 5.1, 310]])
    expect(r.weights).toHaveLength(1); expect(r.weights[0].kg).toBe(61.5)
    expect(r.ignored).toBe(2)
  })
  it('no inventa datos que faltan', () => {
    const w = P('entreno|Yoga|2026-12-28T08:00:00Z|20 min||').workouts[0]
    expect(w.distanceKm).toBeUndefined(); expect(w.kcal).toBeUndefined()
  })
  it('rechaza fechas futuras o antiguas y duplicados dentro del texto', () => {
    expect(P('entreno|Running|2027-06-01T08:00:00Z|30|5|').workouts).toHaveLength(0)
    expect(P('entreno|Running|1990-01-01T08:00:00Z|30|5|').workouts).toHaveLength(0)
    expect(P('entreno|Running|2026-12-28T08:00:00Z|30|5|\nentreno|Running|2026-12-28T08:00:00Z|30|5|').workouts).toHaveLength(1)
  })
  it('acepta JSON', () => {
    const j = P(JSON.stringify({ workouts: [{ type: 'Cycling', start: '2026-12-27T10:00:00Z', minutes: 50, distance: '20 km' }], weights: [{ date: '2026-12-27', kg: 61 }] }))
    expect(j.workouts[0]).toMatchObject({ sport: 'Bici', minutes: 50, distanceKm: 20 }); expect(j.weights[0].kg).toBe(61)
  })
  it('texto roto no lanza', () => { expect(P('{no json').workouts).toEqual([]); expect(P('').ignored).toBe(0) })
  it('limpia caracteres de control y limita el tamaño', () => {
    expect(P('entreno|Run\u0000ning|2026-12-28T08:00:00Z|30|5|').workouts[0].sport).toBe('Correr')
    expect(P(Array.from({ length: 2000 }, (_, i) => `entreno|Running|2026-01-01T00:${String(i % 60).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}Z|30|5|`).join('\n')).workouts.length).toBeLessThanOrEqual(500)
  })
})

describe('plan de importación', () => {
  const r = P('entreno|Running|2026-12-28T08:00:00Z|32 min|5 km|300\npeso|2026-12-29T07:00:00Z|61 kg')
  it('marca origen Salud, RPE neutro y sin etiquetas de combate', () => {
    const p = planHealthImport(r, [], [])
    expect(p.activities[0]).toMatchObject({ sport: 'Correr', minutes: 32, rpe: 5, source: 'health', kind: 'other', distanceKm: 5, kcal: 300 })
    expect(p.bodies[0]).toMatchObject({ weight: 61 })
  })
  it('no importa dos veces lo mismo', () => {
    const first = planHealthImport(r, [], [])
    const acts = first.activities.map((a, i) => ({ ...a, id: String(i) })) as Activity[]
    const second = planHealthImport(r, acts, first.bodies)
    expect(second.activities).toHaveLength(0); expect(second.bodies).toHaveLength(0); expect(second.duplicates).toBe(2)
  })
})
