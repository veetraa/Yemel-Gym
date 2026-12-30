import { describe, expect, it } from 'vitest'
import { createTracker, formatClock, formatPace, type Fix } from '../src/modules/routes/run/tracker'

const LAT = 35.29, LON = -2.94, MLON = 1 / (111195 * Math.cos((LAT * Math.PI) / 180))
/** lecturas corriendo hacia el este a v m/s, una por segundo */
const run = (n: number, v = 3.3, acc = 5, t0 = 0, x0 = 0): Fix[] => Array.from({ length: n }, (_, i) => ({ lat: LAT, lon: LON + (x0 + v * i) * MLON, acc, ts: t0 + i * 1000 }))
const feed = (t: ReturnType<typeof createTracker>, fixes: Fix[]) => { let s = t.state(); for (const f of fixes) s = t.push(f); return s }

describe('seguimiento GPS', () => {
  it('mide distancia, tiempo y ritmo de una carrera constante', () => {
    const s = feed(createTracker(), run(301, 3.3)) // 300 s a 3,3 m/s ≈ 990 m
    expect(s.distanceM).toBeGreaterThan(980); expect(s.distanceM).toBeLessThan(1000)
    expect(s.movingMs).toBe(300000)
    expect(s.paceSecKm).toBeGreaterThan(300); expect(s.paceSecKm).toBeLessThan(310) // ≈ 5:03/km
  })
  it('ignora lecturas poco precisas', () => {
    const t = createTracker(); const s = feed(t, [...run(5), { lat: LAT + 0.01, lon: LON, acc: 80, ts: 5000 }, ...run(5, 3.3, 5, 6000, 25)])
    expect(s.rejected).toBeGreaterThanOrEqual(1); expect(s.distanceM).toBeLessThan(60)
  })
  it('descarta saltos imposibles (teletransporte de GPS)', () => {
    const s = feed(createTracker(), [...run(5), { lat: LAT, lon: LON + 500 * MLON, acc: 5, ts: 5000 }, ...run(3, 3.3, 5, 6000, 20)])
    expect(s.distanceM).toBeLessThan(40)
  })
  it('el ruido estando parado no suma distancia', () => {
    const still: Fix[] = Array.from({ length: 60 }, (_, i) => ({ lat: LAT + (i % 2) * 0.00001, lon: LON + (i % 3) * 0.00001, acc: 8, ts: i * 1000 }))
    expect(feed(createTracker(), still).distanceM).toBeLessThan(5)
  })
  it('marca parciales por kilómetro', () => {
    const s = feed(createTracker(), run(620, 4)) // 2.480 m
    expect(s.splits.map((x) => x.km)).toEqual([1, 2]); expect(s.splits[0].ms).toBeGreaterThan(249000); expect(s.splits[0].ms).toBeLessThan(251500)
  })
  it('para exactamente en 1.000 m e interpola el instante', () => {
    const s = feed(createTracker({ stopAtM: 1000 }), run(400, 3.3))
    expect(s.finished).toBe(true); expect(s.distanceM).toBe(1000)
    expect(s.finishedAtTs!).toBeGreaterThan(302000); expect(s.finishedAtTs!).toBeLessThan(304500) // 1000/3.3 ≈ 303 s
    const after = createTracker({ stopAtM: 1000 }); feed(after, run(400, 3.3)); expect(after.push({ lat: LAT, lon: LON, acc: 5, ts: 999999 }).distanceM).toBe(1000)
  })
  it('avisa de lo lejos que está de la ruta', () => {
    const route: [number, number][] = [[LAT, LON], [LAT, LON + 2000 * MLON]]
    const s = feed(createTracker({ route }), [...run(10, 3.3), { lat: LAT + 0.0006, lon: LON + 40 * MLON, acc: 5, ts: 20000 }])
    expect(s.offRouteM!).toBeGreaterThan(55); expect(s.offRouteM!).toBeLessThan(75)
  })
  it('formatos de ritmo y reloj', () => {
    expect(formatPace(303)).toBe('5:03'); expect(formatPace(undefined)).toBe('–'); expect(formatClock(65000)).toBe('1:05'); expect(formatClock(3725000)).toBe('1:02:05')
  })
})
