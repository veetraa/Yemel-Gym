/**
 * Seguridad: distingue esfuerzo normal, fatiga excesiva y señales de alarma.
 * No diagnostica. Ante una señal de alarma NO se entrena y se recomienda consulta médica.
 * Las señales de alarma incluyen las que importan si hay hallazgos pendientes de revisión médica.
 */
import type { Wellness } from '../../types'

export const ALARM_SYMPTOMS: { id: string; label: string }[] = [
  { id: 'chest', label: 'Dolor u opresión en el pecho' },
  { id: 'dizzy', label: 'Mareo, visión borrosa o desmayo' },
  { id: 'breath', label: 'Falta de aire desproporcionada' },
  { id: 'palpit', label: 'Palpitaciones irregulares' },
  { id: 'abdomen', label: 'Dolor en la parte alta derecha del abdomen' },
  { id: 'jaundice', label: 'Piel u ojos amarillos u orina muy oscura' },
  { id: 'sleepy', label: 'Somnolencia que no controlo durante el día' },
  { id: 'injury', label: 'Dolor agudo en una articulación o tendón' },
]
export const ALARM_IDS = ALARM_SYMPTOMS.map((s) => s.id)
/** Estas señales exigen parar y consultar a un médico. */
const MEDICAL = new Set(['chest', 'dizzy', 'breath', 'palpit', 'abdomen', 'jaundice', 'sleepy'])

export type IntensityRec = 'stop' | 'recover' | 'light' | 'moderate' | 'normal' | 'unknown'
export interface Recommendation {
  level: IntensityRec
  title: string
  text: string
  reasons: string[]
  /** Factor sugerido sobre el volumen planificado (1 = tal cual) */
  volume: number
  medical: boolean
}

const LABEL = Object.fromEntries(ALARM_SYMPTOMS.map((s) => [s.id, s.label]))

export function recommend(w: Wellness | undefined, readinessLevel: 'unknown' | 'good' | 'moderate' | 'low', consecutiveHard = 0): Recommendation {
  const sym = w?.symptoms ?? []
  const med = sym.filter((s) => MEDICAL.has(s))
  if (med.length) {
    return { level: 'stop', title: 'Hoy no entrenes', text: 'Marcaste una señal de alarma. No entrenes y consulta a tu médico. Si es grave, llama al 112.', reasons: med.map((s) => LABEL[s]), volume: 0, medical: true }
  }
  if (sym.includes('injury')) {
    return { level: 'recover', title: 'Evita la zona dolorida', text: 'Entrena solo lo que no duela. Si sigue unos días, consúltalo.', reasons: [LABEL.injury], volume: 0.5, medical: false }
  }
  if (!w || readinessLevel === 'unknown') {
    return { level: 'unknown', title: 'Sin registro de hoy', text: 'Registra tu sueño y energía (30 segundos). Sin datos, sigue el plan.', reasons: [], volume: 1, medical: false }
  }
  const reasons: string[] = []
  if ((w.sleepHours ?? 8) < 5.5) reasons.push(`Dormiste ${String(w.sleepHours).replace('.', ',')} h`)
  if ((w.energy ?? 5) <= 2) reasons.push('Energía baja')
  if ((w.fatigue ?? 1) >= 4) reasons.push('Fatiga alta')
  if ((w.stress ?? 1) >= 4) reasons.push('Estrés alto')
  if (consecutiveHard >= 3) reasons.push(`${consecutiveHard} días duros seguidos`)
  if (readinessLevel === 'low' || reasons.length >= 3) {
    return { level: 'recover', title: 'Día de recuperación', text: 'Camina, haz movilidad o descansa. No compenses con cafeína ni estimulantes.', reasons, volume: 0.4, medical: false }
  }
  if (readinessLevel === 'moderate' || reasons.length) {
    return { level: 'moderate', title: 'Sesión moderada', text: 'Quita una serie por ejercicio y no llegues al fallo.', reasons, volume: 0.75, medical: false }
  }
  return { level: 'normal', title: 'Puedes entrenar según plan', text: 'Buena recuperación. Sin fallo: deja 2-3 repeticiones en reserva.', reasons, volume: 1, medical: false }
}
