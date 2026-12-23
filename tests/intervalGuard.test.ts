import { describe, expect, it } from 'vitest'
import { keepGoing, requestClose } from '../src/modules/coach/services/intervalGuard'

describe('C5 · cierre de la hoja de series', () => {
  it('sin sesión empezada, cerrar es inmediato', () => {
    const r = requestClose({ started: false, confirming: false })
    expect(r.closed).toBe(true)
    expect(r.state.confirming).toBe(false)
  })
  it('cierre accidental con sesión empezada: no cierra y pide confirmación', () => {
    const r = requestClose({ started: true, confirming: false })
    expect(r.closed).toBe(false)
    expect(r.state.confirming).toBe(true)
  })
  it('tocar el fondo otra vez con la confirmación abierta tampoco descarta', () => {
    const r = requestClose({ started: true, confirming: true })
    expect(r.closed).toBe(false)
    expect(r.state.confirming).toBe(true)
  })
  it('continuidad: "Seguir" cierra la confirmación y la sesión sigue empezada', () => {
    const g = keepGoing(requestClose({ started: true, confirming: false }).state)
    expect(g).toEqual({ started: true, confirming: false })
  })
  it('tras seguir, un nuevo intento de cierre vuelve a pedir confirmación', () => {
    const g = keepGoing(requestClose({ started: true, confirming: false }).state)
    expect(requestClose(g).closed).toBe(false)
  })
})
