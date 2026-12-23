import { describe, expect, it } from 'vitest'
import { PREFIX, createStopwatchStore, elapsedMs } from '../src/modules/coach/services/stopwatchStore'

const mem = (init: Record<string, string> = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }
const clock = (t = 1000) => { const c = { t, now: () => c.t, adv: (ms: number) => { c.t += ms } }; return c }

describe('cronómetro: tiempo y precisión', () => {
  it('mide el tiempo con marcas de tiempo y acumula al parar y seguir', () => {
    const c = clock(); const s = createStopwatchStore(mem(), c.now)
    s.start('free'); c.adv(1500)
    expect(elapsedMs(s.get('free'), c.t)).toBe(1500)
    s.stop('free'); c.adv(9000)
    expect(elapsedMs(s.get('free'), c.t)).toBe(1500)
    s.start('free'); c.adv(500); s.stop('free')
    expect(elapsedMs(s.get('free'), c.t)).toBe(2000)
  })
  it('las vueltas guardan el tiempo acumulado', () => {
    const c = clock(); const s = createStopwatchStore(mem(), c.now)
    s.start('free'); c.adv(1000); s.lap('free'); c.adv(2000); s.lap('free')
    expect(s.get('free').laps).toEqual([1000, 3000])
  })
  it('start repetido no reinicia y stop sin start no hace nada', () => {
    const c = clock(); const s = createStopwatchStore(mem(), c.now)
    s.stop('free'); expect(elapsedMs(s.get('free'), c.t)).toBe(0)
    s.start('free'); c.adv(1000); s.start('free'); c.adv(1000)
    expect(elapsedMs(s.get('free'), c.t)).toBe(2000)
  })
})

describe('cronómetro: sincronización entre pantallas', () => {
  it('todos los suscriptores de la misma clave ven el mismo estado al instante', () => {
    const c = clock(); const s = createStopwatchStore(mem(), c.now)
    const seen: boolean[] = []
    const off = s.subscribe(() => seen.push(s.get('free').startedAt !== undefined))
    s.start('free'); s.stop('free')
    expect(seen).toEqual([true, false])
    off(); s.start('free')
    expect(seen).toHaveLength(2)
  })
  it('get devuelve la misma referencia mientras no cambie (sin re-renders de más)', () => {
    const s = createStopwatchStore(mem())
    expect(s.get('free')).toBe(s.get('free'))
  })
})

describe('cronómetro: persistencia y recuperación', () => {
  it('un cronómetro en marcha se recupera tras recargar y sigue contando', () => {
    const st = mem(); const c = clock()
    const a = createStopwatchStore(st, c.now); a.start('run1000'); c.adv(4000)
    const b = createStopwatchStore(st, c.now); c.adv(1000)
    expect(b.get('run1000').startedAt).toBeDefined()
    expect(elapsedMs(b.get('run1000'), c.t)).toBe(5000)
  })
  it('un cronómetro parado se recupera con su tiempo y sus vueltas', () => {
    const st = mem(); const c = clock()
    const a = createStopwatchStore(st, c.now); a.start('agility'); c.adv(2500); a.lap('agility'); a.stop('agility')
    const b = createStopwatchStore(st, c.now)
    expect(elapsedMs(b.get('agility'), c.t + 99999)).toBe(2500)
    expect(b.get('agility').laps).toEqual([2500])
  })
  it('datos corruptos o inválidos se ignoran sin romper', () => {
    const s = createStopwatchStore(mem({ [PREFIX + 'free']: '{no json', [PREFIX + 'run1000']: '{"base":"x","startedAt":null,"laps":5}' }))
    expect(s.get('free')).toEqual({ base: 0, laps: [] })
    expect(s.get('run1000')).toEqual({ startedAt: undefined, base: 0, laps: [] })
  })
  it('migra el cronómetro único antiguo al libre y no a las pruebas', () => {
    const s = createStopwatchStore(mem({ 'yemel-stopwatch': '{"base":7000,"laps":[]}' }))
    expect(s.get('free').base).toBe(7000)
    expect(s.get('run1000').base).toBe(0)
  })
  it('reset limpia el estado persistido', () => {
    const st = mem(); const c = clock()
    const a = createStopwatchStore(st, c.now); a.start('free'); c.adv(100); a.reset('free')
    expect(createStopwatchStore(st, c.now).get('free')).toEqual({ base: 0, laps: [] })
  })
})

describe('cronómetros independientes (libre y pruebas de Policía)', () => {
  it('una prueba no toca el cronómetro libre ni a las demás', () => {
    const st = mem(); const c = clock(); const s = createStopwatchStore(st, c.now)
    s.start('free'); c.adv(1000)
    s.start('run1000'); c.adv(2000); s.stop('run1000')
    s.start('agility'); c.adv(500); s.reset('agility')
    expect(s.get('free').startedAt).toBeDefined()
    expect(elapsedMs(s.get('free'), c.t)).toBe(3500)
    expect(elapsedMs(s.get('run1000'), c.t)).toBe(2000)
    expect(elapsedMs(s.get('agility'), c.t)).toBe(0)
  })
  it('cada clave se guarda en su propio sitio y se recupera sola', () => {
    const st = mem(); const c = clock(); const s = createStopwatchStore(st, c.now)
    s.start('free'); c.adv(1000); s.stop('free')
    s.start('run1000'); c.adv(2000); s.stop('run1000')
    expect([...st.m.keys()].sort()).toEqual([PREFIX + 'free', PREFIX + 'run1000'])
    const b = createStopwatchStore(st, c.now)
    expect(b.get('free').base).toBe(1000)
    expect(b.get('run1000').base).toBe(2000)
    expect(b.get('agility').base).toBe(0)
  })
  it('reiniciar una prueba tras guardar su marca no borra el cronómetro libre', () => {
    const c = clock(); const s = createStopwatchStore(mem(), c.now)
    s.start('free'); c.adv(1000); s.stop('free')
    s.start('run1000'); c.adv(1000); s.stop('run1000'); s.reset('run1000')
    expect(s.get('free').base).toBe(1000)
  })
})
