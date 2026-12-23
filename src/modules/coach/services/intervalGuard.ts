/**
 * Cierre seguro de la hoja de series: si ya hay una sesión empezada, cerrar (tocar el fondo, deslizar…)
 * no la descarta: primero se pide confirmación. Sin sesión empezada, se cierra directamente.
 */
export interface Guard { started: boolean; confirming: boolean }

/** El usuario intenta cerrar. `closed` = se puede cerrar ya; si no, hay que mostrar la confirmación. */
export function requestClose(g: Guard): { state: Guard; closed: boolean } {
  return g.started ? { state: { ...g, confirming: true }, closed: false } : { state: { ...g, confirming: false }, closed: true }
}
/** El usuario elige seguir: la sesión no se toca. */
export const keepGoing = (g: Guard): Guard => ({ ...g, confirming: false })
