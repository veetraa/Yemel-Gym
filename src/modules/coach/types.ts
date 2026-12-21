// Modelos de datos del módulo COACH (programas de preparación, marcas y hábitos). Solo datos locales.

export type PoliceTest = 'agility' | 'pullups' | 'run1000'

/** Marca registrada en una prueba oficial (o en su simulacro). */
export interface PoliceMark {
  id: string
  ts: number
  test: PoliceTest
  /** agility: segundos (décimas) · pullups: repeticiones · run1000: segundos totales */
  value: number
  /** Marca aproximada declarada de memoria (no medida) */
  approx?: boolean
  note?: string
}

export interface PoliceState {
  /** Fecha de inicio del programa (YYYY-MM-DD) */
  startDate?: string
  /** Fecha del examen, solo si la convocatoria la ha publicado y la introduce el usuario */
  examDate?: string
  /** Fase en curso (1-5) */
  phase: number
  /** Puntuación objetivo por prueba (5 = mínimo para aprobar de media; por defecto 6) */
  targetPoints: number
  /** Revisión médica de seguimiento realizada, declarada por el usuario */
  medicalReview?: boolean
}

export type Substance = 'alcohol' | 'shisha'

export interface SobrietyState {
  /** Instante desde el que se cuentan los días sin consumir */
  since: number
  /** Mejor racha (días) */
  best: number
  /** Recaídas registradas (ts) */
  lapses: number[]
}

export interface HabitDay {
  /** YYYY-MM-DD */
  id: string
  waterMl?: number
}

export interface CoachData {
  police: PoliceState
  marks: PoliceMark[]
  sobriety: Partial<Record<Substance, SobrietyState>>
  habits: HabitDay[]
  waterGoalMl: number
  /** Programa activo para el calendario */
  program: 'police' | 'hybrid' | 'both'
  /** Datos de salud relevantes escritos por el propio usuario (solo en este dispositivo) */
  healthNotes?: string
}
