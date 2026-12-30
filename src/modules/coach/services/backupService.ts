import type { CoachData } from '../types'

/**
 * Resultado de importar el campo `coach` de una copia de seguridad.
 * - Copias antiguas (sin `coach`) o campo vacío/inválido: se conservan los datos actuales.
 * - Con `coach`: "reemplazar" lo sustituye; "fusionar" añade las marcas que no existan.
 */
export function mergeCoachImport(cur: CoachData, inc: unknown, mode: 'merge' | 'replace', defaults: CoachData): CoachData {
  if (inc === undefined || inc === null || typeof inc !== 'object' || Array.isArray(inc)) return cur
  const i: CoachData = { ...defaults, ...(inc as Partial<CoachData>) }
  if (mode === 'replace') return i
  return { ...i, marks: [...cur.marks.filter((m) => !i.marks.some((x) => x.id === m.id)), ...i.marks] }
}

/** Aplica en orden los cambios que llegaron antes de cargar. Sin cambios devuelve el mismo objeto. */
export function applyQueued<T>(base: T, fns: ((d: T) => T)[]): T { return fns.reduce((d, f) => f(d), base) }
