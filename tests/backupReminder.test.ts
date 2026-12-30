import { describe, expect, it } from 'vitest'
import { applyQueued } from '../src/modules/coach/services/backupService'
import { mergeSaved } from '../src/modules/routes/backup'
import { backupReminder, snoozeUntil } from '../src/shared/services/backupReminder'
import type { SavedRoute } from '../src/modules/routes/savedRoutes'

const D = 86400000, NOW = 1_800_000_000_000
describe('recordatorio de copia de seguridad', () => {
  it('no molesta con pocos datos', () => expect(backupReminder({ records: 2, now: NOW }).due).toBe(false))
  it('avisa si nunca se hizo y ya hay datos', () => expect(backupReminder({ records: 5, now: NOW })).toMatchObject({ due: true, neverDone: true }))
  it('avisa tras 14 días y no antes', () => {
    expect(backupReminder({ records: 9, lastBackupAt: NOW - 13 * D, now: NOW }).due).toBe(false)
    expect(backupReminder({ records: 9, lastBackupAt: NOW - 14 * D, now: NOW })).toMatchObject({ due: true, days: 14 })
  })
  it('«más tarde» lo calla 3 días', () => {
    const snoozedUntil = snoozeUntil(NOW)
    expect(backupReminder({ records: 9, now: NOW + D, snoozedUntil }).due).toBe(false)
    expect(backupReminder({ records: 9, now: NOW + 3 * D + 1, snoozedUntil }).due).toBe(true)
  })
})

describe('R3: cambios del coach antes de terminar de cargar', () => {
  it('se aplican sobre lo guardado, en orden', () => {
    expect(applyQueued({ n: 10 }, [(d) => ({ n: d.n + 1 }), (d) => ({ n: d.n * 2 })])).toEqual({ n: 22 })
  })
  it('sin cambios devuelve el mismo objeto', () => { const b = { n: 1 }; expect(applyQueued(b, [])).toBe(b) })
})

describe('rutas guardadas en la copia', () => {
  const R = (id: string): SavedRoute => ({ id, name: id, createdAt: 1, km: 5, shape: 'loop', coords: [[35.29, -2.94], [35.3, -2.93]], status: 'pending' })
  it('un campo ausente o inválido no borra lo actual', () => { const cur = [R('a')]; expect(mergeSaved(cur, undefined, 'replace')).toBe(cur); expect(mergeSaved(cur, 'x', 'merge')).toBe(cur) })
  it('mezcla sin duplicar y reemplaza si se pide', () => {
    expect(mergeSaved([R('a')], [R('b'), R('a')], 'merge').map((r) => r.id).sort()).toEqual(['a', 'b'])
    expect(mergeSaved([R('a')], [R('b')], 'replace').map((r) => r.id)).toEqual(['b'])
  })
  it('una ruta importada nunca llega ya validada si trae un estado raro', () => {
    expect(mergeSaved([], [{ ...R('x'), status: 'verified' }], 'merge')[0].status).toBe('pending')
  })
})
