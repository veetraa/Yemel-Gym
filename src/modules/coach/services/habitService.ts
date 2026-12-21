/** Hábitos: rachas sin consumo (alcohol, cachimba), agua y constancia semanal. Sin castigos ni elogios vacíos. */
import type { HabitDay, SobrietyState, Substance } from '../types'

const DAY = 86400000
export const SUBSTANCE_LABEL: Record<Substance, string> = { alcohol: 'Alcohol', shisha: 'Cachimba' }

export const daysClean = (s: SobrietyState | undefined, now = Date.now()): number => (s ? Math.max(0, Math.floor((now - s.since) / DAY)) : 0)

export function startSobriety(ts = Date.now()): SobrietyState { return { since: ts, best: 0, lapses: [] } }

/** Una recaída reinicia la cuenta. Se guarda la mejor racha y el registro, sin dramatizar. */
export function lapse(s: SobrietyState, now = Date.now()): SobrietyState {
  return { since: now, best: Math.max(s.best, daysClean(s, now)), lapses: [...s.lapses, now] }
}

export const bestStreak = (s: SobrietyState | undefined, now = Date.now()) => (s ? Math.max(s.best, daysClean(s, now)) : 0)

export function sobrietyMessage(days: number, lapses: number): string {
  if (days === 0) return lapses ? 'Hoy empiezas de nuevo. Una recaída no borra lo aprendido: identifica qué la provocó.' : 'Empieza hoy.'
  if (days < 7) return 'Los primeros días son los más frágiles. Prepara qué harás cuando aparezca el impulso.'
  if (days < 30) return 'Ya hay una semana. Lo difícil es mantenerlo en días de estrés o planes sociales.'
  return 'Más de un mes. Lo importante es que sigas decidiéndolo cada día.'
}

export const waterOf = (habits: HabitDay[], id: string) => habits.find((h) => h.id === id)?.waterMl ?? 0

/** Días consecutivos (hasta hoy) en los que se cumplió `ok`. Hoy cuenta si ya está cumplido; si no, no corta la racha. */
export function streakOf(ok: (key: string) => boolean, key: (d: Date) => string, now = new Date()): number {
  let n = 0
  const d = new Date(now)
  if (!ok(key(d))) d.setTime(d.getTime() - DAY)
  while (ok(key(d)) && n < 3650) { n++; d.setTime(d.getTime() - DAY) }
  return n
}

export interface Compliance { planned: number; done: number; pct: number; missed: number; message: string }

/** Cumplimiento semanal objetivo: señala el patrón sin suavizarlo. */
export function compliance(planned: number, done: number, daysLeft: number): Compliance {
  const missed = Math.max(0, planned - done - daysLeft)
  const pct = planned ? Math.min(1, done / planned) : 0
  let message: string
  if (!planned) message = 'No hay sesiones planificadas esta semana.'
  else if (done >= planned) message = 'Semana cumplida. Lo valioso es repetirla la siguiente.'
  else if (missed > 0) message = `Te quedan ${daysLeft} día${daysLeft === 1 ? '' : 's'} y te faltan ${planned - done} sesión${planned - done === 1 ? '' : 'es'}: ya no llegan todas. No las dobles; cuenta la semana como parcial y sigue con la siguiente.`
  else message = `Te faltan ${planned - done} sesión${planned - done === 1 ? '' : 'es'} y quedan ${daysLeft} día${daysLeft === 1 ? '' : 's'}. Aún llegas, sin dobles.`
  return { planned, done, pct, missed, message }
}
