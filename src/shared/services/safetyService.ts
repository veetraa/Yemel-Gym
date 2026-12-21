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
    return { level: 'stop', title: 'Hoy no entrenes', text: 'Has marcado una señal de alarma. No es un diagnóstico, pero no se entrena con ella: consulta con tu médico. Si es dolor de pecho, desmayo o falta de aire intensa, llama al 112.', reasons: med.map((s) => LABEL[s]), volume: 0, medical: true }
  }
  if (sym.includes('injury')) {
    return { level: 'recover', title: 'Evita la zona dolorida', text: 'Entrena solo lo que no duela y no fuerces la articulación. Si persiste más de unos días, consúltalo.', reasons: [LABEL.injury], volume: 0.5, medical: false }
  }
  if (!w || readinessLevel === 'unknown') {
    return { level: 'unknown', title: 'Sin registro de hoy', text: 'Registra sueño y energía (30 segundos) para ajustar la sesión. Sin datos, sigue el plan sin añadir nada.', reasons: [], volume: 1, medical: false }
  }
  const reasons: string[] = []
  if ((w.sleepHours ?? 8) < 5.5) reasons.push(`Dormiste ${String(w.sleepHours).replace('.', ',')} h`)
  if ((w.energy ?? 5) <= 2) reasons.push('Energía baja')
  if ((w.fatigue ?? 1) >= 4) reasons.push('Fatiga alta')
  if ((w.stress ?? 1) >= 4) reasons.push('Estrés alto')
  if (consecutiveHard >= 3) reasons.push(`${consecutiveHard} días duros seguidos`)
  if (readinessLevel === 'low' || reasons.length >= 3) {
    return { level: 'recover', title: 'Día de recuperación', text: 'La fatiga acumulada no es una señal de progreso. Haz movilidad, caminar o descansa; el estímulo útil llega cuando recuperas. No compenses con cafeína ni estimulantes.', reasons, volume: 0.4, medical: false }
  }
  if (readinessLevel === 'moderate' || reasons.length) {
    return { level: 'moderate', title: 'Sesión moderada', text: 'Entrena con el plan pero con 3-4 repeticiones en reserva y quita una serie por ejercicio. Sin fallo muscular.', reasons, volume: 0.75, medical: false }
  }
  return { level: 'normal', title: 'Puedes entrenar según plan', text: 'Buena recuperación. Aun así: deja 2-3 repeticiones en reserva y no busques el fallo.', reasons, volume: 1, medical: false }
}
