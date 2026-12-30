import { describe, expect, it } from 'vitest'
import { addSaved, loadSaved, removeSaved, renameSaved, setValidated, type SavedRoute } from '../src/modules/routes/savedRoutes'

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }
const R = (id: string): SavedRoute => ({ id, name: 'Circuito 5 km', createdAt: 1, km: 5, shape: 'loop', coords: [[35.29, -2.94], [35.3, -2.93]], status: 'pending' })

describe('rutas guardadas', () => {
  it('guarda, lee y borra', () => {
    const s = mem(); addSaved(s, R('a')); addSaved(s, R('b'))
    expect(loadSaved(s).map((r) => r.id)).toEqual(['b', 'a'])
    removeSaved(s, 'a'); expect(loadSaved(s).map((r) => r.id)).toEqual(['b'])
  })
  it('nace sin validar y solo el usuario la valida (y puede quitarlo)', () => {
    const s = mem(); addSaved(s, R('a'))
    expect(loadSaved(s)[0].status).toBe('pending')
    setValidated(s, 'a', true, 123); expect(loadSaved(s)[0]).toMatchObject({ status: 'validated', validatedAt: 123 })
    setValidated(s, 'a', false); expect(loadSaved(s)[0].status).toBe('pending'); expect(loadSaved(s)[0].validatedAt).toBeUndefined()
  })
  it('un dato corrupto o un estado raro nunca cuenta como validada', () => {
    const s = mem(); s.setItem('yemel-routes-saved', JSON.stringify([{ ...R('x'), status: 'verified' }, { id: 'rota' }, 5]))
    const l = loadSaved(s); expect(l).toHaveLength(1); expect(l[0].status).toBe('pending')
    s.setItem('yemel-routes-saved', '{no json'); expect(loadSaved(s)).toEqual([])
  })
  it('renombra con límite de longitud', () => {
    const s = mem(); addSaved(s, R('a')); renameSaved(s, 'a', 'x'.repeat(200)); expect(loadSaved(s)[0].name).toHaveLength(60)
    renameSaved(s, 'a', '  '); expect(loadSaved(s)[0].name).toHaveLength(60)
  })
})
